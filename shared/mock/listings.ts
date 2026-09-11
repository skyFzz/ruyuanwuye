// 四业务线 mock 数据（民宿/酒店/出租/出售）。真机演示可把 picsum 换成 static/ 图片。
import type {
	MinsuListItem,
	HotelListItem,
	RentListItem,
	SaleListItem,
	MinsuDetail,
	HotelDetail,
	RentDetail,
	SaleDetail,
} from '@/shared/types/listing'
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

// ── 出租（单元=房间）──
export const rentList: RentListItem[] = [
	{ id: 3001, line: 'rent', title: '陆家嘴精装两房 · 拎包入住', cover: img('rent1'), district: '浦东新区', subdistrict: '陆家嘴', address: '东方路 500 弄', metro: '2号线', metro_minutes: 7, month_price: 9800, layout: '2室1厅', area: 89, toward: '朝南', floor: '18/32层', available_from: '2026-08-01', pay_plan: '押一付三' },
	{ id: 3002, line: 'rent', title: '曹家渡开间 · 地铁口', cover: img('rent2'), district: '静安区', subdistrict: '曹家渡', address: '万航渡路 888 号', metro: '13号线', metro_minutes: 2, month_price: 5200, layout: '开间', area: 42, toward: '朝东', floor: '6/11层', available_from: '2026-07-20', pay_plan: '押一付一' },
	{ id: 3003, line: 'rent', title: '莘庄三房 · 家庭优选', cover: img('rent3'), district: '闵行区', subdistrict: '莘庄', address: '莘朱路 168 弄', metro: '1号线', metro_minutes: 10, month_price: 7600, layout: '3室2厅', area: 120, toward: '南北', floor: '9/18层', available_from: '2026-09-01', pay_plan: '押一付三' },
]

// ── 出售（单元=物业/单元）──
export const saleList: SaleListItem[] = [
	{ id: 4001, line: 'sale', title: '滨江豪宅 · 一线江景三房', cover: img('sale1'), district: '徐汇区', subdistrict: '滨江', address: '龙腾大道 2588 号', metro: '11号线', metro_minutes: 6, total_price: 18800000, unit_price: 135000, area: 139, layout: '3室2厅2卫', floor: '25/42层', year_built: 2019 },
	{ id: 4002, line: 'sale', title: '中山公园两房 · 满五唯一', cover: img('sale2'), district: '长宁区', subdistrict: '中山公园', address: '长宁路 1000 弄', metro: '2号线', metro_minutes: 5, total_price: 7200000, unit_price: 92000, area: 78, layout: '2室1厅', floor: '11/18层', year_built: 2008 },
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
export function rentDetail(id: number): RentDetail {
	const it = rentList.find((x) => x.id === id) || rentList[0]
	return { ...it, images: gallery('rent' + id), desc: '南向采光，精装修，家电齐全，社区配套成熟，近地铁与商超。', renovation: '精装', deposit_note: `${it.pay_plan} · 半年起租`, housekeeper: { id: 9, name: '王管家', avatar: img('hk9', 100, 100) }, tags: [{ name: 'WiFi', icon: 'wifi' }, { name: '空调', icon: 'air-conditioner' }, { name: '电梯', icon: 'elevator' }] }
}
export function saleDetail(id: number): SaleDetail {
	const it = saleList.find((x) => x.id === id) || saleList[0]
	return { ...it, images: gallery('sale' + id), desc: '视野开阔，格局方正，业主诚心出售，看房方便。', toward: '朝南', ownership: '70 年', tax_note: '满五唯一', agent: { id: 5, name: '李经理', avatar: img('ag5', 100, 100), phone: '400-000-0000' } }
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
