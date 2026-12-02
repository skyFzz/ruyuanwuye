import { isMock, mediaUrl } from './config'
import { http } from './client'
import { EP } from './endpoints'
import { delay } from '../mock/handlers'
import * as m from '../mock/estate'
import { amenityTags, layoutOf, galleryOf, browseParams, filterCommon, within, type ListingQuery } from './browse.shared'
import type { BackendUnitCard, BackendUnitDetail } from '../types/listing'
import type { RentListItem, SaleListItem, RentDetail, SaleDetail } from '../types/estate'

// 租房 · 买房这条线的房源浏览（出租 / 出售）。真实走 /api/browse/{rent,sale}，都是房间粒度
// （UnitCard / UnitDetail）。这里只有「看」和留资，没有下单、没有日历、没有按晚价。
// 浏览为公开端点（auth=false）。
// 订房的浏览在 stay.api —— 两边互不 import。
export type { ListingQuery } from './browse.shared'

export const estateApi = {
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
	rentDetail: async (id: number): Promise<RentDetail> => {
		if (isMock('listings')) return delay(m.rentDetail(id))
		return unitToRentDetail(await http.get<BackendUnitDetail>(EP.browseRentDetail(id), undefined, false))
	},
	saleDetail: async (id: number): Promise<SaleDetail> => {
		if (isMock('listings')) return delay(m.saleDetail(id))
		return unitToSaleDetail(await http.get<BackendUnitDetail>(EP.browseSaleDetail(id), undefined, false))
	},
}

// ── 后端 → 展示模型 ──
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
