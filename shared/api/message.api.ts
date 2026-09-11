import { http } from './client'
import { EP } from './endpoints'
import { isMock } from './config'
import { mockMessages } from '../mock/handlers'
import type {
	ChatMessage,
	Conversation,
	PollResult,
	SendMessageReq,
	StartConversationReq,
	StartSupportReq,
	SupportResult,
} from '../types/message'

// 对齐 ruyuancloud v1.8.0 msg_ 契约：
//  GET  /api/conversations                       → Conversation[]
//  POST /api/conversations {kind,subject,with,…}  → {id}
//  GET  /api/conversations/{id}/messages?after=   → ChatMessage[]
//  POST /api/conversations/{id}/messages {body}   → {id}
//  GET  /api/conversations/{id}/poll?after=       → ChatMessage[]（长轮询，≤25s hold）
//  POST /api/conversations/{id}/read {up_to}      → {message}
// 页面统一消费 PollResult；真实后端 poll 无 typing，此处补 typing=false。
export const messageApi = {
	conversations: () =>
		isMock('messages')
			? mockMessages.conversations()
			: http.get<Conversation[]>(EP.conversations),

	start: (req: StartConversationReq) =>
		isMock('messages')
			? mockMessages.start(req)
			: http.post<{ id: number }>(EP.conversations, req as any),

	// 联系客服冷启动（无需 staff id；后端把会话放进项目共享池）。v1.11
	startSupport: (req: StartSupportReq = {}) =>
		isMock('messages')
			? mockMessages.startSupport(req)
			: http.post<SupportResult>(EP.supportConversations, req as any),

	messages: (conversationId: number, after = 0) =>
		isMock('messages')
			? mockMessages.messages(conversationId, after)
			: http.get<ChatMessage[]>(EP.conversationMessages(conversationId), { after }),

	// 后端只收 { body }；mock 额外字段（image/room）仅本地增强用。
	send: (req: SendMessageReq) =>
		isMock('messages')
			? mockMessages.send(req)
			: http.post<{ id: number }>(EP.conversationMessages(req.conversation_id), { body: req.body }),

	markRead: (conversationId: number, upTo: number) =>
		isMock('messages')
			? mockMessages.markRead(conversationId)
			: http.post<{ message: string }>(EP.conversationRead(conversationId), { up_to: upTo }).catch(() => ({ message: '' })),

	// 长轮询归一化：real → {messages, typing:false, cursor}; mock → 带 typing。
	poll: async (conversationId: number, afterId: number): Promise<PollResult> => {
		if (isMock('messages')) return mockMessages.poll(conversationId, afterId)
		const msgs = await http.get<ChatMessage[]>(EP.conversationPoll(conversationId), { after: afterId })
		const list = msgs || []
		const cursor = list.length ? list[list.length - 1].id : afterId
		return { messages: list, typing: false, cursor }
	},

	// mock 环境下图片消息不走真实 /api/media，直接用本地临时路径
	isMockMode: () => isMock('messages'),
}
