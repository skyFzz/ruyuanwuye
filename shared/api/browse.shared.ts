// /api/browse/* 的公共映射工具 —— 两条线的 api 模块（stay.api / estate.api）共用的只有这些：
// 查询参数、词表（配置 / 入住须知）、户型与相册的拼法。不含任何一条线的展示模型。
import { mediaUrl } from './config'
import type { BackendMedia, Media } from '../types/listing'

// 配置项 code → 中文（后端 amenities 词表：wifi/ac/washer/…）。
export const AMENITY_LABEL: Record<string, string> = {
	wifi: 'WiFi', ac: '空调', washer: '洗衣机', kitchen: '厨房', fridge: '冰箱', tv: '电视',
	heater: '热水器', elevator: '电梯', parking: '停车位', balcony: '阳台', gym: '健身房', pet: '可养宠物',
}
// 入住须知 code → 中文（后端 house_rules 词表）。
const RULE_LABEL: Record<string, string> = {
	no_smoking: '禁止吸烟', no_party: '禁止聚会', no_pet: '禁止宠物', id_required: '需实名登记',
}
export function amenityTags(codes?: string[] | null): { name: string }[] {
	return (codes ?? []).map((c) => ({ name: AMENITY_LABEL[c] ?? c }))
}
export function ruleTexts(codes?: string[] | null): string[] {
	return (codes ?? []).map((c) => RULE_LABEL[c] ?? c)
}
// 户型：几室[几厅]。两者皆空返回 ''（页面据此兜底不显示）。
export function layoutOf(bedrooms?: number | null, livingRooms?: number | null): string {
	if (!bedrooms && !livingRooms) return ''
	return `${bedrooms ?? 0}室${livingRooms ? livingRooms + '厅' : ''}`
}
// 后端相册 → 页面 images[]。**优先用整册**，只有相册为空时才退回封面：
// 后端 detail 一直下发 images[]（prop_.listing_media 整册，含视频），旧实现只读
// cover_url，于是详情页轮播永远只有一张图，而房间明明有十几张。
export function galleryOf(images?: BackendMedia[], coverURL?: string): Media[] {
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
export function browseParams(q: ListingQuery): Record<string, unknown> {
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

export function filterCommon<T extends { title: string; district?: string }>(list: T[], q: ListingQuery): T[] {
	let out = list.slice()
	if (q.keyword) {
		const kw = q.keyword.trim()
		out = out.filter((x) => x.title.includes(kw) || (x.district || '').includes(kw))
	}
	return out
}

export function within(price: number, q: ListingQuery): boolean {
	if (q.price_min != null && price < q.price_min) return false
	if (q.price_max != null && price > q.price_max) return false
	return true
}
