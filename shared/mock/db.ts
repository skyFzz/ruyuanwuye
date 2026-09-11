// Mock 数据源 —— v1.0.0 客户端后端域未建（见 04/05 TBD）。
// 这些 fixture 让全旅程在微信开发者工具里跑通，并作为给后端会话的「契约样例」。
// 后端上线后把 config.ts 对应域 USE_MOCK 置 false 即切真实接口。

import type { Banner, HomeCategory, RoomDetail, RoomListItem, AreaNode, MetroLine } from '../types/room'
import type { BillDetail, BillListItem, ContractDetail, ContractListItem } from '../types/bill'
import type { BookingListItem } from '../types/booking'
import type { Coupon, IdentityInfo, PointsInfo, RedpacketInfo } from '../types/customer'
import type { ChatMessage, Conversation } from '../types/message'

// 用占位图（dummyimage 无网络时可换本地 static）；真机演示建议替换为 static/ 下图片。
const img = (seed: string, w = 600, h = 400) =>
	`https://picsum.photos/seed/${seed}/${w}/${h}`

export const banners: Banner[] = [
	{ id: 1, image_url: img('banner-spring', 750, 320), title: '春日民宿特惠', link: 'minsu:1001' },
	{ id: 2, image_url: img('banner-longrent', 750, 320), title: '长租公寓 押一付一', link: 'page:/pages/rent/list' },
	{ id: 3, image_url: img('banner-bund', 750, 320), title: '外滩精品酒店', link: 'hotel:2001' },
]

export const categories: HomeCategory[] = [
	{ key: 'homestay', name: '酒店民宿', icon: 'hotel', target: '/pages/room/homestay_list' },
	{ key: 'long', name: '长租公寓', icon: 'apartment', target: '/pages/room/list?mode=long' },
	{ key: 'short', name: '短租', icon: 'bed', target: '/pages/room/list?mode=short' },
	{ key: 'sale', name: '房屋出售', icon: 'tag', target: '/pages/room/list?mode=sale' },
	{ key: 'store', name: '在线门店', icon: 'store', target: '/pages/room/store_online' },
	{ key: 'metro', name: '地铁找房', icon: 'metro', target: '/pages/room/list' },
]

// 区县 + 街道 树 —— 对齐后端 ref_.admin_area（0023 seed）：区县为 level4，街道 level5。
// id 用后端 admin_area id 的占位（真实接口 /api/ref/areas 返回同结构，可直接替换）。
export const areas: AreaNode[] = [
	{
		id: 1, name: '黄浦区',
		children: [
			{ id: 101, name: '外滩街道' },
			{ id: 102, name: '半淞园路街道' },
			{ id: 103, name: '瑞金二路街道' },
			{ id: 104, name: '打浦桥街道' },
		],
	},
	{
		id: 2, name: '浦东新区',
		children: [
			{ id: 201, name: '陆家嘴街道' },
			{ id: 202, name: '潍坊新村街道' },
			{ id: 203, name: '塘桥街道' },
			{ id: 204, name: '花木街道' },
			{ id: 205, name: '洋泾街道' },
		],
	},
	{
		id: 3, name: '徐汇区',
		children: [
			{ id: 301, name: '徐家汇街道' },
			{ id: 302, name: '漕河泾街道' },
		],
	},
	{
		id: 4, name: '长宁区',
		children: [
			{ id: 401, name: '中山公园/华阳路街道' },
			{ id: 402, name: '虹桥街道' },
		],
	},
]

export const metros: MetroLine[] = [
	{ id: 1, name: '1号线' },
	{ id: 2, name: '2号线' },
	{ id: 9, name: '9号线' },
	{ id: 10, name: '10号线' },
]

