// Mock 处理器 —— 各域返回 fixture，签名与对应 api 模块一致。
// 网络延迟模拟让 loading 态可见；状态变更（收藏/支付/实名）写回内存 fixture。

import * as db from './db'
import { ym, monthDates, addDays } from '../utils/date'
import type {
	AvailabilityResp,
	BookingCreatedResp,
	BookingListItem,
	CreateBookingReq,
	MergeBookingReq,
	AgencyBookingReq,
	DayAvailability,
} from '../types/booking'
import type { RoomDetail, RoomListItem, RoomQuery, RoomListResp } from '../types/room'
import type { BillDetail, CreatePaymentReq, CreatePaymentResp } from '../types/bill'
import type { IdentitySubmitReq } from '../types/customer'
import type { ChatMessage, SendMessageReq, StartConversationReq, StartSupportReq, SupportResult, PollResult } from '../types/message'
import type { Me, LoginResp } from '../types/auth'

export function delay<T>(data: T, ms = 360): Promise<T> {
	return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}

let _idSeq = 90000
const nextId = () => ++_idSeq

// ── 认证 ──
export const mockAuth = {
	wechatLogin: (): Promise<LoginResp> =>
		delay({ token: 'mock-token-' + nextId(), real_name: '微信用户', is_employee: false, is_new: false }),
	phoneLogin: (): Promise<LoginResp> =>
		delay({ token: 'mock-token-' + nextId(), real_name: '张三', is_employee: false }),
	logout: () => delay({ message: '已登出' }),
	me: (): Promise<Me> =>
		delay({
			account_id: 1001,
			real_name: '张三',
			is_employee: false,
			permissions: [],
			avatar: 'https://picsum.photos/seed/me/100/100',
			phone: '13800138000',
			is_authed: db.identity.is_authed,
		}),
}

// ── 首页 / 房源 ──
export const mockRooms = {
	banner: () => delay(db.banners),
	categories: () => delay(db.categories),
	areas: () => delay(db.areas),
	metros: () => delay(db.metros),

	list: (q: RoomQuery = {}): Promise<RoomListResp> => {
		let list = db.rooms.slice()

		// 住宿类型
		if (q.homestay) list = list.filter((r) => r.is_homestay)
		if (q.mode === 'long') list = list.filter((r) => !!r.pricing.month_price && !r.is_homestay)
		if (q.mode === 'daily' || q.mode === 'short') list = list.filter((r) => r.is_homestay)
		if (q.mode === 'sale') list = list.filter((r) => !!r.pricing.sale_price)

		// 关键词（标题/商圈/地铁）
		if (q.keyword) {
			const kw = q.keyword
			list = list.filter((r) => r.title.includes(kw) || r.area_name.includes(kw) || (r.metro || '').includes(kw))
		}

		// 位置
		if (q.district_id) list = list.filter((r) => r.district_id === q.district_id)
		if (q.subdistrict_id) list = list.filter((r) => r.subdistrict_id === q.subdistrict_id)
		if (q.metro_id) list = list.filter((r) => r.metro?.includes(String(q.metro_id) + '号线'))
		if (q.near_metro) list = list.filter((r) => (r.metro_minutes ?? 99) <= 10)

		// 价格区间（按 mode 选对应价格字段）
		if (q.price_min != null || q.price_max != null) {
			list = list.filter((r) => {
				const p = priceForMode(r, q.mode)
				if (p == null) return false
				if (q.price_min != null && p < q.price_min) return false
				if (q.price_max != null && p > q.price_max) return false
				return true
			})
		}

		// 户型（3 表示 3 室及以上）
		if (q.bedrooms) {
			list = list.filter((r) => (q.bedrooms === 3 ? (r.bedrooms ?? 0) >= 3 : r.bedrooms === q.bedrooms))
		}

		// 入住人数（民宿）
		if (q.guests) list = list.filter((r) => (r.capacity ?? 0) >= q.guests!)

		// 设施（需全部包含）
		if (q.amenities && q.amenities.length) {
			list = list.filter((r) => q.amenities!.every((a) => (r.amenities || []).includes(a)))
		}

		// 品质
		if (q.min_rating) list = list.filter((r) => (r.rating ?? 0) >= q.min_rating!)
		if (q.instant_book) list = list.filter((r) => r.instant_book)

		// 排序
		const sorted = sortRooms(list, q.sort, q.mode)
		return delay({ list: sorted, total: sorted.length })
	},

	detail: (id: number): Promise<RoomDetail> => {
		const base = db.rooms.find((r) => r.id === id) || db.rooms[0]
		const d = db.buildRoomDetail(base)
		d.is_favorited = db.favoriteIds.has(id)
		return delay(d)
	},

	// 可订日历：复刻 bookInfoNew —— 生成该月逐日价 + 随机已订日。
	availability: (id: number, month?: string): Promise<AvailabilityResp> => {
		const base = db.rooms.find((r) => r.id === id) || db.rooms[0]
		const m = month || ym(new Date())
		const basePrice = base.pricing.day_price || 500
		const days: DayAvailability[] = monthDates(m).map((date, i) => {
			const dow = new Date(date).getDay()
			const weekend = dow === 5 || dow === 6 // 周五周六加价
			const price = weekend ? Math.round(basePrice * 1.2) : basePrice
			// 模拟若干已订日：每月 8/9/15/22/23 号
			const dayNum = Number(date.slice(-2))
			const booked = [8, 9, 15, 22, 23].includes(dayNum)
			return { date, price, booked }
		})
		return delay({
			room_id: id,
			title: base.title,
			company: 6,
			base_day_price: basePrice,
			month: m,
			days,
			discount: {
				day: { min_nights: 1, multiplier: 1.0 },
				week: { min_nights: 7, multiplier: 0.95 },
				month: { min_nights: 30, multiplier: 0.9 },
			},
		})
	},
}

