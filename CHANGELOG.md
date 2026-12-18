# 如元物业 · 员工/客户合并小程序 — 变更日志 (CHANGELOG)

> **追踪约定（务必遵守）**：本文件与 `manifest.json` 的版本号联动，记录每一次改动。
> - **每次实质改动都要 bump `manifest.json` 的 `versionName`（并 +1 `versionCode`）**，
>   同时在本文件当前版本块的对应分类下追加条目。改动与版本号一一对应，便于追踪。
> - 版本号语义（semver）：修 bug/小调整 → patch（1.1.**x**）；新功能/较大变更 → minor（1.**x**.0）；
>   破坏性重构 → major。`versionCode` 每次单调 +1。
> - 顶部始终是「当前在做的版本」块；上线该版本后，在其上方新开下一个版本块继续累积。
> - 涉及后端的改动必须列出对应的后端规格文档（`software-engineering-document/Frontend_Design/NN-*.md`），
>   并标注「后端待实现 / 已实现」。
> - 注意：微信小程序上传对话框里也要填版本号——请与 `manifest.json` 的 `versionName` 保持一致。

当前线上：**2.9.0**（微信「版本管理 · 线上版本」，2026-12-02 确认）。2.9.0 及以下均已上线；2.10.0 起为待上线。
原始基线：线上版本 2.0.1（2026-07-16 发布，如元物业小程序）。
以下 2.1.0 为在 2.0.1 之上、面向生产上线的全部改动。
> versionName 以微信开发者平台的真实线上版本为准（不是 1.0.0）；此处版本号须与微信上传对话框一致。

---

## [2.12.0]（versionCode 288）— 待上线

**主题：员工四项需求 —— 报销草稿箱、布草洗涤费、合同重签（财务「流水更正」只在后台，小程序无改动）。**
后端：ruyuancloud 分支 `feat/staff-requests`，迁移 0094–0097（见 `../ruyuancloud/CHANGEPLAN.md`
「four staff requests」一节）。**后端已实现**；小程序这几处改动依赖它，须在后端上线后再上传。

### 新增
- **报销草稿箱**（后端 0096）：填报销的任一步都能「存草稿」，只要选了业务线和类目；金额、明细、发票都可以先空着。
  草稿不进审批、只有本人看得到。「我的报销」新增「草稿箱」筛选，卡片显示「已存 N 天」（≥14 天标红，防止漏报）；
  点草稿直接进编辑页，可补上传发票、「保存草稿」「提交审批」或「删除」。提交时照常校验，通过后才分配 BX 单号并进入审批。
  （`pages/emp/expense/{submit,edit,list,detail}.vue`、`shared/api/expense.api.ts`、`endpoints.ts`）
- **合同重签**（后端 0097）：员工端合同详情对「已签约 / 履约中」合同新增「✍ 重签」（权限 `lease.amend`，
  与解约同一批人）。进入合同表单、预填全部内容（含原租期），房源和租客锁定；确认页列出原合同已收款项。
  提交后生成一份「待签约」新版本（合同号 = 原号-R1），客户签署前原合同照常有效；客户签署时原合同变为
  「已重签替代」，已收期次转入新合同。若已收金额与新条款不一致，提交后弹窗列出差额，提示财务另行处理。
  详情页显示「重签自 / 已被替代 / 重签中」并可跳转。（`pages/emp/lease/{create,detail}.vue`、`shared/api/lease.api.ts`）
- 客户端「我的合同」：重签版本显示「合同内容变更，待您重新签署」，详情顶部说明签署后替代原合同、已缴费用自动转入；
  「已重签替代」的原合同不再出现在列表里（后端已过滤），状态归入「历史」。（`pages/me/{contracts,contract_detail}.vue`）

### 变更
- **客户端「我的合同」待签约页去掉「拒绝」按钮**：后端拒签接口改为仅员工（`lease.manage`）可调用
  （原先任何登录账号都能拒签任意合同）。客户不想签就不签，需要作废由业务员在员工端「撤销」。
  （`pages/me/contract_detail.vue`）
- 报销科目「洗涤费」更名为「布草洗涤费」，同时可在「其他付款」下选（洗衣厂月结直付）。科目以后端
  `/api/ref/expense-*` 为准，这里只同步本地兜底表（`shared/types/expense.ts`）。
- 类型：`LeaseStatus` 增加 `superseded`；`ContractRow` 增加 `amends_contract_no / superseded_by_contract_no / open_amendment_no`；
  `PERM.leaseAmend`。

### 未改
- 报销最终提交仍要求「报销 / 采购付款」带发票（`fieldRules.ts`），等发票的情况用草稿箱。

---

## [2.11.0]（versionCode 287）— 待上线

**主题：小程序订单接回路客云（PMS）。** 公司的房态、价格都在第三方 PMS「路客云」里维护，路客云同时
把库存分销给 Booking / 携程 / 美团。旧小程序（uniproject → webpro）对接过它：日历读路客云、付款后把
订单推过去；2.10.0 重建预订链时这段没带上 —— 日历只看本地价格与本地预订（别的渠道卖掉的晚照样显示
可订），付了款的订单路客云也不知道。

本版的主体在后端（ruyuancloud `internal/pms`）：对**已映射到路客云**的房间，原有的
`/api/book/{availability,room-type-availability,quote,hold}` 直接返回路客云的逐晚价与可订状态，占位前
向路客云实时校验，订单确认后由后端后台任务推给路客云、取消时撤单。**小程序不持有路客云 token、不直连
路客云**，所以前端只有下面几处小改。未映射的房间行为不变。

方案与取舍见 `CHANGEPLAN.md`（本仓）与 `ruyuancloud/CHANGEPLAN.md`。

### 新增 (Added)

- **员工订单详情「路客云同步」卡片**（`pages/emp/order/detail.vue`）：后端在
  `GET /api/reservations/{no}` 新下发可选的 `pms`（房间未映射到路客云时没有 → 卡片不显示）。
  展示状态（待同步 / 同步中 / 已同步 / 待人工核对 / 同步失败 / 待撤单 / 已撤单 / 撤单失败）、
  路客云单号、最近一次失败原因。
  - 「同步失败 / 待人工核对 / 撤单失败」三个状态且当前员工有 `booking.manage` 时露出**重试**按钮
    （`POST /api/pms/orders/{no}/retry`）。
  - 「待人工核对」= 上次推单结果不明（超时 / 路客云异常），路客云**可能已经建单**，而它没有按我方单号
    查单的接口 → 重试前先弹确认「请先到路客云核对」，避免给客人订出两间房。
- `shared/types/booking.ts`：`PmsSync` / `PmsSyncState` / `PMS_SYNC_LABEL` / `pmsSyncType` /
  `pmsSyncNeedsHuman`；`ReservationDetail.pms?`。
- `shared/api/endpoints.ts`：`pmsOrderRetry(no)`；`shared/api/booking.api.ts`：`reservationApi.pmsRetry`。
- 日历不可订原因新增 `pms_unavailable` →「暂不可订」（`UNAVAIL_LABEL`）。路客云联系不上且后端没有
  够新的日历缓存时下发；不加这条会按兜底显示成「已订」，是在骗人。

### 修复 (Fixed)

- **占位被拒被当成「微信支付暂不可用」**（原 `pages/pay/index.vue`，现订房收银台 `pages/order/pay.vue`）：`bookingApi.hold` 抛错与支付抛错
  落在同一个 `catch`，默认支付方式是微信 → 房被订走（409）时弹的是「微信支付暂不可用，可改用扫码」，
  客人改扫码再点一次还是同一个拒单。此问题 2.10.0 就在，接入路客云后更容易撞到（占位前实时校验，房刚
  在别的渠道卖掉就是 409；路客云不可用是 503）。现在占位单独接住：
  409 →「该住期已不可订」+「重新选择」（返回详情页）；其它 →「暂时无法预订」+ 后端原文。
- **从收银台返回后日历仍是旧的**（`pages/minsu/detail.vue`、`pages/hotel/detail.vue`）：新增 `onShow`
  （首次进入跳过）重拉当月可订与报价 —— 否则被拒后回到详情页，那一晚还显示「可订」。
  民宿详情的报价逻辑顺带抽成 `refreshQuote()`，并补上「迟到的报价不覆盖已改过的住期」（酒店页原本就有）。

### 变更 (Changed)

- `RyCalendar`：过去的日子不再显示不可订原因（已订/不可订…）。路客云不卖过去的晚，映射房间本月
  已过的每一格都会带 `closed` 下发，整排「不可订」只是噪音；过去的格子本来就置灰且点不了。
- `manifest.json`：`versionName` 2.10.1 → 2.11.0，`versionCode` 286 → 287。
- `pages.json`：新增 `pages/order/pay`（确认支付）；`pages/pay/index` 标题改为「房租收银台」。
- 客户侧页面**不展示**路客云同步状态：对客人来说订单就是「已确认」。

### 后端依赖

已实现（ruyuancloud，未提交、未部署）：`internal/pms`（路客云客户端 / 日历缓存 / 订单同步任务 / 员工接口）、
`internal/book/pms.go`（可订与报价叠加路客云）、迁移 `0092_pms_lukeyun.sql`。规格与上线步骤见 `ruyuancloud/CHANGEPLAN.md`、
`ruyuancloud/CHANGELOG.md`。后端需配置 `LUKEYUN_ACCESS_TOKEN`，为空则整套对接不生效（行为同 2.10.x）。

