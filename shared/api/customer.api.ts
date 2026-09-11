import { http } from './client'
import { EP } from './endpoints'
import { isMock, REAL_BACKEND } from './config'
import { mockIdentity, mockCustomer, mockMisc } from '../mock/handlers'
import type {
	Coupon,
	FeedbackReq,
	IdentityInfo,
	IdentitySubmitReq,
	MyIdentityResp,
	SetIdentityReq,
	OcrIdCardResp,
	PointsInfo,
	RedpacketInfo,
} from '../types/customer'

export const identityApi = {
	// 旧 mock 兼容（老页面用）；新页面用下方 my/verify/ocr。
	get: () => (isMock('identity') ? mockIdentity.get() : http.get<IdentityInfo>(EP.customerMe)),
	submit: (req: IdentitySubmitReq) =>
		isMock('identity')
			? mockIdentity.submit(req)
			: http.post<{ is_authed: boolean }>(EP.identity, req as any),

	// —— 实名认证（后端 v1.66）——
	// 读取本人实名状态。mock 下返回未认证，页面照常展示认证表单。
	my: (): Promise<MyIdentityResp> =>
		isMock('identity')
			? Promise.resolve({ identity: null, verified: false })
			: http.get<MyIdentityResp>(EP.myIdentity),
	// 本人提交实名（OCR 识别或手填后确认）。
	verify: (req: SetIdentityReq) =>
		isMock('identity')
			? Promise.resolve({ identity: null, verified: true } as MyIdentityResp)
			: http.post<MyIdentityResp>(EP.myIdentity, req as any),
	// 身份证 OCR：先把照片传到 /api/media 得到 url，再传 image_url 识别姓名+证号。
	ocr: (imageUrl: string): Promise<OcrIdCardResp> =>
		http.post<OcrIdCardResp>(EP.ocrIdCard, { image_url: imageUrl }),
}

export const pointsApi = {
	get: () => (isMock('points') ? mockCustomer.points() : http.get<PointsInfo>(EP.points)),
	exchange: (itemId: number) =>
		isMock('points')
			? mockCustomer.exchange(itemId)
			: http.post<{ message: string }>(EP.pointsExchange, { item_id: itemId }),
}

export const couponApi = {
	list: () => (isMock('coupons') ? mockCustomer.coupons() : http.get<Coupon[]>(EP.coupons)),
	claim: (id: number) =>
		isMock('coupons')
			? mockCustomer.claim(id)
			: http.post<{ claimed: boolean }>(EP.couponClaim(id), {}),
	redpacket: () =>
		isMock('coupons') ? mockCustomer.redpacket() : http.get<RedpacketInfo>(EP.redpackets),
}

export const miscApi = {
	feedback: (req: FeedbackReq) =>
		isMock('misc') ? mockMisc.feedback() : http.post<{ message: string }>(EP.feedback, req as any),

	// 分享埋点（旧 clickShare）
	shareEvent: (data: Record<string, unknown>) =>
		isMock('misc') ? mockMisc.shareEvent() : http.post<{ ok: boolean }>(EP.shareEvents, data),

	// 微信订阅消息授权核销（cms_.wechat_subscribe_grant）。
	// ⚠️ 不随 misc 域走 mock：授权额度必须落到真实后端（推送用），否则后端无记录。
	// REAL_BACKEND 关闭（纯离线演示）时才走 mock；开启即打真实端点（后端未建则 404，调用方静默）。
	subscribeGrant: (tmplIds: string[]) =>
		REAL_BACKEND
			? http.post<{ ok: boolean }>(EP.subscribeGrant, { tmpl_ids: tmplIds })
			: mockMisc.subscribeGrant(),
}
