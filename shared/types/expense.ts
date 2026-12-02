// 报销领域类型 + 枚举（与后端 exp_ schema / v1.4.0 契约对齐）

// 对齐后端 expense_type_check（0055）：overpayment_refund 后端保留但报销台不再单列。
// 术语：前端「类目」= 后端 expense_type（同一枚举，仅改中文叫法）。
// ⚠️ 类目的**权威来源是后端** GET /api/ref/expense-categories（含 value/label）；此 union 仅为本地
//    TS 类型 + 端点未就绪时的降级兜底。后端返回未列入本 union 的新类目也能正常工作（运行期按字符串处理），
//    不要在前端**臆造**类目（如 payroll/工资 —— 未经确认，已移除）。
export type ExpenseType =
	| 'reimbursement'
	| 'rent_payment'
	| 'agency_fee'
	| 'purchase_payment'
	| 'deposit_refund'
	| 'overpayment_refund'
	| 'utility_payment'
	| 'commission'
	| 'brokerage_fee'
	| 'refund'
	| 'internal_transfer'
	| 'other_payment'
	// 后端若返回其它类目 value，运行期照常处理（label 以后端返回为准）。
	| (string & {})

export type BusinessLine = 'long_rent' | 'homestay' | 'general'

export type AttachmentPurpose =
	| 'invoice'
	| 'payment_proof'
	| 'authorization'
	| 'contract'
	| 'payment_qr'
	| 'other'

export type ApprovalStatus =
	| 'draft'
	| 'submitted'
	| 'in_review'
	| 'approved'
	| 'rejected'
	| 'auto_rejected'

export interface ExpenseTypeOption {
	value: ExpenseType
	label: string
}
// 顺序/文案对齐后端管理台 typeGrid（11 项）。desc 为选择提示。
export const EXPENSE_TYPES: (ExpenseTypeOption & { desc?: string })[] = [
	{ value: 'reimbursement', label: '报销', desc: '员工垫付，需发票' },
	{ value: 'rent_payment', label: '房租付款', desc: '需收款人/月租/周期/凭证' },
	{ value: 'agency_fee', label: '中介费', desc: '需收款人/凭证' },
	{ value: 'purchase_payment', label: '采购付款', desc: '需发票' },
	{ value: 'deposit_refund', label: '退押金', desc: '需付款凭证' },
	{ value: 'utility_payment', label: '水电煤', desc: '水电煤费用' },
	{ value: 'commission', label: '提成', desc: '员工业务提成/奖励' },
	{ value: 'brokerage_fee', label: '佣金', desc: '付外部渠道/经纪佣金' },
	{ value: 'refund', label: '退款', desc: '退客户房费，需付款凭证' },
	{ value: 'internal_transfer', label: '内部往来', desc: '主体间资金往来（不计损益）' },
	{ value: 'other_payment', label: '其他付款', desc: '其他支出' },
]

export const BUSINESS_LINES: { value: BusinessLine; label: string }[] = [
	{ value: 'long_rent', label: '长租' },
	{ value: 'homestay', label: '民宿' },
	{ value: 'general', label: '通用' },
]

// 提交报销时可选的业务线：仅 长租/民宿（general 为历史/导入数据保留，表单不可选）。
// 决定会计/出纳路由（会计-长租 vs 会计-民宿），后端强制二选一。
export const SUBMITTABLE_BUSINESS_LINES: { value: Exclude<BusinessLine, 'general'>; label: string }[] = [
	{ value: 'long_rent', label: '长租' },
	{ value: 'homestay', label: '民宿' },
]

export function businessLineLabel(bl: string): string {
	return BUSINESS_LINES.find((x) => x.value === bl)?.label ?? bl
}

export const ATTACHMENT_PURPOSES: { value: AttachmentPurpose; label: string }[] = [
	{ value: 'invoice', label: '发票' },
	{ value: 'payment_proof', label: '付款凭证' },
	{ value: 'payment_qr', label: '付款码' },
	{ value: 'authorization', label: '授权依据' },
	{ value: 'contract', label: '合同' },
	{ value: 'other', label: '其他' },
]

// 科目（ledger_subject）按类型给候选，单选下拉——对齐后端管理台 TYPE_SUBJECTS。
// 未列出的类型（brokerage_fee/internal_transfer/其他付款默认）回落到 DEFAULT_SUBJECTS 首项。
const REIMB_SUBJECTS = ['办公费', '交通费', '采购费', '维修费', '通讯费', '水电煤', '卫生打扫费', '网络费', '布草洗涤费', '其他']
const TYPE_SUBJECTS: Partial<Record<ExpenseType, string[]>> = {
	reimbursement: REIMB_SUBJECTS,
	purchase_payment: ['采购费'],
	rent_payment: ['房租'],
	agency_fee: ['中介费'],
	utility_payment: ['水电煤', '网络费', '物业费'],
	deposit_refund: ['押金'],
	commission: ['提成'],
	refund: ['房租'],
	other_payment: ['其他', '维护费', '运营费', '手续费', '税费', '物业费'],
}
export function subjectsForType(t: ExpenseType): string[] {
	return TYPE_SUBJECTS[t] ?? ['其他']
}

