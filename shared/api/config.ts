// 后端基址。生产 = https 域名（须在小程序后台「request/uploadFile 合法域名」登记）。
// 本地联调改回 'http://127.0.0.1:8090' 并在开发者工具勾选「不校验合法域名」。
export const BASE_URL = 'https://ruyuanwuye.com'

// 上传地址（multipart，本地存储，无 OSS）。两条：
//   /api/media    —— 员工上传，受 expense.submit 权限（报销附件等）。
//   /api/my/media —— 任意登录账号（客户）上传，用于实名/入住人身份证照片。
// useUpload 按当前活跃身份（auth.role）自动择一，避免客户命中员工端点 403。
export const MEDIA_UPLOAD_URL = BASE_URL + '/api/media'
export const MY_MEDIA_UPLOAD_URL = BASE_URL + '/api/my/media'
// 房源相册上传（multipart）：一次请求既存图又关联到房型/房间相册。owner 查询串形如
// 'room_type=<id>' 或 'room=<id>'。受 property.manage 权限。
export const LISTING_MEDIA_UPLOAD_URL = BASE_URL + '/api/listing-media/upload'

// 媒体预览：后端返回的 url 是 /media/<key>，拼绝对地址。
export function mediaUrl(url: string): string {
	if (!url) return ''
	if (/^https?:\/\//.test(url)) return url
	return BASE_URL + url
}

// 腾讯位置服务（LBS）key —— 房源详情地图用（客户端地理编码：地址→经纬度）。
// ⚠️ 部署前替换为本项目自己的 key，并在小程序后台「request 合法域名」加入 https://apis.map.qq.com。
// 此 key 沿用自旧 uniproject，有每日调用配额，仅供联调。
export const TENCENT_LBS_KEY = 'ACLBZ-V7AWT-IPAXP-VE5FT-XRJ55-UHFHQ'

// ────────────────────────────────────────────────────────────────────────────
// 微信订阅消息模板 ID（长期订阅需在小程序后台「订阅消息 → 我的模板」申请，得到 tmplId）。
// ⚠️ 下方为占位符，上线前必须替换为真实模板 ID（形如 'DEkXDaDyElHxhF3gFogotG5pa6I-7RiskbTai06FQjE'），
//    并且后端 send 时用的 template_id 必须与此一致（同一模板）。
// 一次性订阅：requestSubscribeMessage 每次授权只可下发一条；页面在关键动作处按需再次请求授权。
//
// 迁移自旧系统（同一 appid wx703e639c5d43aed1）：报销审批 + 账单催缴的模板 ID 直接沿用旧值。
// 这两个模板已在小程序后台存在（旧系统一直在用），可直接生效——无需重新申请。
// 合同待签约（CONTRACT_SIGN）旧系统从未有过对应模板 → 暂缺，留占位，功能暂停（见后端 notify）。
// ⚠️ 必须与后端 WX_TMPL_* 环境变量、以及请求授权(requestSubscribeMessage)的 tmplIds 完全一致。
export const WX_TMPL = {
	// 报销审批：推进到下一审批人 + 申请人进度（旧 template_exp_audit，字段：name1/time2/thing9/phrase13）
	EXPENSE_AUDIT: 'DEkXDaDyElHxhF3gFogotG5pa6I-7RiskbTai06FQjE',
	// 合同待签约：旧系统无此模板 → 暂缺（保留占位；后端 ContractSign 未配置则静默不推送）
	CONTRACT_SIGN: '',
	// 账单到期（缴租提醒）：旧 template_bill
	BILL_DUE: 'h5T7QynYDH44tiuNwKdp--i3y36tPedvwhJ3kDNn2wM',
	// 短租预订状态：旧系统无此模板 → 暂缺
	BOOKING_STATUS: '',
} as const

// ────────────────────────────────────────────────────────────────────────────
// Mock 开关 —— 客户端各后端域按 ruyuancloud 落地进度逐个切换到真实接口。
//
// 语义（重要）：
//  • all = 默认值。某域自身为 undefined 时，采用 all 的值。
//  • 某域显式设为 true/false 时，**覆盖** all —— 这样即使 all=true（整体还在 mock），
//    也能把「已建好且已联调」的单个域（如消息、签约）单独切到真实后端。
//
// 后端现状（已核对源码）：
//  • auth：/api/auth/wechat 已建（code2session→静默建号→会话）。需后端配 WECHAT_MINI_APPID/SECRET，
//    且需真实微信登录态（真机；devtools 需已扫码登录）。→ 真机联调时置 false。
//  • booking：/api/book/availability|hold 已建（真实两步：hold→支付，回调自动 held→confirmed）。
//    room.api.availability + pay 页已适配。→ 与 auth 一起置 false。
//  • payment：/api/pay（丰付网关，jsapi/linkpay）+ /api/pay/{sn}/status 已建。后端需配 PAY_MERCHANTS，
//    且 jsapi 收银台**仅真机**可唤起（模拟器不弹窗）。→ 与 auth/booking 一起置 false。
//  • messages / support、lease-sign：已建。
//  • bills/points/coupons/favorites/identity 的「客户端形状」多数尚未建 → 暂留 mock。
//
// ⚠️ 依赖链：真实 booking / payment / messages 都需要**真实登录账号**（会话推导 customer_id）。
//    因此要联调这三个，必须同时把 auth 置 false，并在真机 + 已配 appid/secret/merchant 的后端上测。
//    单独把 payment 置 false 而 auth 仍 mock，会因无真实会话导致 401/customer 缺失。
// ────────────────────────────────────────────────────────────────────────────
// ⚙️ REAL_BACKEND 总闸（2026-07-07 起）：
//  false（默认）= 全站 mock —— devtools/模拟器离线可跑、可演示，不需真机/后端密钥。
//  true         = 已联调的域走真实后端；仍无客户端端点或需未配基建的域继续 mock。
// 之所以用总闸而非直接把各域设 false：真实 auth/booking/payment 需 **真机 + 后端配置**
//  （WECHAT_MINI_APPID/SECRET、PAY_MERCHANTS），在裸 devtools 下会 401/无法唤起收银台。
//  真机联调 + 后端已配置时，把这里改 true 即可整批切换「已就绪」的域。
export const REAL_BACKEND = true

// 依赖链（关键）：booking / payment / availability 都需要一个**真实 room id**，而房源
//  列表/详情目前仍是 mock（后端只有 /api/book/properties 物业树，没有客户端 /api/rooms
//  列表 + 首页/banner/价格/封面）。用 mock room id 去打真实 /api/book/hold 必然对不上。
//  因此「预订链」不能在 rooms 仍 mock 时单独转真实——它们随 rooms 一起转。
//  可独立转真实的只有：auth（登录）、messages（客服会话，不依赖房源）。
export const USE_MOCK: { all: boolean } & Partial<Record<MockDomain, boolean>> = {
	all: true,
	// —— 可独立转真实（不依赖 mock 房源）——
	auth: !REAL_BACKEND, // /api/auth/wechat + /api/auth/login（需 appid/secret + 真机）
	messages: !REAL_BACKEND, // /api/conversations/*（客服会话；需真实会话）
	// 房租账单 + 缴租：GET /api/my/lease-bills（按会话手机号匹配租约）+ POST /api/pay
	//  (source_type=lease_bill)。只需真实登录态、不依赖 mock 房源 → 与 auth 同档转真实。
	//  缴租的支付 mock 取舍在 usePayment 里按「支付对象=lease_bill」跟随本域（bills）。
	bills: !REAL_BACKEND,
	// 四业务线客户浏览列表：后端 v1.42 /api/browse/{homestay,hotel,rent,sale} 已就绪。
	// PUBLIC 无鉴权 → 不依赖真实登录/appid，可独立于总闸转真实（这正是单列本域的原因）。
	// 置 false = 走真实后端；前提：① 后端在 BASE_URL 可达（devtools 关闭「合法域名校验」）；
	// ② 房源/房型已标 is_listed（出售还需 sale_.listing 行），否则真实返回空 → 页面「暂无」。
	// 注意：后端仍无「详情」端点，listingApi.*Detail 恒 mock（见 listing.api.ts）。
	listings: false,
	// —— 预订链：随 rooms 一起转真实（现恒 mock，等真实房源列表端点）——
	rooms: true, // ⚠️ 无 /api/rooms 首页 banner/分类/地铁，仅 /api/browse/* + /api/book/properties
	availability: true, // room.api 用 isMock('rooms') 判定
	booking: true, // /api/book/hold 需真实 room id → 等 rooms 真实
	payment: true, // 短租预订收款绑定真实 reservation → 等 booking 真实（房租缴费不看此开关）
	// 实名认证：后端 v1.66 /api/my/identity + /api/ocr/id-card 已就绪（需真实登录态）。
	// 随总闸转真实（与 auth 同档）——需真机 + 后端配 OCR 密钥；OCR 未配时后端 503，页面回落手填。
	identity: !REAL_BACKEND,
	// —— 尚无客户端后端端点 / 需先建 schema ——
	favorites: true, // 无 favorites 表/端点
	points: true, // 无积分 schema
	coupons: true, // 无优惠券 schema；红包现金/积分政策未定
	misc: true,
}

export type MockDomain =
	| 'auth'
	| 'rooms'
	| 'listings'
	| 'availability'
	| 'booking'
	| 'payment'
	| 'bills'
	| 'identity'
	| 'favorites'
	| 'points'
	| 'coupons'
	| 'messages'
	| 'misc'

// 某个域是否走 mock：域显式值优先，否则回落到 all。
export function isMock(domain: MockDomain): boolean {
	const v = USE_MOCK[domain]
	return v === undefined ? USE_MOCK.all : v
}
