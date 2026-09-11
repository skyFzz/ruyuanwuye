import { http } from '../api/client'
import { EP } from '../api/endpoints'
import { requestSubscribe } from './usePayment'
import { WX_TMPL } from '../api/config'
import { getActiveRole } from '../api/session'

// 员工审批通知：把当前员工的微信 openid 绑定到其员工账号（仅用于订阅消息推送，
// 员工仍手机+密码登录），并请求「审批通知」模板的一次性订阅授权。
//
// 时机：进入工作台 / 打开「待我审批」/ 提交报销 时调用——一次性订阅每次授权仅可下发一条，
// 故在这些关键动作处按需再次请求，保证下一条审批推送有额度。
// 静默失败：任何一步失败都不应打断员工正常操作（绑定/授权非阻断）。

let bound = false // 本次运行内只尝试绑定一次（避免每次 onShow 都发 code）

// #ifdef MP-WEIXIN
function wxCode(): Promise<string> {
	return new Promise((resolve, reject) => {
		uni.login({
			provider: 'weixin',
			success: (res) => (res.code ? resolve(res.code) : reject(new Error('no code'))),
			fail: () => reject(new Error('wx.login failed')),
		})
	})
}
// #endif

// 绑定 openid（仅员工态、仅微信小程序端）。失败静默。
async function bindStaffOpenid() {
	if (bound) return
	// 仅在员工身份下绑定，避免把员工 openid 误挂到客户流程
	if (getActiveRole() !== 'employee') return
	// #ifdef MP-WEIXIN
	try {
		const code = await wxCode()
		await http.post<{ ok: boolean }>(EP.staffWechatBind, { code })
		bound = true
	} catch {
		/* 绑定失败：不阻断，下次再试 */
	}
	// #endif
}

export function useStaffNotify() {
	// 请求审批通知授权 + 确保 openid 已绑定。用于工作台/待我审批/提交报销。
	async function ensureApprovalNotify() {
		await bindStaffOpenid()
		await requestSubscribe([WX_TMPL.EXPENSE_AUDIT])
	}
	return { ensureApprovalNotify, bindStaffOpenid }
}
