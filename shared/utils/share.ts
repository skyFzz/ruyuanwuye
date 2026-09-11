// 分享归因 —— 全站分享带 ?invite_uid=&channel=&scene=，注册时回传后端落
// customer.referred_by + acquire_channel + acquire_scene（04 §2.1、v4 §4G）。

const KEY = 'ry_share_attr'

export interface ShareAttr {
	invite_uid?: string
	channel?: string
	scene?: string
}

let _attr: ShareAttr = {}

// App onLaunch / 页面 onLoad 时调用，从启动 query 捕获并持久化（只在为空时写入，保留首次归因）。
export function captureShareParams(query?: Record<string, any>) {
	if (!query) return
	if (Object.keys(_attr).length === 0) {
		try {
			_attr = uni.getStorageSync(KEY) || {}
		} catch (e) {
			_attr = {}
		}
	}
	let changed = false
	if (query.invite_uid && !_attr.invite_uid) {
		_attr.invite_uid = String(query.invite_uid)
		changed = true
	}
	if (query.channel && !_attr.channel) {
		_attr.channel = String(query.channel)
		changed = true
	}
	// 微信小程序场景值：扫码/分享等，scene 可能是数字码
	if (query.scene && !_attr.scene) {
		_attr.scene = String(query.scene)
		changed = true
	}
	if (changed) {
		try {
			uni.setStorageSync(KEY, _attr)
		} catch (e) {
			// ignore
		}
	}
}

export function getShareAttr(): ShareAttr {
	if (Object.keys(_attr).length === 0) {
		try {
			_attr = uni.getStorageSync(KEY) || {}
		} catch (e) {
			_attr = {}
		}
	}
	return _attr
}

// 构造分享链接尾部 query（首页/详情分享时拼接）
export function shareQuery(inviteUid?: string | number, channel = 'share'): string {
	const parts: string[] = []
	if (inviteUid) parts.push(`invite_uid=${inviteUid}`)
	parts.push(`channel=${channel}`)
	return parts.join('&')
}
