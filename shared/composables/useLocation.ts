// 腾讯位置服务（LBS）地理编码 —— 地址（文本）→ 经纬度，用于房源详情地图打点。
// 客户端直连 https://apis.map.qq.com（腾讯服务），不经本项目后端。仅微信小程序可用
// （SDK 依赖 wx.request / wx 全局）。沿用旧 uniproject 的做法。
// @ts-ignore —— 第三方 SDK 无类型声明
import QQMapWX from '@/shared/vendor/qqmap-wx-jssdk.js'
import { TENCENT_LBS_KEY } from '@/shared/api/config'

export interface LatLng {
	lat: number
	lng: number
}

let _sdk: any = null
function sdk() {
	if (!_sdk) _sdk = new QQMapWX({ key: TENCENT_LBS_KEY })
	return _sdk
}

export function useLocation() {
	// 地址 → 经纬度。失败/非微信端返回 null（调用方据此隐藏地图）。
	function geocode(address: string): Promise<LatLng | null> {
		return new Promise((resolve) => {
			// #ifdef MP-WEIXIN
			if (!address) return resolve(null)
			sdk().geocoder({
				address,
				success: (res: any) => {
					const loc = res?.result?.location
					if (loc && typeof loc.lat === 'number') resolve({ lat: loc.lat, lng: loc.lng })
					else resolve(null)
				},
				fail: () => resolve(null),
			})
			// #endif
			// #ifndef MP-WEIXIN
			resolve(null)
			// #endif
		})
	}

	return { geocode }
}
