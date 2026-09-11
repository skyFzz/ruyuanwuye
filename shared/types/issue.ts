// 问题反馈领域类型（与后端 issue_ schema 对齐）。
// 任何登录员工可提交 + 查看本人反馈；issue.manage 持有者（系统管理员/总经理）
// 查看全部、回复、关闭/重开。前端不单独门禁入口——列表/会话返回 can_manage 决定操作可见性。

export type IssueCategory = 'backend' | 'frontend' | 'other'
export type IssueStatus = 'open' | 'closed'

export interface Issue {
	id: number
	reporter_id: number
	reporter_name: string
	category: IssueCategory
	title: string
	body: string
	status: IssueStatus
	admin_response: string
	responder_name: string
	created_at: string
	updated_at: string
}

// 会话消息（一条回复）
export interface IssueMessage {
	id: number
	author_id: number
	author_name: string
	is_admin: boolean
	body: string
	created_at: string
}

export interface IssueListResp {
	issues: Issue[]
	can_manage: boolean
}
export interface IssueThreadResp {
	messages: IssueMessage[]
	can_manage: boolean
}

export const ISSUE_CATEGORIES: { value: IssueCategory; label: string }[] = [
	{ value: 'backend', label: '后端 / 数据' },
	{ value: 'frontend', label: '小程序 / 界面' },
	{ value: 'other', label: '其他' },
]

export function issueCategoryLabel(c: string): string {
	return ISSUE_CATEGORIES.find((x) => x.value === c)?.label ?? '其他'
}

export function issueStatusLabel(s: string): string {
	return s === 'closed' ? '已关闭' : '处理中'
}