// 按住宿类型取用于筛选/排序的价格（民宿/短租=日价，长租=月租，出售=售价，不限=日价优先）
function priceForMode(r: RoomListItem, mode?: RoomQuery['mode']): number | null {
	switch (mode) {
		case 'daily':
		case 'short':
			return r.pricing.day_price ?? null
		case 'long':
			return r.pricing.month_price ?? null
		case 'sale':
			return r.pricing.sale_price ?? null
		default:
			return r.pricing.day_price ?? r.pricing.month_price ?? r.pricing.sale_price ?? null
	}
}

function sortRooms(list: RoomListItem[], sort: RoomQuery['sort'], mode?: RoomQuery['mode']): RoomListItem[] {
	const out = list.slice()
	switch (sort) {
		case 'price_asc':
			return out.sort((a, b) => (priceForMode(a, mode) ?? Infinity) - (priceForMode(b, mode) ?? Infinity))
		case 'price_desc':
			return out.sort((a, b) => (priceForMode(b, mode) ?? -1) - (priceForMode(a, mode) ?? -1))
		case 'rating':
			return out.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
		case 'latest':
			return out.sort((a, b) => b.id - a.id)
		case 'recommended':
		default:
			// 推荐：评分 × 热度的简单加权
			return out.sort(
				(a, b) =>
					(b.rating ?? 0) * 100 + (b.view_num ?? 0) / 50 - ((a.rating ?? 0) * 100 + (a.view_num ?? 0) / 50)
			)
	}
}

// ── 收藏 ──
export const mockFavorites = {
	list: (): Promise<RoomListItem[]> =>
		delay(db.rooms.filter((r) => db.favoriteIds.has(r.id))),
	add: (roomId: number) => {
		db.favoriteIds.add(roomId)
		return delay({ favorited: true })
	},
	remove: (roomId: number) => {
		db.favoriteIds.delete(roomId)
		return delay({ favorited: false })
	},
}

