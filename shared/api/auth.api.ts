import { http } from './client'
import { EP } from './endpoints'
import { isMock } from './config'
import { getActiveRole } from './session'
import { mockAuth } from '../mock/handlers'
import type { LoginReq, LoginResp, Me, PhoneLoginReq, WechatLoginReq } from '../types/auth'

// me/logout 是否应走 mock：仅当「客户身份 且 auth 域为 mock」时 mock；
// 员工身份恒真实（员工登录本就不 mock），避免 mock 模式下员工 me() 命中假数据。
function authMocked(): boolean {
	return getActiveRole() === 'customer' && isMock('auth')
}

// 合并后的双身份认证：员工（手机+密码，恒真实，不走 mock）与客户（微信/手机，受 isMock('auth') 门禁）。
export const authApi = {
	// ── 员工（恒真实，不 mock）──
	login: (body: LoginReq) => http.post<LoginResp>(EP.login, body, false),

	// ── 客户 ──
	phoneLogin: (body: PhoneLoginReq) =>
		isMock('auth') ? mockAuth.phoneLogin() : http.post<LoginResp>(EP.phoneLogin, body as any, false),

	wechatLogin: (body: WechatLoginReq) =>
		isMock('auth') ? mockAuth.wechatLogin() : http.post<LoginResp>(EP.wechatLogin, body as any, false),

	// ── 通用（员工恒真实；客户身份在 mock 模式下走 mock）──
	logout: () => (authMocked() ? mockAuth.logout() : http.post<{ message: string }>(EP.logout)),
	me: () => (authMocked() ? mockAuth.me() : http.get<Me>(EP.me)),
}
