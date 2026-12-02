import { http } from './client'
import { EP } from './endpoints'
import type {
	SubmitExpenseReq,
	SubmitExpenseResp,
	ExpenseListItem,
	ExpenseDetail,
	ExpenseCategory,
	ExpenseSubject,
	ExpenseType,
} from '../types/expense'
import {
	EXPENSE_CATEGORIES_FALLBACK,
	EXPENSE_SUBJECTS_FALLBACK,
	subjectsForCategory,
	typeForSubject,
} from '../types/expense'

export interface ListAllFilter {
	status?: string
	type?: string
	applicant?: string
}

export interface SaveDraftResp {
	id: number
	expense_no: string
	status: 'draft'
	message: string
}

// 审批决策返回：status=本单最终状态（in_review 表示还有下一节点），message=后端文案。
export interface DecideResp {
	status: string
	message: string
}

export const expenseApi = {
	submit: (body: SubmitExpenseReq) => http.post<SubmitExpenseResp>(EP.expenses, body),
	// 修改并重新提交（本人限定；仅「未开始审批」或「已驳回」可改）：PUT /api/expenses/{id}。
	// 后端替换 header/明细/附件并开启新一轮审批（旧轮保留为历史）。
	// 403=非本人 / 409=当前不可修改 / 400=补全项或业务线 —— 由 client 透传后端 message。
	editResubmit: (id: number, body: SubmitExpenseReq) =>
		http.put<SubmitExpenseResp>(EP.expense(id), body as any),
	// 后端空列表返回 data:null，统一 coerce 为 []。status 不传 = 除草稿外的全部；'draft' = 草稿箱。
	listMine: async (status?: string) =>
		(await http.get<ExpenseListItem[]>(EP.expensesMine, status ? { status } : undefined)) ?? [],
	// 草稿箱：只需类目+业务线即可保存（金额/明细/附件都可以先空着），不进审批、仅本人可见。
	// id 省略 = 新建草稿。提交草稿用 editResubmit（后端校验通过后分配 BX 单号并开始审批）。
	saveDraft: (body: SubmitExpenseReq, id?: number) =>
		id
			? http.put<SaveDraftResp>(EP.expenseDraft(id), body as any)
			: http.post<SaveDraftResp>(EP.expenseDrafts, body as any),
	deleteDraft: (id: number) => http.del<{ message: string }>(EP.expenseDraft(id)),
	draftCount: async () => (await http.get<{ count: number }>(EP.expenseDraftCount))?.count ?? 0,
	listAll: async (f?: ListAllFilter) =>
		(await http.get<ExpenseListItem[]>(EP.expensesAll, f as any)) ?? [],
	detail: (id: number) => http.get<ExpenseDetail>(EP.expense(id)),
	// 待我审批：GET /api/approvals/inbox（expense.act）→ 与列表同形状 ExpenseRow[]。
	inbox: async () => (await http.get<ExpenseListItem[]>(EP.approvalsInbox)) ?? [],
	// 通过 / 驳回：以报销单 id 为 URL 段；驳回后端强制 reason（缺失→400 驳回必须填写原因）。
	// 通过时 comment 为可选批注（后端存入 wf_.approval_step.comment，在详情审批流程渲染）。
	approve: (id: number, comment?: string) =>
		http.post<DecideResp>(EP.approve(id), { comment: comment || '' }),
	reject: (id: number, reason: string) =>
		http.post<DecideResp>(EP.reject(id), { reason }),
	// 第①步 类目卡片（单一事实源）：GET /api/ref/expense-categories → {value,label,desc?}[]。
	// label 一律以后端返回为准（前端不硬编码类目文案）。未就绪(404/网络错误/空)时回落
	// EXPENSE_CATEGORIES_FALLBACK（= 后端已有 expense_type 枚举，非臆造类目）。见 spec 17。
	categories: async (): Promise<ExpenseCategory[]> => {
		try {
			const rows = await http.get<Partial<ExpenseCategory>[]>(EP.refExpenseCategories)
			if (!rows || !rows.length) return EXPENSE_CATEGORIES_FALLBACK
			return rows
				.map((r) => ({ value: r.value as ExpenseType, label: r.label || String(r.value || ''), desc: r.desc }))
				.filter((r) => r.value)
		} catch {
			return EXPENSE_CATEGORIES_FALLBACK
		}
	},
	// 第②步 科目（可按类目过滤）：GET /api/ref/expense-subjects[?category=] → {code,name,type,desc?}[]。
	// 未就绪时回落 EXPENSE_SUBJECTS_FALLBACK（有 category 时本地按 type 过滤）。
	// 兼容后端仅返回 {code,name}（无 type）时用 typeForSubject 补类目。
	subjects: async (category?: ExpenseType): Promise<ExpenseSubject[]> => {
		try {
			const rows = await http.get<Partial<ExpenseSubject>[]>(
				EP.refExpenseSubjects,
				category ? { category } : undefined
			)
			if (!rows || !rows.length) {
				return category ? subjectsForCategory(EXPENSE_SUBJECTS_FALLBACK, category) : EXPENSE_SUBJECTS_FALLBACK
			}
			const mapped = rows
				.map((r) => ({
					code: r.code || r.name || '',
					name: r.name || r.code || '',
					type: (r.type as ExpenseType) || typeForSubject(r.code || r.name || ''),
					desc: r.desc,
				}))
				.filter((r) => r.code)
			// 后端若未按 category 过滤（老实现/忽略参数），前端再按 type 收敛一次。
			return category ? mapped.filter((s) => s.type === category) : mapped
		} catch {
			return category ? subjectsForCategory(EXPENSE_SUBJECTS_FALLBACK, category) : EXPENSE_SUBJECTS_FALLBACK
		}
	},
}