// ── 预订 / 订单 ──
export const mockBooking = {
	create: (req: CreateBookingReq): Promise<BookingCreatedResp> => {
		const bookingId = nextId()
		const billId = nextId()
		const base = db.rooms.find((r) => r.id === req.room_id)
		db.bookings.unshift({
			id: bookingId, room_title: base?.title || '民宿预订', cover: base?.cover,
			start_date: req.start_date, end_date: addDays(req.start_date, req.nights),
			nights: req.nights, total_amount: req.total_amount, status: 'pending_pay',
			bill_id: billId, created_at: '刚刚',
		})
		db.bills.unshift({ id: billId, desc: `${base?.title || '民宿'}·${req.nights}晚`, amount: req.total_amount, status: 'pending', booking_id: bookingId, created_at: '刚刚' })
		return delay({ booking_id: bookingId, bill_id: billId })
	},
	merge: (req: MergeBookingReq): Promise<BookingCreatedResp> => {
		const bookingId = nextId()
		const billId = nextId()
		const total = req.items.reduce((s, it) => s + it.total_amount, 0)
		db.bills.unshift({ id: billId, desc: `多间预订·${req.items.length}间`, amount: total, status: 'pending', booking_id: bookingId, created_at: '刚刚' })
		return delay({ booking_id: bookingId, bill_id: billId })
	},
	agency: (req: AgencyBookingReq): Promise<BookingCreatedResp> => {
		const bookingId = nextId()
		const billId = nextId()
		db.bills.unshift({ id: billId, desc: `中介费${req.payee_name ? '·' + req.payee_name : ''}`, amount: req.amount, status: 'pending', booking_id: bookingId, created_at: '刚刚' })
		return delay({ booking_id: bookingId, bill_id: billId })
	},
	list: (): Promise<BookingListItem[]> => delay(db.bookings.slice()),
	refund: (id: number) => {
		const b = db.bookings.find((x) => x.id === id)
		if (b) b.status = 'refunding'
		return delay({ status: 'refunding' })
	},
}

// ── 支付（离线 mock；契约与后端 pay_ 一致，但不产生真实二维码） ──
// mock 里把「下单」记录在内存，jsapi 立即成功、linkpay 由 status 轮询在 2 次后置成功，
// 模拟渠道异步到账；不再返回假图片二维码（真实二维码由渠道 pay_url 提供）。
const mockPayments: Record<string, { status: string; amount: number; polls: number; billId?: number; resNo?: string }> = {}

export const mockPayment = {
	// 关键：create 不再预先核销。核销只在用户「模拟已支付」后由 settle() 触发，
	// 或 linkpay 轮询到账时触发——避免用户取消却已被标记已付。
	create: (req: CreatePaymentReq): Promise<CreatePaymentResp> => {
		const orderSN = 'MOCK' + nextId()
		const billId = req.lease_bill_id
		const bill = billId ? db.bills.find((b) => b.id === billId) : undefined
		const amount = bill?.amount ?? 0
		mockPayments[orderSN] = { status: 'pending', amount, polls: 0, billId, resNo: req.reservation_no }
		if (req.method === 'jsapi') {
			return delay({
				payment_id: 'mock-' + orderSN, order_sn: orderSN, method: 'jsapi', amount,
				jsapi_payinfo: { timeStamp: '1718900000', nonceStr: 'n' + orderSN, package: 'prepay_id=mock', signType: 'RSA', paySign: 'MOCK' },
			})
		}
		return delay({
			payment_id: 'mock-' + orderSN, order_sn: orderSN, method: 'linkpay', amount,
			pay_url: 'https://mock.pay.local/' + orderSN, // 真机上无二维码——仅离线联调占位
		})
	},
	// 用户在「模拟支付」弹窗点确认后调用 → 核销账单（模拟真实到账）。
	settle: (orderSN: string) => {
		const p = mockPayments[orderSN]
		if (p) {
			p.status = 'succeeded'
			settleMock(p.billId, p.resNo)
		}
		return delay({ ok: true }, 100)
	},
	// 轮询：linkpay 第 2 次轮询后置成功并核销（模拟渠道回调）。
	status: (orderSN: string) => {
		const p = mockPayments[orderSN]
		if (!p) return delay({ order_sn: orderSN, status: 'expired' as const, amount: 0 })
		if (p.status === 'pending' && ++p.polls >= 2) {
			p.status = 'succeeded'
			settleMock(p.billId, p.resNo)
		}
		return delay({ order_sn: orderSN, status: p.status as any, amount: p.amount })
	},
}

function settleMock(billId?: number, _reservationNo?: string) {
	if (!billId) return
	const bill = db.bills.find((b) => b.id === billId)
	if (bill) {
		bill.status = 'paid'
		const bk = db.bookings.find((x) => x.bill_id === billId)
		if (bk) bk.status = 'paid'
	}
}

// ── 账单 / 合同 ──
export const mockBills = {
	list: () => delay(db.bills.slice()),
	detail: (id: number): Promise<BillDetail> => {
		const b = db.bills.find((x) => x.id === id) || db.bills[0]
		return delay(db.buildBillDetail(b))
	},
	contracts: () => delay(db.contracts.slice()),
	contractDetail: (id: number) => {
		const c = db.contracts.find((x) => x.id === id) || db.contracts[0]
		return delay(db.buildContractDetail(c))
	},
}

