import { http } from './client'
import { EP } from './endpoints'
import type {
	Issue,
	IssueListResp,
	IssueThreadResp,
	IssueCategory,
	IssueStatus,
} from '../types/issue'

export interface CreateIssueReq {
	category: IssueCategory
	title: string
	body: string
}

export const issueApi = {
	// 列表：本人反馈；issue.manage 持有者返回全部（后端按权限自动判定 + 返回 can_manage）。
	list: async (): Promise<IssueListResp> =>
		(await http.get<IssueListResp>(EP.issues)) ?? { issues: [], can_manage: false },
	// 提交新反馈（仅员工）。
	create: (body: CreateIssueReq) => http.post<{ id: number; message: string }>(EP.issues, body as any),
	// 会话：本人或管理员可读；返回 can_manage 决定「关闭/回复」可见性。
	thread: async (id: number): Promise<IssueThreadResp> =>
		(await http.get<IssueThreadResp>(EP.issueThread(id))) ?? { messages: [], can_manage: false },
	// 回复：管理员随时可回；报障人在未关闭时可回。
	reply: (id: number, body: string) => http.post<{ id: number; message: string }>(EP.issueMessages(id), { body }),
	// 关闭 / 重开（仅 issue.manage）。
	setStatus: (id: number, status: IssueStatus) =>
		http.post<{ message: string }>(EP.issueStatus(id), { status }),
}

export type { Issue }
