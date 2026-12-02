// 订房线 mock 数据（民宿 / 酒店）。真机演示可把 picsum 换成 static/ 图片。
import type { MinsuListItem, HotelListItem, MinsuDetail, HotelDetail } from '@/shared/types/stay'
import type { AvailabilityResp, DayAvailability } from '@/shared/types/booking'
import { ym, monthDates } from '@/shared/utils/date'

const img = (seed: string, w = 600, h = 400) => `https://picsum.photos/seed/${seed}/${w}/${h}`
const gallery = (seed: string, n = 5): { src: string }[] =>
	Array.from({ length: n }, (_, i) => ({ src: img(`${seed}-${i}`, 800, 600) }))

// ── 民宿（单元=房源）──
export const minsuList: MinsuListItem[] = [
	{ id: 1001, line: 'minsu', title: '外滩一线江景 · 复式大床', cover: img('minsu1'), district: '黄浦区', subdistrict: '外滩', address: '中山东一路 12 号', metro: '2号线', metro_minutes: 5, day_price: 688, short_rent_price: 12800, bedrooms: 1, capacity: 2, rating: 4.9, review_num: 216, instant_book: true, tags: ['江景', '可做饭', '近地铁'] },
	{ id: 1002, line: 'minsu', title: '静安寺网红 loft · 落地窗', cover: img('minsu2'), district: '静安区', subdistrict: '静安寺', address: '南京西路 1699 号', metro: '2号线', metro_minutes: 3, day_price: 528, short_rent_price: 9800, bedrooms: 1, capacity: 3, rating: 4.8, review_num: 143, instant_book: true, tags: ['loft', '网红', '免押金'] },
	{ id: 1003, line: 'minsu', title: '田子坊石库门 · 两居', cover: img('minsu3'), district: '黄浦区', subdistrict: '打浦桥', address: '泰康路 210 弄', metro: '9号线', metro_minutes: 6, day_price: 468, bedrooms: 2, capacity: 4, rating: 4.7, review_num: 98, tags: ['石库门', '家庭出游'] },
]

// ── 酒店（单元=物业，含房型）──
export const hotelList: HotelListItem[] = [
	{ id: 2001, line: 'hotel', title: '如元外滩精选酒店', cover: img('hotel1'), district: '黄浦区', subdistrict: '南京东路', address: '南京东路 100 号', metro: '2号线', metro_minutes: 4, from_price: 588, room_type_count: 4, rating: 4.8, review_num: 1203, star: 4, lat: 31.2397, lng: 121.4998 },
	{ id: 2002, line: 'hotel', title: '如元虹桥商务酒店', cover: img('hotel2'), district: '闵行区', subdistrict: '虹桥', address: '申长路 688 号', metro: '10号线', metro_minutes: 8, from_price: 428, room_type_count: 3, rating: 4.6, review_num: 856, star: 4 },
]

// ── 详情（按 id 就近合成）──
export function minsuDetail(id: number): MinsuDetail {
	const it = minsuList.find((x) => x.id === id) || minsuList[0]
	return { ...it, images: gallery('minsu' + id), desc: '整套独立空间，拎包入住。步行可达地铁与商圈，配备全套厨房与洗烘。', beds: 2, area: 55, house_rules: ['禁止吸烟', '禁止聚会', '入住 15:00 / 退房 12:00'], tags: [{ name: 'WiFi', icon: 'wifi' }, { name: '空调', icon: 'air-conditioner' }, { name: '洗衣机', icon: 'washer' }, { name: '厨房', icon: 'kitchen' }], is_favorited: false }
}
export function hotelDetail(id: number): HotelDetail {
	const it = hotelList.find((x) => x.id === id) || hotelList[0]
	return {
		...it, images: gallery('hotel' + id), desc: '如元自营酒店，标准化服务，24 小时前台。', check_in: '14:00', check_out: '12:00',
		facilities: [{ name: '免费停车', icon: 'parking' }, { name: 'WiFi', icon: 'wifi' }, { name: '电梯', icon: 'elevator' }, { name: '前台', icon: 'store' }],
		room_types: [
			{ id: id * 10 + 1, name: '高级大床房', price: it.from_price, capacity: 2, area: 28, bed: '1.8m 大床', amenities: ['免费早餐', '含税'], cover: img('rt' + id + '1'), stock: 5 },
			{ id: id * 10 + 2, name: '豪华双床房', price: it.from_price + 120, capacity: 2, area: 32, bed: '1.2m 双床', amenities: ['免费早餐'], cover: img('rt' + id + '2'), stock: 3 },
			{ id: id * 10 + 3, name: '行政套房', price: it.from_price + 460, capacity: 3, area: 55, bed: '2.0m 大床', amenities: ['行政酒廊', '免费早餐'], cover: img('rt' + id + '3'), stock: 1 },
		],
		is_favorited: false,
	}
}

// ── 可订日历（民宿 / 酒店房型 共用）──
// 按月合成逐日价 + 固定已订日（8/9/15/22/23），供 RyCalendar 与 computePrice 使用。
export function availability(basePrice: number, month?: string): AvailabilityResp {
	const m = month || ym(new Date())
	const days: DayAvailability[] = monthDates(m).map((date) => {
		const dow = new Date(date).getDay()
		const weekend = dow === 5 || dow === 6
		const price = weekend ? Math.round(basePrice * 1.2) : basePrice
		const dayNum = Number(date.slice(-2))
		const booked = [8, 9, 15, 22, 23].includes(dayNum)
		return { date, price, booked }
	})
	return {
		room_id: 0,
		title: '',
		company: 6,
		base_day_price: basePrice,
		month: m,
		days,
		discount: {
			day: { min_nights: 1, multiplier: 1.0 },
			week: { min_nights: 7, multiplier: 0.95 },
			month: { min_nights: 30, multiplier: 0.9 },
		},
	}
}