### 上线决策落地后的后端变化（2026-11-15 第二轮，小程序代码无需再改）

以下都在后端完成，小程序拿到的字段形状不变，但**客人看到的内容会变**，联调时留意：

- **酒店订单不再显示房号**：`GET /api/my/reservations[/{no}]` 的 `room_no` 在酒店订单办理入住前
  下发的是**房型名**（如「枕江·尊享大床房」），入住后才是房号。`pages/order/list.vue`、
  `pages/order/detail.vue`、`pages/order/pay.vue` 都是 `楼盘 · room_no` 的拼法，会自然显示成
  「楼盘 · 房型」。民宿订单（客人自己挑的那一间）照旧显示房号。
  `POST /api/book/hold` 按房型下单时不再返回 `room_id`（小程序本来就没用它）。
- **列表卡片 / 详情的价格取路客云**：未选日期时，民宿卡片与详情价、酒店「起价」、酒店各房型价
  显示路客云未来 30 天内最低的可订晚价，与日历、报价、下单口径一致。
- **只有已映射路客云的房间才上民宿 / 酒店货架**（后端 `LUKEYUN_REQUIRE_MAPPING`，默认开）：
  未映射的房间不出现在列表里，直接打开详情是「房源不存在」，日历格显示「未上架」。出租 / 出售不受影响。
- 酒店详情页不再列出「一间可售房都没有」的房型。

### 两门生意分开：订房 与 租房 · 买房（2026-11-15 第三轮）

北极星是两套自研系统：短租一套（路客云那类：按晚日历、房型、OTA、前台），长租一套（寓小二那类：
合同、月租、账单、租客）。此前两者在小程序里是混着的；本轮在**同一个小程序里分成两块**，
将来要拆成两个小程序时不必返工。方案见 `CHANGEPLAN.md` §7；后端同步拆分见
`ruyuancloud/CHANGEPLAN.md` §10。

**收银台一分为二**
- 新页 `pages/order/pay.vue`：**订房收银台**（入住人 → 占位 → 倒计时 → 支付 → 我的订单）。
  民宿 / 酒店详情、我的订单「去支付」改跳这里。
- `pages/pay/index.vue` 只剩**房租收银台**（按 `bill_id` 付账单 → 我的账单），路由不变，
  我的账单 / 合同详情 / 到期推送里的链接照旧可用；默认仍是「扫码 / 支付链接」。
  旧的订房链接（`?source=reservation…` / `?res_no=…`）进来会原样转到新页。
- 两页互不 import。共用的只有支付网关那一层：`shared/composables/useCashier.ts`（发起支付、
  二维码、轮询、微信被拒时改扫码）+ 组件 `RyCashier`（支付方式选择 + 二维码浮层）。
  上面「占位被拒被当成微信支付暂不可用」的修复现在在 `pages/order/pay.vue` 里。
- 原 `pages/pay/index.vue` 里未提交的改动（小程序内开放扫码支付、二维码长按识别与复制链接、
  房租账单默认扫码）都保留：前两项进了 `RyCashier`（两个收银台都有），第三项留在房租收银台。

**房源类型与接口按生意拆开**
- `shared/types/stay.ts` + `shared/api/stay.api.ts`（`stayApi`）+ `shared/mock/stay.ts`：民宿、酒店。
- `shared/types/estate.ts` + `shared/api/estate.api.ts`（`estateApi`）+ `shared/mock/estate.ts`：出租、出售。
- `shared/types/listing.ts` 只留两边真正共用的：路由（`BizLine` / `listPath` / `detailPath`）、
  地理与媒体片段、列表项与详情的公共底座、后端 `/api/browse/*` 的原始响应形状。
  `shared/api/browse.shared.ts` 放公共映射工具（查询参数、配置词表、户型、相册）。
- 删除 `shared/api/listing.api.ts`、`shared/mock/listings.ts`（内容原样搬到上面几个文件，
  映射函数逐字未改）。`BIZ_LINES` 拆成 `STAY_LINES` / `ESTATE_LINES`。
- 订房页面（`pages/minsu`、`pages/hotel`、`pages/order`）只 import `stay`；租房 / 买房页面
  （`pages/rent`、`pages/sale`、`pages/pay`、我的账单 / 合同）只 import `estate`。已用 grep 核对
  两边没有交叉引用。

**首页分成两块**
- 「订房」：住期栏（从页面顶部移进这一块 —— 住期只属于订房）、如元精选 / 如元酒店入口、
  民宿精选、酒店推荐。
- 「租房 · 买房」：如元公寓入口。跳转不带住期。
- 页面本身（`pages/home/index.vue`）是两块生意的门面，是唯一同时认识两边的页面，但只取两边的
  入口清单，房源数据只加载订房这一块。

**后端随之变化、小程序无需改代码但会看到的**
- 一栋楼可以同时出现在酒店列表和出租列表里：在路客云卖的房间走酒店，其余走出租。
- 酒店详情页只列短租房型；出租列表不再出现已经在做短租的房间。

**还混着的（留给以后）**
- `paymentApi` 仍定义在 `shared/api/bill.api.ts` 里（支付网关接口放在了账单模块）；
  `shared/types/booking.ts` 同时装着员工看订单的类型和客户订房的类型（都属订房这门生意，
  但员工端与客户端混在一个文件）。
- 「我的」页把订单、账单、合同放在同一个列表里；员工工作台两门生意的入口也在一起。
- 旧的 mock 页面（`pages/room/*`、`pages/order/create.vue`）未动。

### 验证情况

- 第三轮：`vue-tsc` 检查范围扩大到全部 `shared/**`、`pages/**`、`uni_modules/ry-ui/**`：
  本次新增 / 改动的文件无报错；仍有 9 处与本次无关的既有报错（上面列的 7 处，加
  `pages/emp/lease/create.vue` 2 处）。**新收银台页、瘦身后的房租收银台、改版的首页都没有
  在开发者工具 / 真机上跑过** —— 这三处是本版联调的重点，尤其两个收银台各自走一遍微信支付
  和扫码支付。
- 已做：`vue-tsc` 类型检查，改动的 `shared/` 与 4 个页面文件无报错（`RyCalendar.vue` 只改了模板里一个条件，未纳入检查）（全仓另有 7 处与本次无关的既有类型报错，未动：
  `shared/api/{auth.api,client,expense.api,fieldRules,lease.api,property.api}.ts`、`shared/mock/db.ts`）。
- **未做**：没有在微信开发者工具 / 真机上跑过这些页面；「路客云同步」卡片、占位被拒弹窗、返回后刷新
  都需要联调时过一遍（需要后端配好路客云 token 且房间已映射）。

---

## [2.10.1]（versionCode 286）— 待上线

**主题：出售房源详情说人话。** 后台新增的「出售挂牌」按套录入 建面/户型/朝向/楼层/卖点，
后端 `GET /api/browse/sale/{room_id}` 本版起下发这些字段（`layout`/`orientation`/`floor_desc`/`highlight`，
面积优先取挂牌而非房型模板）→ 小程序照着用，不再拿房型模板凑。

### 变更 (Changed)

- `shared/types/listing.ts`：`BackendUnitDetail` 补出售专有字段
  `layout`/`orientation`/`floor_desc`/`highlight`（均 optional，仅出售下发）。
- `shared/api/listing.api.ts`：`unitToSaleDetail` 的 户型 改取挂牌 `layout`（房型的「X室X厅」只做兜底）、
  朝向取 `orientation`、楼层取 `floor_desc`、房源介绍在房型没写介绍时退回 `highlight`（卖点）。
  列表/详情都补 `unit_price = 总价 ÷ 建面`（后端不存单价；面积现在是挂牌的建面，算得准）。

### 修复 (Fixed)

- **出售详情的「基本信息」六格是写死的**（`pages/sale/detail.vue`）：接真实后端后系统里没有
  建成年份/产权，于是页面上出现一格「建成 年」和一格空白产权，朝向/楼层也常是空白。
  改成按有值渲染（`facts` computed 过滤空值），标题下方的一行摘要同样跳过空项。
- 面积口径：详情/卡片的 `area` 此前是房型模板面积（一套挂牌 88.5㎡ 的房子显示成房型的 60㎡），
  后端已改为优先取挂牌建面，前端随之算对单价。

### 后端依赖

已实现（本仓对应 ruyuancloud：`internal/browse/browse.go` 的 `Sale`/`UnitDetail`
+ `internal/sale`「出售挂牌」后台）。⚠️ 生产 `sale_.listing` 为空 → 出售线在后台挂牌之后才有房源。

---

## [2.10.0]（versionCode 285）— 待上线

**主题：把预订链恢复上线并做对。** 首页（房源入口）2.1.1 因过审驳回「页面无具体运营内容」整块下线，
房源与图片现已就绪 → 本版恢复首页 tab，并把「房源列表 → 逐晚可订 → 选住期 → 占位(hold) → 支付 →
库存」这条链从 mock 全量切到后端预订引擎。

### 新增 (Added)

**首页恢复上线**
- 恢复 `tabBar`（首页 / 我的），启动页改回 `pages/home/index`（2.1.1 起为 `pages/me/index`）。
  新增 tabBar 图标 `static/tabbar/{home,home-on,me,me-on}.png`（81×81，主题色 #E8713A / #8E8E93）。