export const rooms: RoomListItem[] = [
	{
		id: 101, title: '外滩源精品民宿·江景大床', cover: img('room101'), area_name: '黄浦·外滩',
		district: '黄浦区', district_id: 1, subdistrict: '外滩街道', subdistrict_id: 101,
		address: '中山东一路 12 号 3 楼',
		type_txt: '1室1厅', area: 45, metro: '2号线', metro_minutes: 5, bedrooms: 1, capacity: 2,
		renovation: '精装', rating: 4.9, review_num: 213, instant_book: true,
		amenities: ['wifi', 'air-conditioner', 'washer', 'kitchen', 'tv', 'lock', 'elevator', 'droplet'],
		status: 'available', is_homestay: true,
		pricing: { day_price: 588, short_price: 520, month_price: 9800 }, view_num: 1284,
	},
	{
		id: 102, title: '陆家嘴loft·可短租', cover: img('room102'), area_name: '浦东·陆家嘴',
		district: '浦东新区', district_id: 2, subdistrict: '陆家嘴街道', subdistrict_id: 201,
		address: '东方路 588 弄 6 号 2201 室',
		type_txt: '开间', area: 38, metro: '2号线', metro_minutes: 8, bedrooms: 1, capacity: 2,
		renovation: '豪装', rating: 4.7, review_num: 156, instant_book: true,
		amenities: ['wifi', 'air-conditioner', 'tv', 'elevator', 'droplet', 'parking'],
		status: 'available', is_homestay: true,
		pricing: { day_price: 468, short_price: 420, month_price: 8200 }, view_num: 932,
	},
	{
		id: 201, title: '徐家汇地铁口·两房一厅长租', cover: img('room201'), area_name: '徐汇·徐家汇',
		district: '徐汇区', district_id: 3, subdistrict: '徐家汇街道', subdistrict_id: 301,
		address: '漕溪北路 331 号 1502 室',
		type_txt: '2室1厅', area: 72, metro: '1号线', metro_minutes: 3, bedrooms: 2,
		renovation: '精装', rating: 4.6, review_num: 48,
		amenities: ['wifi', 'air-conditioner', 'washer', 'kitchen', 'elevator', 'droplet'],
		status: 'available', is_homestay: false,
		pricing: { month_price: 7600 }, view_num: 561,
	},
	{
		id: 202, title: '中山公园温馨一居·押一付一', cover: img('room202'), area_name: '长宁·中山公园',
		district: '长宁区', district_id: 4, subdistrict: '中山公园/华阳路街道', subdistrict_id: 401,
		address: '长宁路 1027 号 8 号楼 903 室',
		type_txt: '1室1厅', area: 52, metro: '2号线', metro_minutes: 12, bedrooms: 1,
		renovation: '简装', rating: 4.3, review_num: 31,
		amenities: ['wifi', 'air-conditioner', 'washer', 'droplet'],
		status: 'available', is_homestay: false,
		pricing: { month_price: 5400 }, view_num: 433,
	},
	{
		id: 203, title: '世纪公园三房·随时入住', cover: img('room203'), area_name: '浦东·世纪公园',
		district: '浦东新区', district_id: 2, subdistrict: '花木街道', subdistrict_id: 204,
		address: '锦绣路 2075 弄 18 号 1601 室',
		type_txt: '3室2厅', area: 118, metro: '2号线', metro_minutes: 15, bedrooms: 3,
		renovation: '豪装', rating: 4.8, review_num: 27,
		amenities: ['wifi', 'air-conditioner', 'washer', 'kitchen', 'tv', 'elevator', 'parking', 'droplet'],
		status: 'available', is_homestay: false,
		pricing: { month_price: 13800, sale_price: 8800000 }, view_num: 778,
	},
	{
		id: 103, title: '人民广场复古民宿·近南京路', cover: img('room103'), area_name: '黄浦·人民广场',
		district: '黄浦区', district_id: 1, subdistrict: '半淞园路街道', subdistrict_id: 102,
		address: '西藏南路 1 号 7 楼 705 室',
		type_txt: '1室1厅', area: 41, metro: '1号线', metro_minutes: 6, bedrooms: 1, capacity: 3,
		renovation: '精装', rating: 4.5, review_num: 98, instant_book: false,
		amenities: ['wifi', 'air-conditioner', 'kitchen', 'tv', 'pet', 'droplet'],
		status: 'available', is_homestay: true,
		pricing: { day_price: 528, short_price: 480, month_price: 9200 }, view_num: 1102,
	},
]

const tags = [
	{ name: 'WiFi', icon: 'wifi' }, { name: '空调', icon: 'air-conditioner' }, { name: '洗衣机', icon: 'washer' },
	{ name: '智能门锁', icon: 'lock' }, { name: '热水器', icon: 'droplet' }, { name: '电梯', icon: 'elevator' },
]

export function buildRoomDetail(base: RoomListItem): RoomDetail {
	return {
		...base,
		images: [
			{ src: img(`${base.id}-a`, 750, 500) },
			{ src: img(`${base.id}-b`, 750, 500) },
			{ src: img(`${base.id}-c`, 750, 500) },
		],
		toward_txt: '朝南',
		desc: '房源采光极佳，家具家电齐全，拎包入住。周边商圈成熟，交通便利，紧邻地铁口，步行可达多个购物中心与餐饮街区。',
		tags,
		housekeepers: [{ id: 1, name: '王管家', avatar: img('hk1', 100, 100), phone: '13800138000' }],
		recommend: rooms.filter((r) => r.id !== base.id && r.is_homestay === base.is_homestay).slice(0, 3),
		is_favorited: false,
		favorite_num: 36,
		share_num: 12,
		can_book: base.is_homestay,
	}
}

// 我的收藏（初始）
export const favoriteIds = new Set<number>([102])

export const bills: BillListItem[] = [
	{ id: 9001, desc: '外滩源民宿·3晚', amount: 1676.0, status: 'pending', booking_id: 5001, created_at: '2026-06-24 18:30' },
	{ id: 9002, desc: '中山公园一居·6月房租', amount: 5400.0, status: 'paid', contract_id: 3001, due_date: '2026-06-05', created_at: '2026-06-01 09:00' },
	{ id: 9003, desc: '中山公园一居·押金', amount: 5400.0, status: 'paid', contract_id: 3001, created_at: '2026-05-20 14:10' },
]

