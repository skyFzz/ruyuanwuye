// 长租合同类型（对齐 ruyuancloud lease_，v1.6.0 / v1.27.0）

// 业务线（perf_type）：民宿短租 vs 长租。决定开票主体（甲方）。
export type BusinessLine = 'homestay' | 'long_rent'

export type LeaseStatus =
	| 'draft'
	| 'pending_sign'
	| 'signed'
	| 'active'
	| 'completed'
	| 'terminated'
	| 'closed'
	| 'declined'
	| 'expired'
	// 已重签替代（ruyuancloud 0097）：客户签署了「重签」版本后，原合同变为此状态；已收期次转入新合同。
	| 'superseded'
export type BillKind = 'deposit' | 'rent'
// 'cancelled'(已终止) = 合同解约/违约后，退租日之后才开始的未收期次被终止（ruyuancloud 0090）。
// 与 'waived'(减免) 分开：减免是我们免掉本该收的钱，终止是那段租期根本没发生。
export type BillStatus = 'scheduled' | 'due' | 'paid' | 'waived' | 'cancelled'

// 已实名客户（GET /api/lease-tenants?q=）——只返回完成实名认证、可作租客的客户。
export interface TenantMatch {
	customer_id: number
	name: string // 实名姓名
	phone: string
	id_no: string // 身份证号
}

// 起草合同（待签约）：POST /api/leases（lease.manage）—— 创建 pending_sign，不生成账单
// 注意（v1.27）：开票主体（甲方 entity）由后端根据 业务线 + 房源所属公司 派生。
// 注意（v1.66）：租客必须从已实名客户中选择 → 传 tenant_customer_id；后端以其实名信息
//   为准（tenant_name/phone/idno 由后端回填，前端传值仅作展示，不作数据源）。
// 物品交割清单项（后端 contract_inventory_item）。status：good|damaged|missing。
export interface InventoryItemInput {
	name: string
	qty?: number
	brand?: string
	unit_price?: number
	status?: 'good' | 'damaged' | 'missing'
	note?: string
}
// 生活费用底数（后端 contract_utility_baseline）。pay_mode：prepaid|postpaid。
export interface UtilityBaselineInput {
	item: string // 冷水 / 电 / 煤 …
	location?: string // 房间 …
	pay_mode?: 'prepaid' | 'postpaid'
	base_reading?: number | string // 输入期字符串，buildUtilities 用 Number() 归一
	note?: string
}

export interface SignLeaseReq {
	project_id?: number
	room_id: number
	tenant_customer_id: number // 必填：已实名客户 id（签约身份校验 + 仅本人可签）
	tenant_name?: string // 展示用；后端以实名为准
	tenant_phone?: string
	tenant_idno?: string
	start: string // YYYY-MM-DD
	end: string // YYYY-MM-DD（不含）
	// 金额字段：输入期在表单里是字符串（type=digit，不用 v-model.number 以免吞小数点），
	// 提交前由 onSubmit 用 Number() 归一。类型放宽为 number|string 以兼容两态。
	monthly_rent: number | string
	deposit?: number | string
	deposit_num?: number // 押X（0=无押金，-1=自定）
	rent_num?: number // 付几月（99=一次付清）
	// 水/电/煤气：按表计的单价（元/吨·度·方），写入合同文本，不计入分期账单。
	water_rate?: number | string
	electric_rate?: number | string
	gas_rate?: number | string
	// 物品交割清单 + 生活费用底数（对齐后端 Draft items[]/utilities[]，写入合同附件，不计账单）。
	items?: InventoryItemInput[]
	utilities?: UtilityBaselineInput[]
	supplement?: string // 补充条款（自由文本，追加到模板合同 ${supplement}）
	note?: string
	business_line?: BusinessLine | '' // ''=按租期自动判定（≥3月长租，<3月民宿）
}

// 物品交割清单预置词表（复刻旧系统 + 后端管理台 INV_PRESETS）。勾中即为一条清单项。
export const INVENTORY_PRESETS = [
	'空调', '空调遥控器', '1.5米床', '1.8米床', '单人床', '床垫', '衣柜', '书桌', '椅子',
	'沙发', '茶几', '餐桌', '冰箱', '洗衣机', '热水器', '油烟机', '燃气灶', '微波炉',
	'电视', '路由器', '窗帘', '晾衣架', '马桶', '热水壶', '锅具',
]
// 生活费用底数默认行（水/电/煤，位置=房间，后付费，底数 0）。
export const UTILITY_PRESETS: UtilityBaselineInput[] = [
	{ item: '冷水', location: '房间', pay_mode: 'postpaid', base_reading: 0 },
	{ item: '电', location: '房间', pay_mode: 'postpaid', base_reading: 0 },
	{ item: '煤', location: '房间', pay_mode: 'postpaid', base_reading: 0 },
]

// 按租期自动判定业务线（镜像后端 BusinessLineFor：round(days/30)，≥3月=长租）。
export function businessLineFor(start: string, end: string): { line: BusinessLine; months: number } {
	const s = new Date(start).getTime()
	const e = new Date(end).getTime()
	const months = Math.round((e - s) / (30 * 864e5))
	return { line: months < 3 ? 'homestay' : 'long_rent', months }
}

export const BUSINESS_LINE_LABEL: Record<BusinessLine, string> = {
	homestay: '民宿',
	long_rent: '长租',
}

// 甲方/收款主体预览（GET /api/leases/entity-preview 返回）——后端用与起草**同一** ResolveBillingEntity
// 规则算出，展示文案（业务线 + 开票主体名）以此为准，绝不前端硬编码，保证与实际生成的合同一致。
export interface EntityPreview {
	business_line: BusinessLine // homestay(民宿) | long_rent(长租)
	months: number // 按 ≥3月 规则计的月数
	entity_id: number
	entity_name: string // 开票主体（甲方）全称，直接展示
}

