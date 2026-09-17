// 四条业务线的房源模型（客户端）。核心：不同业务线「列表单元」不同、详情不同、engagement 不同。
//   民宿 minsu  → 单元=房源(一套/一间自有短住房)   airbnb 式   可下单
//   酒店 hotel  → 单元=物业(整栋多房型)             booking 式  可下单(选房型/房间)
//   出租 rent   → 单元=房间(传统长租)               appfolio 式 仅咨询/意向(签约走合同)
//   出售 sale   → 单元=物业/单元(二手/一手)          zillow 式   仅咨询(无订单)
//
// 后端对齐：property.business_model + room.usage_mode 已具备；此处为客户端展示模型，
// 现由 mock 提供，后端就绪后映射（民宿/出租=room 粒度；酒店/出售=property 粒度）。
import type { IconName } from '@/uni_modules/ry-ui/components/RyIcon/icons'

export type BizLine = 'minsu' | 'hotel' | 'rent' | 'sale'

// 首页入口展示名对齐品牌：民宿→如元精选、酒店→如元酒店、出租→如元公寓；出售暂不开放。
// line 码保持不变（驱动路由/后端过滤），仅改 name。
export const BIZ_LINES: { line: BizLine; name: string; icon: IconName; desc: string; canOrder: boolean }[] = [
	{ line: 'minsu', name: '如元精选', icon: 'bed', desc: '整套自住 · 按天预订', canOrder: true },
	{ line: 'hotel', name: '如元酒店', icon: 'hotel', desc: '连锁客房 · 在线订房', canOrder: true },
	{ line: 'rent', name: '如元公寓', icon: 'apartment', desc: '长租房源 · 签约入住', canOrder: false },
]

export function bizName(line: BizLine): string {
	return BIZ_LINES.find((b) => b.line === line)?.name ?? line
}
export function canOrder(line: BizLine): boolean {
	return !!BIZ_LINES.find((b) => b.line === line)?.canOrder
}
export function listPath(line: BizLine): string {
	return `/pages/${line}/list`
}
export function detailPath(line: BizLine, id: number): string {
	return `/pages/${line}/detail?id=${id}`
}

// ── 通用地理/媒体片段 ──
export interface GeoInfo {
	district?: string // 区县
	subdistrict?: string // 街道/商圈
	address?: string // 门牌
	metro?: string // 地铁线
	metro_minutes?: number
	lng?: number // 预留：后端就绪后直接用（省去地理编码）
	lat?: number
}
export interface Media {
	src: string
	id?: number
	// 相册里混着看房视频（后端 kind='video'）。<image> 渲染 mp4 只会是一格黑框，
	// 必须按 kind 分流到 <video>。
	kind?: 'photo' | 'video'
	mime?: string
}

// ════════════════════════════════════════════════════════════════════════════
// 列表项 —— 判别式联合，按 line 区分单元与展示字段
// ════════════════════════════════════════════════════════════════════════════

interface ListingBase extends GeoInfo {
	id: number
	line: BizLine
	title: string
	cover: string
}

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

// 出租：单元=房间（appfolio 行：户型/朝向/月租/可入住日）
export interface RentListItem extends ListingBase {
	line: 'rent'
	month_price: number // 元/月
	layout: string // 户型 如「2室1厅」
	area?: number // m²
	toward?: string // 朝向
	floor?: string // 楼层，如「12/28层」
	available_from?: string // 可入住日 YYYY-MM-DD
	pay_plan?: string // 「押一付三」等
}

// 出售：单元=物业/单元（zillow 卡：总价/单价/面积/户型）
export interface SaleListItem extends ListingBase {
	line: 'sale'
	total_price: number // 总价（元）
	unit_price?: number // 单价 元/m²
	area: number // 建筑面积 m²
	layout: string // 户型
	floor?: string
	year_built?: number
}

export type ListingItem = MinsuListItem | HotelListItem | RentListItem | SaleListItem

