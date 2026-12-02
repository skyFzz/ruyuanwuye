import { isMock, mediaUrl } from './config'
import { http } from './client'
import { EP } from './endpoints'
import { delay } from '../mock/handlers'
import * as m from '../mock/stay'
import { AMENITY_LABEL, amenityTags, ruleTexts, galleryOf, browseParams, filterCommon, within, type ListingQuery } from './browse.shared'
import type { BackendUnitCard, BackendPropertyCard, BackendUnitDetail, BackendPropertyDetail, BackendRoomTypeDetail } from '../types/listing'
import type { MinsuListItem, HotelListItem, MinsuDetail, HotelDetail, HotelRoomType } from '../types/stay'

// 订房这条线的房源浏览（民宿 / 酒店）。真实走 /api/browse/{homestay,hotel}：
//   民宿 → 房间粒度（UnitCard / UnitDetail）；酒店 → 物业粒度（PropertyCard / PropertyDetail，含房型数组）。
// 浏览为公开端点（auth=false）：未登录客户可看，且不因过期 token 触发登出。
// 后端未填写的字段缺省，由页面 v-if 兜底。
//
// 可订日历不在本模块：浏览是「看」，可订 / 报价是预订引擎的事，一律走
// bookingApi.monthAvailability / monthTypeAvailability。
// 租房 / 买房的浏览在 estate.api —— 两边互不 import。
export type { ListingQuery } from './browse.shared'

export const stayApi = {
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
	minsuDetail: async (id: number): Promise<MinsuDetail> => {
		if (isMock('listings')) return delay(m.minsuDetail(id))
		return unitToMinsuDetail(await http.get<BackendUnitDetail>(EP.browseHomestayDetail(id), undefined, false))
	},
	hotelDetail: async (id: number): Promise<HotelDetail> => {
		if (isMock('listings')) return delay(m.hotelDetail(id))
		return propToHotelDetail(await http.get<BackendPropertyDetail>(EP.browseHotelDetail(id), undefined, false))
	},
}

// ── 后端 → 展示模型 ──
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