- 跳转口径同步回首页，且**全部改用 `switchTab`**（tab 页 `navigateTo`/`redirectTo` 会静默失败）：
  `shared/stores/auth.ts`（`gotoHome` + 会话失效回退，员工分支仍 `reLaunch` 到工作台）、
  `pages/auth/login.vue`、`pages/emp/me/index.vue`、`pages/collect/index.vue`。
- 首页首图轮播改成**真实在售房源封面**（民宿在前、酒店补位，取前 5 张有图的），
  删掉原 mock banner —— 那是 `picsum.photos` 随机占位图，既过不了 request 域名白名单，
  也正是当初被驳回的「无具体运营内容」。

**住期贯穿（列表 → 详情 → 下单）**
- 新组件 `RyStayBar`（`uni_modules/ry-ui/components/RyStayBar`）：入住/退房 + 晚数 + 清除。
  退房日最早为入住次日（0 晚住期后端一律拒）；改入住日到旧退房日之后会清掉退房日而不是留负区间。
- 首页 / 民宿列表 / 酒店列表挂 `RyStayBar`；住期完整时才把 `check_in`/`check_out` 传给
  `/api/browse/*`（只有一端后端解析不出区间，等于没筛），后端据此剔掉订不了的房并回填
  该住期报价；跳详情时住期一并带走，客人不必重选。

**逐晚可订展示（不再骗人）**
- `RyCalendar`：不可订格显示**真实原因**（已订 / 维修中 / 未上架 / 无报价…，`unavailLabel`），
  不再一律「已订」；酒店房型日历在余房 ≤5 时露出「余N」；选区不足 `min_stay` 当场拦下并
  `@too-short` 提示（保留起点，不清空让客人重来）。
- 相册按 `kind` 分流：`video` 走 `<video>`（原先用 `<image>` 渲染 mp4 = 一格黑框），
  预览 `previewImage` 时把视频过滤掉并重算 `current`。
- 详情页顶部轮播用**整册** `listing_media`（原先只读 `cover_url` → 十几张图的房间只显示一张）；
  酒店物业本身没有相册，故拼各房型相册（每型最多 4 张）。

### 变更 (Changed)

- **报价一律由后端出。** 删掉客户端的 `computePrice`（逐晚价累加 + 自造连住折扣阶梯）——
  后端没有连住折扣，前端算出来的总价低于 `hold` 真正写进订单的金额，**客人看到的价与付的价不同**
  是最不能出的错。民宿/酒店详情页改为 `GET /api/book/quote`（与 `hold` 同一个 `QuoteStay`），
  底栏显示「¥总价 / N晚 · 日均¥X」，报价失败就展示后端的中文原因。
- 未定价（price ≤ 0）一律显示「**价格面议**」并禁用下单按钮，不再挂 `¥0`（列表/首页/详情/房型都改）。
- `USE_MOCK`：`booking` 转真实；删除 `availability` 域（`/api/book/{availability,room-type-availability,quote}`
  是 PUBLIC 端点，`bookingApi` 恒走真实后端，留个开关只会让人误以为能关）。`rooms` 仍 mock，
  但它现在只剩 legacy `pages/room/*` 的装饰数据，不再是预订链的前置条件。
- `pages/pay/index` 三个入口收敛并显式化：A) 详情页下单（`source=reservation&room=|room_type=`，
  会 `hold`）；B) 我的订单「去支付」（`source=reservation&res_no=`，**不重复 hold**）；C) 房租账单（`bill_id`）。
  hold 成功后显示**锁定倒计时**（读后端 `hold_expires_at`，不硬编码 `BOOK_HOLD_MINUTES`）；
  服务端金额与报价差 ≥0.01 时弹「金额已更新」并中止支付，不静默按新价扣款。
- 我的订单：列表与详情对 `held` 订单给出「去支付 ¥应付」，详情增「已付」行与「取消预订」。
  原先 `held` 订单在客户端没有任何入口 —— 只能等它静默过期，房间白锁一场。

### 修复 (Fixed)

- **酒店下单把 `room_type_id` 当 `room_id` 传给 `/api/book/hold`**（`pages/hotel/detail.vue`）。
  酒店是房型粒度、派房必须在服务端：轻则 404，重则订到一间与展示房型/价格都不同的房。现传 `room_type`。
- 酒店详情换房型时若日期未变（沿用列表页带来的住期），`watch([checkIn, checkOut])` 不触发 →
  报价停留在 `null`，下单按钮点不动。抽出 `refreshQuote()` 并在 `pick()` 末尾显式调用，
  同时对「房型 + 两个日期」做迟到响应守卫，避免旧报价盖掉新选择。
- `RyPropertyForm` 的「对客形态」picker 缺 `listingIdx`，`:value` 是 `undefined` →
  编辑已有楼房时滚轮永远停在第一项，顺手一划就把 `listing_mode` 改成别的业务线。
  而 `listing_mode` 决定这栋楼在 `/api/browse/*` 里归到民宿/酒店/长租哪条线，改错等于房源整条消失。
- 起价不再取 `days[0].price`：月初已被订/未定价时会显示 ¥0，改取第一个真能卖的晚（`firstSellablePrice`）。

### 后端依赖

均已实现，无待办：`GET /api/browse/*`（含 `check_in/check_out` → `stay_total`/`stay_nights`/`free_rooms`）、
`GET /api/book/availability`、`GET /api/book/room-type-availability`、`GET /api/book/quote`、
`POST /api/book/{hold,cancel}`、`GET /api/my/reservations[/{no}]`、`POST /api/pay`。
⚠️ 生产库 `prop_.listing_media` 为空（2612 张旧照片在 `prop_.room_image`）→ 部署后需跑
`POST /api/legacy-photos/import-all`，否则房源无图，仍会踩「无具体运营内容」。

---

## [2.9.0]（versionCode 284）— 已上线（含于线上 2.9.0）

### 新增 (Added)
- **客户可随时查看自己签过的合同**（我的 → 合同）。列表本来就走真实后端（`GET /api/my/leases`），
  缺的是「签完之后还能读到合同内容」这一段，本版补齐：
  - 新页 `pages/me/contract_text`（标题「合同要点」）：`GET /api/my/leases/{id}/contract.html`
    的 rich-text 摘要（甲乙双方/租期/租金押金/水电煤/分期计划/补充条款），**不经 `<web-view>`、
    不依赖业务域名白名单** —— 域名没登记时这是唯一读得到合同内容的路径。带「重试」按钮。
  - 合同详情的「完整合同原件」入口从 **仅 `pending_sign` 可见** 放开到 待签约 + 已签/生效中/
    已到期/已解约/已关闭/已过期（后端 `contract.html`/`contract-page` 本来就不限状态，只校验归属），
    并把入口从账单下方移到抬头卡片正下方；同时新增「在小程序内查看合同要点」一行。
  - 我的合同列表新增 **全部 / 待签约 / 在租 / 历史** 状态筛选（纯前端分组，不额外请求，带计数），
    列表顶部文案说明「合同长期可查看；已签合同还可看原件/下载文档」。

### 自检修复（adversarial verify 发现）
- **已过期（`expired`）合同在详情页看不到任何合同文本与下载入口**（真实缺陷，且 `canDownload`
  的漏项是本版之前就有的）。`expired` 正是 `reconcile-lease-expire` 给「已签约但租期已结束」
  合同置的终态（历史合同绝大多数在此状态），而后端 `myContractDoc` 只对
  `draft/pending_sign/declined` 返 409、`contract.html` 更是不限状态 —— 前端口径比后端严，
  老租客反而读不到自己的合同。现 `canDownload` 与「要点/原件」入口都含 `expired`
  （统一成 `SIGNED_ONWARD` 常量）。
- `pages/lease/contract_web` 的白屏兜底原先只挂 `@error`：**业务域名未登记是微信客户端侧拦截，
  不一定触发 `@error`**，客户会卡在空白页。改为 `@load`/`@error` + 看门狗（`@load` 撤销，
  mp-weixin 支持），超时即卸载 web-view 显示「在小程序内查看合同要点 / 复制链接到浏览器 /
  重新打开网页」。web-view 会铺满并覆盖同页组件，所以兜底 UI 必须在它卸载后才能显示。
- 看门狗窗口 10s → **20s，重试翻倍至 60s 上限**，文案也不再一口断定是域名问题：合同网页把公章与
  签名图 base64 内联在同一份 HTML 里（几百 KB），弱网下 10s 内等不到 `@load` 会把一个**正在正常
  加载**的网页误杀，且重试仍是同样的 10s —— 慢网用户永远打不开原件。
- 已拒签（`declined`）合同的详情页原先什么入口都没有，但后端 `contract.html`/`contract-page`
  只校验归属、不看状态（只有 `.docx` 会 409）。拆成两个口径：**要点**含 `declined`（客户要能
  回看自己当初拒的是什么），**完整合同原件**不含（拒签的合同不是一份成立的原件，给入口反而误导）。
- `.cd__full` 卡片与新入口行之间 0 间距（`margin: $ry-space-md 0 0` → `$ry-space-md 0`）。
- 合同要点页去掉 `word-break: break-all`（会把分期计划表里的「2026-01-01」断成两截）。

### 变更 (Changed)
- 命名与 spec 13 对齐：`contract.html` 是**要点摘要**（不含 12 条条款正文），页面标题与入口文案
  统一为「合同要点」，不再叫「合同全文」，避免让客户以为读的是全部条款；全文/印章仍指向
  「完整合同原件」网页版或 .docx。