// 两级选择（后端单一事实源）：
//   第①步 类目 = 后端 expense_type（GET /api/ref/expense-categories → {value,label,desc?}[]）。
//   第②步 科目 = 该类目下的 ledger_subject（GET /api/ref/expense-subjects?category= → {code,name,type}[]）。
// 后端未就绪时用下方本地兜底表（EXPENSE_CATEGORIES_FALLBACK / EXPENSE_SUBJECTS_FALLBACK）。
export interface ExpenseCategory {
	value: ExpenseType // = 后端 expense_type（决定 required_field/attachment 规则 + 审批路由）
	label: string // 类目中文名（后端返回，如「房租付款」「中介费」）
	desc?: string // 卡片副标题提示
}
export interface ExpenseSubject {
	code: string // ledger_subject.code（= 名称，如 '房租'；提交进 expense_line.subject_code）
	name: string // 展示名（多数与 code 相同）
	type: ExpenseType // 该科目所属类目（= expense_type）；用于按类目过滤 + 提交 form.type
	desc?: string // 可选提示
}

// 类目卡片**降级兜底**（仅后端 /api/ref/expense-categories 未就绪时用）= 后端已有的 expense_type 枚举
// （EXPENSE_TYPES，非前端臆造）。真机/联调时以后端返回为准；此处不新增任何后端没有的类目。
export const EXPENSE_CATEGORIES_FALLBACK: ExpenseCategory[] = EXPENSE_TYPES.map((t) => ({
	value: t.value,
	label: t.label,
	desc: t.desc,
}))

// 科目 → 所属类目(expense_type) 的**降级兜底**映射（仅端点未就绪时用）。一个科目只归一个「主」类目。
const SUBJECT_TO_TYPE: Record<string, ExpenseType> = {
	房租: 'rent_payment',
	中介费: 'agency_fee',
	采购费: 'purchase_payment',
	押金: 'deposit_refund',
	提成: 'commission',
	佣金: 'brokerage_fee',
	内部往来: 'internal_transfer',
	水电煤: 'utility_payment',
	网络费: 'utility_payment',
	物业费: 'other_payment',
	维护费: 'other_payment',
	运营费: 'other_payment',
	手续费: 'other_payment',
	税费: 'other_payment',
	// 报销类（员工垫付、需发票）
	办公费: 'reimbursement',
	交通费: 'reimbursement',
	维修费: 'reimbursement',
	通讯费: 'reimbursement',
	卫生打扫费: 'reimbursement',
	布草洗涤费: 'reimbursement',
	其他: 'other_payment',
}
export function typeForSubject(code: string): ExpenseType {
	return SUBJECT_TO_TYPE[code] ?? 'other_payment'
}

// 本地**降级兜底**科目全表（仅后端 /api/ref/expense-subjects 未就绪时用）。type=所属类目。
export const EXPENSE_SUBJECTS_FALLBACK: ExpenseSubject[] = [
	{ code: '房租', name: '房租', type: 'rent_payment', desc: '需收款人/月租/周期/凭证' },
	{ code: '中介费', name: '中介费', type: 'agency_fee', desc: '需收款人/凭证' },
	{ code: '采购费', name: '采购费', type: 'purchase_payment', desc: '需发票' },
	{ code: '押金', name: '押金', type: 'deposit_refund', desc: '退押金/需付款凭证' },
	{ code: '水电煤', name: '水电煤', type: 'utility_payment' },
	{ code: '网络费', name: '网络费', type: 'utility_payment' },
	{ code: '物业费', name: '物业费', type: 'other_payment' },
	{ code: '提成', name: '提成', type: 'commission', desc: '员工业务提成/奖励' },
	{ code: '佣金', name: '佣金', type: 'brokerage_fee', desc: '付外部渠道/经纪佣金' },
	{ code: '内部往来', name: '内部往来', type: 'internal_transfer', desc: '主体间资金往来' },
	// 退款类目：科目仍用 ledger 的「房租」（退客户房费）；名称与付租的房租相同，无展示歧义。
	{ code: '房租', name: '房租', type: 'refund', desc: '退客户房费，需付款凭证' },
	{ code: '维护费', name: '维护费', type: 'other_payment' },
	{ code: '运营费', name: '运营费', type: 'other_payment' },
	{ code: '手续费', name: '手续费', type: 'other_payment' },
	{ code: '税费', name: '税费', type: 'other_payment' },
	{ code: '办公费', name: '办公费', type: 'reimbursement', desc: '员工垫付/需发票' },
	{ code: '交通费', name: '交通费', type: 'reimbursement', desc: '员工垫付/需发票' },
	{ code: '维修费', name: '维修费', type: 'reimbursement', desc: '员工垫付/需发票' },
	{ code: '通讯费', name: '通讯费', type: 'reimbursement', desc: '员工垫付/需发票' },
	{ code: '卫生打扫费', name: '卫生打扫费', type: 'reimbursement' },
	{ code: '布草洗涤费', name: '布草洗涤费', type: 'reimbursement' },
	{ code: '布草洗涤费', name: '布草洗涤费', type: 'other_payment', desc: '洗衣厂月结直付' },
	{ code: '其他', name: '其他', type: 'other_payment' },
]