export function buildBillDetail(b: BillListItem): BillDetail {
	return {
		...b,
		original_amount: b.amount,
		payable_amount: b.amount,
		room_title: b.desc,
		username: '张三',
		phone: '13800138000',
		coupons:
			b.status === 'pending'
				? [{ id: 7001, amount: 50, use_end_time: '2026-12-31' }, { id: 7002, amount: 100, use_end_time: '2026-09-30' }]
				: [],
	}
}

export const contracts: ContractListItem[] = [
	{ id: 3001, contract_no: 'HT2026050001', room_title: '中山公园温馨一居', status: 'active', start_date: '2026-05-20', end_date: '2027-05-19', rent: 5400 },
]

export function buildContractDetail(c: ContractListItem): ContractDetail {
	return {
		...c,
		landlord_name: '李房东',
		tenant_name: '张三',
		due_day: 5,
		deposit: 5400,
		bills: bills.filter((b) => b.contract_id === c.id),
	}
}

export const bookings: BookingListItem[] = [
	{ id: 5001, room_title: '外滩源精品民宿·江景大床', cover: img('room101'), start_date: '2026-07-01', end_date: '2026-07-04', nights: 3, total_amount: 1676.0, status: 'pending_pay', bill_id: 9001, created_at: '2026-06-24 18:30' },
	{ id: 5000, room_title: '陆家嘴loft·可短租', cover: img('room102'), start_date: '2026-06-10', end_date: '2026-06-12', nights: 2, total_amount: 936.0, status: 'completed', created_at: '2026-06-08 11:00' },
]

export const identity: IdentityInfo = { is_authed: false }

export const points: PointsInfo = {
	balance: 1280,
	records: [
		{ id: 1, change: 200, reason: '完成预订', created_at: '2026-06-10' },
		{ id: 2, change: 100, reason: '邀请好友', created_at: '2026-06-05' },
		{ id: 3, change: -50, reason: '兑换优惠券', created_at: '2026-06-01' },
	],
}

export const coupons: Coupon[] = [
	{ id: 7001, name: '民宿立减券', amount: 50, threshold: 300, use_end_time: '2026-12-31', status: 'available' },
	{ id: 7002, name: '新客大额券', amount: 100, threshold: 800, use_end_time: '2026-09-30', status: 'available' },
	{ id: 7003, name: '长租首月券', amount: 300, threshold: 5000, use_end_time: '2026-08-31', status: 'claimable' },
	{ id: 7000, name: '过期体验券', amount: 20, use_end_time: '2026-01-01', status: 'expired' },
]

export const redpacket: RedpacketInfo = {
	balance: 88.0,
	withdrawable: false, // v4 §4G 遗留：红包积分 vs 现金未定，暂按只读不可提现
	records: [{ id: 1, change: 88, reason: '开业红包', created_at: '2026-06-01' }],
}

// mock 里客户自己的 account_id（与 mockAuth.me 一致）
export const MOCK_SELF_ACCOUNT = 1001

export const conversations: Conversation[] = [
	{ id: 1, kind: 'support', subject: '预订咨询', status: 'open', peer: '王管家', peer_avatar: img('hk1', 100, 100), last_message: '您好，房源随时可以看房～', last_at: '昨天', unread: 1 },
	{ id: 2, kind: 'support', subject: '在线客服', status: 'open', peer: '在线客服', peer_avatar: img('cs', 100, 100), last_message: '有问题随时联系我们', last_at: '06-20', unread: 0 },
]

export const messages: Record<number, ChatMessage[]> = {
	1: [
		{ id: 1, sender_account_id: MOCK_SELF_ACCOUNT, sender_name: '张三', kind: 'text', body: '您好，请问外滩源民宿7月初还有房吗？', mine: true, created_at: '2026-06-24 18:00' },
		{ id: 2, sender_account_id: 12, sender_name: '王管家', kind: 'text', body: '您好，7月1-4号可订，价格 588/晚～', mine: false, created_at: '2026-06-24 18:02' },
		{ id: 3, sender_account_id: 12, sender_name: '王管家', kind: 'room', body: '外滩源精品民宿·江景大床', room_id: 101, room_cover: img('room101'), mine: false, created_at: '2026-06-24 18:03' },
		{ id: 4, sender_account_id: MOCK_SELF_ACCOUNT, sender_name: '张三', kind: 'text', body: '好的，我看看', mine: true, created_at: '2026-06-24 18:05' },
	],
	2: [{ id: 1, sender_account_id: 13, sender_name: '在线客服', kind: 'text', body: '有问题随时联系我们', mine: false, created_at: '2026-06-20 10:00' }],
}