// ── 后端浏览契约（GET /api/browse/*，v1.42）——列表页据此映射为上面的展示项 ──
// 民宿/出租/出售 = 房间粒度卡；酒店 = 物业粒度卡。后端返回精简字段，
// 展示项里 mock 才有的字段（评分/户型/朝向等）真实数据缺省，页面用 v-if 兜底。
export interface BackendUnitCard {
	room_id: number
	public_id: string
	title: string
	building: string
	address: string
	district: string
	room_no: string
	price: number
	price_unit: string // 晚 | 月 | 总价
	short_rent_price?: number // 短租价 元/月（后端若下发则并列展示；无则不显示）
	cover_url?: string
	// 带住期（in/out）查询时才下发：该住期的真实报价（预订引擎报的，与 hold 同源）。
	stay_total?: number
	stay_nights?: number
	status: string
	// 房型详情（omitempty，后端可能下发）
	type_name?: string
	bedrooms?: number | null
	living_rooms?: number | null
	beds?: number | null
	max_occupancy?: number | null
	area_sqm?: number | null
	rating?: number | null
	amenities?: string[] | null
}
export interface BackendPropertyCard {
	property_id: number
	public_id: string
	name: string
	address: string
	district: string
	cover_url?: string
	room_type_count: number
	rooms_total: number
	from_price: number
	// 带住期查询时才下发（后端把 0 空房的物业整条剔掉）。
	free_rooms?: number
	stay_total?: number
}

// 后端房型详情（GET /api/browse/*/{id} 里内嵌）——承载对客展示的全部房源详情。
export interface BackendRoomTypeDetail {
	room_type_id: number | null
	type_name: string
	daily_price: number
	short_rent_price: number
	long_rent_price: number
	bedrooms: number | null
	living_rooms: number | null
	beds: number | null
	max_occupancy: number | null
	area_sqm: number | null
	rating: number | null
	amenities: string[] | null
	house_rules: string[] | null
	description: string
	check_in_time: string
	check_out_time: string
	cover_url: string
	// 新相册（prop_.listing_media）。房型详情/房间详情都下发整册，**不是只有封面** ——
	// 只读 cover_url 会让详情页的轮播永远只有一张图。
	images?: BackendMedia[]
}

// 后端相册一项（browse.MediaItem）。
export interface BackendMedia {
	src: string // /media/<key>，展示时用 mediaUrl() 拼绝对地址
	mime: string
	kind: 'photo' | 'video'
}

// 民宿/出租/出售 详情（GET /api/browse/{homestay|rent|sale}/{room_id}）
// = 房间瘦信息 + 内嵌房型详情（RoomTypeDetail 展开）。
export interface BackendUnitDetail extends BackendRoomTypeDetail {
	room_id: number
	public_id: string
	title: string
	building: string
	address: string
	district: string
	room_no: string
	mode: string // homestay | rent | sale
	price: number // 按 mode：日均价 / 长租价 / 挂牌价
	price_unit: string // 晚 | 月 | 总价
	status: string
	// 出售专有：来自该套房的在售挂牌（sale_.listing），后台「出售挂牌」按套录入。
	// 房型只有模板面积和「X室X厅」，没有朝向/楼层/卖点，所以出售一律以这几项为准。
	layout?: string // 户型，如 3室2厅
	orientation?: string // 朝向
	floor_desc?: string // 楼层描述，如 中楼层/共18层
	highlight?: string // 卖点，如 满五唯一，近地铁
	// 房间自己的相册（有则覆盖房型相册，后端已按此优先级合并）。
	images?: BackendMedia[]
}

// 酒店详情（GET /api/browse/hotel/{property_id}）= 物业 + 房型数组。
export interface BackendPropertyDetail {
	property_id: number
	public_id: string
	name: string
	address: string
	district: string
	room_types: BackendRoomTypeDetail[]
}

// ════════════════════════════════════════════════════════════════════════════
// 详情 —— 每线不同结构与 engagement
// ════════════════════════════════════════════════════════════════════════════

export interface DetailShared extends GeoInfo {
	id: number
	line: BizLine
	title: string
	images: Media[]
	desc?: string
	tags?: { name: string; icon?: IconName }[]
	is_favorited?: boolean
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

// 出租详情：单元信息 + 咨询/意向（无下单）
export interface RentDetail extends DetailShared {
	line: 'rent'
	month_price: number
	layout: string
	area?: number
	toward?: string
	floor?: string
	renovation?: string
	available_from?: string
	pay_plan?: string
	deposit_note?: string // 「押一付三 · 半年起租」
	housekeeper?: { id: number; name: string; avatar?: string }
}

// 出售详情：房产信息 + 咨询/预约看房（无下单）
export interface SaleDetail extends DetailShared {
	line: 'sale'
	total_price: number
	unit_price?: number
	area: number
	layout: string
	floor?: string
	toward?: string
	year_built?: number
	ownership?: string // 产权，如「70 年」
	tax_note?: string // 「满五唯一」
	agent?: { id: number; name: string; avatar?: string; phone?: string }
}

export type ListingDetail = MinsuDetail | HotelDetail | RentDetail | SaleDetail
