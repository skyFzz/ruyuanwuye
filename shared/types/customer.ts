// 我的域类型 —— 实名 / 收藏 / 积分 / 优惠券 / 红包。

// 实名认证（POST /api/customer/identity）。
// 身份证号后端加密落 iam_.identity_document.id_number_enc；图走 /api/media → media_id。
export interface IdentitySubmitReq {
	name: string
	id_number: string // 身份证号（明文上行，后端加密存储）
	phone: string
	front_media_id: number // 身份证正面
	back_media_id: number // 身份证反面
}

export interface IdentityInfo {
	is_authed: boolean
	name?: string
	id_number_mask?: string // 脱敏展示，如 3101**********1234
	phone?: string
	front_url?: string
	back_url?: string
}

// ── 实名认证（后端 v1.66，/api/my/identity + /api/ocr/id-card）──
export interface CustomerIdentity {
	account_id: number
	real_name: string
	id_no: string
	id_type: string
	phone: string
	source: string
	verified_at: string
}
// GET /api/my/identity → { identity, verified }
export interface MyIdentityResp {
	identity: CustomerIdentity | null
	verified: boolean
}
// POST /api/my/identity（本人认证）。
// 后端以 image_url(人像面) 重新 OCR 为准（real_name/id_no 仅兼容，后端忽略）；
// id_image_front/back 为 /api/my/media 上传得到的 media id，用于留存证件照。
export interface SetIdentityReq {
	image_url: string // 必填：人像面扫描图 URL（后端据此 OCR）
	id_image_front?: number // 人像面 media id（留存）
	id_image_back?: number // 国徽面 media id（留存）
	real_name?: string
	id_no?: string
	id_type?: string // 默认 mainland
	phone?: string
}
// POST /api/ocr/id-card { image_url } → { name, id_no }
export interface OcrIdCardResp {
	name: string
	id_no: string
}

// 积分
export interface PointsInfo {
	balance: number
	records: PointsRecord[]
}

export interface PointsRecord {
	id: number
	change: number // 正负
	reason: string
	created_at: string
}

// 积分兑换项
export interface PointsExchangeItem {
	id: number
	name: string
	cost: number // 所需积分
	desc?: string
}

// 优惠券
export type CouponStatus = 'available' | 'claimable' | 'used' | 'expired'

export interface Coupon {
	id: number
	name: string
	amount: number // 面额（元）
	threshold?: number // 满减门槛（元）
	use_end_time?: string
	status: CouponStatus
}

// 红包（v4 §4G 遗留：积分性质 or 可提现现金，待用户确认 —— 这里仅展示余额，按只读处理）
export interface RedpacketInfo {
	balance: number // 元
	withdrawable: boolean // 是否可提现（待后端确认；mock 暂 false）
	records: PointsRecord[]
}

// 反馈
export interface FeedbackReq {
	content: string
	contact?: string
	media_ids?: number[]
}
