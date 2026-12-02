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
	// 该订单在上游 PMS（路客云）的同步状态。仅员工详情下发；房间未映射到路客云时没有。
	pms?: PmsSync
}

// ── 路客云（PMS）订单同步（后端 pms_.order_sync，ruyuancloud internal/pms）──
// 已确认的小程序订单由后端后台任务推给路客云，取消时在路客云撤单。小程序只读状态，
// 外加「重试」这一个人工出口。
export type PmsSyncState =
	| 'pending' // 待同步（排队 / 被拒后退避重试中）
	| 'pushing' // 正在推送
	| 'synced' // 路客云已建单
	| 'unknown' // 结果不明：路客云可能已建单，须人工核对，**不可盲目重试**
	| 'failed' // 路客云多次拒绝，已停止自动重试
	| 'cancel_pending' // 预订已取消，待在路客云撤单
	| 'cancelled' // 已撤单 / 无需同步
	| 'cancel_failed' // 撤单多次失败

export interface PmsSync {
	state: PmsSyncState
	pms_order_id?: string // 路客云订单号（已建单后才有）
	last_error?: string
	attempts: number
	updated_at?: string
}

export const PMS_SYNC_LABEL: Record<PmsSyncState, string> = {
	pending: '待同步',
	pushing: '同步中',
	synced: '已同步',
	unknown: '待人工核对',
	failed: '同步失败',
	cancel_pending: '待撤单',
	cancelled: '已撤单',
	cancel_failed: '撤单失败',
}

// 需要人处理的三个状态（详情页露出「重试」）。
export function pmsSyncNeedsHuman(s?: PmsSyncState): boolean {
	return s === 'unknown' || s === 'failed' || s === 'cancel_failed'
}

export function pmsSyncType(s: PmsSyncState): 'primary' | 'success' | 'warning' | 'danger' | 'default' {
	if (s === 'synced') return 'success'
	if (pmsSyncNeedsHuman(s)) return 'danger'
	if (s === 'cancelled') return 'default'
	return 'warning'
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
	// ── 以下由真实后端下发（book_ 三源可订），mock 不填 ──
	// reason：不可订的**原因**，见 UNAVAIL_LABEL。booked=true 时才有意义。
	// 「已订」和「维修中/未上架/无报价」在客人眼里完全不同，一律显示「已订」是在骗人。
	reason?: string
	min_stay?: number // 以本晚为入住日时的最少连住晚数（>1 才下发）
	// 酒店房型日历：当晚余房数 / 该房型总房数（房间粒度日历不下发）。
	free?: number
	total?: number
}

// 后端 book_ 的不可订原因 → 客人看得懂的中文。
export const UNAVAIL_LABEL: Record<string, string> = {
	booked: '已订',
	leased: '已租',
	blocked: '不可订',
	maintenance: '维修中',
	renovation: '装修中',
	owner_use: '自用',
	disabled: '停用',
	delisted: '未上架',
	property_delisted: '未上架',
	archived: '不可订',
	closed: '不可订',
	unpriced: '无报价',
	// 该房源的房态/价格来自路客云（PMS），此刻联系不上它 —— 不是「已订」，稍后可能就能订。
	pms_unavailable: '暂不可订',
}
export function unavailLabel(reason?: string): string {
	return (reason && UNAVAIL_LABEL[reason]) || '已订'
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
	reason?: string // 不可订原因（见 UNAVAIL_LABEL），可订时为空
	min_stay?: number // 以本晚入住时的最少连住晚数（>1 才下发）
}

// 房型逐晚可订（GET /api/book/room-type-availability?room_type=&from=&to= → TypeNight[]）。
// 酒店是房型粒度：客人选房型，服务端派房，所以日历给的是余房数而非单间的可订/已订。
export interface TypeNight {
	date: string
	free: number // 当晚余房数
	total: number // 该房型房间总数
	price: number // 当晚最低价（0 = 未定价，不可订）
}

// 下单前报价（GET /api/book/quote?room=|room_type=&check_in=&check_out= → Quote）。
// 与 Hold 走的是同一个 QuoteStay：**报的价就是会写进订单的价**，且报价接受的住期
// Hold 一定也接受。客户端不再自己累加逐晚价（更不做后端不存在的连住折扣）。
export interface Quote {
	room_id: number // 房型报价时=服务端会派给你的那一间
	check_in: string
	check_out: string
	nights: number
	total: number
	avg_night: number
}

// 占位下单（POST /api/book/hold）——生成 held 预订，返回可支付的 reservation_no + amount。
// customer_id 由后端从会话推导（不传）。guest_name/phone 为入住联系人（可非账号本人）。
// room 与 room_type 二选一：酒店传 room_type，**派房必须在服务端**，否则客户端可以
// 报一个和它展示的房型/价格都不同的房间号。
export interface HoldReq {
	room?: number // room_id（民宿/出租单间）
	room_type?: number // room_type_id（酒店；服务端派房）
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
