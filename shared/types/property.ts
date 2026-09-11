// 房源 / 房间 类型（对齐 ruyuancloud prop_ / book_，v1.6.0）

export type UsageMode = 'both' | 'hotel' | 'lease' | 'sell'
export type RoomStatus = 'available' | 'maintenance' | 'disabled'
export type Occupancy = 'vacant' | 'reserved' | 'rented'

// 房间（属于某物业，隶属某房型）。瘦信息：房号 + 状态；展示详情继承所属房型。
// v1.47 价格拆三档（0047），旧 base_price 已废弃 → 用 daily/short_rent/long_rent。
export interface RoomBrief {
	id: number
	public_id: string
	room_no: string
	room_type_id: number | null // 归组用：同房型的房间聚成一组
	type_name: string
	bedrooms: number | null // 户型·室（组头展示）
	living_rooms: number | null // 户型·厅
	area_sqm: number | null // 面积 m²
	daily_price: number // 日均价 元/晚
	short_rent_price: number // 短租价 元/月（<3月）
	long_rent_price: number // 长租价 元/月（≥3月）
	status: RoomStatus // 运营状态（人工）
	status_note: string
	occupancy?: Occupancy // 占用（系统按订单/合同推导）
	is_listed: boolean
}

export interface Property {
	id: number
	public_id: string
	name: string
	address: string
	entity_id: number
	project_id: number
	is_listed: boolean
	// 整栋运营（酒店委托）+ 运营方主体；行政区划 + 收房日期 + 对客形态（编辑表单回填用）
	is_operated?: boolean
	operator_entity_id?: number | null
	operator_name?: string
	listing_mode?: ListingMode | ''
	country_id?: number | null
	province_id?: number | null
	city_id?: number | null
	district_id?: number | null
	subdistrict_id?: number | null
	district_name?: string
	subdistrict_name?: string
	acquired_on?: string
	// ⚠️ 后端 `json:"rooms,omitempty"`：无房间的楼栋返回时**无此字段**（undefined）。声明为可选，
	// 强制调用方 `rooms?.length` / `rooms || []` 兜底，避免读 undefined.length 渲染崩溃。
	rooms?: RoomBrief[]
}

// 对客形态（listing_mode）：民宿/酒店/出租/出售
export type ListingMode = 'homestay' | 'hotel' | 'rent' | 'sale'
export const LISTING_MODE_OPTIONS: { value: ListingMode; label: string }[] = [
	{ value: 'homestay', label: '民宿' },
	{ value: 'rent', label: '出租' },
	{ value: 'hotel', label: '酒店' },
	{ value: 'sale', label: '出售' },
]
export function listingModeLabel(m?: string): string {
	return LISTING_MODE_OPTIONS.find((x) => x.value === m)?.label ?? (m || '—')
}

// 行政区划节点（GET /api/ref/areas?level=&parent=）。level: 1国 2省/直辖市 3市 4区县 5街道镇。
export interface AreaNode {
	id: number
	code: string
	name: string
	level: number
	parent_id: number
}

// 删除前依赖预检（GET /api/properties/{id}/deps · /api/rooms/{id}/deps）
export interface DepsResp {
	deps: Record<string, number> & { blocking: number }
	can_delete: boolean
	summary: string
}

// 逐日可用性 + 价格（GET /api/book/availability）
export interface AvailDay {
	date: string // YYYY-MM-DD
	price: number
	available: boolean
}

export const USAGE_LABEL: Record<UsageMode, string> = {
	both: '可短租可长租',
	hotel: '仅短租',
	lease: '仅长租',
	sell: '代售',
}
export const OCCUPANCY_LABEL: Record<Occupancy, string> = {
	vacant: '空置',
	reserved: '已预订',
	rented: '已租/入住',
}
export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = {
	available: '空闲',
	maintenance: '维修',
	disabled: '停用',
}
export function roomStatusType(s: RoomStatus): 'success' | 'warning' | 'danger' | 'default' {
	if (s === 'available') return 'success'
	if (s === 'maintenance') return 'warning'
	if (s === 'disabled') return 'danger'
	return 'default'
}

export const USAGE_OPTIONS: { value: UsageMode; label: string }[] = [
	{ value: 'both', label: '可短租可长租' },
	{ value: 'lease', label: '仅长租' },
	{ value: 'hotel', label: '仅短租' },
]

// 房间是否可用于短租 / 长租
export function canShortstay(m: UsageMode): boolean {
	return m === 'both' || m === 'hotel'
}
export function canLongRent(m: UsageMode): boolean {
	return m === 'both' || m === 'lease'
}

// 参考数据：项目（GET /api/ref/projects）
export interface ProjectLookup {
	id: number
	name: string
	code?: string
	business_type?: string // 业务类别 partnership|wholly_owned|managed；'' = 未归类（后端 0071）
}

// 项目选择列表按「业务类别」分组展示的**固定顺序**（合伙 → 全资 → 运营 → 未归类）。
// 注意：仅用于排序/分组，**不向用户展示类别名**（业务要求：隐藏分组含义）。
const BUSINESS_TYPE_ORDER: Record<string, number> = {
	partnership: 0, // 合伙 → 如元精选
	wholly_owned: 1, // 全资 → 如元物业
	managed: 2, // 运营 → 运营方
	'': 3, // 未归类
}

