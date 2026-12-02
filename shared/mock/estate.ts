// 租房 · 买房线 mock 数据（出租 / 出售）。真机演示可把 picsum 换成 static/ 图片。
import type { RentListItem, SaleListItem, RentDetail, SaleDetail } from '@/shared/types/estate'

const img = (seed: string, w = 600, h = 400) => `https://picsum.photos/seed/${seed}/${w}/${h}`
const gallery = (seed: string, n = 5): { src: string }[] =>
	Array.from({ length: n }, (_, i) => ({ src: img(`${seed}-${i}`, 800, 600) }))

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
export function rentDetail(id: number): RentDetail {
	const it = rentList.find((x) => x.id === id) || rentList[0]
	return { ...it, images: gallery('rent' + id), desc: '南向采光，精装修，家电齐全，社区配套成熟，近地铁与商超。', renovation: '精装', deposit_note: `${it.pay_plan} · 半年起租`, housekeeper: { id: 9, name: '王管家', avatar: img('hk9', 100, 100) }, tags: [{ name: 'WiFi', icon: 'wifi' }, { name: '空调', icon: 'air-conditioner' }, { name: '电梯', icon: 'elevator' }] }
}
export function saleDetail(id: number): SaleDetail {
	const it = saleList.find((x) => x.id === id) || saleList[0]
	return { ...it, images: gallery('sale' + id), desc: '视野开阔，格局方正，业主诚心出售，看房方便。', toward: '朝南', ownership: '70 年', tax_note: '满五唯一', agent: { id: 5, name: '李经理', avatar: img('ag5', 100, 100), phone: '400-000-0000' } }
}
