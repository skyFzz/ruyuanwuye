import { messageApi } from '../api/message.api'
import { requireLogin } from './useAuthGuard'

// 打开/发起客服会话。
//
// 后端 v1.11 提供了 POST /api/support/conversations（startSupport）——客户端「联系客服」
// 冷启动无需 staff account_id：会话落入项目共享池，任意 chat.view 员工可认领。
// 已有进行中的客服会话则由后端复用（reused=true）。这解决了此前的 start-conversation 缺口。
export function useChat() {
	// opts.project_id：客户正在浏览的房源所属项目（用于路由到对应团队，不鉴权）
	async function openSupport(opts?: { first_message?: string; project_id?: number }) {
		if (!requireLogin()) return
		uni.showLoading({ title: '接入客服…' })
		try {
			const res = await messageApi.startSupport({
				first_message: opts?.first_message,
				project_id: opts?.project_id,
			})
			uni.hideLoading()
			uni.navigateTo({ url: `/pages/message/detail?conversation_id=${res.id}` })
		} catch (e: any) {
			uni.hideLoading()
			uni.showToast({ title: e?.message || '接入客服失败', icon: 'none' })
		}
	}

	return { openSupport }
}
