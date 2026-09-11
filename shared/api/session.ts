// 轻量 token 持有者 —— 打破 store ↔ client 循环依赖。
// auth store 负责写；client / useUpload 负责读；会话失效回调由 store 注册。

const TOKEN_KEY = 'ry_token'

let _token = ''
let _onInvalid: (() => void) | null = null

export function loadToken(): string {
	if (!_token) {
		try {
			// 启动时恢复「活跃身份」的 token（双身份存储，见下方）
			const active = (uni.getStorageSync('ry_active_role') as string) || 'customer'
			_token =
				uni.getStorageSync('ry_token_' + active) || uni.getStorageSync(TOKEN_KEY) || ''
		} catch (e) {
			_token = ''
		}
	}
	return _token
}

export function setToken(token: string) {
	_token = token || ''
	try {
		if (_token) uni.setStorageSync(TOKEN_KEY, _token)
		else uni.removeStorageSync(TOKEN_KEY)
	} catch (e) {
		// ignore storage failure
	}
}

export function getToken(): string {
	return _token || loadToken()
}

export function clearToken() {
	setToken('')
}

// 注册会话失效处理（由 auth store 调用），client 在 401/403 时触发
export function onSessionInvalid(cb: () => void) {
	_onInvalid = cb
}
export function fireSessionInvalid() {
	if (_onInvalid) _onInvalid()
}

// ── 双身份 token 存储 ─────────────────────────────────────────────
// 客户与员工两套会话并存，各自持久化；活跃身份的 token 复制到 _token（上面 get/setToken）
// 供 client/useUpload 无脑读取当前请求应带的 token。
type Role = 'customer' | 'employee'
const ROLE_TOKEN_KEY: Record<Role, string> = {
	customer: 'ry_token_customer',
	employee: 'ry_token_employee',
}
const ACTIVE_ROLE_KEY = 'ry_active_role'

export function getRoleToken(role: Role): string {
	try {
		return uni.getStorageSync(ROLE_TOKEN_KEY[role]) || ''
	} catch (e) {
		return ''
	}
}
export function setRoleToken(role: Role, token: string) {
	try {
		if (token) uni.setStorageSync(ROLE_TOKEN_KEY[role], token)
		else uni.removeStorageSync(ROLE_TOKEN_KEY[role])
	} catch (e) {
		/* ignore */
	}
}
export function clearRoleToken(role: Role) {
	setRoleToken(role, '')
}
export function getActiveRole(): Role {
	try {
		return (uni.getStorageSync(ACTIVE_ROLE_KEY) as Role) || 'customer'
	} catch (e) {
		return 'customer'
	}
}
export function setActiveRole(role: Role) {
	try {
		uni.setStorageSync(ACTIVE_ROLE_KEY, role)
	} catch (e) {
		/* ignore */
	}
}