- `shared/api/endpoints.ts` 删除过时注释 `// 待后端实现`（`contract-page-token` 后端早已实现，
  见 `internal/lease/handler.go:67-68`），并写明各端点的状态限制；`lease.api.ts` 同步。

### 后端依赖（spec 13 已实现；spec 18 待修）
- spec 13（完整合同网页 + 短期 token）后端**已实现**：`contract-page-token`（会话鉴权）+
  `contract-page`（PUBLIC，token 在 query）+ `internal/lease/contract_fullhtml.go`。
- ⚠️ **spec 13 上线清单里「小程序后台登记业务域名 + 放校验文件」仍未完成** → 真机上
  「完整合同原件」很可能白屏。本版的看门狗与「合同要点」入口只是兜底，**登记业务域名
  （`https://ruyuanwuye.com`）才是根治**，登记后 12 条条款+印章才真正可读。
- 顺带后端（`ruyuancloud`，单独提交）：`ContractHTML` 的分期计划表在小程序里无边框、5 列挤成一团。
  注意 **`border` / `cellpadding` 不是 `<rich-text>` 可信属性**（微信文档里 `<table>` 只信 `width`，
  `<td>` 只信 colspan/height/rowspan/width），写了会被丢掉；**全局可信的是 `class`/`style`**，
  所以框线改用内联 `style`（`border-collapse` + 每个 `<td>` 的 `border`/`padding`）。
- spec 18（完整合同网页缺大量真实条款）仍为后端待修，前端无需改动。

---

## [2.8.3]（versionCode 283）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **微信订阅消息（审批通知）从不弹授权窗、员工收不到审批推送——根因是模板 ID 是占位符**。
  `WX_TMPL.EXPENSE_AUDIT` 长期是 `TMPL_EXPENSE_AUDIT_PLACEHOLDER`；`wx.requestSubscribeMessage`
  只要有一个非法 tmplId 就整体 `fail`（errno 20004）且**不弹授权窗** → 用户从未授权 → 后端
  无授权额度（`wechat_subscribe_grant` 0 行）→ 一律静默跳过。修复：
  - `shared/api/config.ts` `WX_TMPL` 填入旧系统真实模板 ID（同一 appid `wx703e639c5d43aed1`，
    小程序后台已存在，开箱可用）：`EXPENSE_AUDIT=DEkXDaDyElHxhF3gFogotG5pa6I-7RiskbTai06FQjE`、
    `BILL_DUE=h5T7QynYDH44tiuNwKdp--i3y36tPedvwhJ3kDNn2wM`（旧 `template_bill`）。
  - `CONTRACT_SIGN`/`BOOKING_STATUS` 旧系统从无对应模板 → 置空，功能暂停（后端 `ContractSign`
    未配置即静默不推送），待日后在小程序后台新申请再填。
  - `requestSubscribe()` 增加**空/占位模板过滤**：只提交真实模板 ID，杜绝一个非法 ID 导致
    整批授权失败、弹窗不出现的问题。
- 对应后端：`ruyuancloud` `WX_TMPL_EXPENSE_AUDIT` 默认填入同一旧值，报销审批推送开箱即用；
  报销**提交不再强制附件**（发票/付款凭证），员工可先交单后补票（出纳打款仍需付款凭证，不受影响）。

---

## [2.8.2]（versionCode 282）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **「选择楼栋」永久卡在「加载中…」——根因是无房间楼栋触发渲染崩溃**（Network 抓包更正了上一版误判：数据其实拉到了）。
  后端 `Property.rooms` 为 `json:"rooms,omitempty"`，**无房间的楼栋返回时不带 `rooms` 字段**（前端 undefined）；
  `RyRoomPicker.usableRooms(b)` 直接 `return b.rooms`，模板 `usableRooms(b).length` 读 `undefined.length` →
  渲染期抛错、Vue 中止 DOM 更新 → 弹层停在「加载中」。修复：`usableRooms` 兜底 `b.rooms || []`；
  `browse.vue` 房间空判断改 `!(curProperty.rooms && curProperty.rooms.length)`；`Property.rooms` 类型改可选
  （`rooms?: RoomBrief[]`）以便 TS 编译期强制兜底，杜绝此类崩溃。
- `RyRoomPicker` 的 `pickProject`/`open` 补 `catch` + toast（原 `try/finally` 无 catch 会吞掉真实网络/500 错误，
  让失败表现为静默空白）——顺带修复，让任何真实拉取失败可见而非假死。
- **合同创建「选择楼栋」漏掉无房间楼栋**：`buildingsFiltered` 原 `.filter(usableRooms(b).length>0)` 把 0 间的楼栋
  整个隐藏，导致刚建的楼栋在选择器里神秘消失（「全部房源」列表却有）。改为展示**全部**楼栋（与列表/后台一致），
  0 间的显示「0 间可选」，点进房间层给「该楼栋暂无房间，请先在全部房源添加房间」提示。

### 说明（次要建议，非本症状主因 —— 已写 spec 20 §1）
- 代码审阅发现后端 `createProperty` 分四条**非事务**语句（INSERT 立即提交 + 后续 areas/收房日期/运营 各自 UPDATE），
  某步失败会留「孤儿」楼房行。本次症状其实楼栋建成功了（抓包为证），但仍建议后端合并为单事务 + `acquired_on` 校验。
  另：后端 Web 控制台若也按 `rooms.length` 渲染，无房间楼栋同样会崩（用户「后端只看到一个楼栋」或即此因）。

---

## [2.8.1]（versionCode 281）— 已上线（含于线上 2.9.0）

### 新增 (Added)
- **房间创建后可管理照片**（补齐 2.8.0 只能在创建时上传的缺口）：房间详情弹层新增「管理照片」入口 →
  相册管理弹层（列出/上传/设封面/删除，点图可预览）。房型编辑（`RyRoomTypeForm` edit）新增「管理默认相册」
  入口，emit `manage-photos` 由 `browse.vue` 打开同一相册管理器。
- 新增 `listingMediaApi`（list/setCover/remove）+ `ListingMediaItem` 类型 + 端点
  `EP.listingMedia`/`listingMediaCover`/`listingMediaItem`。相册管理器复用 `useListingUpload` 上传。

### 后端依赖（已就绪）
- `GET /api/listing-media?room=|room_type=`、`POST /api/listing-media/{id}/cover`、
  `DELETE /api/listing-media/{id}`（均 property.manage）——后端 Web 控制台早已在用，本次接入小程序。

---

## [2.8.0]（versionCode 280）— 已上线（含于线上 2.9.0）

### 新增 (Added)
- **新建房间/房型时即可上传照片**（员工端 `pages/emp/room/browse.vue` 房间新建弹层 + `RyRoomTypeForm`
  房型新建）：暂存选图，创建成功后上传到对应相册（房间→本间相册；房型→默认相册）。此前只能创建后再进相册补图。
  - 房型的照片 = 该房型所有房间的**默认相册**；房间的照片 = **本间专属**。
- 新增 `shared/composables/useListingUpload.ts`（选图→压缩→直传 `/api/listing-media/upload?<owner>`，
  owner=`room_type=<id>`/`room=<id>`）+ `LISTING_MEDIA_UPLOAD_URL`。

### 变更 (Changed)
- **房间照片改为「排在房型默认照片之前」而非「覆盖」**（对齐后端）：客户端展示相册 = 本间照片 + 房型默认照片
  合并（本间在前，去重），房间没有自己的照片时仍用房型默认。文案由「覆盖房型」改为「排在房型之前」。

### 后端依赖（已实现）
- 客户浏览 `unitGallery` 合并房间+房型相册（房间在前，按媒体去重），取代原「房间覆盖房型」。
- `POST /api/listing-media/upload?room=|room_type=`（既存图又关联相册，property.manage）沿用。

---

## [2.7.2]（versionCode 272）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **编辑待签约合同时预填「物品交割清单/生活费用」明细**：此前 `GET /api/leases/{id}` 详情不返回清单明细，
  编辑模式下这两块空白需重填。后端 Detail 现返回 `items`/`utilities`（与续签模板同形状），`create.vue`
  编辑模式据此预填。`LeaseDetail` 类型补 `items`/`utilities` 字段。

### 后端依赖（已实现）
- `GET /api/leases/{id}` Detail 增补 `items`（物品交割清单）+ `utilities`（生活费用底数）明细数组。

---

## [2.7.1]（versionCode 271）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **项目类别内保持后端严格顺序**：类别分组内的项目按后端 `ORDER BY … pr.sort, pr.name, pr.id` 尾链**显式排序**
  （`compareBySort`：sort=后台拖拽设定的类别内序号 → 名称 → id），不再依赖数组到达顺序，与后端管理台一致。
  `pages/emp/room/browse.vue`。

### 修复 (Fixed)
- **弹层内滚动穿透到底层页面**（编辑楼房/房型/房间详情/房间表单/系统公告 等浮层）：微信小程序遮罩需显式拦截
  触摸滑动，否则在弹层内滑动会滚动背后的页面。给各遮罩加 `@touchmove.stop.prevent`（内部 `scroll-view`/
  可滚 sheet 自身仍正常滚动，sheet 上加 `@touchmove.stop` 只拦冒泡不拦自身）。覆盖 `RyPropertyForm`、
  `RyRoomTypeForm`、`browse.vue` 房间详情/房间表单弹层、`admin/announcements.vue` 表单浮层。

---

## [2.7.0]（versionCode 270）— 已上线（含于线上 2.9.0）

