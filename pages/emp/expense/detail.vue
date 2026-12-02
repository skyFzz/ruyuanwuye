<template>
	<view class="ry-page detail">
		<scroll-view scroll-y class="detail__scroll">
			<template v-if="data">
				<!-- 头部 -->
				<RyCard>
					<view class="detail__head">
						<text class="detail__type">{{ h.type_label }}<text v-if="h.business_label" class="detail__bl">（{{ h.business_label }}）</text></text>
						<RyStatusTag :label="meta(h.approval_status).label" :type="meta(h.approval_status).type" />
					</view>
					<view class="detail__kv"><text class="detail__k">单号</text><text class="detail__v">{{ h.expense_no }}</text></view>
					<view v-if="h.project" class="detail__kv"><text class="detail__k">项目</text><text class="detail__v">{{ h.project }}</text></view>
					<view v-if="h.building" class="detail__kv"><text class="detail__k">楼房</text><text class="detail__v">{{ h.building }}</text></view>
					<view v-if="h.unit" class="detail__kv"><text class="detail__k">房号</text><text class="detail__v">{{ h.unit }}</text></view>
					<view class="detail__kv"><text class="detail__k">申请人</text><text class="detail__v">{{ applicantLine }}</text></view>
					<view class="detail__kv"><text class="detail__k">提交时间</text><text class="detail__v">{{ h.created_at }}</text></view>
					<view class="detail__kv"><text class="detail__k">合计金额</text><text class="detail__v detail__v--amt">¥{{ money(h.total_amount) }}</text></view>
					<view v-if="h.summary" class="detail__kv"><text class="detail__k">备注</text><text class="detail__v">{{ h.summary }}</text></view>
					<view v-if="h.entity" class="detail__kv"><text class="detail__k">主体</text><text class="detail__v">{{ h.entity }}</text></view>
				</RyCard>

				<!-- 费用明细 -->
				<view class="detail__sec-title">费用明细</view>
				<RyCard>
					<view class="detail__tbl-head">
						<text class="detail__th detail__th--subj">科目</text>
						<text class="detail__th detail__th--amt">金额</text>
						<text class="detail__th detail__th--payee">收款人</text>
						<text class="detail__th detail__th--room">房号/周期</text>
					</view>
					<view v-for="(l, i) in data.lines" :key="i" class="detail__tbl-row">
						<text class="detail__td detail__td--subj">{{ l.subject || '—' }}</text>
						<text class="detail__td detail__td--amt">¥{{ money(l.amount) }}</text>
						<text class="detail__td detail__td--payee">{{ l.payee_name || '—' }}</text>
						<text class="detail__td detail__td--room">{{ l.room_no || l.period || '—' }}</text>
					</view>
					<view v-for="(l, i) in data.lines" :key="'ex' + i">
						<view v-if="l.monthly_rent" class="detail__line-ex"><text class="detail__k">月租金</text><text class="detail__v">¥{{ money(l.monthly_rent) }}</text></view>
						<view v-if="l.room_no && l.period" class="detail__line-ex"><text class="detail__k">周期</text><text class="detail__v">{{ l.period }}</text></view>
						<view v-if="l.note" class="detail__line-ex"><text class="detail__k">说明</text><text class="detail__v">{{ l.note }}</text></view>
					</view>
				</RyCard>

				<!-- 附件凭证（本人上传的凭证，可查看放大）-->
				<view class="detail__sec-title">附件凭证</view>
				<RyCard>
					<view v-if="data.attachments.length" class="detail__atts">
						<view v-for="(a, i) in data.attachments" :key="i" class="detail__att" @tap="previewAttachment(i)">
							<image v-if="isImage(a)" :src="a.url" mode="aspectFill" class="detail__att-img" />
							<view v-else class="detail__att-file"><text class="detail__att-fileicon">📄</text></view>
							<text class="detail__att-cap">{{ a.purpose_label || '凭证' }}</text>
							<text v-if="a.note" class="detail__att-note">{{ a.note }}</text>
						</view>
					</view>
					<text v-else class="detail__empty">无附件</text>
				</RyCard>

				<!-- 驳回横幅（最近一次驳回的原因 + 审批人）-->
				<view v-if="rejectBanner" class="detail__reject">
					<text class="detail__reject-t">驳回原因：{{ rejectBanner.reason }}</text>
					<text v-if="rejectBanner.by" class="detail__reject-by">— {{ rejectBanner.by }}</text>
				</view>

				<!-- 审批流程（多轮时按轮次分隔）-->
				<view class="detail__sec-title">审批流程</view>
				<RyCard>
					<block v-for="(s, i) in data.steps" :key="i">
						<view v-if="showRoundDivider(i)" class="detail__round">第 {{ s.round }} 轮审批</view>
						<view class="detail__step">
							<text class="detail__step-icon" :class="'is-' + stepState(s)">{{ stepIcon(s) }}</text>
							<view class="detail__step-body">
								<view class="detail__step-row">
									<text class="detail__step-name">第{{ stepNo(s) }}节点 · {{ stepText(s) }}</text>
									<text v-if="s.decided_at" class="detail__step-time">{{ s.decided_at }}</text>
								</view>
								<text v-if="s.decision === 'rejected' && s.reason" class="detail__step-reason">原因：{{ s.reason }}</text>
								<text v-if="s.decision === 'approved' && s.comment" class="detail__step-comment">批注：{{ s.comment }}</text>
							</view>
						</view>
					</block>
				</RyCard>

				<view class="ry-safe-bottom" />
			</template>

			<RyEmpty v-else-if="!loading" text="未找到该报销单" />
		</scroll-view>

		<!-- 本人可「修改并重新提交」（未开始审批 or 已驳回）：底部操作条 -->
		<view v-if="data && data.editable" class="detail__footer ry-safe-bottom">
			<button class="detail__edit-btn" @tap="goEdit">{{ h.approval_status === 'draft' ? '继续编辑 / 提交审批' : '修改并重新提交' }}</button>
			<text class="detail__edit-hint">{{ editHint }}</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { expenseApi } from '@/shared/api/expense.api'
