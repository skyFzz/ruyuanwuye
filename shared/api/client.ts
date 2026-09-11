import { BASE_URL } from './config'
import { getToken, fireSessionInvalid } from './session'
import { ApiError, SessionInvalidError, type Envelope } from '../types/api'

interface RequestOpts {
	method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
	path: string
	data?: Record<string, unknown>
	query?: Record<string, unknown>
	auth?: boolean // 默认 true
}

function qs(query?: Record<string, unknown>): string {
	if (!query) return ''
	const parts: string[] = []
	for (const k in query) {
		const v = query[k]
		if (v === undefined || v === null || v === '') continue
		parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
	}
	return parts.length ? '?' + parts.join('&') : ''
}

export function request<T>(opts: RequestOpts): Promise<T> {
	const header: Record<string, string> = { 'Content-Type': 'application/json' }
	if (opts.auth !== false) {
		const token = getToken()
		if (token) header['Authorization'] = `Bearer ${token}`
	}

	return new Promise<T>((resolve, reject) => {
		uni.request({
			url: BASE_URL + opts.path + qs(opts.query),
			method: opts.method ?? 'GET',
			data: opts.data,
			header,
			success: (res) => {
				const status = res.statusCode
				// 401=未登录/会话失效 → 触发重新登录。
				// 403 不再一律登出：它表示「已登录但被拒」，可能是权限不足，也可能是
				// 业务性拒绝（如审批 SoD「当前节点不属于您的角色」）——重新登录无济于事，
				// 应把后端 message 抛给调用方展示。仅 401 视为会话失效。
				if (status === 401) {
					fireSessionInvalid()
					reject(new SessionInvalidError(status, '会话失效，请重新登录'))
					return
				}
				const body = res.data as Envelope<T>
				if (body && (body as any).code === 0) {
					resolve((body as any).data as T)
					return
				}
				const msg = (body && (body as any).message) || '请求失败'
				reject(new ApiError(status, msg))
			},
			fail: () => {
				reject(new ApiError(0, '网络异常，请稍后重试'))
			},
		})
	})
}

export const http = {
	get: <T>(path: string, query?: Record<string, unknown>, auth = true) =>
		request<T>({ method: 'GET', path, query, auth }),
	post: <T>(path: string, data?: Record<string, unknown>, auth = true) =>
		request<T>({ method: 'POST', path, data, auth }),
	patch: <T>(path: string, data?: Record<string, unknown>, auth = true) =>
		request<T>({ method: 'PATCH', path, data, auth }),
	put: <T>(path: string, data?: Record<string, unknown>, auth = true) =>
		request<T>({ method: 'PUT', path, data, auth }),
	del: <T>(path: string, data?: Record<string, unknown>, auth = true) =>
		request<T>({ method: 'DELETE', path, data, auth }),
}
