// 端点常量 —— 单一事实源（合并后：员工端 + 客户端共用）。禁止页面硬编码路径。
export const EP = {
	// ── 认证（员工 = 手机+密码；客户 = 微信一键 / 手机） ──
	login: '/api/auth/login', // 员工手机+密码（历史键名，保留）
	phoneLogin: '/api/auth/login', // 客户手机+密码（同一端点，别名）
	wechatLogin: '/api/auth/wechat', // 客户微信一键：POST { code, invite_uid?, channel?, scene? }
	logout: '/api/auth/logout',
	me: '/api/me',
	media: '/api/media',

	// ── 报销（员工）──
	expenses: '/api/expenses',
	expensesMine: '/api/expenses/mine',
	expensesAll: '/api/expenses/all',
	expense: (id: number | string) => `/api/expenses/${id}`,
	// 草稿箱（后端 0096）：存草稿不校验、仅本人可见；提交草稿走 PUT /api/expenses/{id}。
	expenseDrafts: '/api/expenses/drafts',
	expenseDraft: (id: number | string) => `/api/expenses/drafts/${id}`,
	expenseDraftCount: '/api/expenses/drafts/count',

	// ── 审批（员工，expense.act）：收件箱 + 通过/驳回，员工端可移动审批 ──
	approvalsInbox: '/api/approvals/inbox',
	approve: (id: number | string) => `/api/approvals/${id}/approve`,
	reject: (id: number | string) => `/api/approvals/${id}/reject`,

	// ── 系统公告（横幅广播）：系统管理员发布，全员/客户端展示 ──
	announcementsActive: '/api/announcements/active', // GET 员工端生效横幅（受众 staff|all，需登录员工）
	publicAnnouncements: '/api/public/announcements', // GET 客户端生效横幅（受众 customer|all，无需鉴权）
	announcements: '/api/announcements', // GET 全部（announcement.manage）· POST 新建
	announcement: (id: number | string) => `/api/announcements/${id}`, // PATCH 更新 · DELETE 删除

	// ── 问题反馈（员工报障给系统管理员；issue.manage 持有者看全部/回复/关闭）──
	issues: '/api/issues', // GET 列表(本人 or 全部) · POST 提交
	issueThread: (id: number | string) => `/api/issues/${id}/thread`, // GET 会话
	issueMessages: (id: number | string) => `/api/issues/${id}/messages`, // POST 回复
	issueStatus: (id: number | string) => `/api/issues/${id}/status`, // POST 关闭/重开（issue.manage）

	// ── 员工/审计 ──
	employees: '/api/employees',
	terminate: (id: number | string) => `/api/employees/${id}/terminate`,
	audit: '/api/audit',

	// ── 参考数据（项目 / 实体 / 分组 / 业务板块 / 区域 / 报销科目）──
	refProjects: '/api/ref/projects',
	// 报销两级选择的单一事实源（后端待建，见 spec 17；未就绪时前端回落本地表）：
	//   ① 类目（= expense_type）：GET /api/ref/expense-categories → {value,label,desc?}[]
	//   ② 科目（ledger_subject）：GET /api/ref/expense-subjects[?category=] → {code,name,type}[]
	// 免去前后端手工同步类目/科目表。
	refExpenseCategories: '/api/ref/expense-categories',
	refExpenseSubjects: '/api/ref/expense-subjects',
	refEntities: '/api/ref/entities',
	refProjectGroups: '/api/ref/project-groups',
	refBusinessModels: '/api/ref/business-models',
	areas: '/api/ref/areas',

	// ── 项目（员工）──
	projects: '/api/projects',
	project: (id: number | string) => `/api/projects/${id}`, // GET 详情 · PATCH 更新
	projectDeps: (id: number | string) => `/api/projects/${id}/deps`, // 删除前依赖预检
	projectHardDelete: (id: number | string) => `/api/projects/${id}/hard`, // 永久删除（无依赖时）
	projectsReorder: '/api/projects/reorder', // 类别内拖拽排序（miniapp 暂不用）

	// ── 房源 / 物业（员工管理 + 客户浏览）──
	properties: '/api/properties',
	property: (id: number | string) => `/api/properties/${id}`, // GET 详情 · PATCH 更新 · DELETE 归档
	propertyHardDelete: (id: number | string) => `/api/properties/${id}/hard`, // 永久删除（无依赖时）
	propertyDeps: (id: number | string) => `/api/properties/${id}/deps`, // 删除前依赖预检
	room: (id: number | string) => `/api/rooms/${id}`,
	roomHardDelete: (id: number | string) => `/api/rooms/${id}/hard`, // 永久删除（无依赖时）
	roomDeps: (id: number | string) => `/api/rooms/${id}/deps`, // 删除前依赖预检
	rooms: '/api/rooms', // POST 新建房间；客户列表走 /api/browse/*
	roomStatus: (id: number | string) => `/api/rooms/${id}/status`,
	roomsReassign: '/api/rooms/reassign', // 批量改派房型
	roomType: (id: number | string) => `/api/room-types/${id}`,
	roomTypesCreate: '/api/room-types',
	roomTypesBulk: '/api/room-types/bulk', // 批量改共有字段
	roomTypes: (propertyId: number | string) => `/api/properties/${propertyId}/room-types`,
	roomAvailability: (id: number | string) => `/api/rooms/${id}/availability`, // 客户端 ?month=（mock）
	metros: '/api/rooms/metros',
	// 房源相册（新照片，与旧照片分离）。列表/删除/设封面；上传走 LISTING_MEDIA_UPLOAD_URL。
	// owner 查询串：'room_type=<id>' 或 'room=<id>'。均 property.manage。
	listingMedia: '/api/listing-media', // GET ?room=|room_type=
	listingMediaCover: (id: number | string) => `/api/listing-media/${id}/cover`, // POST 设封面
	listingMediaItem: (id: number | string) => `/api/listing-media/${id}`, // DELETE 删除一张

	// ── 客户浏览：四业务线公开房源列表 + 详情（后端 v1.42+，PUBLIC 无鉴权）──
	browseHomestay: '/api/browse/homestay',
	browseHotel: '/api/browse/hotel',
	browseRent: '/api/browse/rent',
	browseSale: '/api/browse/sale',
	// 详情：民宿/出租/出售按 room_id，酒店按 property_id
	browseHomestayDetail: (id: number | string) => `/api/browse/homestay/${id}`,
	browseRentDetail: (id: number | string) => `/api/browse/rent/${id}`,
	browseSaleDetail: (id: number | string) => `/api/browse/sale/${id}`,
	browseHotelDetail: (id: number | string) => `/api/browse/hotel/${id}`,

	// ── 首页（客户，后端待建；现 mock）──
	homeBanner: '/api/home/banner',
	homeCategories: '/api/home/categories',

	// ── 收藏（客户，后端待建；现 mock）──
	favorites: '/api/favorites',
	favorite: (roomId: number | string) => `/api/favorites/${roomId}`,

	// ── 预订（客户自助 book_ + 员工查看 reservations）──
	bookAvailability: '/api/book/availability', // 单间逐晚（民宿/出租）
	bookTypeAvailability: '/api/book/room-type-availability', // 房型逐晚余房（酒店）
	bookQuote: '/api/book/quote', // 下单前报价：能不能订 + 多少钱（与 hold 同源）
	bookHold: '/api/book/hold',
	bookConfirm: '/api/book/confirm',
	bookCancel: '/api/book/cancel',
	bookCheckIn: '/api/book/check-in', // 前台办理入住（gated：需已核验入住人）
	bookCheckOut: '/api/book/check-out',
	availability: '/api/book/availability', // 员工端别名（新建订单可用性）
	reservations: '/api/reservations', // 员工查看订单列表
	myReservations: '/api/my/reservations', // 客户本人预订列表
	myReservation: (no: string) => `/api/my/reservations/${no}`, // 客户本人预订详情
	reservation: (no: string) => `/api/reservations/${no}`,
	// 入住人实名登记（v1.71）：客户预登记 / 前台核验
	myOccupants: (no: string) => `/api/my/reservations/${no}/occupants`,
	staffOccupants: (no: string) => `/api/reservations/${no}/occupants`,
	// 路客云（PMS）订单同步：员工对「同步失败 / 待人工核对 / 撤单失败」的订单发起重试
	pmsOrderRetry: (no: string) => `/api/pms/orders/${no}/retry`,
	// 客户订单（mock 专用；真实后端无 /api/bookings|merge|agency）
	bookings: '/api/bookings',
	bookingsMerge: '/api/bookings/merge',
	booking: (id: number | string) => `/api/bookings/${id}`,
	bookingRefund: (id: number | string) => `/api/bookings/${id}/refund`,
	agencyBooking: '/api/bookings/agency',

	// ── 支付（客户，丰付网关）──
	payments: '/api/pay',
	paymentStatus: (orderSN: string) => `/api/pay/${orderSN}/status`,
	paymentQr: (orderSN: string) => `/api/pay/${orderSN}/qr`,

	// ── 房租账单（客户，真实后端）：按会话账号手机号匹配 lease_.lease_contract.tenant_phone ──
	// 返回未缴账单（?include_paid=1 含已缴）。lease_bill_id 直接用于 POST /api/pay。
	myLeaseBills: '/api/my/lease-bills',
	myLeases: '/api/my/leases', // 客户本人合同列表
	myLease: (id: number | string) => `/api/my/leases/${id}`, // 客户本人合同详情
	// ── 合同（客户只读，后端待建；现 mock）──
	contracts: '/api/contracts',
	contract: (id: number | string) => `/api/contracts/${id}`,

	// ── 实名（客户，后端待建）──
	customerMe: '/api/customer/me',
	identity: '/api/customer/identity', // 旧 mock 端点（保留兼容）
	// 实名认证（v1.66）：客户本人读/认证 + 身份证 OCR
	myIdentity: '/api/my/identity',
	ocrIdCard: '/api/ocr/id-card',

	// ── 积分 / 优惠券 / 红包（客户，后端待建）──
	points: '/api/points',
	pointsExchange: '/api/points/exchange',
	coupons: '/api/coupons',
	couponClaim: (id: number | string) => `/api/coupons/${id}/claim`,
	redpackets: '/api/redpackets',

	// ── 消息（msg_，v1.8）──
	conversations: '/api/conversations',
	conversationMessages: (id: number | string) => `/api/conversations/${id}/messages`,
	conversationPoll: (id: number | string) => `/api/conversations/${id}/poll`,
	conversationRead: (id: number | string) => `/api/conversations/${id}/read`,
	conversationClose: (id: number | string) => `/api/conversations/${id}/close`,
	supportConversations: '/api/support/conversations',

	// ── 杂项（客户）──
	feedback: '/api/feedback',
	shareEvents: '/api/share-events',
	subscribeGrant: '/api/wechat/subscribe-grant',
	// 员工绑定微信 openid（仅用于订阅消息推送；员工仍手机+密码登录）：POST { code }
	// 后端 code2session 得 openid → 写 account_identity(provider='wechat_mini') 到当前员工账号。
	staffWechatBind: '/api/staff/wechat-bind',

	// ── 长租合同（员工起草 + 客户在「我的合同」内本人签约）──
	// 签约口令(token)机制已移除：合同起草即绑定 tenant_customer_id，客户在其账号
	// 的「我的合同」中找到「待签约」合同并本人手写签名确认。
	leases: '/api/leases',
	// 甲方/收款主体预览：GET ?room=&project=&start=&end=（与后端起草同一 ResolveBillingEntity 规则，
	// 合同创建页据此展示业务线+开票主体，绝不硬编码——后端为准，不会与实际合同漂移）。
	leaseEntityPreview: '/api/leases/entity-preview',
	leaseTenants: '/api/lease-tenants', // 已实名客户搜索（选租客）?q=
	customerIdentity: (id: number | string) => `/api/customers/${id}/identity`, // 员工代客实名
	lease: (id: number | string) => `/api/leases/${id}`,
	// 编辑待签约合同（就地改租金/租期/租客/费率/清单，保持同一合同号；签约后锁定）。PUT，lease.manage。
	leaseEdit: (id: number | string) => `/api/leases/${id}`,
	// 续签：取源合同的房源/租客/费率/清单做预填（新租期从空开始），再走 POST /api/leases 创建新合同。
	leaseRenewTemplate: (id: number | string) => `/api/leases/${id}/renew-template`,
	// 重签（0097）：已签约合同改内容 → 生成待签约的新版本，客户签署后替代原合同。
	leaseAmendTemplate: (id: number | string) => `/api/leases/${id}/amend-template`,
	leaseAmend: (id: number | string) => `/api/leases/${id}/amend`,
	leaseSignStatus: (id: number | string) => `/api/leases/${id}/sign-status`,
	leaseDecline: (id: number | string) => `/api/leases/${id}/decline`, // 员工代客作废
	// 客户本人签约 / 拒签（按合同 id）——现用后端已就绪的 RequireAuth 端点：
	//   POST /api/leases/{id}/sign    Confirm 校验 signer==绑定租客，翻 signed + 生成账单
	//   POST /api/leases/{id}/decline { reason }
	// 待后端补 signature_media_id 存储与 day-proration（见 spec 10）后再切 /api/my/leases/{id}/sign。
	leaseSignById: (id: number | string) => `/api/leases/${id}/sign`, // POST { signature_media_id }（后端暂忽略该字段）
	leaseDeclineById: (id: number | string) => `/api/leases/${id}/decline`, // POST { reason }
	// 合同文档：.docx 仅已签合同可下载（后端只对 draft/pending_sign/declined 返 409，expired 可下）；
	// contract.html 为 rich-text 受限标签集的**要点摘要**（甲乙方/租期/租金押金/水电煤/分期计划/
	// 补充条款，不含 12 条条款正文，见 spec 13 §保留），任意状态本人可读，供小程序内「合同要点」页
	// 展示 —— 不经 web-view，不受业务域名白名单限制，是网页原件打不开时的常备入口。
	myLeaseContractDoc: (id: number | string) => `/api/my/leases/${id}/contract.docx`,
	myLeaseContractHtml: (id: number | string) => `/api/my/leases/${id}/contract.html`,
	// 完整合同网页（12 条条款 + 交割清单 + 印章/签名）——独立浏览器可渲染页面，供 <web-view> 打开。
	// 需 token 鉴权（web-view 不带会话），后端签发短期 token；见 spec 13。两个端点后端均已就绪。
	myLeaseContractPage: (id: number | string) => `/api/my/leases/${id}/contract-page`,
	myLeaseContractPageToken: (id: number | string) => `/api/my/leases/${id}/contract-page-token`,
} as const