// ── 实名 ──
export const mockIdentity = {
	get: () => delay(db.identity),
	submit: (req: IdentitySubmitReq) => {
		db.identity.is_authed = true
		db.identity.name = req.name
		db.identity.phone = req.phone
		return delay({ is_authed: true })
	},
}

// ── 积分 / 优惠券 / 红包 ──
export const mockCustomer = {
	points: () => delay(db.points),
	exchange: (itemId: number) => delay({ message: '兑换成功' }),
	coupons: () => delay(db.coupons.slice()),
	claim: (id: number) => {
		const c = db.coupons.find((x) => x.id === id)
		if (c) c.status = 'available'
		return delay({ claimed: true })
	},
	redpacket: () => delay(db.redpacket),
}

// ── 消息 ──
// 管家自动回复语料（按客户消息内容粗略匹配，让 mock 会话是「双向」的）
function autoReplyText(userText: string): string {
	if (/价|多少钱|费用|贵/.test(userText)) return '您好，具体价格以房源详情页为准，连住越久越优惠哦～'
	if (/看房|预约|时间|几点/.test(userText)) return '可以的，您方便哪天过来看房？我帮您安排。'
	if (/地址|在哪|位置|怎么走/.test(userText)) return '房源就在地铁口附近，定好后我把详细地址发您。'
	if (/退|取消|改期/.test(userText)) return '好的，退改按平台规则处理，我这边帮您跟进～'
	if (/好的|谢谢|收到|嗯/.test(userText)) return '不客气，随时找我～'
	return '收到！我看下马上回复您～'
}

// 待投递的管家回复队列（模拟对端）：deliverAt 前显示「正在输入」，到点落库。
interface Pending {
	text: string
	typingAt: number // 何时开始显示「正在输入」
	deliverAt: number // 何时投递
}
const pending: Record<number, Pending[]> = {}

function nowMs(): number {
	return Date.now()
}

// 把该会话所有到点的 pending 落库，返回是否有投递
function flushDue(cid: number): boolean {
	const q = pending[cid]
	if (!q || !q.length) return false
	const now = nowMs()
	let delivered = false
	while (q.length && q[0].deliverAt <= now) {
		const p = q.shift()!
		const reply: ChatMessage = {
			id: nextId(), sender_account_id: 12, sender_name: '王管家',
			kind: 'text', body: p.text, mine: false, created_at: '刚刚',
		}
		;(db.messages[cid] ||= []).push(reply)
		const c = db.conversations.find((x) => x.id === cid)
		if (c) {
			c.last_message = p.text
			c.last_at = '刚刚'
		}
		delivered = true
	}
	return delivered
}

// 是否正在「输入中」（有 pending 且已过 typingAt、未到 deliverAt）
function isTyping(cid: number): boolean {
	const q = pending[cid]
	if (!q || !q.length) return false
	const now = nowMs()
	return q.some((p) => p.typingAt <= now && p.deliverAt > now)
}

function bodyPreview(req: SendMessageReq): string {
	if (req.kind === 'image') return '[图片]'
	if (req.kind === 'room') return '[房源]'
	return req.body || ''
}