### 新增 (Added)
- **待签约合同「编辑」+「续签」**（员工端）：
  - 合同详情页（`pages/emp/lease/detail.vue`）待签约合同新增「编辑合同」按钮 → 跳创建页 `?edit=<id>`，
    预填房源/租客/租期/租金/押付/费率/补充条款，改后走 `PUT /api/leases/{id}` **就地修改**（保持同一
    合同号，仍为待签约；后端仅 pending_sign 可改，签约后 409）。
  - 任意合同新增「续签」按钮 → 跳创建页 `?renew=<id>`，从 `GET /api/leases/{id}/renew-template`
    预填房源/租客/费率/物品清单/生活费用（**新租期留空由员工设定**），提交走 `POST /api/leases` 创建**新合同**。
  - `create.vue` 支持三模式（create/edit/renew），`onLoad` 读 `edit`/`renew` 参数预填 + 路由提交端点。
  - 新增 `leaseApi.editDraft(id,body)` / `leaseApi.renewTemplate(id)`、`EP.leaseEdit` / `EP.leaseRenewTemplate`、
    `RenewTemplate` 类型；`LeaseDetail` 补 `room_id/project_id/tenant_customer_id/start_date/end_date`。

### 后端依赖（已实现）
- `PUT /api/leases/{id}`（EditDraft，lease.manage，仅 pending_sign）；`GET /api/leases/{id}/renew-template`
  （RenewTemplateFor）；`GET /api/leases/{id}` Detail 增补 room_id/project_id/tenant_customer_id/日期字段。

---

## [2.6.1]（versionCode 261）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **项目列表按 状态 → 业务类别 显式分组**（对齐后端管理台，覆盖此前「隐藏分组含义」的旧决定）：
  `全部房源` 项目层现按 状态段（运营中→筹备中→已终止，带彩色徽标 + 计数）→ 类别子标题
  （合伙→全资→运营→未归类，带计数）两级分组展示；仅当本状态段有任一项目已归类时才显示类别子标题
  （与后端 index.html anyCat 逻辑一致）。移除旧的「隐藏组名/淡分隔线」与 `orderProjectsByType`/
  `isProjectGroupBoundary`/per-card 状态徽标。`pages/emp/room/browse.vue` 新增 `projectSections` 计算。

### 修复 (Fixed)
- **新建/编辑 楼房、房型 弹层内容无法下拉滚动**：flex 列中的 `scroll-view` 只设 `flex:1` 时会被内容撑高、
  内部不滚动（mp-weixin flex+scroll-view 陷阱）。给 `RyPropertyForm .pf__body` 与 `RyRoomTypeForm .rtf__body`
  补 `min-height:0`，表单在固定高弹层内正常滚动（与此前 RyRoomPicker 同一修法）。

---

## [2.6.0]（versionCode 260）— 已上线（含于线上 2.9.0）

### 新增 (Added)
- **新建/编辑/删除 项目**（对齐后端更新后的工作流）。新页 `pages/emp/project/edit.vue`：项目名称、
  业务类别（未归类/合伙/全资/运营，仅分组展示不决定主体）、**默认收款主体**（`/api/ref/entities` 下拉，合同/预订
  甲方 ≥3月或不拆分时用它）、**出租期拆分**开关 + **短租收款主体**（仅 优泽/文述，<3月用它）、状态（运营中/
  筹备中/已终止）+ 终止日期。编辑显示只读项目编号。`全部房源` 项目层加「＋新建项目」+ 卡内「编辑/删除」
  （删除先 `GET /deps` 预检，有依赖则提示改「终止」，无依赖才 `DELETE /hard`）。
- **新建/编辑/删除 楼房**（含行政区划级联）。新组件 `RyPropertyForm`：所属项目、楼房名称(=地址)、
  **整栋运营**开关 + 运营方（优泽/文述）、**行政区划三级级联**（省/直辖市→区县→街道镇，走 `/api/ref/areas?level=&parent=`）、
  收房日期、对客形态（民宿/出租/酒店/出售）。物业层加「＋新建楼房」+ 卡内「编辑/删除」（删除按 `/deps`：
  有历史→改「归档」软删，无依赖→永久删除）；物业卡地址行显示 区·街道·门牌。
- **房间详情增强 + 删除**：详情弹层补 物业/收款主体/短租价；操作补「删除房间」（`/deps` 预检，有历史提示改归档）。
  （房型新建/编辑、房间新建/编辑、状态修改、批量改派 已具备；后端无房型删除端点，不提供。）

### 变更 (Changed)
- **合同创建租期可选过去日期**（对齐后端）：`pages/emp/lease/create.vue` 起租日期选择器去掉「今天」下限
  （`RyDatePicker` 默认下限=2000年）；到期仍 ≥ 起租。支持补录历史合同。
- **客户「我的合同」加搜索栏**（`pages/me/contracts.vue`）：按 合同号/房源/房号 客户端过滤。
  （员工合同列表、员工报销列表早已有搜索；客户无报销单。）

### 数据层
- `shared/types/project.ts`：`ProjectInput`（含 business_type/split_short_stay/short_stay_entity_id/status/
  terminated_on）+ `ProjectDeps` + `BUSINESS_TYPE_OPTIONS`/`businessTypeLabel`/`projectStatusLabel`；
  `ProjectRow` 补 split 字段。删除废弃的 kind/ProjectKind/BUSINESS_LINE_OPTIONS。
- `shared/types/property.ts`：`Property` 补 is_operated/operator/行政区划/acquired_on/listing_mode；新增
  `PropertyInput`/`AreaNode`/`DepsResp`/`ListingMode`/`LISTING_MODE_OPTIONS`；`RoomDetail` 补 property_id/
  entity_name/is_operated 等。
- `shared/api/{project,property}.api.ts`：项目 update/deps/hardDelete；物业 update/archive/deps/hardDelete/
  detail/areas；房间 deps/hardDelete。端点补 project/property/room 的 deps+hard + areas。

### 自检修复（adversarial verify 发现）
- **编辑楼房静默丢主体/市级**：`RyPropertyForm` 编辑时未回传 `entity_id`/`city_id`，而后端 `UpdateProperty`/
  `SetPropertyAreas` 无条件写这两列——省略会把主体重置为 1、清空市级。改为从详情回填并随载荷回传。
- **RyDatePicker `min-date`/`max-date` 非响应式**：`minTs`/`maxTs` 原为 setup 时算一次的常量，导致租期到期选择器
  的 `minEnd`（跟随起租日）失效、可能挡住合法的过去日期。改为 `computed`，随 props 响应式更新——这也是本次
  「租期可选过去日期」真正生效的关键。
- **编辑项目返回后面包屑陈旧**：项目编辑返回 browse 时用最新列表同步 `curProject`（名称/状态/甲方）。
- 后端遗留（已写 spec 19，非前端）：`createProperty` 未调 `SetListingMode`→新建楼房「对客形态」被丢弃；
  建议 `updateProperty` 的 entity_id/city_id 改「省略=不变」语义（前端已规避）。

### 后端依赖
- 全部走**已就绪**后端端点（无需新建）：`POST/PATCH/GET /api/projects[/{id}][/deps][/hard]`、
  `POST/PATCH/DELETE /api/properties[/{id}][/hard][/deps]`、`GET /api/ref/areas`、`POST/PATCH /api/room-types`、
  `POST/PATCH/DELETE /api/rooms[/{id}][/hard][/deps]`、`POST /api/rooms/{id}/status`、`POST /api/rooms/reassign`。
  均 `property.manage` / `project.manage` 门禁。

---

## [2.5.4]（versionCode 254）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **打开报销详情白屏**（`detail.vue:212` `TypeError: Cannot read property 'length' of null`）：后端 `Detail` 的
  空 `lines`/`attachments`/`steps` 序列化为 JSON `null`（非 `[]`），模板 `data.attachments.length` 与
  `v-for` 直接读 `null.length` → 整页渲染崩溃、白屏（刚提交、无附件/明细/步骤的单子必现）。修复：加载时把
  三者统一兜底成 `[]`（`pages/emp/expense/detail.vue` load()）。edit 页早已 `?.`/`|| []` 兜底，不受影响。

---

## [2.5.3]（versionCode 253）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **合同创建页「业务线 · 开票主体」提示不再前端硬编码，改用后端权威预览**（用户指正：文案须与后端一致）。
  - 原来 `billingEntityHint(line)` 前端按业务线硬编码（民宿→写死「上海如元优泽…」、长租→「按房源所属公司」），
    与后端 v0077/0078 起改为**按项目**派生的 `ResolveBillingEntity` 已漂移（如 蓝村大厦/精选 应显示如元精选，
    却写死优泽/占位）。
  - 改为调用后端 `GET /api/leases/entity-preview?room=&project=&start=&end=`（后端用与起草**同一**规则算），
    直接展示返回的 `entity_name`；文案对齐后台「业务线：X（按租期 N 个月自动判定） · 开票主体：<全称>」。
    房源/起止变化即刷新；拉取失败回落本地按租期粗判 + 占位（仅断网兜底）。
  - **移除手动「业务线」长租/民宿选择 chips**：后端起草时**强制按租期自动判定业务线**（忽略客户端 `business_line`），
    原 chips 对结果无影响、易误导，改为只读展示后端判定结果。删除 `billingEntityHint` 与 `lineChoice`。
  - 新增 `EntityPreview` 类型 + `leaseApi.entityPreview()` + `EP.leaseEntityPreview`。

