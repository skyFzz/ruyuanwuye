// 两条业务线**共用**的房源基础类型 —— 只有这些：
//   • 路由：BizLine + listPath / detailPath；
//   • 地理、媒体片段（GeoInfo / Media）与列表项、详情的公共底座（ListingBase / DetailShared）；
//   • 后端 /api/browse/* 的原始响应形状（Backend*）—— 传输层，由各线的 api 模块映射成自己的展示模型。
//
// 各线自己的展示模型不在这里：
//   • 订房（民宿 / 酒店，按晚预订）    → shared/types/stay.ts   + shared/api/stay.api.ts
//   • 租房 · 买房（出租 / 出售，留资签约）→ shared/types/estate.ts + shared/api/estate.api.ts
// 订房页面只 import stay，租房/买房页面只 import estate —— 两条线是两门生意（短租 PMS vs
// 长租管理），将来可以拆成两个小程序，这里就是那条缝。
import type { IconName } from '@/uni_modules/ry-ui/components/RyIcon/icons'

export type BizLine = 'minsu' | 'hotel' | 'rent' | 'sale'

// 首页入口的一项。各线的入口清单在各自的 types 模块里（STAY_LINES / ESTATE_LINES）。
export interface LineEntry {
	line: BizLine
	name: string
	icon: IconName
	desc: string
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

// 列表项的公共底座（各线的 *ListItem 在自己的模块里扩展它）。
export interface ListingBase extends GeoInfo {
	id: number
	line: BizLine
	title: string
	cover: string
}

// 详情的公共底座。
export interface DetailShared extends GeoInfo {
	id: number
	line: BizLine
	title: string
	images: Media[]
	desc?: string
	tags?: { name: string; icon?: IconName }[]
	is_favorited?: boolean
}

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