import { mediaUrl } from '@/shared/api/config'
import type { ExpenseDetail, ExpenseHeaderDetail, ApprovalStep, ExpenseAttachmentRow } from '@/shared/types/expense'
import { approvalStatusMeta, formatMoney } from '@/shared/utils/format'

const data = ref<ExpenseDetail | null>(null)
const loading = ref(false)
const meta = approvalStatusMeta
const money = formatMoney
let expenseId = 0

// 头部便捷访问（data 存在时）
const h = computed(() => (data.value?.expense || {}) as ExpenseHeaderDetail)

const applicantLine = computed(() => {
	const x = h.value
	const dept = x.applicant_dept ? `（${x.applicant_dept}）` : ''
	const phone = x.applicant_phone ? ` · ${x.applicant_phone}` : ''
	return `${x.applicant || '—'}${dept}${phone}`
})

const editHint = computed(() =>
	h.value.approval_status === 'draft'
		? '草稿只有你自己能看到，提交后才进入审批'
		: h.value.approval_status === 'rejected' ? '按驳回意见修改后重新走审批' : '审批开始前可修改'
)

// 最近一次驳回：用于顶部红色横幅（原因 + 审批人）。
// 仅当当前单据处于驳回态才展示——避免「驳回→修改重提→审批中」后仍挂着历史驳回横幅。
const rejectBanner = computed(() => {
	const st = h.value.approval_status
	if (st !== 'rejected' && st !== 'auto_rejected') return null
	const steps = data.value?.steps || []
	for (let i = steps.length - 1; i >= 0; i--) {
		if (steps[i].decision === 'rejected' && steps[i].reason) {
			return { reason: steps[i].reason as string, by: steps[i].decided_by || '' }
		}
	}
	return null
})

