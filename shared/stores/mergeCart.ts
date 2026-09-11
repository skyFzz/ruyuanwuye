// 多间下单购物车 —— 复刻旧 app.globalData.merge，用 Pinia 持久化到内存 + storage。
import { defineStore } from 'pinia'
import type { MergeBookingItem } from '../types/booking'

const KEY = 'ry_merge_cart'

function loadCart(): MergeBookingItem[] {
	try {
		return uni.getStorageSync(KEY) || []
	} catch (e) {
		return []
	}
}
function saveCart(items: MergeBookingItem[]) {
	try {
		uni.setStorageSync(KEY, items)
	} catch (e) {
		// ignore
	}
}

export const useMergeCart = defineStore('mergeCart', {
	state: () => ({ items: loadCart() as MergeBookingItem[] }),
	getters: {
		count: (s) => s.items.length,
		total: (s) => s.items.reduce((sum, it) => sum + it.total_amount, 0),
	},
	actions: {
		add(item: MergeBookingItem) {
			// 同房同入住日去重
			const i = this.items.findIndex(
				(x) => x.room_id === item.room_id && x.start_date === item.start_date
			)
			if (i >= 0) this.items.splice(i, 1, item)
			else this.items.push(item)
			saveCart(this.items)
		},
		remove(index: number) {
			this.items.splice(index, 1)
			saveCart(this.items)
		},
		clear() {
			this.items = []
			saveCart(this.items)
		},
	},
})

// 给非 setup 上下文（页面方法）用的便捷函数
export function addMergeItem(item: MergeBookingItem) {
	useMergeCart().add(item)
}