// 把项目按业务类别的固定顺序重排，组内保持原有顺序（稳定排序）。
// 返回重排后的扁平列表；调用方可用 isGroupBoundary 判断是否在两组之间加分隔线。
export function orderProjectsByType<T extends { business_type?: string }>(list: T[]): T[] {
	const rank = (p: T) => BUSINESS_TYPE_ORDER[p.business_type || ''] ?? 3
	return list
		.map((p, i) => ({ p, i })) // 记录原始下标做稳定排序
		.sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
		.map((x) => x.p)
}

// 相邻两项是否跨组（业务类别不同）——用于在列表里插入一条淡分隔线，但不显示组名。
export function isProjectGroupBoundary(
	prev: { business_type?: string } | undefined,
	cur: { business_type?: string }
): boolean {
	if (!prev) return false
	return (prev.business_type || '') !== (cur.business_type || '')
}

// 房型（GET /api/properties/{id}/room-types）—— 客户端「房源详情」的承载体。
export interface RoomType {
	id: number
	name: string
	daily_price: number
	short_rent_price: number
	long_rent_price: number
	max_occupancy: number
	bedrooms: number | null
	living_rooms: number | null
	beds: number | null
	area_sqm: number | null
	rating: number | null
	amenities: string[]
	house_rules: string[]
	description: string
	check_in_time: string
	check_out_time: string
	cover_url: string
	room_count: number
}

// 新建/编辑房型请求体（POST /api/room-types + property_id；PATCH /api/room-types/{id}）
export interface RoomTypeInput {
	property_id?: number // 仅创建时带
	name: string
	// 价格/面积：输入期为字符串（type=digit，不用 v-model.number 以免吞小数点），save 时 Number() 归一。
	daily_price: number | string
	short_rent_price: number | string
	long_rent_price: number | string
	max_occupancy: number
	bedrooms?: number | null
	living_rooms?: number | null
	beds?: number | null
	area_sqm?: number | string | null
	rating?: number | null
	amenities: string[]
	house_rules: string[]
	description: string
	check_in_time: string
	check_out_time: string
}

// 批量改派房型：POST /api/rooms/reassign
export interface ReassignReq {
	room_ids: number[]
	room_type_id: number
}

// 房间详情（GET /api/rooms/{id}）
export interface RoomDetail {
	id: number
	room_no: string
	property_id?: number
	property_name: string
	room_type_id: number | null
	type_name: string
	daily_price: number
	short_rent_price: number
	long_rent_price: number
	status: RoomStatus
	status_note: string
	occupancy: Occupancy
	is_listed?: boolean
	// 收款主体（后端按 运营方 / 房间 owner / 项目默认 解析）
	entity_id?: number
	entity_name?: string
	is_operated?: boolean
	operator_name?: string
}

// 房屋配置 / 入住须知 词表（对齐后端 RT_AMENITIES / RT_RULES）
export const RT_AMENITIES: { value: string; label: string }[] = [
	{ value: 'wifi', label: 'WiFi' }, { value: 'ac', label: '空调' }, { value: 'washer', label: '洗衣机' },
	{ value: 'kitchen', label: '厨房' }, { value: 'fridge', label: '冰箱' }, { value: 'tv', label: '电视' },
	{ value: 'heater', label: '热水器' }, { value: 'elevator', label: '电梯' }, { value: 'parking', label: '停车位' },
	{ value: 'balcony', label: '阳台' }, { value: 'gym', label: '健身房' }, { value: 'pet', label: '可养宠物' },
]
// 后端 house_rules 存中文标签（RT_RULES value=中文），此处直接用标签作值。
export const RT_RULES: string[] = ['禁止吸烟', '禁止聚会', '禁止宠物', '需实名登记']

// 新建房间：POST /api/rooms（property.manage）。用途已废弃（0051）——房间只有房号+房型。
export interface CreateRoomReq {
	property_id: number
	room_no: string
	room_type_id?: number | null
}

// 新建/编辑楼房：POST /api/properties · PATCH /api/properties/{id}（property.manage）。
// name = 楼房地址（楼房名称即地址）。行政区划三级可空（只填到区/街道其一即可）。
// is_operated=true（整栋作为酒店委托运营）时必须带 operator_entity_id（运营方）。
export interface PropertyInput {
	name: string
	address?: string // 与 name 同（冗余），前端用 name 填两者
	entity_id?: number // 默认主体（不填后端默认 1；实际收款主体由所属项目决定）
	project_id: number
	province_id?: number | null
	city_id?: number | null
	district_id?: number | null
	subdistrict_id?: number | null
	acquired_on?: string | null // 收房日期 YYYY-MM-DD
	listing_mode?: ListingMode | '' // 对客形态；'' = 不改（编辑时）
	is_operated?: boolean
	operator_entity_id?: number | null
}
// 兼容旧名（browse 里旧引用）
export type CreatePropertyReq = PropertyInput


// 编辑房间：PATCH /api/rooms/{id}
export interface UpdateRoomReq {
	room_no: string
	room_type_id?: number | null
}
