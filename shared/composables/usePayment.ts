import { paymentApi } from '../api/bill.api'
import { isMock } from '../api/config'
import type { CreatePaymentReq, CreatePaymentResp, PayMethod } from '../types/bill'

// 统一支付入口。对接后端 pay_ 上下文（丰付网关）：
//   - 小程序：method='jsapi'，拿 jsapi_payinfo 调 uni.requestPayment（真机才唤起收银台）；
//   - H5/App：method='linkpay'，拿 pay_url 打开/展示二维码，异步到账（渠道回调核销），
//     前端轮询 /api/pay/{order_sn}/status 得知结果。
// openid：jsapi 所需，但前端拿不到（code2session 在后端）；**后端已从会话反查 openid**，
//   故前端不再传 openid，也不再降级——直接 method=jsapi。
// 返回 { paid, orderSN, payURL, qrURL }（qrURL=后端渲染的收款二维码相对路径，linkpay 用）。
export function usePayment() {
	async function pay(opts: {
		sourceType: 'reservation' | 'lease_bill'
		reservationNo?: string
		leaseBillId?: number
		method?: PayMethod
		payerName?: string
		payerPhone?: string
	}): Promise<{ paid: boolean; orderSN: string; payURL?: string; qrURL?: string }> {
		// 默认：小程序走 jsapi，其余端走 linkpay。
		let method: PayMethod = opts.method ?? 'linkpay'
		// #ifdef MP-WEIXIN
		if (!opts.method) method = 'jsapi'
		// #endif

		const req: CreatePaymentReq = {
			source_type: opts.sourceType,
			reservation_no: opts.reservationNo,
			lease_bill_id: opts.leaseBillId,
			method,
			payer_name: opts.payerName,
			payer_phone: opts.payerPhone,
		}
		// 支付是否 mock 取决于「支付对象」而非单一开关：房租账单跟随 bills 域（已就绪，
		// 不依赖 mock 房源），短租预订跟随 booking 域（仍随房源 mock）。这样房租可先转真实
		// 收款，而短租继续离线演示。
		const mockPay = isMock(opts.sourceType === 'lease_bill' ? 'bills' : 'booking')
		const resp: CreatePaymentResp = await paymentApi.create(req, mockPay)

		// ── mock 模式：明确告知是「模拟支付」，需用户确认，绝不静默判为已支付 ──
		if (mockPay) {
			const confirmed = await mockConfirm(resp.amount)
			if (confirmed) await paymentApi.mockSettle(resp.order_sn) // 确认后才核销
			return { paid: confirmed, orderSN: resp.order_sn }
		}

		if (resp.method === 'jsapi' && resp.jsapi_payinfo) {
			const ok = await requestWechatPayment(resp.jsapi_payinfo)
			// jsapi 成功以渠道回调为准，前端可乐观确认；调用方再轮询兜底。
			return { paid: ok, orderSN: resp.order_sn }
		}

		if (resp.method === 'linkpay' && resp.pay_url) {
			// 小程序内无法打开外部浏览器；后端已把 pay_url 渲染成二维码(qr_url)，页面直接
			// <image> 展示让用户扫码。H5 端仍可直接跳转。两端都靠轮询兜底确认到账。
			openLinkPay(resp.pay_url)
			return { paid: false, orderSN: resp.order_sn, payURL: resp.pay_url, qrURL: resp.qr_url }
		}
		return { paid: false, orderSN: resp.order_sn, payURL: resp.pay_url, qrURL: resp.qr_url }
	}

	// mock 支付确认弹窗——让「模拟支付」显式、可取消，避免误以为真的付了款。
	function mockConfirm(amount: number): Promise<boolean> {
		return new Promise((resolve) => {
			uni.showModal({
				title: '模拟支付（未接真实微信）',
				content: `当前为演示模式，不会真实扣款。确认模拟支付 ¥${amount.toFixed(2)}？`,
				confirmText: '模拟已支付',
				cancelText: '取消',
				success: (r) => resolve(!!r.confirm),
				fail: () => resolve(false),
			})
		})
	}

	// 轮询支付状态（linkpay 到账确认）。返回是否已成功。source 决定走真实/ mock
	// 状态查询（与 pay 的取舍一致：lease_bill→bills，reservation→booking）。
	async function poll(
		orderSN: string,
		source: 'reservation' | 'lease_bill' = 'reservation',
		tries = 10,
		intervalMs = 2000,
	): Promise<boolean> {
		const mockPay = isMock(source === 'lease_bill' ? 'bills' : 'booking')
		for (let i = 0; i < tries; i++) {
			const st = await paymentApi.status(orderSN, mockPay)
			if (st.status === 'succeeded') return true
			if (st.status === 'failed' || st.status === 'expired') return false
			await sleep(intervalMs)
		}
		return false
	}

	function requestWechatPayment(payinfo: Record<string, string>): Promise<boolean> {
		return new Promise((resolve) => {
			// #ifdef MP-WEIXIN
			uni.requestPayment({
				provider: 'wxpay',
				timeStamp: payinfo.timeStamp,
				nonceStr: payinfo.nonceStr,
				package: payinfo.package,
				signType: (payinfo.signType as any) || 'RSA',
				paySign: payinfo.paySign,
				success: () => resolve(true),
				fail: () => resolve(false),
			})
			// #endif
			// #ifndef MP-WEIXIN
			resolve(false)
			// #endif
		})
	}

	function openLinkPay(url: string) {
		// #ifdef H5
		window.location.href = url
		// #endif
		// #ifndef H5
		// 非 H5：把渠道支付地址交给调用方（页面渲染二维码），同时复制兜底。
		uni.setClipboardData({ data: url, success: () => uni.showToast({ title: '支付链接已复制', icon: 'none' }) })
		// #endif
	}

	return { pay, poll }
}

function sleep(ms: number): Promise<void> {
	return new Promise((r) => setTimeout(r, ms))
}

// 微信订阅消息授权（订单状态/账单到期/签约提醒/审批通知）。
// 授权结果上报后端（miscApi.subscribeGrant）核销落库 —— 后端据此判断某 openid 对某模板
// 是否还有一次下发额度（一次性订阅每次授权仅可下发一条）。
export function requestSubscribe(tmplIds: string[]): Promise<void> {
	return new Promise((resolve) => {
		// 过滤掉空/占位的模板 ID：wx.requestSubscribeMessage 只要有一个非法 tmplId 就会
		// 整体 fail（errno 20004）且**不弹授权窗** —— 这正是此前「弹窗不出现→无授权→不推送」
		// 的根因。只提交真实存在的模板，未申请的功能（如合同待签约）自然跳过。
		const ids = (tmplIds || []).filter((t) => !!t && !t.endsWith('PLACEHOLDER'))
		if (!ids.length) {
			resolve()
			return
		}
		// #ifdef MP-WEIXIN
		uni.requestSubscribeMessage({
			tmplIds: ids,
			success: (res: any) => {
				// 仅上报用户「接受(accept)」的模板，供后端记额度
				const accepted = ids.filter((t) => res[t] === 'accept')
				if (accepted.length) reportGrant(accepted)
			},
			complete: () => resolve(),
		})
		// #endif
		// #ifndef MP-WEIXIN
		resolve()
		// #endif
	})
}

// 上报授权结果（失败静默，不阻断主流程）。动态 import 避免与 api 层循环依赖。
function reportGrant(tmplIds: string[]) {
	import('../api/customer.api')
		.then(({ miscApi }) => miscApi.subscribeGrant(tmplIds))
		.catch(() => {})
}
