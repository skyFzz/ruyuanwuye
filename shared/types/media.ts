// 媒体上传的单一类型来源（员工端 + 客户端共用）。
// POST /api/media（本地磁盘存储，无 OSS）返回 MediaResp；RyMediaPicker v-model 项为 MediaItem。

export interface MediaResp {
	id: number
	url: string
	mime: string
	name: string
}

// RyMediaPicker 的 v-model 项：已上传媒体的 id + 预览地址（+ 可选说明，报销附件用途）
export interface MediaItem {
	media_id: number
	preview: string
	note?: string // 该附件的说明/用途（报销第④步逐张填写；后端 attachments[].note）
}
