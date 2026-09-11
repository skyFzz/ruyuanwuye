// 后端统一响应包络（ruyuancloud httpx）
// 成功: {code:0,data}; 错误: {code:1,message}（HTTP 400/401/403/409/500）
// v1.1.2 起自动驳回关闭 —— 报销缺字段返回普通 HTTP 400，不再有 code:2。

export interface OkEnvelope<T> {
	code: 0
	data: T
}
export interface ErrEnvelope {
	code: number
	message: string
}
export type Envelope<T> = OkEnvelope<T> | ErrEnvelope

export class ApiError extends Error {
	httpStatus: number
	constructor(httpStatus: number, message: string) {
		super(message)
		this.name = 'ApiError'
		this.httpStatus = httpStatus
	}
}

// 会话失效（401/403）——触发登出
export class SessionInvalidError extends ApiError {
	constructor(httpStatus: number, message: string) {
		super(httpStatus, message)
		this.name = 'SessionInvalidError'
	}
}
