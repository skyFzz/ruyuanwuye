// 合并后的预订域类型：员工「查看订单」(ReservationRow/Detail) + 客户「自助预订」(book_/mock)。
// 员工侧对齐 ruyuancloud book_（v1.6.0）；客户侧复刻旧 applet.Homestay/bookInfoNew、addBook、mergeBook。

// ────────────────────────────────────────────────────────────────────────────
// 员工端：订单查看（reservations）
// ────────────────────────────────────────────────────────────────────────────

export type ReservationStatus =
	| 'held'
	| 'confirmed'
	| 'checked_in'
	| 'checked_out'
	| 'cancelled'
	| 'no_show'

export type PayMethod = 'wechat' | 'alipay' | 'bank' | 'cash' | 'other' | ''

export interface ReservationRow {
	reservation_no: string
	room_no: string
	property: string
	guest_name: string
	guest_phone: string
	stay: string
	status: ReservationStatus
	amount: number
	source: string
	channel: string
}

export interface ReservationDetail extends ReservationRow {
	entity_id: number
	project_id: number
	check_in: string
	check_out: string
	channel_order_no: string
	created_at: string
	paid_amount: number | null
	pay_method: PayMethod
	invoice_party: string
	invoice_amount: number | null
	note: string
}

// ── 入住人（实名登记，后端 v1.71 book_.reservation_occupant）──
// 合规：入住前须至少一位入住人身份证经前台核验（verified=true）。客户可在小程序预登记
// （source=self, verified=false），前台在办理入住时用 OCR/手动核验实体证件（verified=true）。
export type OccupantSource = 'self' | 'ocr' | 'manual'
export type IDType = 'mainland' | 'hk_macau' | 'passport'

export interface Occupant {
	id: number
	real_name: string
	id_no: string // 列表接口已脱敏，如 342225********0054
	id_type: IDType
	phone: string
	verified: boolean
	source: OccupantSource
	registered_at: string
}
export const ID_TYPE_OPTIONS: { value: IDType; label: string }[] = [
	{ value: 'mainland', label: '身份证' },
	{ value: 'hk_macau', label: '港澳' },
	{ value: 'passport', label: '护照' },
]

// 客户预登记：POST /api/my/reservations/{no}/occupants
// phone 必填：后端 iam.ValidateIdentity 强制手机号（手机号必填），故 FE 一并要求。
export interface AddOccupantReq {
	real_name: string
	id_no: string
	id_type: IDType
	phone: string
}
// 前台核验：POST /api/reservations/{no}/occupants —— OCR（传 image_url，姓名/证号以识别为准）
// 或手动（前台照证件录入）。二者 verified=true。手机号后端必填。
export interface VerifyOccupantReq {
	image_url?: string // OCR 路径（姓名/证号由后端识别）
	real_name?: string // 手动路径
	id_no?: string
	id_type?: IDType
	phone: string // 后端 ValidateIdentity 强制
}

export const RES_STATUS_LABEL: Record<ReservationStatus, string> = {
	held: '已锁定',
	confirmed: '已确认',
	checked_in: '已入住',
	checked_out: '已退房',
	cancelled: '已取消',
	no_show: '未到店',
}

export function resStatusType(s: ReservationStatus): 'success' | 'warning' | 'danger' | 'primary' | 'default' {
	switch (s) {
		case 'confirmed':
		case 'checked_in':
			return 'success'
		case 'held':
			return 'warning'
		case 'cancelled':
		case 'no_show':
			return 'danger'
		case 'checked_out':
			return 'default'
		default:
			return 'primary'
	}
}

export const PAY_METHODS: { value: PayMethod; label: string }[] = [
	{ value: '', label: '未收款' },
	{ value: 'wechat', label: '微信' },
	{ value: 'alipay', label: '支付宝' },
	{ value: 'cash', label: '现金' },
	{ value: 'bank', label: '银行' },
	{ value: 'other', label: '其他' },
]

