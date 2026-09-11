import { useAuthStore } from '../stores/auth'
import { identityApi } from '../api/customer.api'

// 合并后的双身份守卫：员工页面（pages/emp/*）与客户页面共用 ensureAuth，
// 按当前活跃身份 role 决定跳哪个登录页——员工用 reLaunch 到员工登录，客户用 navigateTo 到客户登录。
const CUSTOMER_LOGIN_URL = '/pages/auth/login'
const EMPLOYEE_LOGIN_URL = '/pages/emp/login/index'

// 硬守卫：受保护页面 onShow 调用。未登录直接跳登录。
// 返回 true=已就绪，false=已跳转登录（调用方应 return）。
export async function ensureAuth(): Promise<boolean> {
	const auth = useAuthStore()
	auth.wireSessionInvalid()

	const gotoLogin = () => {
		if (auth.role === 'employee') {
			// 员工端：reLaunch 到员工登录（清栈，禁返回受保护页）
			uni.reLaunch({ url: EMPLOYEE_LOGIN_URL })
		} else {
			// 客户端：navigateTo 到客户登录（可返回浏览）
			uni.navigateTo({ url: CUSTOMER_LOGIN_URL })
		}
	}

	if (!auth.token) {
		gotoLogin()
		return false
	}
	if (!auth.user) {
		try {
			await auth.fetchMe()
		} catch (e) {
			auth.clearLocal()
			gotoLogin()
			return false
		}
	}
	return true
}

// 软门（客户端）：浏览公开，但下单/收藏/支付等动作前调用。未登录则弹确认 → 跳登录。
// 返回 true=已登录可继续。
export function requireLogin(): boolean {
	const auth = useAuthStore()
	auth.wireSessionInvalid()
	if (auth.token) return true
	uni.showModal({
		title: '请先登录',
		content: '登录后即可使用该功能',
		confirmText: '去登录',
		success: (r) => {
			if (r.confirm) uni.navigateTo({ url: CUSTOMER_LOGIN_URL })
		},
	})
	return false
}

// 实名门（客户端）：预订/在线签约前必须【已登录 + 已实名】。
// 以权威端点 /api/my/identity 复核 verified，而非 me.is_authed（真实 /api/me 不返回该字段）。
// 返回 Promise<boolean>：true=可继续；false=已弹窗引导登录/实名，调用方应 return。
export async function requireAuthed(): Promise<boolean> {
	if (!requireLogin()) return false
	let verified = false
	try {
		const res = await identityApi.my()
		verified = res.verified
	} catch {
		verified = false
	}
	if (verified) return true
	uni.showModal({
		title: '请先实名认证',
		content: '根据规定，预订前需完成实名认证',
		confirmText: '去认证',
		success: (r) => {
			if (r.confirm) uni.navigateTo({ url: '/pages/me/identity' })
		},
	})
	return false
}