### 说明（非前端改动 —— 已写后端规格）
- **完整合同网页缺条款**（用户核对 `HT20260527150118871655.docx`）：确认为**纯后端渲染问题**。小程序 `<web-view>`
  只忠实展示后端 `ContractFullHTML` 返回的 HTML；后端渲染的是**简化意译版 12 条**，缺 第八条转租/第九条通知/
  第十条放弃优先购买权/第十一条解除与违约 全文、附件一《房屋维修责任明细表》、附件《如元物业租住公约》、
  第四条分小节 + 租约费用表、承租方身份信息块等。**前端无需改动**；已写 `Frontend_Design/18-*.md` 列出与真实
  模板逐条差异，后端修好 `ContractFullHTML`（并与 `ContractHTML`/`.docx` 共用条款常量）后小程序端零改动即完整。

---

## [2.5.2]（versionCode 252）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **类目文案不再前端硬编码 + 移除臆造的「工资」类目**（用户指正）。
  - 类目展示 label **一律以后端 `/api/ref/expense-categories` 返回为准**：填单/编辑页新增 `categoryLabel(v)`
    = 先查 fetched `categories` 的 label，找不到才回落本地枚举名（不再直接 `typeLabel` 硬编码文案）。
  - **删除 `payroll`/「工资」类目及其 5 个科目**（工资/社保费/公积金费/个税费/奖金）——此前是照搬后端**提案**
    臆造的，未经确认。`ExpenseType` 去掉 `payroll`，改为 `| (string & {})` 使**后端返回任何新类目 value 前端都能
    照常处理**（运行期按字符串），无需前端预登记。
  - 降级兜底 `EXPENSE_CATEGORIES_FALLBACK` 现 **= 后端已有的 `expense_type` 枚举（EXPENSE_TYPES）**，不再附加任何
    后端没有的类目；仅当 `/api/ref/expense-categories` 未就绪时使用。
  - `expenseTypeLabel()` 降级为兜底用途；`EXPENSE_SUBJECTS_FALLBACK`/`SUBJECT_TO_TYPE` 移除工资科目。

---

## [2.5.1]（versionCode 251）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **报销填单改为「类目 + 科目」两级（对齐后端两端点）**。第①步展示**类目**卡片（= 后端 `expense_type`，
  仅改中文叫法「类目」，含**新增「工资」类目** payroll）；第②步下拉展示**该类目下过滤后的科目**，再选
  项目→楼栋→房间。（此前 2.5.0 曾把全部科目铺在第①步，按用户要求改回「类目在①、科目在②」。）
- 单一事实源：`expenseApi.categories()` → `GET /api/ref/expense-categories`；`expenseApi.subjects(category?)`
  → `GET /api/ref/expense-subjects[?category=]`。**后端未就绪时回落**本地 `EXPENSE_CATEGORIES_FALLBACK`
  （账单类型 + 工资）/`EXPENSE_SUBJECTS_FALLBACK`（含工资 5 科目），带 category 时本地按 type 过滤；后端上线后
  前端零改动切真源。兼容后端仅返回 `{code,name}`（无 type）时用 `typeForSubject()` 补类目。
- 校验：`validateStep(0)`=业务线 + 类目；`validateStep(1)`=科目 + 项目。换类目自动清空已选科目。
- `pages/emp/expense/edit.vue` 同步：**类目下拉 + 科目下拉（按类目过滤）**，与填单一致；两级列表用本地兜底
  同步初始化（避免异步返回前 picker 空）；科目触发器展示 name（后端 code≠name 时不露原始 code）。
- 类型系统：`ExpenseType` 增 `payroll`；新增 `ExpenseCategory`/`EXPENSE_CATEGORIES_FALLBACK`/
  `subjectsForCategory()`；`SUBJECT_TO_TYPE`/`EXPENSE_SUBJECTS_FALLBACK` 补 工资/社保费/公积金费/个税费/奖金；
  `expenseTypeLabel()` 兼容 payroll；新增 `EP.refExpenseCategories` + `expenseApi.categories()`。
- 自检修复：**退款(refund) 类目在兜底表缺科目**——后端端点未就绪(回落态)时选「退款」或编辑退款单会得到空且禁用的
  科目下拉、卡死在「请选择科目」。为 refund 补 `{code:'房租', type:'refund'}`（退客户房费），使**每个类目卡片
  在回落态都至少有一个科目**。submit 页 `allSubjects` 也改为本地兜底同步初始化（与 edit 页一致，避免异步返回前空）。

### 后端依赖（spec 17，后端在建）
- `GET /api/ref/expense-categories`（含新增 `payroll` 类目）+ `GET /api/ref/expense-subjects[?category=]`，
  鉴权 `GuardAny(expense.submit,expense.view)`；`payroll` 加入 `expense_type_check` + 必填/审批规则；把
  「科目→类目」映射收敛到后端一处，后台 index.html 也改用这两端点。详见 `Frontend_Design/17-*.md`。

### 说明（非本次前端改动 —— 已转交后端）
- **多附件 每类上限 1→3**：小程序早已允许每类附件 `:max="3"`（提交/编辑均可传多张）；后台管理台仍限 1，
  已由用户转交后端。
- **合同甲方（精选）错为「如元物业」**：确认为**后端问题**，非前端。合同创建时前端只送 `business_line`、
  从不送 `entity_id`，甲方由后端 `ResolveBillingEntity` 按**项目**判定（迁移 0077/0078：项目 精选2021→默认
  主体 如元精选、≥3月→如元精选、<3月→优泽）。截图中合同显示「如元物业」= 该合同在 0077/0078 迁移生效**之前**
  创建（或线上 精选2021 的 `legal_entity_id` 未设为 jingxuan）。修复=后端跑迁移 + 归类项目，非前端改动。

---

## [2.4.1]（versionCode 241）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **报销附件缩略图不渲染（GET 500）**：后端 `Detail` 返回附件 `url` 为相对路径 `/media/<key>`，
  详情页/编辑页直接把它绑到 `<image :src>`，小程序遂按 **devtools page-frame 主机**解析
  （`127.0.0.1:xxxxx/__pageframe__/media/…`）→ 500、图裂。改为在加载时用 `mediaUrl()` 拼上 `BASE_URL`
  变绝对地址（与 RyMediaPicker/实名等其它媒体渲染一致）。`pages/emp/expense/detail.vue`（load 时归一
  全部 attachments.url）+ `pages/emp/expense/edit.vue`（existingAtts 映射时归一，「查看」预览同样修好）。

---

## [2.4.0]（versionCode 240）— 已上线（含于线上 2.9.0）

### 新增 (Added)

**系统公告 · 全员横幅广播（后端已就绪 announce_，本次接入小程序）**
- 新组件 `RyAnnounceBanner`（`uni_modules/ry-ui`）：自拉取生效公告并按级别着色展示（info 蓝 / warning 黄 /
  critical 红），可展开详情、可本会话内关闭；`scope` 决定受众——`staff` 走 `GET /api/announcements/active`
  （员工端，需登录会话，受众 staff|all），`customer` 走 `GET /api/public/announcements`（**公开无鉴权**，受众
  customer|all）。组件用 `onMounted` 首拉 + `defineExpose({refresh})`，宿主页在自身 `onShow` 里调用刷新
  （自定义组件内不用页面级 onShow —— 跨端不保证触发）。
- 展示位：员工 **工作台顶部**（scope=staff）+ 客户 **我的 顶部**（scope=customer）。房源就绪恢复首页后可再挂一处。
- **系统管理员 CRUD 页** `pages/emp/admin/announcements.vue`（`announcement.manage` = 系统管理员/总经理）：
  列出全部公告（级别/受众/生效状态标签 + 时间窗 + 发布人），右下角「＋」发布；发布/编辑浮层可设
  标题/内容/级别/受众（仅员工·仅客户·全部）/立即启用开关/生效起止日期；支持 快速停用·启用、删除。
  入口在员工「我的 · 管理」组（`showAdmin` 纳入 announcement.manage）。
- 新增 `shared/types/announcement.ts` + `shared/api/announce.api.ts` + `PERM.announcementManage` +
  4 端点（active/public/list+create/patch+delete）。后端契约：level∈info|warning|critical、
  audience∈staff|customer|all、starts_at/ends_at 空串=立即/长期。
- 修复（自检发现）：(1) `RyDatePicker` 增 `zIndex`/`rootPortal` 透传（默认与 wd-popup 一致，不影响既有页面）；
  公告表单浮层内的两个日期选择器传 `z-index=10000 root-portal`，否则弹层被表单 mask(z-index120)遮挡、无法选日期。
  (2) 快速启停 `toggleActive` 不再 `slice(0,10)` 时间窗——原样回传后端返回的 "YYYY-MM-DD HH:MM"，
  避免纯启停把 starts_at/ends_at 时分抹成 00:00、误移横幅可见性。

---

## [2.3.0]（versionCode 230）— 已上线（含于线上 2.9.0）

### 新增 (Added)

**报销 · 修改并重新提交（本人）+ 附件可见（后端已就绪，本次接入小程序）**
- 报销详情页 `pages/emp/expense/detail.vue` 重写：新增
  - **费用明细**表（科目/金额/收款人/房号·周期，含月租金/周期/说明扩展行）；
  - **附件凭证**缩略图（本人上传的发票/付款凭证/付款码等，点按大图预览，显示用途标签 + 说明）；
  - **驳回横幅**（最近一次驳回原因 + 审批人）；
  - **审批流程**改为节点图标（✅核验/审批/打款 · 决策人 / ❌驳回 / ⏳待某人某职责），多轮（驳回后重提）按轮次分隔；
  - 头部补充 项目/楼房/房号/申请人部门电话/主体/备注。
