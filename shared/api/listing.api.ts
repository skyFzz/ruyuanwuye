import { isMock, mediaUrl } from './config'
import { http } from './client'
import { EP } from './endpoints'
import { delay } from '../mock/handlers'
import * as m from '../mock/listings'
import type {
	MinsuListItem,
	HotelListItem,
	RentListItem,
	SaleListItem,
	MinsuDetail,
	HotelDetail,
	HotelRoomType,
	RentDetail,
	SaleDetail,
	Media,
	BackendUnitCard,
	BackendPropertyCard,
	BackendUnitDetail,
	BackendPropertyDetail,
	BackendRoomTypeDetail,
	BackendMedia,
	BizLine,
} from '../types/listing'

// 四业务线浏览。列表 + 详情（listings 域）均已接后端 /api/browse/*：
//   民宿/出租/出售 → 房间粒度（UnitCard/UnitDetail）；酒店 → 物业粒度（PropertyCard/PropertyDetail，含房型数组）。
// real 分支把后端结构映射为页面展示模型；后端未填写的字段缺省，由页面 v-if 兜底。

// 配置项 code → 中文（后端 amenities 词表：wifi/ac/washer/…）。
const AMENITY_LABEL: Record<string, string> = {
	wifi: 'WiFi', ac: '空调', washer: '洗衣机', kitchen: '厨房', fridge: '冰箱', tv: '电视',
	heater: '热水器', elevator: '电梯', parking: '停车位', balcony: '阳台', gym: '健身房', pet: '可养宠物',
}
// 入住须知 code → 中文（后端 house_rules 词表）。
const RULE_LABEL: Record<string, string> = {
	no_smoking: '禁止吸烟', no_party: '禁止聚会', no_pet: '禁止宠物', id_required: '需实名登记',
}
function amenityTags(codes?: string[] | null): { name: string }[] {
	return (codes ?? []).map((c) => ({ name: AMENITY_LABEL[c] ?? c }))
}
function ruleTexts(codes?: string[] | null): string[] {
	return (codes ?? []).map((c) => RULE_LABEL[c] ?? c)
}
// 户型：几室[几厅]。两者皆空返回 ''（页面据此兜底不显示）。
function layoutOf(bedrooms?: number | null, livingRooms?: number | null): string {
	if (!bedrooms && !livingRooms) return ''
	return `${bedrooms ?? 0}室${livingRooms ? livingRooms + '厅' : ''}`
}
// 后端相册 → 页面 images[]。**优先用整册**，只有相册为空时才退回封面：
// 后端 detail 一直下发 images[]（prop_.listing_media 整册，含视频），旧实现只读
// cover_url，于是详情页轮播永远只有一张图，而房间明明有十几张。
function galleryOf(images?: BackendMedia[], coverURL?: string): Media[] {
	const out = (images ?? [])
		.filter((m) => !!m.src)
		.map((m) => ({ src: mediaUrl(m.src), kind: m.kind, mime: m.mime }))
	if (out.length) return out
	const src = mediaUrl(coverURL || '')
	return src ? [{ src, kind: 'photo' as const }] : []
}

export interface ListingQuery {
	keyword?: string
	district_id?: number
	price_min?: number
	price_max?: number
	// 住期（民宿/酒店）。带上后，后端按预订引擎筛掉这几晚订不了的房，并回填
	// stay_total/stay_nights（民宿）、free_rooms/stay_total（酒店）。
	check_in?: string
	check_out?: string
}

// ListingQuery → 后端 /api/browse/* 查询参数（键名对齐 handler.filterFrom）。
function browseParams(q: ListingQuery): Record<string, unknown> {
	const p: Record<string, unknown> = {}
	if (q.keyword) p.keyword = q.keyword.trim()
	if (q.district_id) p.district = q.district_id
	if (q.price_min != null) p.price_min = q.price_min
	if (q.price_max != null) p.price_max = q.price_max
	// filterFrom 同时收 in/out 与 check_in/check_out；两个都传只会解析到同一个值。
	if (q.check_in && q.check_out) {
		p.check_in = q.check_in
		p.check_out = q.check_out
	}
	return p
}

function filterCommon<T extends { title: string; district?: string }>(list: T[], q: ListingQuery): T[] {
	let out = list.slice()
	if (q.keyword) {
		const kw = q.keyword.trim()
		out = out.filter((x) => x.title.includes(kw) || (x.district || '').includes(kw))
	}
	return out
}

