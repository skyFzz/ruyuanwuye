import { defineStore } from 'pinia'
import { authApi } from '../api/auth.api'
import {
	getToken,
	setToken,
	clearToken,
	getRoleToken,
	setRoleToken,
	clearRoleToken,
	setActiveRole,
	getActiveRole,
	onSessionInvalid,
} from '../api/session'
import { getShareAttr } from '../utils/share'
import type { Me } from '../types/auth'

export type AppRole = 'customer' | 'employee'

let _invalidWired = false

// 合并后的双身份 auth store：客户（微信/手机）与员工（手机+密码）两套会话共存，
// activeRole 决定当前视图与请求用哪一份 token；切换视图不互相登出。
export const useAuthStore = defineStore('auth', {
	state: () => ({
		role: getActiveRole() as AppRole, // 当前活跃身份
		token: getToken(), // = 当前活跃身份的 token（session 层已按 role 存取）
		user: null as Me | null,
		ready: false,
	}),
	getters: {
		isLoggedIn: (s) => !!s.token,
		permissions: (s) => s.user?.permissions ?? [],
		isAuthed: (s) => !!s.user?.is_authed, // 客户是否已实名
		isEmployeeView: (s) => s.role === 'employee',
		// 两身份分别是否已登录（用于「员工登陆」入口/「切换回客户端」显隐）
		hasCustomerSession: () => !!getRoleToken('customer'),
		hasEmployeeSession: () => !!getRoleToken('employee'),
	},
	actions: {
		wireSessionInvalid() {
			if (_invalidWired) return
			_invalidWired = true
			onSessionInvalid(() => this.handleSessionInvalid())
		},

		has(perm: string): boolean {
			return (this.user?.permissions ?? []).includes(perm)
		},
		hasAny(perms: string[]): boolean {
			const mine = this.user?.permissions ?? []
			return perms.some((p) => mine.includes(p))
		},

		// ── 客户登录 ──────────────────────────────────────────────
		async wechatLogin() {
			const code = await this.getWechatCode()
			const attr = getShareAttr()
			const resp = await authApi.wechatLogin({
				code,
				invite_uid: attr.invite_uid,
				channel: attr.channel,
				scene: attr.scene,
			})
			this.applySession('customer', resp.token)
			await this.fetchMe()
		},
		getWechatCode(): Promise<string> {
			return new Promise((resolve, reject) => {
				uni.login({
					provider: 'weixin',
					success: (res) => {
						if (res.code) resolve(res.code)
						else reject(new Error('微信登录失败：未获取到 code'))
					},
					fail: () => reject(new Error('微信登录失败')),
				})
			})
		},
		async phoneLogin(phone: string, password: string) {
			const resp = await authApi.phoneLogin({ phone, password })
			this.applySession('customer', resp.token)
			await this.fetchMe()
		},

		// ── 员工登录 ──────────────────────────────────────────────
		async login(phone: string, password: string) {
			const resp = await authApi.login({ phone, password })
			this.applySession('employee', resp.token)
			await this.fetchMe()
		},

		// 写入某身份的 token 并切到该身份视图
		applySession(role: AppRole, token: string) {
			setRoleToken(role, token)
			this.role = role
			setActiveRole(role)
			this.token = token
			setToken(token) // 活跃 token（client 读取）
		},

		// 视图切换（不登出）：切到另一身份；若该身份未登录，调用方负责引导登录
		switchRole(role: AppRole) {
			const t = getRoleToken(role)
			this.role = role
			setActiveRole(role)
			this.token = t || ''
			setToken(this.token)
			this.user = null // 触发下次 fetchMe
		},

		async fetchMe() {
			this.user = await authApi.me()
			return this.user
		},

		async bootstrap() {
			this.wireSessionInvalid()
			if (this.token) {
				try {
					await this.fetchMe()
				} catch (e) {
					// 活跃身份 token 失效 —— 清该身份
					this.clearLocal()
				}
			}
			this.ready = true
		},

		// 登出：只登出当前活跃身份；若另一身份仍在，切回它，否则回客户端首页
		async logout() {
			try {
				await authApi.logout()
			} catch (e) {
				/* 本地照样清 */
			}
			const gone = this.role
			clearRoleToken(gone)
			this.user = null
			const other: AppRole = gone === 'employee' ? 'customer' : 'employee'
			if (getRoleToken(other)) {
				this.switchRole(other)
				this.gotoHome(other)
			} else {
				this.token = ''
				setToken('')
				this.gotoHome('customer')
			}
		},

		clearLocal() {
			clearRoleToken(this.role)
			this.token = ''
			clearToken()
			this.user = null
		},

		handleSessionInvalid() {
			// 当前活跃身份会话失效 → 清它并回到对应登录/首页
			const failed = this.role
			this.clearLocal()
			if (failed === 'employee') {
				this.role = 'customer'
				setActiveRole('customer')
				this.token = getRoleToken('customer') || ''
				setToken(this.token)
				uni.reLaunch({ url: '/pages/emp/login/index' })
			} else {
				// 客户会话失效 → 回首页 tab（公开页，未登录也能看房源，不强推登录页）。
				uni.switchTab({ url: '/pages/home/index' })
			}
		},

		gotoHome(role: AppRole) {
			// 客户首页是 tabBar 页（v2.10 恢复）→ 只能 switchTab；员工工作台不是 tab，仍走 reLaunch。
			if (role === 'employee') uni.reLaunch({ url: '/pages/emp/workbench/index' })
			else uni.switchTab({ url: '/pages/home/index' })
		},
	},
})