export interface SignLeaseResp {
	contract_no: string
	status: LeaseStatus // 起草后为 pending_sign
	bill_count: number // 起草时为 0（客户签约后才生成）
}

// 签约状态跟踪：GET /api/leases/{id}/sign-status（签约口令已移除）
export interface SignStatusResp {
	contract_no: string
	status: LeaseStatus
	signed_at: string
	declined_at: string
	decline_reason: string
}

export interface ContractRow {
	id: number
	contract_no: string
	property: string
	room_no: string
	tenant_name: string
	tenant_phone: string
	term: string
	monthly_rent: number
	deposit: number
	pay_plan: string
	status: LeaseStatus
	// 重签链（0097）：本合同重签自哪份 / 被哪份替代 / 正在等客户签的重签版本。无则不下发。
	amends_contract_no?: string
	superseded_by_contract_no?: string
	open_amendment_no?: string
}

export interface BillRow {
	id?: number // lease_bill_id（支付对象）；已签合同的账单有值，签约前预览无值
	period_no: number
	kind: BillKind
	period: string
	due_date: string
	amount: number
	status: BillStatus
}

export interface LeaseDetail {
	contract: ContractRow
	entity: string // 甲方（开票主体）名称
	project: string
	signatory: string // 经办业务员姓名
	signatory_phone?: string
	business_line?: BusinessLine
	deposit_num?: number
	rent_num?: number
	// 水/电/煤气单价（元/吨·度·方），合同文本用；无表示未设。
	water_rate?: number
	electric_rate?: number
	gas_rate?: number
	supplement?: string // 补充条款
	// 标识符（供「编辑待签约」预填 SignInput）：房源/项目/租客/租期。
	room_id?: number
	project_id?: number
	tenant_customer_id?: number
	start_date?: string // 起租日 YYYY-MM-DD
	end_date?: string // 到期日（含当天）YYYY-MM-DD
	// 物品交割清单 + 生活费用底数 明细（供「编辑待签约」预填；与 RenewTemplate 同形状）。
	items?: { name: string; qty: number; brand: string; unit_price: number; status: string; note: string }[]
	utilities?: { item: string; location: string; pay_mode: string; base_reading: number; note: string }[]
	// pending_sign 合同：bills 为「预览」分期（后端按同一算法预算，签约后才落库）。
	bills: BillRow[]
	// 解约记录：仅当本系统办过解约(违约/提前退租)时下发；旧库导入的「已解约」合同为 null，
	// 只有状态没有事实，所以界面不要替它编造退租日。合同的「租期」始终是签约租期，不被改写。
	termination?: Termination | null
	// 重签链的合同 id（0097），供跳转。
	amendment?: { amends_contract_id?: number; superseded_by_contract_id?: number; open_amendment_id?: number; superseded_at?: string }
}


// 发起重签的返回：新合同（待签约）+ 需财务另行处理的金额差异提示。
export interface AmendResp extends SignLeaseResp {
	id: number
	warnings: string[]
}

// 解约/违约 记录（GET /api/leases/{id}.termination，ruyuancloud 0090）。
export interface Termination {
	terminated_on: string // 实际退租日（含当日）
	vacant_from: string // = terminated_on + 1 天，房源可再出租之日
	terminated_at: string // 办理时间
	kind: 'tenant_breach' | 'landlord_breach' | 'mutual' | 'other'
	kind_label: string // 乙方违约（租客）/ 甲方违约（我方）/ 协商解除 / 其他
	reason: string
	penalty_amount: number // 违约金，仅记录（不生成账单、不入账）
	operator: string // 经办人姓名
}

export const LEASE_STATUS_LABEL: Record<LeaseStatus, string> = {
	draft: '草稿',
	pending_sign: '待签约',
	signed: '已签约',
	active: '生效中',
	completed: '已到期',
	terminated: '已解约',
	closed: '已关闭',
	declined: '已拒签',
	expired: '已过期',
	superseded: '已重签替代',
}

export function leaseStatusType(s: LeaseStatus): 'success' | 'warning' | 'danger' | 'primary' | 'default' {
	switch (s) {
		case 'signed':
		case 'active':
			return 'success'
		case 'pending_sign':
			return 'warning'
		case 'draft':
			return 'primary'
		case 'terminated':
		case 'declined':
			return 'danger'
		default:
			return 'default'
	}
}

export const BILL_STATUS_LABEL: Record<BillStatus, string> = {
	scheduled: '待到期',
	due: '已到期',
	paid: '已付',
	waived: '已免',
	cancelled: '已终止',
}

// 付款方式选项（押X付Y）。value=-1 表示「自定押金」：金额手动输入、不按月数派生。
export const DEPOSIT_NUM_OPTIONS = [
	{ value: 0, label: '无押金' },
	{ value: 1, label: '押1' },
	{ value: 2, label: '押2' },
	{ value: 3, label: '押3' },
	{ value: -1, label: '自定' },
]

// 押N付M 展示文案（镜像后端 pay_plan 生成，仅展示）。deposit_num=-1 为自定押金。
export function payPlanText(depositNum: number, rentNum: number): string {
	const pay = rentNum === 99 ? '一次付清' : `付${rentNum}`
	if (depositNum === -1) return `自定押金·${pay}`
	if (depositNum === 0) return `无押金·${pay}`
	return `押${depositNum}${pay}`
}
export const RENT_NUM_OPTIONS = [
	{ value: 1, label: '付1' },
	{ value: 2, label: '付2' },
	{ value: 3, label: '付3' },
	{ value: 6, label: '付6' },
	{ value: 12, label: '付12' },
	{ value: 99, label: '一次付清' },
]
