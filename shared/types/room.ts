// 房源域类型 —— 复刻旧 applet.Index/roomList、Room/getInfo 的字段，命名向新 prop_/rate_ schema 靠拢。
import type { IconName } from '@/uni_modules/ry-ui/components/RyIcon/icons'

// 租售模式（旧 mode_act：1=长租 2=日租 3=出售 4=短租；这里语义化）
export type RentMode = 'long' | 'daily' | 'short' | 'sale'

// 房源在售/在租状态（旧 status：0=预约 1=现房 2=转租 3=已租）
export type RoomStatus = 'reserve' | 'available' | 'sublet' | 'rented'

// 多价格（rate_.rate_plan）。单位元；sale_price 旧系统以「万」计，这里统一存元，展示层换算。
export interface RoomPricing {
	month_price?: number // 月租
	day_price?: number // 日租
	short_price?: number // 短租
	sale_price?: number // 出售（元）
}

// 设施 key（与 amenity 字典对齐，用于筛选与展示）
export type AmenityKey =
	| 'wifi'
	| 'air-conditioner'
	| 'washer'
	| 'lock'
	| 'droplet' // 热水器
	| 'elevator'
	| 'tv'
	| 'kitchen'
	| 'parking'
	| 'pet' // 可带宠物

// 列表项
export interface RoomListItem {
	id: number
	title: string // 展示标题（房源名/户型概述）
	cover: string // 封面图 url
	area_name: string // 区/商圈（如「浦东·陆家嘴」）—— 概略展示用
	address?: string // 具体地址（门牌），对齐后端 property.address
	district?: string // 区县名（对齐后端 district_name，如「浦东新区」）
	district_id?: number // 区县 admin_area id（筛选用）
	subdistrict?: string // 街道名（对齐后端 subdistrict_name，如「陆家嘴街道」）
	subdistrict_id?: number // 街道 admin_area id（筛选用）
	type_txt: string // 户型，如「1室1厅」
	area?: number // 面积 m²
	metro?: string // 地铁线，如「2号线」
	metro_minutes?: number // 步行到地铁分钟数（筛选「近地铁」）
	bedrooms?: number // 卧室数（户型筛选）
	capacity?: number // 可住人数（民宿）
	renovation?: string // 装修，如「精装」
	rating?: number // 评分 0-5
	review_num?: number // 评价数
	amenities?: AmenityKey[] // 设施
	status: RoomStatus
	is_homestay: boolean // 是否民宿（可订日历）
	instant_book?: boolean // 可立即预订（无需房东确认）
	pricing: RoomPricing
	view_num?: number
}

// 房源图集
export interface RoomMedia {
	src: string
	id?: number
}

// 管家
export interface Housekeeper {
	id: number
	name: string
	avatar?: string
	phone?: string
}

// 设施标签
export interface RoomTag {
	name: string
	icon?: IconName
}

// 详情
export interface RoomDetail extends RoomListItem {
	images: RoomMedia[]
	video_url?: string
	toward_txt?: string // 朝向
	desc?: string
	tags: RoomTag[]
	housekeepers: Housekeeper[]
	recommend: RoomListItem[]
	is_favorited: boolean
	favorite_num?: number
	share_num?: number
	// 民宿可订时按月拉 availability；长租可直接发起签约意向/咨询。
	can_book: boolean // 是否可在线下单（民宿）
}

// 首页 banner
export interface Banner {
	id: number
	image_url: string
	link?: string // 跳转：room:123 / page:/pages/xxx / url:https://...
	title?: string
}

// 首页分类
export interface HomeCategory {
	key: string // 'homestay' | 'long' | ...
	name: string
	icon: IconName
	target: string // 跳转 url 或 list?mode=
}

// 区域树
export interface AreaNode {
	id: number
	name: string
	children?: AreaNode[]
}

// 地铁线
export interface MetroLine {
	id: number
	name: string
}

export type RoomSort = 'recommended' | 'price_asc' | 'price_desc' | 'rating' | 'latest'

// 房源列表查询参数（对齐 GET /api/rooms）——以「住客视角」组织，而非旧的租售下拉。
export interface RoomQuery {
	keyword?: string

	// 住宿类型：决定价格单位与可订能力（民宿可订日历；长租/出售走咨询/签约）
	mode?: RentMode | '' // '' = 不限

	sort?: RoomSort

	// 位置
	area_id?: number
	district_id?: number // 区县筛选（对齐后端 ?district=）
	subdistrict_id?: number // 街道筛选（对齐后端 ?subdistrict=）
	metro_id?: number
	near_metro?: boolean // 仅看「近地铁」（步行 ≤10 分钟）

	// 价格区间（单位随 mode：民宿/短租=元/晚，长租=元/月，出售=万）
	price_min?: number
	price_max?: number

	// 户型 / 人数
	bedrooms?: number // 0=不限，1/2/3（3 表示 3 室及以上）
	guests?: number // 入住人数（民宿）

	// 设施（多选，房源需全部包含）
	amenities?: AmenityKey[]

	// 品质
	min_rating?: number // 最低评分，如 4.5
	instant_book?: boolean // 仅看可立即预订

	// 兼容旧调用
	homestay?: boolean // 仅民宿（首页「民宿」入口用）

	page?: number
	page_size?: number
}

// 设施筛选选项（带中文名 + 图标）
export interface AmenityOption {
	key: AmenityKey
	name: string
	icon: IconName
}

export const AMENITY_OPTIONS: AmenityOption[] = [
	{ key: 'wifi', name: 'WiFi', icon: 'wifi' },
	{ key: 'air-conditioner', name: '空调', icon: 'air-conditioner' },
	{ key: 'washer', name: '洗衣机', icon: 'washer' },
	{ key: 'kitchen', name: '厨房', icon: 'kitchen' },
	{ key: 'droplet', name: '热水器', icon: 'droplet' },
	{ key: 'tv', name: '电视', icon: 'tv' },
	{ key: 'lock', name: '智能门锁', icon: 'lock' },
	{ key: 'elevator', name: '电梯', icon: 'elevator' },
	{ key: 'parking', name: '停车位', icon: 'parking' },
	{ key: 'pet', name: '可带宠物', icon: 'pet' },
]

export interface RoomListResp {
	list: RoomListItem[]
	total: number
}