// 从科目全表中按类目筛选（兜底/客户端过滤用；后端也提供 ?category= 过滤）。
export function subjectsForCategory(list: ExpenseSubject[], category: ExpenseType): ExpenseSubject[] {
	return list.filter((s) => s.type === category)
}

// 类目/类型的中文名。⚠️ 仅作**降级兜底**——展示时应优先用后端返回的类目 label
// （见各页 categoryLabel()：先查 fetched categories，再回落到此函数），避免前端硬编码文案与后端漂移。
export function expenseTypeLabel(t: string): string {
	return EXPENSE_TYPES.find((x) => x.value === t)?.label ?? t
}
export function purposeLabel(p: string): string {
	return ATTACHMENT_PURPOSES.find((x) => x.value === p)?.label ?? p
}

// 提交载荷
export interface ExpenseLineInput {
	subject_code?: string
	// 金额/月租：输入期为字符串（type=digit，不用 v-model.number 以免吞掉小数点），
	// 提交时由 buildForm 用 Number() 归一。
	amount?: number | string
	payee_name?: string
	room_id?: number // 归属房间（项目→楼栋→房间 级联选定）；后端据此派生业务线+入账，避免手打
	room_no?: string // 仅展示；后端以 room_id 派生权威房号
	monthly_rent?: number | string
	period_start?: string
	period_end?: string
	note?: string
}
export interface ExpenseAttachmentInput {
	media_id: number
	purpose: AttachmentPurpose
	note: string // 说明：该凭证的用途（后端强制非空，逐张填写）
}
// business_line 由报销人在第①步选择（长租/民宿），后端强制二选一并据此路由审批链
//（会计-长租 vs 会计-民宿）。导入的历史单为 general，由后端按 legacy bill_type 回填。
export interface SubmitExpenseReq {
	type: ExpenseType
	business_line: Exclude<BusinessLine, 'general'>
	entity_id?: number
	project_id?: number
	total_amount: number
	summary: string
	lines: ExpenseLineInput[]
	attachments: ExpenseAttachmentInput[]
}
export interface SubmitExpenseResp {
	id: number
	status: string
	message: string
}

// 列表项
export interface ExpenseListItem {
	id: number
	expense_no: string
	type: string
	type_label: string
	business_line: string
	total_amount: number
	summary: string
	approval_status: ApprovalStatus
	applicant: string
	created_at: string
}

// 详情
export interface ApprovalStep {
	// 审批轮次（1-based）：驳回后修改重提会开启新一轮，round 递增。
	round?: number
	step_no: number
	decision: 'approved' | 'rejected' | null
	decided_by: string | null
	reason: string | null
	// 通过时审批人留下的可选批注（后端 wf_.approval_step.comment）。
	comment?: string
	decided_at: string | null
	// 未决步骤的预期审批人：被钉的人 → "张三"；否则角色+在职持有者 → "财务经理（刘经理）"
	pending_approver?: string
	// 该节点职责动词：核验(会计) / 审批(财务/老板) / 打款(出纳)。
	action?: string
}

// 详情头（比列表行更丰富：含项目/楼房/房号/实体/申请人部门电话，及 edit-resubmit 回填用的 id）
export interface ExpenseHeaderDetail extends ExpenseListItem {
	business_label: string
	entity_id: number
	project_id: number
	entity: string
	project: string
	building: string // 楼房 — 明细行房间所属物业名（逗号分隔）
	unit: string // 房号 — 明细行房号
	applicant_dept: string
	applicant_phone: string
}

// 详情明细行
export interface ExpenseLineRow {
	subject: string
	category: string
	amount: number
	payee_name: string
	room_id: number | null
	room_no: string
	period: string // "YYYY-MM-DD → YYYY-MM-DD"（可空）
	monthly_rent: number | null
	note: string
}

// 详情附件行（含已服务的 URL + 用途标签；media_id 供 edit 流程原样保留而无需重传文件）
export interface ExpenseAttachmentRow {
	media_id: number | null
	purpose: string
	purpose_label: string
	url: string
	mime: string
	note: string
}

export interface ExpenseDetail {
	expense: ExpenseHeaderDetail
	lines: ExpenseLineRow[]
	attachments: ExpenseAttachmentRow[]
	steps: ApprovalStep[]
	// 当前查看者（=本人 owner）是否可「修改并重新提交」：
	// 仅 已驳回 或 审批中且尚无节点已决（首审前）为 true。非本人查看时后端不返回此字段。
	editable?: boolean
}

// 上传返回：统一定义在 types/media，此处 re-export 以兼容既有导入。
export type { MediaResp } from './media'