export const mockMessages = {
	conversations: () => delay(db.conversations.slice()),
	// after: 只返回 id>after 的消息（对齐后端 ?after=）
	messages: (cid: number, after = 0): Promise<ChatMessage[]> =>
		delay((db.messages[cid] || []).filter((m) => m.id > after)),

	start: (req: StartConversationReq): Promise<{ id: number }> => {
		const id = nextId()
		const first: ChatMessage[] = []
		if (req.first_message) {
			first.push({
				id: nextId(), sender_account_id: db.MOCK_SELF_ACCOUNT, sender_name: '张三',
				kind: 'text', body: req.first_message, mine: true, created_at: '刚刚',
			})
		}
		db.messages[id] = first
		db.conversations.unshift({
			id, kind: req.kind || 'support', subject: req.subject || '在线咨询', status: 'open',
			peer: '在线客服', last_message: req.first_message || '', last_at: '刚刚', unread: 0,
		})
		if (req.first_message) {
			const now = nowMs()
			;(pending[id] ||= []).push({ text: autoReplyText(req.first_message), typingAt: now + 500, deliverAt: now + 2000 })
		}
		return delay({ id })
	},

	// 联系客服冷启动（mock）：复用已有 support 会话，否则新建。对齐后端 SupportResult。
	startSupport: (req: StartSupportReq): Promise<SupportResult> => {
		const existing = db.conversations.find((c) => c.kind === 'support' && c.status === 'open')
		if (existing) {
			if (req.first_message) {
				const msg: ChatMessage = {
					id: nextId(), sender_account_id: db.MOCK_SELF_ACCOUNT, sender_name: '张三',
					kind: 'text', body: req.first_message, mine: true, created_at: '刚刚',
				}
				;(db.messages[existing.id] ||= []).push(msg)
				existing.last_message = req.first_message
				existing.last_at = '刚刚'
				const now = nowMs()
				;(pending[existing.id] ||= []).push({ text: autoReplyText(req.first_message), typingAt: now + 500, deliverAt: now + 2000 })
			}
			return delay({ id: existing.id, reused: true, project: '在线客服' })
		}
		const id = nextId()
		db.messages[id] = []
		db.conversations.unshift({
			id, kind: 'support', subject: '客服咨询', status: 'open',
			peer: '在线客服', last_message: req.first_message || '', last_at: '刚刚', unread: 0,
		})
		if (req.first_message) {
			const msg: ChatMessage = {
				id: nextId(), sender_account_id: db.MOCK_SELF_ACCOUNT, sender_name: '张三',
				kind: 'text', body: req.first_message, mine: true, created_at: '刚刚',
			}
			db.messages[id].push(msg)
			const now = nowMs()
			;(pending[id] ||= []).push({ text: autoReplyText(req.first_message), typingAt: now + 500, deliverAt: now + 2000 })
		}
		return delay({ id, reused: false, project: '在线客服' })
	},

	// 进入会话：清未读
	markRead: (cid: number) => {
		const c = db.conversations.find((x) => x.id === cid)
		if (c) c.unread = 0
		return delay({ ok: true }, 60)
	},

	// 返回新消息 id（对齐后端 POST .../messages → {id}）
	send: (req: SendMessageReq): Promise<{ id: number }> => {
		const id = nextId()
		const msg: ChatMessage = {
			id, sender_account_id: db.MOCK_SELF_ACCOUNT, sender_name: '张三',
			kind: req.kind || 'text', body: req.body,
			room_id: req.room_id, room_cover: req.room_cover,
			mine: true, created_at: '刚刚',
		}
		;(db.messages[req.conversation_id] ||= []).push(msg)
		const c = db.conversations.find((x) => x.id === req.conversation_id)
		if (c) {
			c.last_message = bodyPreview(req)
			c.last_at = '刚刚'
		}
		// 文本消息安排一条管家回复（先「正在输入」，再投递）—— 由 poll() 交付，模拟对端异步
		if (!req.kind || req.kind === 'text') {
			const now = nowMs()
			;(pending[req.conversation_id] ||= []).push({
				text: autoReplyText(req.body || ''),
				typingAt: now + 500,
				deliverAt: now + 2200,
			})
		}
		return delay({ id }, 150)
	},

	// 长轮询：内部最多等待 ~maxWait，一旦有新消息 / typing 状态变化即返回。
	// 归一化为 PollResult（含 typing）；真实后端 poll 只返回 Message[]，api 层补 typing=false。
	poll: (cid: number, afterId: number): Promise<PollResult> => {
		const maxWait = 12000 // 长轮询挂起上限
		const step = 200
		const start = nowMs()
		let lastTyping = isTyping(cid)

		return new Promise<PollResult>((resolve) => {
			const tick = () => {
				flushDue(cid)
				const all = db.messages[cid] || []
				const fresh = all.filter((m) => m.id > afterId)
				const typing = isTyping(cid)
				const cursor = all.length ? all[all.length - 1].id : afterId

				// 有新消息 / typing 变化 / 超时 → 返回
				if (fresh.length || typing !== lastTyping || nowMs() - start >= maxWait) {
					resolve({ messages: fresh, typing, cursor })
					return
				}
				lastTyping = typing
				setTimeout(tick, step)
			}
			setTimeout(tick, step)
		})
	},
}

// ── 杂项 ──
export const mockMisc = {
	feedback: () => delay({ message: '反馈已提交，感谢！' }),
	shareEvent: () => delay({ ok: true }, 80),
	subscribeGrant: () => delay({ ok: true }, 80),
}
