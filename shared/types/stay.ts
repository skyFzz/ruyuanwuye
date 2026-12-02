// 订房这条线（短租：民宿 / 酒店，按晚预订）的展示模型。
//   民宿 minsu → 单元=一套房源（airbnb 式），按间预订
//   酒店 hotel → 单元=整栋物业 + 房型（booking 式），按房型预订、服务端派房
// 只被订房页面（pages/home 的订房区、pages/minsu、pages/hotel）与 stay.api 使用。
// 租房 / 买房的模型在 shared/types/estate.ts —— 两边互不 import。
import type { IconName } from '@/uni_modules/ry-ui/components/RyIcon/icons'
import type { DetailShared, LineEntry, ListingBase, Media } from './listing'

// 首页「订房」区的入口。展示名对齐品牌：民宿→如元精选、酒店→如元酒店。
export const STAY_LINES: LineEntry[] = [
	{ line: 'minsu', name: '如元精选', icon: 'bed', desc: '整套自住 · 按天预订' },
	{ line: 'hotel', name: '如元酒店', icon: 'hotel', desc: '连锁客房 · 在线订房' },
]

// 民宿：单元=一套房源（airbnb 卡）
export interface MinsuListItem extends ListingBase {
	line: 'minsu'
	day_price: number // 元/晚（起）
	short_rent_price?: number // 短租价 元/月（有则并列展示）
	bedrooms: number
	capacity: number // 可住人数
	rating?: number
	review_num?: number
	instant_book?: boolean
	tags?: string[] // 「可做饭」「近地铁」等卖点
	// 带住期查询时后端给的**这段日期的真实报价**（预订引擎自己算的，与 hold 同源）。
	// 有值就显示它而不是基础日均价——卡片不能挂出一个下单会被拒的价。
	stay_total?: number
	stay_nights?: number
}

// 酒店：单元=整栋物业（booking 卡：从¥X/晚起，N 个房型）
export interface HotelListItem extends ListingBase {
	line: 'hotel'
	from_price: number // 最低房型价 元/晚
	room_type_count: number
	rating?: number
	review_num?: number
	star?: number // 星级（1-5，可空）
	free_rooms?: number // 带住期查询：这几晚真正空着的房间数
	stay_total?: number // 带住期查询：这几晚可订房间里最便宜的总价
	stay_nights?: number
}

// 民宿详情：可订日历 + 下单
export interface MinsuDetail extends DetailShared {
	line: 'minsu'
	day_price: number
	bedrooms: number
	beds?: number
	capacity: number
	area?: number
	rating?: number
	review_num?: number
	instant_book?: boolean
	house_rules?: string[]
}

// 酒店详情：物业信息 + 房型列表（每型可订/下单）；地图=整栋
export interface HotelRoomType {
	id: number // ⚠️ room_type_id，不是 room_id：下单必须传 room_type 让服务端派房
	name: string // 「豪华大床房」
	price: number // 元/晚
	capacity: number
	area?: number
	bed?: string // 「1.8m 大床」
	amenities?: string[]
	cover?: string
	images?: Media[] // 该房型相册（弹层里可预览）
	stock?: number // 余量
}
export interface HotelDetail extends DetailShared {
	line: 'hotel'
	star?: number
	rating?: number
	review_num?: number
	check_in?: string // 入住时间 「14:00」
	check_out?: string // 退房时间 「12:00」
	facilities?: { name: string; icon?: IconName }[]
	room_types: HotelRoomType[]
}