// ────────────────────────────────────────────────────────────────────────────
// 客户端：自助预订（可订日历 / hold / 合并 / 中介 / 我的订单）
// 后端建议契约：GET /api/rooms/{id}/availability?month= 合成 book_.reservation 占用 + rate_.price_calendar 逐日价。
// ────────────────────────────────────────────────────────────────────────────

// 单日可订信息（datedata + bookdata 合成）
export interface DayAvailability {
	date: string // 'YYYY-MM-DD'
	price: number // 当日价（元）
	booked: boolean // 是否已被占用（旧 bookdata）
}

// 折扣阶梯（旧 discount.day/week/month，multiplier 乘数）
export interface DiscountTier {
	min_nights: number // 满 N 晚
	multiplier: number // 乘数，如 0.9 = 9 折
}

export interface DiscountPolicy {
	day: DiscountTier // 默认（1 晚起）
	week: DiscountTier // 周租
	month: DiscountTier // 月租
}

// 可订日历响应（按月）
export interface AvailabilityResp {
	room_id: number
	title: string
	company?: number // 旧 company 枚举：2=宛平 3=国和 6=运营民宿 7=外滩
	base_day_price: number
	month: string // 'YYYY-MM'
	days: DayAvailability[]
	discount: DiscountPolicy
}

// 单间下单请求（POST /api/bookings）—— 仅 mock 用；真实后端用 HoldReq（见下）。
export interface CreateBookingReq {
	room_id: number
	start_date: string // 入住日
	nights: number // 晚数（旧 days）
	day_price: number // 当时展示的日均价（后端会复核）
	total_amount: number // 折后总价（旧 allprice，后端复核）
}

// ── 真实后端预订（book_）契约 ──
// 单晚可订（GET /api/book/availability?room=&from=&to= → AvailNight[]）
export interface AvailNight {
	date: string // 'YYYY-MM-DD'
	price: number // 当晚价（元）
	available: boolean // 是否可订（未被占用）
}

// 占位下单（POST /api/book/hold）——生成 held 预订，返回可支付的 reservation_no + amount。
// customer_id 由后端从会话推导（不传）。guest_name/phone 为入住联系人（可非账号本人）。
export interface HoldReq {
	room: number // room_id
	entity_id?: number // 可空，后端有默认
	project_id?: number
	guest_name: string
	guest_phone: string
	check_in: string // 'YYYY-MM-DD'
	check_out: string // 退房日（不含）
	channel?: string // 'wechat_mini' | 'ios' ...
}

// 预订（hold/confirm 返回）
export interface Reservation {
	reservation_no: string
	status: ReservationStatus
	amount: number // 报价总额（逐晚价之和，后端权威）
	hold_expires_at?: string // 占位到期（RFC3339），逾期自动释放
}

// 多间合并下单中的单间（旧 globalData.merge 元素）
export interface MergeBookingItem {
	room_id: number
	title: string
	start_date: string
	nights: number
	day_price: number
	total_amount: number
	company?: number
}

export interface MergeBookingReq {
	items: MergeBookingItem[]
}

// 中介费下单（旧 agency_add）
export interface AgencyBookingReq {
	room_id?: number
	payee_name?: string
	amount: number
	note?: string
}

// 下单返回 —— 生成账单，跳收银台
export interface BookingCreatedResp {
	booking_id: number
	bill_id: number // 进入支付的账单 id
}

// 我的订单项
export interface BookingListItem {
	id: number
	room_title: string
	cover?: string
	start_date: string
	end_date: string
	nights: number
	total_amount: number
	status: BookingStatus
	bill_id?: number
	created_at: string
}

export type BookingStatus =
	| 'pending_pay' // 待支付
	| 'paid' // 已支付
	| 'checked_in' // 已入住
	| 'completed' // 已完成
	| 'cancelled' // 已取消
	| 'refunding' // 退款中
	| 'refunded' // 已退款
