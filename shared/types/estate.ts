// 租房 · 买房这条线（长租出租 / 出售）的展示模型。这里没有「下单」：
//   出租 rent → 单元=房间（appfolio 式），留资 / 意向，签约走合同
//   出售 sale → 单元=一套房（zillow 式），留资 / 预约看房
// 只被租房、买房页面（pages/rent、pages/sale）与 estate.api 使用。
// 订房的模型在 shared/types/stay.ts —— 两边互不 import。
import type { DetailShared, LineEntry, ListingBase } from './listing'

// 首页「租房 · 买房」区的入口。出租→如元公寓；出售暂不在首页开放入口。
export const ESTATE_LINES: LineEntry[] = [
	{ line: 'rent', name: '如元公寓', icon: 'apartment', desc: '长租房源 · 签约入住' },
]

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
