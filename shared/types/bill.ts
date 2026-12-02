// 账单 / 支付域类型 —— 复刻旧 Contract/billList、billInfo、Pay/wxPay、linkPay。

export type BillStatus =
	| 'pending' // 待支付（旧 0）
	| 'paid' // 已支付（旧 1）
	| 'closed' // 已关闭（旧 2）
	| 'failed' // 支付失败（旧 3）

// 账单列表项
export interface BillListItem {
	id: number
	desc: string // 「押金」「6月房租」「民宿-3晚」等
	amount: number // 应付总额（元）
	status: BillStatus
	due_date?: string
	contract_id?: number
	booking_id?: number
	created_at?: string
}

// 房租账单（后端 GET /api/my/lease-bills → lease.MyBillRow）。
// 租约按 tenant_phone 关联，后端用会话账号手机号解析；lease_bill_id 即 id。
export interface MyLeaseBill {
	id: number // lease_bill_id（支付对象）
	contract_no: string
	property: string
	room_no: string
	kind: 'deposit' | 'rent'
	kind_label: string // 押金 / 房租
	period: string
	due_date: string
	amount: number
	status: 'scheduled' | 'due' | 'paid' | 'waived' | 'cancelled' // cancelled=合同解约后被终止的期次
	overdue: boolean // 未缴且已过应付日
	paid_at: string
}

// 多间账单中的单间
export interface BillRoomLine {
	title: string
	amount: number
	day_price?: number
	start_date?: string
	end_date?: string
}

// 账单详情（兼容单间 / 多间合并 / 合同账单）
export interface BillDetail extends BillListItem {
	original_amount?: number // 折前
	payable_amount: number // 折后应付
	// 单间预订
	room_title?: string
	start_date?: string
	end_date?: string
	// 多间合并
	lines?: BillRoomLine[]
	// 用户信息（预填支付）
	username?: string
	phone?: string
	// 可用优惠券
	coupons?: CouponOption[]
}

export interface CouponOption {
	id: number
	amount: number // 抵扣金额（元）
	use_end_time?: string
}

// 支付方式：后端 method（jsapi=小程序，linkpay=H5/二维码）
export type PayMethod = 'jsapi' | 'linkpay'

// 发起支付请求（POST /api/pay）。支付对象为预订(reservation)或长租账单(lease_bill)。
export interface CreatePaymentReq {
	source_type: 'reservation' | 'lease_bill'
	reservation_no?: string
	lease_bill_id?: number
	method: PayMethod
	openid?: string // jsapi 必需
	payer_name?: string
	payer_phone?: string
}

// 微信 JSAPI 支付参数（uni.requestPayment 入参，来自渠道 payinfo，字段名以渠道为准）
export type WechatJsapiParams = Record<string, string>

// 支付响应（后端 pay_.payment）
export interface CreatePaymentResp {
	payment_id: string // uuid
	order_sn: string // 我方订单号，用于轮询状态
	method: PayMethod
	amount: number
	pay_url?: string // linkpay：渠道支付/二维码地址
	qr_url?: string // linkpay：后端已把 pay_url 渲染成二维码 PNG（直接 <image> 展示）
	jsapi_payinfo?: WechatJsapiParams // jsapi：传给 uni.requestPayment
}

// 支付状态（轮询 GET /api/pay/{order_sn}/status）
export interface PaymentStatusResp {
	order_sn: string
	status: 'created' | 'pending' | 'succeeded' | 'failed' | 'expired'
	amount: number
	paid_at?: string
}

// 合同（只读）
export type ContractStatus = 'draft' | 'active' | 'closed'

export interface ContractListItem {
	id: number
	contract_no: string
	room_title: string
	status: ContractStatus
	start_date: string
	end_date: string
	rent: number
}

export interface ContractDetail extends ContractListItem {
	landlord_name?: string
	tenant_name?: string
	due_day?: number // 每月账单日
	deposit?: number
	bills?: BillListItem[]
}
