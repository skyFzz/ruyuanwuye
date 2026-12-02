import { ref } from 'vue'
import { paymentApi } from '../api/bill.api'
import { usePayment } from './usePayment'

// 收银的通用部分：选支付方式 → 发起支付 → （扫码时）展示二维码并轮询到账。
//
// 这是短租收银台（pages/order/pay）与房租收银台（pages/pay/index）**唯一**共用的东西：
// 支付网关是两条业务线之下的公共设施，和账号、登录同一层。两个页面各管各的业务（占位、
// 入住人、倒计时 / 账单），互不 import；这里不认识「预订」也不认识「账单」，只收一个
// 支付对象。配套 UI 见 RyCashier 组件。
export type CashierMethod = 'wechat' | 'link'

export interface ChargeTarget {
	sourceType: 'reservation' | 'lease_bill'
	reservationNo?: string
	leaseBillId?: number
	// 付款人：仅当与登录人可能不同（短租入住人）时传；不传则后端按支付对象自行确定。
	payerName?: string
	payerPhone?: string
}

export function useCashier(initial: CashierMethod = 'wechat') {
	const method = ref<CashierMethod>(initial)
	const qrURL = ref('') // 扫码支付：后端渲染的收款二维码（data URI），展示期间轮询到账
	const payURL = ref('') // 扫码支付：渠道支付地址，供「复制链接」兜底
	const { pay, poll } = usePayment()

	// 发起一次支付。true = 已确认到账；false = 未确认（用户取消、或轮询超时——可能稍后到账）。
	// 渠道拒单等错误直接抛出，由页面决定怎么说（见 offerScan）。
	async function charge(target: ChargeTarget): Promise<boolean> {
		const { paid, orderSN, qrURL: qr, payURL: purl } = await pay({
			sourceType: target.sourceType,
			reservationNo: target.reservationNo,
			leaseBillId: target.leaseBillId,
			method: method.value === 'wechat' ? 'jsapi' : 'linkpay',
			payerName: target.payerName,
			payerPhone: target.payerPhone,
		})
		if (paid) return true
		// 扫码：异步到账。有二维码就展示让用户扫（不遮屏），没有就用 loading 占位；两种情况
		// 都在后台轮询兜底确认。二维码路由需鉴权，取二进制转 data URI 再显示。
		payURL.value = purl || ''
		if (qr) {
			try {
				qrURL.value = await paymentApi.qrDataUrl(qr)
			} catch {
				uni.showLoading({ title: '等待支付结果…' })
			}
		} else {
			uni.showLoading({ title: '等待支付结果…' })
		}
		const showingQr = !!qrURL.value
		try {
			return await poll(orderSN, target.sourceType)
		} finally {
			if (!showingQr) uni.hideLoading()
			qrURL.value = ''
			payURL.value = ''
		}
	}

	// 复制渠道支付地址（旧小程序的「点击复制」）。发起支付时已自动复制过一次，但剪贴板随时
	// 会被别的内容顶掉，客人换浏览器付款时要能再拿一次。
	function copyPayURL() {
		if (!payURL.value) return
		uni.setClipboardData({
			data: payURL.value,
			success: () => uni.showToast({ title: '支付链接已复制', icon: 'none' }),
		})
	}

	// 支付出错时怎么告诉客人。微信支付被渠道拒单时（典型：该收款主体的微信子商户没关联本
	// 小程序 appid，丰付回「sub_mch_id与sub_appid不匹配」），扫码通道不受影响 —— 直接给一键
	// 改道，别让人卡在一个自己解决不了的报错上。retry 在弹窗回调里执行，可放心重入支付。
	function offerScan(msg: string, retry: () => void) {
		if (method.value !== 'wechat') {
			uni.showToast({ title: msg, icon: 'none' })
			return
		}
		uni.showModal({
			title: '微信支付暂不可用',
			content: `${msg}\n可改用扫码支付（支付宝 / 微信均可）`,
			confirmText: '改用扫码',
			cancelText: '知道了',
			success: (r) => {
				if (!r.confirm) return
				method.value = 'link'
				retry()
			},
		})
	}

	return { method, qrURL, payURL, charge, copyPayURL, offerScan }
}
