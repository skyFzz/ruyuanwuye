import { favoriteApi } from '../api/room.api'
import { requireLogin } from './useAuthGuard'

// 收藏切换 —— 需登录；切换失败回滚由调用方根据返回值处理。
export function useFavorite() {
	async function toggle(roomId: number, current: boolean): Promise<boolean> {
		if (!requireLogin()) return current
		try {
			const res = current ? await favoriteApi.remove(roomId) : await favoriteApi.add(roomId)
			uni.showToast({ title: res.favorited ? '已收藏' : '已取消收藏', icon: 'none' })
			return res.favorited
		} catch (e: any) {
			uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
			return current
		}
	}
	return { toggle }
}
