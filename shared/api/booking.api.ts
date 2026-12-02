import { http } from './client'
import { EP } from './endpoints'
import { mockBooking } from '../mock/handlers'
import { monthDates, shiftMonth } from '../utils/date'
import type {
	AgencyBookingReq,
	AvailabilityResp,
	AvailNight,
	BookingCreatedResp,
	CreateBookingReq,
	DayAvailability,
	DiscountPolicy,
	HoldReq,
	MergeBookingReq,
	Quote,
	Reservation,
	ReservationDetail,
	ReservationRow,
	TypeNight,
	Occupant,
	AddOccupantReq,
	VerifyOccupantReq,
	PmsSyncState,
} from '../types/booking'

// 客户自助预订域（book_）：两步 hold → 支付（渠道回调自动 held→confirmed）。
//   GET  /api/book/availability?room=&from=&to=            → AvailNight[]（单间）
//   GET  /api/book/room-type-availability?room_type=&…     → TypeNight[]（酒店，余房数）
//   GET  /api/book/quote?room=|room_type=&check_in=&…      → Quote（与 hold 同源的报价）
//   POST /api/book/hold  {room|room_type,guest_name,guest_phone,check_in,check_out,channel}
//                                                          → Reservation(held)
//   POST /api/book/confirm {reservation_no}      → Reservation(confirmed)  ← 仅"到店/线下先确认"路径；
//                                                  在线支付路径由支付回调确认，前端不调此。

// 后端没有「连住折扣」这回事：逐晚价就是 rate_ 价格日历，报价 = 逐晚累加。
// 日历组件的类型要求一个 DiscountPolicy，这里给一个全 1 的恒等阶梯 —— 前端**不许**
// 自己造折扣，否则页面挂出的总价会低于 hold 真正写进订单的金额。
const NO_DISCOUNT: DiscountPolicy = {
	day: { min_nights: 1, multiplier: 1 },
	week: { min_nights: 7, multiplier: 1 },
	month: { min_nights: 30, multiplier: 1 },
}

// 一个自然月的 [from, to)：to = 下月 1 号（右开）。日历网格要整月，缺头几天会让
// 首行留白算错（leading 按 1 号的星期数算）。
function monthWindow(month: string): { from: string; to: string } {
	return { from: monthDates(month)[0], to: shiftMonth(month, 1) + '-01' }
}

export const bookingApi = {
	// 逐晚可订（真实）。mock 模式仍走 mockRooms.availability（按月，见 room.api）。
	availabilityRange: (room: number, from: string, to: string) =>
		http.get<AvailNight[]>(EP.bookAvailability, { room, from, to }),

	// 单间按月可订 → 日历组件要的 AvailabilityResp。公开端点（未登录也能选日期）。
	monthAvailability: async (room: number, month: string): Promise<AvailabilityResp> => {
		const { from, to } = monthWindow(month)
		const nights = (await http.get<AvailNight[]>(EP.bookAvailability, { room, from, to }, false)) || []
		const days: DayAvailability[] = nights.map((n) => ({
			date: n.date,
			price: n.price,
			booked: !n.available,
			reason: n.reason,
			min_stay: n.min_stay,
		}))
		return {
			room_id: room,
			title: '',
			base_day_price: firstSellablePrice(days),
			month,
			days,
			discount: NO_DISCOUNT,
		}
	},

	// 酒店房型按月可订：余房数 → booked（余 0 或未定价 = 不可订）。同一结构喂同一个日历组件。
	monthTypeAvailability: async (roomType: number, month: string): Promise<AvailabilityResp> => {
		const { from, to } = monthWindow(month)
		const nights =
			(await http.get<TypeNight[]>(EP.bookTypeAvailability, { room_type: roomType, from, to }, false)) || []
		const days: DayAvailability[] = nights.map((n) => ({
			date: n.date,
			price: n.price,
			booked: n.free <= 0 || n.price <= 0,
			reason: n.price <= 0 ? 'unpriced' : n.free <= 0 ? 'booked' : undefined,
			free: n.free,
			total: n.total,
		}))
		return {
			room_id: 0, // 房型粒度：房间由服务端在 hold 时派
			title: '',
			base_day_price: firstSellablePrice(days),
			month,
			days,
			discount: NO_DISCOUNT,
		}
	},

	// 下单前报价（公开）。room 与 roomType 二选一；报的价就是 hold 会写的价。
	// 后端拒单时抛的是中文原因（已被预订 / 未定价 / 最少连住 N 晚），页面直接展示，
	// 不要用自己算的结果去盖掉它。
	quote: (spec: { room?: number; roomType?: number; checkIn: string; checkOut: string }) =>
		http.get<Quote>(
			EP.bookQuote,
			{
				...(spec.roomType ? { room_type: spec.roomType } : { room: spec.room }),
				check_in: spec.checkIn,
				check_out: spec.checkOut,
			},
			false,
		),

	// 占位下单（真实）→ reservation_no + amount（用于支付）
	hold: (req: HoldReq) => http.post<Reservation>(EP.bookHold, req as any),

	// 线下/到店确认（真实，非在线支付路径）
	confirm: (reservationNo: string) =>
		http.post<Reservation>(EP.bookConfirm, { reservation_no: reservationNo }),

	// 取消（真实）
	cancel: (reservationNo: string) =>
		http.post<Reservation>(EP.bookCancel, { reservation_no: reservationNo }),

	// ── 以下为 mock 专用（真实后端无 /api/bookings|/merge|/agency）──
	create: (req: CreateBookingReq): Promise<BookingCreatedResp> => mockBooking.create(req),
	merge: (req: MergeBookingReq): Promise<BookingCreatedResp> => mockBooking.merge(req),
	agency: (req: AgencyBookingReq): Promise<BookingCreatedResp> => mockBooking.agency(req),

	// 取消：真实后端只有「按单号取消」（POST /api/book/cancel）。旧的
	// /api/bookings/{id}/refund 从来不存在于 ruyuancloud，只有 mock 有。
	refund: (id: number) => mockBooking.refund(id),
}

