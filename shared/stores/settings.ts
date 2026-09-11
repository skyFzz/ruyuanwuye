// 应用设置 —— 主题（暗/亮）等本地偏好。
// 注：当前设计系统为暗色品牌色，亮色为占位（token 未全量适配亮色）；先持久化用户选择。
import { defineStore } from 'pinia'

const KEY = 'ry_settings'

interface SettingsState {
	theme: 'dark' | 'light'
	pushSubscribed: boolean
}

function load(): SettingsState {
	try {
		return uni.getStorageSync(KEY) || { theme: 'dark', pushSubscribed: false }
	} catch (e) {
		return { theme: 'dark', pushSubscribed: false }
	}
}

export const useSettings = defineStore('settings', {
	state: () => load(),
	actions: {
		setTheme(t: 'dark' | 'light') {
			this.theme = t
			this.persist()
		},
		setPush(v: boolean) {
			this.pushSubscribed = v
			this.persist()
		},
		persist() {
			try {
				uni.setStorageSync(KEY, { theme: this.theme, pushSubscribed: this.pushSubscribed })
			} catch (e) {
				// ignore
			}
		},
	},
})
