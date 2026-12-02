import { http } from './client'
import { EP } from './endpoints'
import { isMock, BASE_URL } from './config'
import { getToken } from './session'
import { mockBills, mockPayment } from '../mock/handlers'
import type {
	BillDetail,
	BillListItem,
	ContractDetail,
	ContractListItem,
	CreatePaymentReq,
	CreatePaymentResp,
	MyLeaseBill,
	PaymentStatusResp,
} from '../types/bill'

// 把后端房租账单 MyLeaseBill 映射为页面用的 BillListItem。
// desc = 「房号 · 押金/房租(周期)」；未缴统一映射为 'pending'（页面据此显示「去支付」）。
function toListItem(b: MyLeaseBill): BillListItem {
	const scope = [b.property, b.room_no].filter(Boolean).join(' ')
	const what = b.kind_label + (b.period ? `（${b.period}）` : '')
	// waived(减免) 与 cancelled(合同解约后终止的期次) 都不再需要租客付钱 → 'closed'。
	// 漏掉 cancelled 会让它落到 'pending'，于是「我的账单」给一笔已终止的期次显示「去支付」。
	const status: BillListItem['status'] =
		b.status === 'paid' ? 'paid' : b.status === 'waived' || b.status === 'cancelled' ? 'closed' : 'pending'
	return {
		id: b.id, // = lease_bill_id（支付对象）
		desc: [scope, what].filter(Boolean).join(' · '),
		amount: b.amount,
		status,
		due_date: b.due_date,
	}
}

// 真实后端无「单账单详情」端点——租客账单集很小，从列表取一条即可。
function toDetail(b: MyLeaseBill): BillDetail {
	return {
		...toListItem(b),
		payable_amount: b.amount,
		room_title: [b.property, b.room_no].filter(Boolean).join(' '),
	}
}

export const billApi = {
	// 房租账单：真实后端按会话账号手机号返回本人未缴账单（含已缴需 ?include_paid=1）。
	list: async (): Promise<BillListItem[]> => {
		if (isMock('bills')) return mockBills.list()
		const rows = await http.get<MyLeaseBill[]>(EP.myLeaseBills + '?include_paid=1')
		return (rows || []).map(toListItem)
	},
	detail: async (id: number): Promise<BillDetail> => {
		if (isMock('bills')) return mockBills.detail(id)
		const rows = await http.get<MyLeaseBill[]>(EP.myLeaseBills + '?include_paid=1')
		const hit = (rows || []).find((b) => b.id === id)
		if (!hit) throw new Error('账单不存在或非本人名下')
		return toDetail(hit)
	},
	contracts: () =>
		isMock('bills') ? mockBills.contracts() : http.get<ContractListItem[]>(EP.contracts),
	contractDetail: (id: number) =>
		isMock('bills') ? mockBills.contractDetail(id) : http.get<ContractDetail>(EP.contract(id)),
}

// 支付的 mock 取舍由调用方（usePayment）按「支付对象」传入：房租账单跟随 bills 域、
// 短租预订跟随 booking 域。未显式传入时回落到 payment 域开关（向后兼容）。
export const paymentApi = {
	create: (req: CreatePaymentReq, mock = isMock('payment')) =>
		mock
			? mockPayment.create(req)
			: http.post<CreatePaymentResp>(EP.payments, req as any),

	// 轮询支付状态（linkpay 异步到账；到账由渠道→后端 notify 回调核销）。
	status: (orderSN: string, mock = isMock('payment')) =>
		mock
			? mockPayment.status(orderSN)
			: http.get<PaymentStatusResp>(EP.paymentStatus(orderSN)),

	// 仅 mock：用户在「模拟支付」弹窗确认后核销账单（真实环境由渠道回调核销，前端不调）。
	mockSettle: (orderSN: string) => mockPayment.settle(orderSN),

	// linkpay 收款二维码：后端 /api/pay/{sn}/qr 直接返回 PNG，但该路由需鉴权，而
	// <image src> 无法带 Authorization 头 → 用带 token 的请求取二进制，转 base64 data URI。
	// 入参 qrPath 为后端返回的相对路径（如 /api/pay/MOCK123/qr）。
	qrDataUrl: (qrPath: string): Promise<string> =>
		new Promise((resolve, reject) => {
			const token = getToken()
			uni.request({
				url: /^https?:\/\//.test(qrPath) ? qrPath : BASE_URL + qrPath,
				method: 'GET',
				responseType: 'arraybuffer',
				header: token ? { Authorization: `Bearer ${token}` } : {},
				success: (res: any) => {
					if (res.statusCode !== 200) return reject(new Error('二维码加载失败'))
					// @ts-ignore uni 提供的 base64 编码
					const b64 = uni.arrayBufferToBase64(res.data)
					resolve(`data:image/png;base64,${b64}`)
				},
				fail: () => reject(new Error('二维码加载失败')),
			})
		}),
}