- 新页 `pages/emp/expense/edit.vue`「修改并重新提交」：当后端 detail 返回 `editable=true`
  （**仅本人**，且单据为「已驳回」或「审批中且尚无节点已决」= 卡在首审前）时，详情页底部出现
  「修改并重新提交」按钮 → 进入编辑页。可改 类型/业务线/科目/金额/收款人/月租/周期/备注；
  **现有附件**可改说明或勾选删除；可**新增附件**（按用途，逐张说明）。保存走 `PUT /api/expenses/{id}`
  （`editResubmit`：替换 header/明细/附件并**开启新一轮审批**，旧轮保留为历史）。
  归属项目/房间/主体沿用原单（隐藏回传，避免误改归属）。
- API：`expenseApi.editResubmit`（PUT）；类型补 `ExpenseHeaderDetail`/`ExpenseLineRow`/`ExpenseAttachmentRow`
  + `ApprovalStep.round/action` + `ExpenseDetail.{lines,attachments,editable}`。
  错误透传：403 非本人 / 409 当前不可修改 / 400 补全项或业务线。
- **附件说明校验改为「仅对本次新上传附件强制」**：`fieldRules.ts` 的 `validateExpense` 不再逐张追溯历史附件说明
  （后端 attachments[].note 强制规则当前为禁用态）；否则「已驳回」单里历史无说明附件会挡住重新提交。
  说明的强制校验保留在 新建 submit.vue 第④步与 edit.vue 的**新增附件**处。

**问题反馈（全员报障给系统管理员；管理员回复 / 关闭）**
- 全员入口：员工「我的」→「帮助与支持 · 问题反馈」（管理员显示「（管理）」后缀）。
- `pages/emp/issue/list.vue`：本人反馈列表（`issue.manage` 持有者见全部 + 顶部管理员横幅 + 展示报障人）；
  状态筛选（处理中/已关闭）；右下角「＋」提交。
- `pages/emp/issue/submit.vue`：分类（后端·数据 / 小程序·界面 / 其他）+ 标题（必填）+ 详细描述。
- `pages/emp/issue/thread.vue`：会话（气泡样式，管理员消息高亮 + 「管理员」标记）；报障人未关闭时可回复、
  管理员随时可回复；**管理员可关闭 / 重开**该反馈；关闭后报障人不可再回复（提示联系管理员重开）。
- 后端已就绪（`internal/issue`，`issue.manage` 权限已配）：`GET/POST /api/issues`、
  `GET /api/issues/{id}/thread`、`POST /api/issues/{id}/messages`、`POST /api/issues/{id}/status`。
  列表/会话返回 `can_manage` 驱动前端操作可见性（前端不单独门禁入口）。
  新增 `shared/types/issue.ts` + `shared/api/issue.api.ts` + `PERM.issueManage`。

---

## [2.2.3]（versionCode 223）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **客户签约页直接看「完整合同原件」**（`pages/me/contract_detail.vue`）：待签约合同详情页原先默认弹出的是
  **摘要浮层**（`ContractHTML` 仅一~六条 rich-text），客户以为「不是原件」。现移除该摘要浮层，改为在页内
  突出「查看完整合同（原件全文）」入口卡片 → `web-view` 打开后端完整合同网页（`ContractFullHTML`：12 条条款 +
  交割清单 + 生活费用底数 + 补充条款 + 印章/签名，spec 13）；页面同时保留分期预览与关键条款。签约文案改为
  「请先查看完整合同全文，确认无误后手写签名并确认签约」。
- 清理死代码：删除摘要浮层模板块、`docOpen`/`contractHtml`/`htmlLoading` 状态与 `openDoc()`、以及全部
  `.cd__doc-*` 样式；新增 `.cd__full*` 入口卡样式。`去签名`/`确认签约` 现从底部操作条直达（不再经浮层）。

### 后端依赖（复用 spec 13 / spec 16）
- 完整合同网页端点 `contract-page-token` + `contract-page` 已就绪（spec 13）；**部署需登记 mp 业务域名白名单 + 校验文件**，
  否则真机 web-view 白屏（前端已「复制链接到浏览器」兜底）。
- 全文内的「共X个月」/租期天数正确性依赖 spec 16 §1/§2（含首含尾 + splitTerm 文案）后端修复。

---

## [2.2.2]（versionCode 222）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **合同租期改为「含首含尾」**（INCLUSIVE）：到期日=租客占用的最后一天（起租4号租2天→到期填5号）。
  `shared/utils/leaseBills.ts` splitTerm 内部转半开 `end+1` 计算；分期区间展示改含尾（每期 →periodEnd-1天，
  末期 →到期当天）。到期选择器标注「（含当天）」；`minEnd` 放宽到起租日（允许短租如 2 天）。
- **租期月数文案**：确认页/租期提示改用 `termText()`「共 X个月Y天」（按真实日历月+零头天数），
  取代 round(days/30) 的粗略月数（原会把 5个月17天 显示成「6个月」）。

### 后端依赖（spec 16，待实现）
- 租期含首含尾需后端同步（存 end+1 半开 / splitTerm / generateBills；前后端算法必须一致）。
- 合同 docx「共X个月」改用 splitTerm（现为 round，写错「6个月」）。
- 精选项目甲方应=如元精选：长租 entity 解析回退到项目 business_type→EntityForBusinessType（或订正房间 owner）。
- 完整合同网页端点已就绪（spec 13）；修租期/月数后全文自动正确；需登记 mp 业务域名白名单。

---

## [2.2.1]（versionCode 221）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **员工登录账号无法输入含字母/符号的账号**（如 `185388399#s`）：登录框原为 `type="number"` +
  `maxlength="11"` + `isValidPhone` 手机号正则，把账号当纯手机号，挡住字母/`#`/超长。改为 `type="text"`、
  去掉 maxlength 与手机号校验（后端按 account 精确匹配，非纯手机号）；标签「手机号」→「账号」。`pages/emp/login/index.vue`。
- **所有金额输入只能输整数元、无法输入两位小数**：根因是 `v-model.number` 在 `type=digit` 上每次按键
  `parseFloat` 会吞掉小数点（输 `6000.` 立即变 `6000`）。移除所有金额输入的 `.number`（改为字符串输入、
  提交时 `Number()` 归一），并把 2 处价格筛选 `type="number"`→`type="digit"`（带小数点键盘）。
  覆盖：报销 金额/月租；合同 月租金/押金/水电煤单价/生活费用底数；房型 日均价/短租价/长租价/面积；房源价格筛选。
  电话类输入保持 `type=number`（手机号无小数，正确）。

### 说明（无需改动，已对齐）
- 报销第①步类别与后端一致（可填类型齐全、业务线仍必选，后端近期未改类别）；第④步逐张附件说明已于 2.2.0 交付。
  → 后端可**重新启用** attachments[].note 强制校验（service.go #7 规则）。

---

## [2.2.0]（versionCode 220）— 已上线（含于线上 2.9.0）

### 变更 (Changed)
- **报销第④步「附件凭证」每张附件需填「说明」**（后端强制 attachments[].note 非空，缺失时报
  「第N个附件缺少说明（请填写该凭证的用途）」）。改动：每个用途的 RyMediaPicker 下逐张显示一条说明输入；
  `MediaItem` 增 `note?`、`ExpenseAttachmentInput` 增 `note`、buildForm 逐张回传 note；
  `validateStep(3)` 与 `validateExpense` 逐张校验说明非空（进入确认页前即拦、提示具体第几张）。

---

## [2.1.2]（versionCode 212）— 已上线（含于线上 2.9.0）

### 修复 (Fixed)
- **项目选择列表无法滚动**（新建合同 RyRoomPicker「选择项目」浮层，及全部房源列表）：flex 列中的
  `scroll-view` 只设 `flex:1` 时会被内容撑高、内部不滚动（mp-weixin flex+scroll-view 陷阱）。
  给 `.rp__list` 加 `min-height:0; height:0`、`.rb__scroll` 加 `min-height:0`，列表在固定高容器内正常滚动。
  影响 RyRoomPicker 的 项目/楼栋/房间 三级（同一 scroll-view）。

---

## [2.1.1]（versionCode 211）— 已上线（含于线上 2.9.0）

微信过审整改（第 2 轮驳回：运营内容不完整 + 头像点击无响应）。
- **移除**：暂时下线「首页」——房源仍在上传，无可展示物业/图片（驳回原因1「页面无具体运营内容」）。
  改动：删除 tabBar（首页/我的两 tab 全去掉）；应用入口页改为 `pages/me/index`（原为 `pages/home/index`）；
  登录后/切回客户端/退出后的跳转由 `/pages/home/index` 统一改指 `/pages/me/index`
  （`shared/stores/auth.ts` gotoHome + 会话失效回退、`pages/auth/login.vue`、`pages/emp/me/index.vue`、
  `pages/collect/index.vue`）。首页/收藏/消息页仍保留在 `pages` 数组（未删文件），房源就绪后恢复入口即可。
- **修复**：「我的」用户头部卡片已登录时点击无响应（驳回原因2「头像功能点击无响应」）——
  已登录改为**静态展示**（去掉 @tap 跳转与右侧 `›` 箭头）；未登录仍可点击去登录（保留箭头 + 按压反馈）。

