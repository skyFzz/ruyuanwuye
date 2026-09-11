// 项目 / 业务板块（business_model）类型 —— 对齐 ruyuancloud ref_ (v1.13.0)
import type { UsageMode } from './property'

// 业务板块（GET /api/ref/business-models）
export interface BusinessModel {
	code: string
	name: string
	description: string
	allowed_usage: UsageMode[] // 该板块默认允许的房间用途子集 ⊆ {hotel,lease}
}

// 项目列表行（GET /api/projects）
export interface ProjectRow {
	id: number
	code: string
	name: string
	group_id: number | null
	group_name: string
	entity_id: number
	entity_name: string
	business_model: string // code；'' = 未分类
	business_model_name: string
	business_type: string // 业务类别 partnership|wholly_owned|managed；'' = 未归类（后端 0071，取代 kind）
	sort?: number // 类别内人工排序序号
	status: string
	acquired_on: string
	terminated_on: string
	// 出租期拆分（0078）：详情/列表返回，用于编辑表单回填。
	split_short_stay?: boolean
	short_stay_entity_id?: number | null
	short_stay_entity_name?: string
	property_count: number
	room_count: number
	lease_count: number
	booking_count: number
}

// 参考下拉
export interface EntityLookup {
	id: number
	code: string // 主体代码：ruyuan/jingxuan/youze/wenshu/… ；unassigned=待定主体
	name: string
}
export interface GroupLookup {
	id: number
	name: string
}

// 业务类别（business_type，migration 0071）：仅用于分组/展示，**不再决定收款主体**。
// '' = 未归类。code↔label 与后端 index.html PROJ_BT 对齐。
export const BUSINESS_TYPE_OPTIONS: { value: string; label: string }[] = [
	{ value: '', label: '未归类' },
	{ value: 'partnership', label: '合伙' },
	{ value: 'wholly_owned', label: '全资' },
	{ value: 'managed', label: '运营' },
]
export function businessTypeLabel(v: string): string {
	return BUSINESS_TYPE_OPTIONS.find((x) => x.value === (v || ''))?.label ?? '未归类'
}

export type ProjectStatus = 'active' | 'planned' | 'terminated'
export const PROJECT_STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
	{ value: 'active', label: '运营中' },
	{ value: 'planned', label: '筹备中' },
	{ value: 'terminated', label: '已终止' },
]
export function projectStatusLabel(v: string): string {
	return PROJECT_STATUS_OPTIONS.find((x) => x.value === v)?.label ?? v
}

// 新建/编辑项目载荷（POST /api/projects · PATCH /api/projects/{id}，project.manage）。
// 对齐后端管理台单表单（index.html 新建/编辑项目）。
// - code：新建恒传 ''（后端自动生成 p<8hex>）；编辑时后端忽略（编号不可改）。
// - legal_entity_id：默认收款主体（合同/预订甲方，≥3月或不拆分时用它）——必填。
// - business_type：业务类别（仅分组展示）。
// - split_short_stay=true 时，出租<3月 走 short_stay_entity_id（运营主体 优泽/文述），≥3月 走 legal_entity_id。
// - status=terminated 时应带 terminated_on。
export interface ProjectInput {
	code: string
	name: string
	legal_entity_id: number
	business_type: string // ''|partnership|wholly_owned|managed
	group_id?: number | null
	status: ProjectStatus
	terminated_on?: string | null
	acquired_on?: string | null
	split_short_stay: boolean
	short_stay_entity_id?: number | null
	sort?: number // 编辑时回传原值；新建 0（排序由列表拖拽维护，miniapp 不改）
}

// 删除前依赖预检（GET /api/projects/{id}/deps）
export interface ProjectDeps {
	deps: { properties: number; rooms: number; expenses: number; leases: number; reservations: number; cash_txns: number; blocking: number }
	can_delete: boolean
	summary: string
}