// 展示用的「起价」：跳过不可订/未定价的晚，取第一个真能卖的价。
// 直接取 days[0].price 会在月初已被订/未定价时显示 ¥0。
function firstSellablePrice(days: DayAvailability[]): number {
	for (const d of days) if (!d.booked && d.price > 0) return d.price
	return 0
}

// 员工订单查看（staff view）—— 短租订单员工端仅「查看」。下单由客户在客户端自助完成（hold→confirm），
// 从而在下单时即绑定客户身份；后端已移除员工代客下单接口 POST /api/reservations。
// 恒真实（员工端不走 mock），与客户 myReservationApi（我的订单）区分开。
export const reservationApi = {
	list: async () => (await http.get<ReservationRow[]>(EP.reservations)) ?? [],
	detail: (no: string) => http.get<ReservationDetail>(EP.reservation(no)),
	// 入住人（前台）：列表 + 核验（OCR/手动，verified=true）
	occupants: async (no: string) => (await http.get<Occupant[]>(EP.staffOccupants(no))) ?? [],
	verifyOccupant: (no: string, body: VerifyOccupantReq) =>
		http.post<Occupant>(EP.staffOccupants(no), body as any),
	// 办理入住 / 退房。check-in 受后端 gate：无已核验入住人则 409（ErrNoVerifiedOccupant）。
	checkIn: (reservationNo: string) =>
		http.post<Reservation>(EP.bookCheckIn, { reservation_no: reservationNo }),
	checkOut: (reservationNo: string) =>
		http.post<Reservation>(EP.bookCheckOut, { reservation_no: reservationNo }),
	// 路客云同步重试（需 booking.manage）：failed/unknown → 重新推单，cancel_failed → 重新撤单。
	// 返回重试后的状态（pending / cancel_pending），后台任务下一轮（≈15 秒内）执行。
	pmsRetry: (reservationNo: string) =>
		http.post<{ state: PmsSyncState }>(EP.pmsOrderRetry(reservationNo)),
}

// 客户本人预订（GET /api/my/reservations[/{no}]，按会话客户身份鉴权，v1.70）。
// 与员工端同结构（ResRow/ResDetail），复用类型。WeChat 客户无登录手机号也可用（按 customer_id）。
export const myReservationApi = {
	list: async () => (await http.get<ReservationRow[]>(EP.myReservations)) ?? [],
	detail: (no: string) => http.get<ReservationDetail>(EP.myReservation(no)),
	// 入住人（客户预登记，source=self, verified=false）：列表 + 新增
	occupants: async (no: string) => (await http.get<Occupant[]>(EP.myOccupants(no))) ?? [],
	addOccupant: (no: string, body: AddOccupantReq) =>
		http.post<Occupant>(EP.myOccupants(no), body as any),
}