export const listingApi = {
	// ── 列表（按业务线）—— 真实走 /api/browse/*，mock 走本地数据 ──
	//   浏览为公开端点（auth=false）：未登录客户可看，且不因过期 token 触发登出。
	minsuList: async (q: ListingQuery = {}): Promise<MinsuListItem[]> => {
		if (isMock('listings')) return delay(filterCommon(m.minsuList, q).filter((x) => within(x.day_price, q)))
		const rows = (await http.get<BackendUnitCard[]>(EP.browseHomestay, browseParams(q), false)) ?? []
		return rows.map(unitToMinsu)
	},
	hotelList: async (q: ListingQuery = {}): Promise<HotelListItem[]> => {
		if (isMock('listings')) return delay(filterCommon(m.hotelList, q).filter((x) => within(x.from_price, q)))
		const rows = (await http.get<BackendPropertyCard[]>(EP.browseHotel, browseParams(q), false)) ?? []
		return rows.map(propToHotel)
	},
	rentList: async (q: ListingQuery = {}): Promise<RentListItem[]> => {
		if (isMock('listings')) return delay(filterCommon(m.rentList, q).filter((x) => within(x.month_price, q)))
		const rows = (await http.get<BackendUnitCard[]>(EP.browseRent, browseParams(q), false)) ?? []
		return rows.map(unitToRent)
	},
	saleList: async (q: ListingQuery = {}): Promise<SaleListItem[]> => {
		if (isMock('listings')) return delay(filterCommon(m.saleList, q).filter((x) => within(x.total_price, q)))
		const rows = (await http.get<BackendUnitCard[]>(EP.browseSale, browseParams(q), false)) ?? []
		return rows.map(unitToSale)
	},

	// ── 详情（按业务线）—— 真实走 /api/browse/{line}/{id}（公开），mock 走本地合成 ──
	minsuDetail: async (id: number): Promise<MinsuDetail> => {
		if (isMock('listings')) return delay(m.minsuDetail(id))
		return unitToMinsuDetail(await http.get<BackendUnitDetail>(EP.browseHomestayDetail(id), undefined, false))
	},
	hotelDetail: async (id: number): Promise<HotelDetail> => {
		if (isMock('listings')) return delay(m.hotelDetail(id))
		return propToHotelDetail(await http.get<BackendPropertyDetail>(EP.browseHotelDetail(id), undefined, false))
	},
	rentDetail: async (id: number): Promise<RentDetail> => {
		if (isMock('listings')) return delay(m.rentDetail(id))
		return unitToRentDetail(await http.get<BackendUnitDetail>(EP.browseRentDetail(id), undefined, false))
	},
	saleDetail: async (id: number): Promise<SaleDetail> => {
		if (isMock('listings')) return delay(m.saleDetail(id))
		return unitToSaleDetail(await http.get<BackendUnitDetail>(EP.browseSaleDetail(id), undefined, false))
	},
}
// 可订日历不在本模块：房源浏览是「看」，可订/报价是预订引擎的事。日历一律走
// bookingApi.monthAvailability / monthTypeAvailability（真实 book_ 三源可订），
// 原来这里那个「按日均价合成逐日价 + 连住折扣」的 mock 会挂出后端根本不认的总价。

// ── 后端卡 → 页面展示项映射。UnitCard 现带房型详情（omitempty），未填字段缺省，
//    列表页均以 v-if 兜底不显示。──
function unitToMinsu(c: BackendUnitCard): MinsuListItem {
	return {
		line: 'minsu',
		id: c.room_id,
		title: c.title,
		cover: mediaUrl(c.cover_url || ''),
		district: c.district,
		address: c.address,
		day_price: c.price,
		short_rent_price: c.short_rent_price || undefined,
		bedrooms: c.bedrooms ?? 0,
		capacity: c.max_occupancy ?? 0,
		rating: c.rating ?? undefined,
		tags: (c.amenities ?? []).slice(0, 3).map((x) => AMENITY_LABEL[x] ?? x),
		instant_book: c.status === 'available',
		// 带住期查询时后端回填的**这段日期的真实报价**。原封不动往上传，页面据此显示
		// 「N 晚 ¥总价」而不是日均价 —— 卡片上的价必须是下单会认的价。
		stay_total: c.stay_total,
		stay_nights: c.stay_nights,
	}
}
function unitToRent(c: BackendUnitCard): RentListItem {
	return {
		line: 'rent',
		id: c.room_id,
		title: c.title,
		cover: mediaUrl(c.cover_url || ''),
		district: c.district,
		address: c.address,
		month_price: c.price,
		layout: layoutOf(c.bedrooms, c.living_rooms),
		area: c.area_sqm ?? undefined,
	}
}
function unitToSale(c: BackendUnitCard): SaleListItem {
	// 卡片的 area 是挂牌的建筑面积（后端优先取挂牌，房型面积只是模板），所以单价能算。
	const area = c.area_sqm ?? 0
	return {
		line: 'sale',
		id: c.room_id,
		title: c.title,
		cover: mediaUrl(c.cover_url || ''),
		district: c.district,
		address: c.address,
		total_price: c.price,
		unit_price: area > 0 && c.price > 0 ? Math.round(c.price / area) : undefined,
		area,
		layout: layoutOf(c.bedrooms, c.living_rooms),
	}
}
function propToHotel(c: BackendPropertyCard): HotelListItem {
	return {
		line: 'hotel',
		id: c.property_id,
		title: c.name,
		cover: mediaUrl(c.cover_url || ''),
		district: c.district,
		address: c.address,
		from_price: c.from_price,
		room_type_count: c.room_type_count,
		// 带住期查询：后端已把 0 空房的物业整条剔掉，free_rooms 是这几晚真空着的房间数。
		free_rooms: c.free_rooms,
		stay_total: c.stay_total,
	}
}

