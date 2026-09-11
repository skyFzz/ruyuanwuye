// 消息域类型 —— 客户↔管家/客服会话。
// 对齐后端 ruyuancloud v1.8.0 `msg_` 契约（GET/POST /api/conversations*）。
// 鉴权按「会话成员」，客户与员工同为 iam_.account；长轮询传输。

// ── 会话（GET /api/conversations 返回行） ──
export interface Conversation {
	id: number
	kind: ConversationKind // support（客户↔员工）| internal（员工↔员工）
	subject: string
	status: ConversationStatus
	last_message: string
	last_at: string // 'YYYY-MM-DD HH:MM'
	unread: number
	peer: string // 对方显示名（员工 real_name / 客户 nickname）
	// 前端便利字段（后端不返回；列表头像用名字首字生成）
	peer_avatar?: string
}

export type ConversationKind = 'support' | 'internal'
export type ConversationStatus = 'open' | 'closed'

// ── 消息 ──
// 后端 message.kind 仅 'text' | 'system'。'image'/'room' 为前端 mock 增强，
// 真实后端不持久化（发送时降级为 text 或仅 mock 模式可用）。
export type MessageKind = 'text' | 'system' | 'image' | 'room'

// 后端 GET .../messages、/poll 返回的原始消息
export interface ChatMessage {
	id: number
	sender_account_id: number | null // null = 系统消息
	sender_name: string
	kind: MessageKind
	body: string // 文本内容（image 时为图片 url；room 时为房源标题，见下方字段）
	created_at: string
	mine: boolean // 是否本账号发出（后端按登录 account 判定）
	// 前端 mock 增强字段（room 卡片用）——真实后端无
	room_id?: number
	room_cover?: string
}

// ── 发送（POST .../messages，后端只收 { body }） ──
export interface SendMessageReq {
	conversation_id: number
	body: string
	// 以下仅 mock 模式使用（真实后端忽略）
	kind?: MessageKind
	room_id?: number
	room_title?: string
	room_cover?: string
}

// ── 新建会话（POST /api/conversations） ──
export interface StartConversationReq {
	kind?: ConversationKind // 默认 support
	subject?: string
	reservation_id?: number
	project_id?: number
	first_message?: string
	with: { account_id: number; kind: 'staff' | 'customer' }[]
}

// ── 联系客服冷启动（POST /api/support/conversations，v1.11） ──
export interface StartSupportReq {
	project_id?: number // 客户正在浏览的房源所属项目（仅用于路由，不鉴权）
	first_message?: string
}
export interface SupportResult {
	id: number // 会话 id
	reused: boolean // true = 复用了已有的进行中客服会话
	project: string // 项目名（展示）
}

// 长轮询归一化结果（页面消费）：真实后端 poll 只返回 Message[]，typing 恒 false；
// mock 额外提供 typing 以还原「正在输入」。
export interface PollResult {
	messages: ChatMessage[]
	typing: boolean
	cursor: number // 最新消息 id
}

// 媒体上传响应（与员工端一致，POST /api/media）
export interface MediaResp {
	id: number
	url: string
	mime: string
	name: string
}

// RyMediaPicker 的 v-model 项：已上传媒体的 id + 预览地址
export interface MediaItem {
	media_id: number
	preview: string
}
