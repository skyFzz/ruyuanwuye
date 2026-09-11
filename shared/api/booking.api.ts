import { http } from './client'
import { EP } from './endpoints'
import { isMock } from './config'
import { mockBooking } from '../mock/handlers'
import type {
	AgencyBookingReq,
	AvailNight,
	BookingCreatedResp,
	BookingListItem,
	CreateBookingReq,
	HoldReq,
	MergeBookingReq,
	Reservation,
	ReservationDetail,
	ReservationRow,
	Occupant,
	AddOccupantReq,
	VerifyOccupantReq,
} from '../types/booking'

// 客户自助预订域（book_）：两步 hold → 支付（渠道回调自动 held→confirmed）。
//   GET  /api/book/availability?room=&from=&to=  → AvailNight[]
//   POST /api/book/hold  {room,guest_name,guest_phone,check_in,check_out,channel} → Reservation(held)
//   POST /api/book/confirm {reservation_no}      → Reservation(confirmed)  ← 仅"到店/线下先确认"路径；
//                                                  在线支付路径由支付回调确认，前端不调此。
export const bookingApi = {
	// 逐晚可订（真实）。mock 模式仍走 mockRooms.availability（按月，见 room.api）。
	availabilityRange: (room: number, from: string, to: string) =>
		http.get<AvailNight[]>(EP.bookAvailability, { room, from, to }),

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

	// 我的订单：mock 或真实（真实 = GET /api/reservations，但那是员工权限；
	// 客户自己的订单列表端点后端暂无 → 保持 mock，见 07 规格待办）。
	list: () =>
		isMock('booking') ? mockBooking.list() : http.get<BookingListItem[]>(EP.bookings),

	refund: (id: number) =>
		isMock('booking')
			? mockBooking.refund(id)
			: http.post<{ status: string }>(EP.bookingRefund(id), {}),
}

// 员工订单查看（staff view）—— 短租订单员工端仅「查看」。下单由客户在客户端自助完成（hold→confirm），
// 从而在下单时即绑定客户身份；后端已移除员工代客下单接口 POST /api/reservations。
// 恒真实（员工端不走 mock），与客户 bookingApi.list（我的订单）区分开。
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