---

## [2.1.0]（versionCode 210）— 已上线（含于线上 2.9.0）

面向生产上线的一轮硬化与对齐（客户预订/缴租/实名/签约、员工报销/审批/合同、微信通知、过审整改）。
多数功能依赖 `ruyuancloud` 后端；后端待实现项集中在末尾「后端依赖」清单。
> 本版累积上述所有改动；后续新改动请 bump 到 2.1.1 / 2.2.0 并新开版本块。

### 新增 (Added)

**员工 · 报销审批（移动端审批流）**
- 「待我审批」收件箱 `pages/emp/expense/inbox.vue`：当前节点属于本人的报销单，卡片内**通过 / 驳回**
  （驳回强制填原因；通过可留可选批注）。审批链权限 `expense.act` 门禁。
- 「全部报销」入口：复用 `expense/list.vue` 的 `?scope=all`（`expense.view_all` 门禁）。
- 工作台 `pages/emp/workbench/index.vue`：新增「待我审批」（带未处理红点计数）+「全部报销」入口，按权限显隐。
- `expenseApi.inbox/approve/reject`（`shared/api/expense.api.ts`）；`PERM.expenseAct`（`shared/types/auth.ts`）。

**客户 · 订单 / 合同 / 入住人**
- 「我的订单」`pages/order/list.vue` + `pages/order/detail.vue`：本人短租预订列表 + 详情（含入住人区）。
- 入住人登记：`RyOccupantForm`（客户自助预登记 / 前台 OCR 核验），`reservationApi`/`myReservationApi` 入住人接口。
- 客户在「我的合同」内**本人手写签名签约**（见「变更」的签约改造）。

**支付 · 缴租**
- 合同详情 + 我的账单的未缴分期加「去支付」→ 微信支付（jsapi，复用 `usePayment`）。

**微信订阅消息通知**（后端待实现，规格 11）
- `WX_TMPL` 模板常量（`config.ts`，占位待替换真实模板 id）；`requestSubscribe` 授权后上报后端记额度。
- 员工审批通知：`useStaffNotify`（工作台静默 `wx.login()` 绑定 openid + 待我审批/提交报销时请求订阅）。
- 客户合同通知：实名成功 / 打开我的合同时订阅「合同待签约」。

**合同 · 手写签名 + 完整合同网页**
- `RySignaturePad`（canvas 手写签名 → 上传 `/api/my/media`）。
- 完整合同网页容器 `pages/lease/contract_web.vue`（`<web-view>`）+ 合同预览浮层「查看完整合同」按钮
  （后端网页 + 业务域名白名单待办，规格 13）；失败兜底复制链接到浏览器。

**合同创建 · 交割与费用**
- 交割与费用步：物品交割清单（预置词表勾选 + 手填）、生活费用底数（动态行）、水电煤单价、补充条款。
- `SignLeaseReq` 增 `items[]`/`utilities[]`（对齐后端 Draft）；`INVENTORY_PRESETS`/`UTILITY_PRESETS`。

### 变更 (Changed)

**部署 / 联调**
- `config.ts`：`BASE_URL` 从 `127.0.0.1:8090` 改为 `https://ruyuanwuye.com`；`REAL_BACKEND=true`；
  新增 `MY_MEDIA_UPLOAD_URL`（`/api/my/media`，任意登录账号可传证件照）。
- `useUpload({scope})`：员工 `/api/media` vs 客户 `/api/my/media` 按身份择一，避免 403。

**报销填单（对齐后端管理台）**
- 第①步加「业务线（长租/民宿）」必选（后端强制，路由会计-长租/民宿）。
- 第②步「项目」改为**必填**（后端强制归属项目）。
- 第④步费用：单行归属 项目→楼栋→房间→科目；按用途分别上传附件（发票/付款凭证/付款码/授权依据）。

**合同创建向导 → 对齐后端 5 步**
- 由 6 步改为 `房源 / 租客 / 租期与租金 / 交割与费用 / 确认`。
- 月租金 / 押金方式(押1/押2/押3/自定) / 押金金额 / 付款方式(付N) 移入「租期与租金」。
- 移除 保洁费/物业费（后端管理台不采集，账单不再计入）。
- 确认页押金/租金分组 + 第N期 + 零头天数按 `月租/30×天数` 计（CEO 规则）。

**合同签约（客户端）**
- 「合同」入口 → 我的合同列表 → 详情页；`pending_sign` 合同的详情页**即签约页**：查看合同 → 手写签名 → 确认签约。
- 合同预览浮层内联 `contract.html`（rich-text 摘要），`.docx` 下载移到**已签**合同。
- 客户签约/拒签暂走后端已就绪的 `/api/leases/{id}/sign|decline`（见修复）。

**账单分期算法**（`shared/utils/leaseBills.ts`）
- 零头天数单独成期 = `月租/30 × 天数`（合同价，不含保洁/物业）；押金为第0期；一次付清合并。
- `addMonths` 按日历月**钳制到月末**（`2026-01-31 +1月 → 2026-02-28`），本地时区解析避免 UTC 偏移。

**项目选择隐藏分组**（规格 14，后端待补字段）
- 报销归属 / 房源级联(RyRoomPicker) / 全部项目 三处：按 `business_type` 固定顺序
  （合伙→全资→运营→未归类）分组展示，**不显示分组含义**（仅顺序 + 组间淡分隔线）。
- `ProjectLookup.business_type`、`orderProjectsByType`/`isProjectGroupBoundary`（`shared/types/property.ts`）。

**登录**
- MP-WEIXIN 仅「微信一键登录」；H5/App 仅手机+密码；移除模式切换。员工端不支持微信登录。

### 修复 (Fixed)

- **实名认证「缺少身份证图片」**（`pages/me/identity.vue`）：提交时未发 `image_url`（后端据人像面重新 OCR、
  必须带图）。改为保留人像面 url + media id 并在提交时发送；**新增国徽面（反面）上传**，两面齐全才可提交；
  姓名/证号改为 OCR 只读（后端权威）。
- **拒签「请求失败」**（`contract_detail.vue`）：FE 曾调用后端未建的 `/api/my/leases/{id}/decline`；
  改指向已就绪的 `/api/leases/{id}/decline`（签约同理指向 `/sign`，含 signer==绑定租客校验）。
- **HTTP 客户端 403 误登出**（`shared/api/client.ts`）：仅 401 触发重新登录；403（如审批 SoD 拒绝）
  透传后端 message，不再把审批人踢下线。
- **微信支付 jsapi 下单失败(01)**（规格 12，后端修复）：丰付 JsPay 的 `remark` 值需 UrlEncode（官方文档），
  否则整单拒；FE 无需改，后端对 remark/notifyurl 值做 `url.QueryEscape`。
- **缴租收银台**：`lease_bill` 支付不再发送账户 payer 字段（避免覆盖合同承租方）；预订仍可改入住人姓名/手机。

### 移除 (Removed)

- **新建项目 / 新建房源**：从工作台移除入口、删除 `pages/emp/project/create.vue` +
  `pages/emp/room/create.vue`、注销 pages.json（房源/项目维护移至 PMS 后台）。
- **签约口令(sign_token)**：删除 `leaseSign.api.ts`、`pages/lease/sign.vue`、「合同签约/输入口令」入口
  及相关类型（改为客户在我的合同内本人签约）。
- **过审整改（不可体验功能下线）**：tabBar 去掉「收藏 / 消息」两个占位 tab（仅剩 首页 / 我的）；
  我的页去掉 优惠券/我的积分/红包/意见反馈；详情页去掉「收藏」按钮；设置去掉未实现的亮色主题；
  会话页图片发送按钮在真实后端下隐藏（丰付不支持不表，避免"暂无法体验核实"被拒）。

### 后端依赖 (Backend — 规格文档 & 状态)

集中于 `software-engineering-document/Frontend_Design/`：
- **10-contract-signing-rework** — 待实现：删 sign_token；`/api/my/leases/{id}` 放开 pending_sign；
  本人签约存签名+生成账单；账单**按天补零头**（generateBills 现为整月，预览≠落库直到实现）；补充条款/水电煤入 docx。
- **11-wechat-notifications** — 待实现：access_token 缓存 + 订阅消息下发；员工 `/api/staff/wechat-bind`；
  三触发点（审批→下一审批人、报销进度→申请人、合同创建→客户）；`/api/wechat/subscribe-grant` 额度落库。
- **12-payment-jsapi-failure** — 后端修复：JsPay `remark`/`notifyurl` 值做 UrlEncode（+ remark 内容改「地址(起-止)」）。
- **13-full-contract-web-view** — 待实现：`contract-page-token` + `contract-page`（完整 12 条条款 HTML 网页）；
  需登记小程序**业务域名**白名单。
- **14-project-lookup-business-type** — 待实现（很小）：`/api/ref/projects` 补 `business_type` 字段 + 排序。

> 备注：签约口令删除、员工 openid 采集反转了「openid 仅客户」的既定约定（见规格 11 §0）。

---

## [2.0.1] — 线上基线（2026-07-16 发布）

微信线上版本 2.0.1（发布者 Icarus，备注「如元物业小程序新版本发布」）：员工端（工作台/报销/合同/
房源浏览）+ 客户端（四业务线浏览 民宿/酒店/出租/出售、预订、缴租、实名、消息、我的）合并小程序。
本 CHANGELOG 自 2.0.1 起追踪；更早历史未在此登记。