// ── 后端详情 → 页面详情模型映射 ──
function unitToMinsuDetail(d: BackendUnitDetail): MinsuDetail {
	return {
		line: 'minsu',
		id: d.room_id,
		title: d.title,
		address: d.address,
		district: d.district,
		images: galleryOf(d.images, d.cover_url),
		desc: d.description || undefined,
		day_price: d.price,
		bedrooms: d.bedrooms ?? 0,
		beds: d.beds ?? undefined,
		capacity: d.max_occupancy ?? 0,
		area: d.area_sqm ?? undefined,
		rating: d.rating ?? undefined,
		instant_book: d.status === 'available',
		house_rules: ruleTexts(d.house_rules),
		tags: amenityTags(d.amenities),
	}
}
function unitToRentDetail(d: BackendUnitDetail): RentDetail {
	return {
		line: 'rent',
		id: d.room_id,
		title: d.title,
		address: d.address,
		district: d.district,
		images: galleryOf(d.images, d.cover_url),
		desc: d.description || undefined,
		month_price: d.price,
		layout: layoutOf(d.bedrooms, d.living_rooms),
		area: d.area_sqm ?? undefined,
		tags: amenityTags(d.amenities),
	}
}
// 出售详情：户型/朝向/楼层/卖点走挂牌（按套录入的销售口径），房型的「X室X厅」只做兜底。
// 单价由 总价 ÷ 建面 算出 —— 后端不存这个数，但二手房页面没有单价就少了半张脸。
function unitToSaleDetail(d: BackendUnitDetail): SaleDetail {
	const area = d.area_sqm ?? 0
	return {
		line: 'sale',
		id: d.room_id,
		title: d.title,
		address: d.address,
		district: d.district,
		images: galleryOf(d.images, d.cover_url),
		desc: d.description || d.highlight || undefined,
		total_price: d.price,
		unit_price: area > 0 && d.price > 0 ? Math.round(d.price / area) : undefined,
		area,
		layout: d.layout || layoutOf(d.bedrooms, d.living_rooms),
		toward: d.orientation || undefined,
		floor: d.floor_desc || undefined,
	}
}
function rtToHotelRoomType(rt: BackendRoomTypeDetail): HotelRoomType {
	return {
		id: rt.room_type_id ?? 0,
		name: rt.type_name,
		price: rt.daily_price,
		capacity: rt.max_occupancy ?? 0,
		area: rt.area_sqm ?? undefined,
		bed: rt.beds ? `${rt.beds} 张床` : undefined,
		amenities: (rt.amenities ?? []).map((x) => AMENITY_LABEL[x] ?? x),
		cover: mediaUrl(rt.cover_url || ''),
		images: galleryOf(rt.images, rt.cover_url),
	}
}
function propToHotelDetail(d: BackendPropertyDetail): HotelDetail {
	const types = d.room_types ?? []
	const first = types[0]
	return {
		line: 'hotel',
		id: d.property_id,
		title: d.name,
		address: d.address,
		district: d.district,
		// 物业没有自己的相册（listing_media 只挂房型/房间），所以顶部轮播 = 各房型相册拼起来，
		// 每型最多取 4 张，避免一栋楼几十张图把轮播撑爆。只取首型封面会让 6 个房型的酒店
		// 详情页只有一张图。
		images: types.flatMap((rt) => galleryOf(rt.images, rt.cover_url).slice(0, 4)),
		rating: first?.rating ?? undefined,
		check_in: first?.check_in_time || undefined,
		check_out: first?.check_out_time || undefined,
		room_types: types.map(rtToHotelRoomType),
	}
}

function within(price: number, q: ListingQuery): boolean {
	if (q.price_min != null && price < q.price_min) return false
	if (q.price_max != null && price > q.price_max) return false
	return true
}

// 便捷：首页推荐（各线取头部）
export function homeRecommend(): { line: BizLine; items: any[] }[] {
	return [
		{ line: 'minsu', items: m.minsuList.slice(0, 3) },
		{ line: 'hotel', items: m.hotelList.slice(0, 2) },
	]
}