async function load() {
	loading.value = true
	try {
		const d = await expenseApi.detail(expenseId)
		// 后端空切片会序列化成 JSON null（不是 []）——模板里 .length / v-for 直接崩（读 null.length）。
		// 刚提交、无明细/附件/步骤的单子就会白屏。统一兜底成 []。
		d.lines = d.lines || []
		d.attachments = d.attachments || []
		d.steps = d.steps || []
		// 后端附件 url 是相对路径 /media/<key>；拼成绝对地址，否则小程序会拿它去请求
		// devtools 的 page-frame 主机(127.0.0.1:xxxxx/__pageframe__/media/…)→500、图不渲染。
		for (const a of d.attachments) a.url = mediaUrl(a.url)
		data.value = d
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onLoad((q) => {
	expenseId = Number(q?.id) || 0
})
// 用 onShow：从编辑页返回后刷新（状态/附件/轮次可能已变）
onShow(async () => {
	if (!(await ensureAuth())) return
	if (expenseId) load()
})

function goEdit() {
	uni.navigateTo({ url: `/pages/emp/expense/edit?id=${expenseId}` })
}

// ── 附件 ────────────────────────────────────────────────
function isImage(a: ExpenseAttachmentRow) {
	if (a.mime) return a.mime.startsWith('image/')
	return /\.(png|jpe?g|gif|webp|bmp)$/i.test(a.url || '')
}
function previewAttachment(idx: number) {
	const imgs = (data.value?.attachments || []).filter(isImage)
	const target = data.value?.attachments[idx]
	if (!target || !isImage(target)) return
	const urls = imgs.map((a) => a.url)
	uni.previewImage({ current: urls.indexOf(target.url), urls })
}

// ── 审批流程 ────────────────────────────────────────────
function stepNo(s: ApprovalStep) {
	return Math.round(s.step_no)
}
function stepState(s: ApprovalStep): 'approved' | 'rejected' | 'pending' {
	if (s.decision === 'approved') return 'approved'
	if (s.decision === 'rejected') return 'rejected'
	return 'pending'
}
function stepIcon(s: ApprovalStep) {
	const st = stepState(s)
	return st === 'approved' ? '✅' : st === 'rejected' ? '❌' : '⏳'
}
// 已通过 → 已{核验/审批/打款}·决策人；驳回 → 驳回·决策人；未决 → 待{姓名}{核验/审批/打款}
function stepText(s: ApprovalStep) {
	const act = s.action || '审批'
	if (s.decision === 'approved') return `已${act}${s.decided_by ? ' · ' + s.decided_by : ''}`
	if (s.decision === 'rejected') return `驳回${s.decided_by ? ' · ' + s.decided_by : ''}`
	const who = s.pending_approver || ''
	return who ? `待${who}${act}` : `待${act}`
}
// 多轮审批时，在每一轮的首个节点上方显示轮次分隔
function showRoundDivider(i: number) {
	const steps = data.value?.steps || []
	const cur = steps[i]?.round
	if (!cur || cur <= 1) {
		// 仅当存在多轮时才对第 1 轮也标注
		const maxRound = Math.max(1, ...steps.map((x) => x.round || 1))
		if (maxRound <= 1) return false
	}
	return i === 0 || steps[i - 1]?.round !== cur
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.detail { height: 100vh; display: flex; flex-direction: column; }
.detail__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.detail__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $ry-space-sm; }
.detail__type { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.detail__bl { color: $ry-text-secondary; font-size: $ry-font-base; font-weight: 400; }
.detail__kv { display: flex; justify-content: space-between; padding: 8rpx 0; align-items: baseline; }
.detail__k { color: $ry-text-secondary; font-size: $ry-font-base; flex: 0 0 auto; margin-right: $ry-space-md; }
.detail__v { color: $ry-text-primary; font-size: $ry-font-base; text-align: right; flex: 1; word-break: break-all; }
.detail__v--amt { color: $ry-color-primary; font-weight: 700; }
.detail__sec-title { color: $ry-text-secondary; font-size: $ry-font-base; margin: $ry-space-md 0 $ry-space-sm; }

/* 费用明细表 */
.detail__tbl-head { display: flex; padding-bottom: $ry-space-sm; border-bottom: 2rpx solid $ry-border-color; }
.detail__th { color: $ry-text-secondary; font-size: $ry-font-sm; }
.detail__tbl-row { display: flex; padding: $ry-space-sm 0; align-items: baseline; }
.detail__td { color: $ry-text-primary; font-size: $ry-font-sm; }
.detail__th--subj, .detail__td--subj { flex: 0 0 26%; }
.detail__th--amt, .detail__td--amt { flex: 0 0 26%; color: $ry-color-primary; }
.detail__th--payee, .detail__td--payee { flex: 0 0 22%; }
.detail__th--room, .detail__td--room { flex: 1; text-align: right; }
.detail__line-ex { display: flex; justify-content: space-between; padding: 4rpx 0; }

/* 附件 */
.detail__atts { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.detail__att { width: 160rpx; display: flex; flex-direction: column; align-items: center; }
.detail__att-img { width: 160rpx; height: 160rpx; border-radius: $ry-radius-md; background: $ry-bg-elevated; }
.detail__att-file { width: 160rpx; height: 160rpx; border-radius: $ry-radius-md; background: $ry-bg-elevated; display: flex; align-items: center; justify-content: center; }
.detail__att-fileicon { font-size: 60rpx; }
.detail__att-cap { color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.detail__att-note { color: $ry-text-placeholder; font-size: $ry-font-sm; text-align: center; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail__empty { color: $ry-text-placeholder; font-size: $ry-font-base; }

/* 驳回横幅 */
.detail__reject { margin-top: $ry-space-md; padding: $ry-space-md; background: rgba(230,74,74,0.10); border: 2rpx solid $ry-color-error; border-radius: $ry-radius-md; }
.detail__reject-t { color: $ry-color-error; font-size: $ry-font-base; }
.detail__reject-by { color: $ry-color-error; font-size: $ry-font-sm; margin-left: $ry-space-sm; }

/* 审批流程 */
.detail__round { color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-sm 0; padding-top: $ry-space-sm; border-top: 2rpx dashed $ry-border-color; }
.detail__step { display: flex; padding: $ry-space-sm 0; }
.detail__step-icon { margin-right: $ry-space-sm; font-size: $ry-font-base; line-height: 1.5; }
.detail__step-body { flex: 1; }
.detail__step-row { display: flex; justify-content: space-between; align-items: baseline; }
.detail__step-name { color: $ry-text-primary; font-size: $ry-font-base; }
.detail__step-time { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.detail__step-reason { display: block; color: $ry-color-error; font-size: $ry-font-sm; margin-top: 4rpx; }
.detail__step-comment { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }

/* 底部操作条 */
.detail__footer { padding: $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; }
.detail__edit-btn { background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
.detail__edit-hint { display: block; text-align: center; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
</style>
