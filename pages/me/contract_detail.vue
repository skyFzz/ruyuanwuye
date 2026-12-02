<template>
	<view class="cd ry-page">
		<scroll-view scroll-y class="cd__scroll">
			<block v-if="d">
				<!-- 合同抬头（长租合同 · 单号 · 状态） -->
				<RyCard>
					<view class="cd__head">
						<text class="cd__title">{{ blLabel }}合同</text>
						<RyStatusTag :label="statusLabel(d.contract.status)" :type="statusType(d.contract.status)" />
					</view>
					<text class="cd__rent">¥{{ money(d.contract.monthly_rent) }}/月 · {{ d.contract.pay_plan }}</text>
					<view class="cd__kv"><text class="cd__k">合同编号</text><text class="cd__v">{{ d.contract.contract_no }}</text></view>
					<view class="cd__kv"><text class="cd__k">房源</text><text class="cd__v">{{ d.contract.property }}{{ d.contract.room_no ? ' · ' + d.contract.room_no : '' }}</text></view>
					<view class="cd__kv"><text class="cd__k">租客</text><text class="cd__v">{{ d.contract.tenant_name }}</text></view>
					<view class="cd__kv"><text class="cd__k">租期</text><text class="cd__v">{{ d.contract.term }}</text></view>
					<view v-if="d.contract.deposit" class="cd__kv"><text class="cd__k">押金</text><text class="cd__v">¥{{ money(d.contract.deposit) }}</text></view>
					<view v-if="utilRatesText" class="cd__kv"><text class="cd__k">水电煤</text><text class="cd__v">{{ utilRatesText }}</text></view>
					<view v-if="d.entity" class="cd__kv"><text class="cd__k">出租方</text><text class="cd__v">{{ d.entity }}</text></view>
					<view v-if="d.signatory" class="cd__kv"><text class="cd__k">经办人</text><text class="cd__v">{{ d.signatory }}</text></view>
				</RyCard>

				<!-- 已解约（违约/提前退租）：租客必须看得到「住到哪天解约的、为什么」。租期一栏仍是
					 签约租期（合同文本按它渲染），实际住到哪天在这里。只有本系统办过的解约才有数据。 -->
				<block v-if="d.termination">
					<RySectionTitle title="解约信息" />
					<RyCard>
						<view class="cd__kv"><text class="cd__k">实际退租</text><text class="cd__v">{{ d.termination.terminated_on }}（含当日）</text></view>
						<view class="cd__kv"><text class="cd__k">解约性质</text><text class="cd__v">{{ d.termination.kind_label || d.termination.kind }}</text></view>
						<view v-if="d.termination.penalty_amount" class="cd__kv"><text class="cd__k">违约金</text><text class="cd__v">¥{{ money(d.termination.penalty_amount) }}</text></view>
						<view class="cd__kv"><text class="cd__k">说明</text><text class="cd__v">{{ d.termination.reason }}</text></view>
						<view class="cd__kv"><text class="cd__k">办理时间</text><text class="cd__v">{{ d.termination.terminated_at }}</text></view>
					</RyCard>
					<text class="cd__bill-note">* 退租日之后的期次已标记「已终止」，无需支付；押金与违约金的结算请与经办人确认。</text>
				</block>

				<!-- 完整合同原件（网页版：全部条款 + 交割清单 + 印章/双方签名）——待签约与已签合同随时可查 -->
				<view v-if="canViewOriginal" class="cd__full" hover-class="cd__full--hover" @tap="openFullContract">
					<view class="cd__full-l">
						<text class="cd__full-t">查看完整合同原件</text>
						<text class="cd__full-s">{{ isPending ? '含全部条款、交割清单、印章；请仔细阅读后签名' : '含全部条款、交割清单、印章与双方签名' }}</text>
					</view>
					<text class="cd__full-arrow">›</text>
				</view>

				<!-- 小程序内看合同要点（rich-text 摘要）：不依赖业务域名白名单，网页原件打不开时的常备入口 -->
				<view v-if="canViewText" class="cd__download" hover-class="cd__download--hover" @tap="goContractText">
					<RyIcon name="clipboard" :size="40" color="#E8713A" />
					<text class="cd__download-text">在小程序内查看合同要点</text>
					<RyIcon name="chevron-right" :size="32" color="#636366" />
				</view>

				<!-- 已签合同：下载合同文档（待签约合同尚无文件） -->
				<view v-if="canDownload" class="cd__download" hover-class="cd__download--hover" @tap="downloadDoc">
					<RyIcon name="file-text" :size="40" color="#E8713A" />
					<text class="cd__download-text">下载完整合同文档 (.docx)</text>
					<RyIcon name="chevron-right" :size="32" color="#636366" />
				</view>

				<!-- 补充条款 -->
				<block v-if="d.supplement">
					<RySectionTitle title="补充条款" />
					<view class="cd__supplement">{{ d.supplement }}</view>
				</block>

				<!-- 分期计划（待签约=本地预览；已签=后端实际账单） -->
				<block v-if="displayBills.length">
					<RySectionTitle :title="isPending ? '分期预览' : '账单计划'" />
					<view class="cd__bills">
						<view v-for="b in displayBills" :key="b.kind + b.period_no" class="cd__bill">
							<view class="cd__bill-l">
								<text class="cd__bill-kind">{{ b.kind === 'deposit' ? '押金' : '第' + b.period_no + '期' }}</text>
								<text class="cd__bill-period">{{ billSub(b) }}</text>
							</view>
							<view class="cd__bill-r">
								<text class="cd__bill-amount">¥{{ money(b.amount) }}</text>
								<text v-if="!isPending" :class="['cd__bill-st', b.status === 'paid' ? 'cd__bill-st--paid' : '']">{{ billStatusLabel(b.status) }}</text>
								<button v-if="canPay(b)" class="cd__bill-pay" @tap.stop="goPay(b)">去支付</button>
							</view>
						</view>
						<view class="cd__bill cd__bill--total">
							<text class="cd__bill-kind">合计</text>
							<text class="cd__bill-amount">¥{{ money(billsSum) }}</text>
						</view>
					</view>
					<text v-if="isPending" class="cd__bill-note">* 以上为分期预览，账单将在您确认签约后正式生成</text>
				</block>

				<text v-if="isPending" class="cd__agree">请先查看上方完整合同全文，确认无误后手写签名并确认签约，届时生成分期账单。</text>
			</block>
			<RyEmpty v-else-if="!loading" text="未找到合同" />
			<view class="ry-safe-bottom" />
		</scroll-view>

		<!-- 待签约：底部操作条（拒绝 + 去签名 / 确认签约） -->
		<view v-if="isPending" class="cd__footer ry-safe-bottom">
			<button class="cd__btn cd__btn--decline" :disabled="acting" @tap="onDecline">拒绝</button>
			<button v-if="!signatureMediaId" class="cd__btn cd__btn--view" @tap="openSignPad">去签名</button>
			<button v-else class="cd__btn cd__btn--sign" :loading="acting" :disabled="acting" @tap="onConfirmSign">确认签约</button>
		</view>

		<!-- 已签名待确认的提示 -->
		<view v-if="isPending && signatureMediaId" class="cd__signed-hint">
			<image :src="signaturePreview" class="cd__signed-img" mode="aspectFit" />
			<text class="cd__signed-text">签名已录入，点击「确认签约」完成</text>
			<text class="cd__signed-redo" @tap="openSignPad">重新签名</text>
		</view>

		<!-- 手写签名板 -->
		<RySignaturePad v-if="padOpen" @close="padOpen = false" @signed="onSigned" />
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { requireLogin } from '@/shared/composables/useAuthGuard'
import { myLeaseApi } from '@/shared/api/lease.api'
import { getToken } from '@/shared/api/session'
import { mediaUrl } from '@/shared/api/config'
import {
	LEASE_STATUS_LABEL,
	leaseStatusType,
	BUSINESS_LINE_LABEL,
	type LeaseDetail,
	type LeaseStatus,
	type BillStatus,
	type BillRow,
} from '@/shared/types/lease'
import { formatMoney } from '@/shared/utils/format'
import { previewBills, billsTotal } from '@/shared/utils/leaseBills'
import { ApiError } from '@/shared/types/api'

const d = ref<LeaseDetail | null>(null)
const leaseId = ref(0)
const loading = ref(false)
const acting = ref(false)
const padOpen = ref(false)
const signatureMediaId = ref(0)
const signaturePreview = ref('')

const money = formatMoney
const statusLabel = (s: LeaseStatus) => LEASE_STATUS_LABEL[s] ?? s
const statusType = leaseStatusType

const isPending = computed(() => d.value?.contract.status === 'pending_sign')
// 可下载：已签及以后（含 expired=已签后到期，由 reconcile-lease-expire 置位，文本仍在）。
// 与后端一致：myContractDoc 只对 draft/pending_sign/declined 返 409。
const SIGNED_ONWARD = ['signed', 'active', 'completed', 'terminated', 'closed', 'expired']
const canDownload = computed(() => {
	const s = d.value?.contract.status
	return !!s && SIGNED_ONWARD.includes(s)
})
// 可看合同要点（rich-text 摘要）：后端 myContractHTML 只校验归属、不看状态，且要点是按合同数据
// 现算的，所以待签约、已签及以后、以及已拒签都能读 —— 拒签的客户也需要回看自己当初拒的是什么。
const canViewText = computed(() => {
	const s = d.value?.contract.status
	return !!s && (s === 'pending_sign' || s === 'declined' || SIGNED_ONWARD.includes(s))
})
// 可看完整合同原件（带印章/签名的网页版）：待签约（签前必读）+ 已签及以后。已拒签的合同不是一份
// 成立的原件，不给这个入口以免误解；其条款仍可在「合同要点」里看到。
const canViewOriginal = computed(() => {
	const s = d.value?.contract.status
	return !!s && (s === 'pending_sign' || SIGNED_ONWARD.includes(s))
})
const blLabel = computed(() => (d.value?.business_line ? BUSINESS_LINE_LABEL[d.value.business_line] : '长租'))
const utilRatesText = computed(() => {
	const x = d.value
	if (!x) return ''
	const parts: string[] = []
	if (x.water_rate) parts.push(`水 ${x.water_rate}元/吨`)
	if (x.electric_rate) parts.push(`电 ${x.electric_rate}元/度`)
	if (x.gas_rate) parts.push(`气 ${x.gas_rate}元/方`)
	return parts.join(' · ')
})

const BILL_STATUS_LABEL: Record<BillStatus, string> = {
	scheduled: '未到期',
	due: '待付',
	paid: '已付',
	waived: '已免',
	cancelled: '已终止', // 合同解约后，退租日之后才开始的期次（不再需要支付）
}
const billStatusLabel = (s: BillStatus) => BILL_STATUS_LABEL[s] ?? s
function billSub(b: BillRow) {
	return b.period || (b.due_date ? '应付 ' + b.due_date : '')
}
// 可支付：已签合同(非待签约)的未缴账单，且携带 lease_bill_id。走微信支付。
function canPay(b: BillRow): boolean {
	return !isPending.value && !!b.id && (b.status === 'scheduled' || b.status === 'due')
}
function goPay(b: BillRow) {
	if (!b.id) return
	uni.navigateTo({ url: `/pages/pay/index?bill_id=${b.id}` })
}

// 从 pay_plan 文案反解每期付几月（付N / 一次付清=99），用于待签约本地预览。
function rentNumFromPayPlan(pp?: string): number {
	if (!pp) return 1
	if (pp.includes('一次付清')) return 99
	const m = pp.match(/付\s*(\d+)/)
	return m ? Number(m[1]) : 1
}
// 从 term「YYYY-MM-DD → YYYY-MM-DD」拆出起止日期。
function termDates(term?: string): { start: string; end: string } {
	if (!term) return { start: '', end: '' }
	const parts = term.split('→').map((s) => s.trim())
	return { start: parts[0] || '', end: parts[1] || '' }
}

// 展示用分期：已签合同用后端实际账单；待签约后端还没落库账单 → 本地按合同参数预览。
const displayBills = computed<BillRow[]>(() => {
	const x = d.value
	if (!x) return []
	if (x.bills && x.bills.length) return x.bills
	if (!isPending.value) return []
	const c = x.contract
	const { start, end } = termDates(c.term)
	if (!start || !end || !c.monthly_rent) return []
	return previewBills({
		room_id: 0,
		tenant_customer_id: 0,
		start,
		end,
		monthly_rent: Number(c.monthly_rent),
		deposit: Number(c.deposit || 0),
		rent_num: rentNumFromPayPlan(c.pay_plan),
	})
})
const billsSum = computed(() => billsTotal(displayBills.value))

onLoad(async (opts) => {
	leaseId.value = Number(opts?.id || 0)
	await load()
})

async function load() {
	if (!leaseId.value) return
	loading.value = true
	try {
		d.value = await myLeaseApi.detail(leaseId.value)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

function openSignPad() {
	padOpen.value = true
}

// 小程序内看合同要点（rich-text 摘要：甲乙方/租期/租金押金/水电煤/分期计划/补充条款）——
// 不经 web-view，不依赖业务域名白名单，所以网页原件打不开时它一定能看。
function goContractText() {
	uni.navigateTo({ url: `/pages/me/contract_text?id=${leaseId.value}` })
}

// 查看完整合同原件：取短期 token → 拼完整合同网页 URL → web-view 打开。web-view 需要该域名
// 登记在小程序后台「业务域名」，打不开时回落到小程序内「合同要点」/ 复制链接到浏览器。
// 合同网页在 contract_web 内白屏时，该页自身也提供同样的回落入口（故带上 id）。
async function openFullContract() {
	uni.showLoading({ title: '加载中…' })
	try {
		const { token } = await myLeaseApi.contractPageToken(leaseId.value)
		const url = myLeaseApi.contractPageUrl(leaseId.value, token)
		uni.hideLoading()
		uni.navigateTo({
			url: `/pages/lease/contract_web?id=${leaseId.value}&url=${encodeURIComponent(url)}`,
			fail: () => offerInAppText(url),
		})
	} catch (e: any) {
		uni.hideLoading()
		offerInAppText('')
	}
}

// 原件网页取不到/打不开时的兜底：小程序内看合同要点，或把链接复制到浏览器打开。
function offerInAppText(url: string) {
	uni.showModal({
		title: '合同原件暂时打不开',
		content: url
			? '可在小程序内查看合同要点，或复制链接到浏览器打开原件。'
			: '可先在小程序内查看合同要点；如需带印章的原件，请稍后重试或联系业务员。',
		confirmText: '看要点',
		cancelText: url ? '复制链接' : '取消',
		success: (r) => {
			if (r.confirm) {
				goContractText()
				return
			}
			if (url) {
				uni.setClipboardData({ data: url, success: () => uni.showToast({ title: '链接已复制，可在浏览器打开', icon: 'none' }) })
			}
		},
	})
}

function onSigned(mediaId: number, previewUrl: string) {
	signatureMediaId.value = mediaId
	signaturePreview.value = mediaUrl(previewUrl)
	padOpen.value = false
	uni.showToast({ title: '签名已录入', icon: 'success' })
}

function downloadDoc() {
	const url = myLeaseApi.contractDocUrl(leaseId.value)
	uni.showLoading({ title: '下载中…' })
	uni.downloadFile({
		url,
		header: { Authorization: `Bearer ${getToken()}` },
		success: (res) => {
			uni.hideLoading()
			if (res.statusCode !== 200) {
				uni.showToast({ title: '暂无法下载合同文档', icon: 'none' })
				return
			}
			uni.openDocument({ filePath: res.tempFilePath, showMenu: true, fail: () => uni.showToast({ title: '无法打开文档', icon: 'none' }) })
		},
		fail: () => {
			uni.hideLoading()
			uni.showToast({ title: '下载失败', icon: 'none' })
		},
	})
}

async function onConfirmSign() {
	if (!signatureMediaId.value) {
		uni.showToast({ title: '请先签名', icon: 'none' })
		return
	}
	if (!requireLogin()) return
	acting.value = true
	try {
		const resp = await myLeaseApi.sign(leaseId.value, signatureMediaId.value)
		const no = resp?.contract_no || d.value?.contract.contract_no || ''
		const billMsg = resp?.bill_count ? `，已生成 ${resp.bill_count} 笔账单` : ''
		uni.showModal({
			title: '签约成功',
			content: `合同 ${no} 已生效${billMsg}。`,
			showCancel: false,
			success: () => load(),
		})
		signatureMediaId.value = 0
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '签约失败，请重试'
		uni.showModal({ title: '签约失败', content: msg, showCancel: false })
		load()
	} finally {
		acting.value = false
	}
}

function onDecline() {
	uni.showModal({
		title: '拒绝签约',
		editable: true,
		placeholderText: '拒绝原因（选填）',
		success: async (r) => {
			if (!r.confirm) return
			acting.value = true
			try {
				await myLeaseApi.decline(leaseId.value, (r as any).content || '')
				uni.showModal({ title: '已拒绝', content: '您已拒绝该合同签约。', showCancel: false, success: () => load() })
			} catch (e: any) {
				uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
			} finally {
				acting.value = false
			}
		},
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.cd { height: 100vh; display: flex; flex-direction: column; }
.cd__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.cd__head { display: flex; justify-content: space-between; align-items: center; }
.cd__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.cd__rent { display: block; color: $ry-color-primary; font-size: 44rpx; font-weight: 700; margin: $ry-space-sm 0; }
.cd__kv { display: flex; justify-content: space-between; padding: 8rpx 0; }
.cd__k { color: $ry-text-secondary; font-size: $ry-font-base; }
.cd__v { color: $ry-text-primary; font-size: $ry-font-base; max-width: 62%; text-align: right; }
.cd__supplement { background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-md; color: $ry-text-primary; font-size: $ry-font-sm; line-height: 1.7; }
.cd__download { display: flex; align-items: center; gap: $ry-space-sm; background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-md; margin-bottom: $ry-space-md; &--hover { opacity: 0.7; } }
.cd__download-text { flex: 1; color: $ry-text-primary; font-size: $ry-font-base; }
.cd__bills { background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: 0 $ry-space-md; }
.cd__bill { display: flex; justify-content: space-between; align-items: center; padding: $ry-space-md 0; border-bottom: 2rpx solid $ry-border-color; &:last-child { border-bottom: none; } }
.cd__bill-l { flex: 1; }
.cd__bill-kind { font-size: $ry-font-base; color: $ry-text-primary; }
.cd__bill-period { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.cd__bill-r { text-align: right; }
.cd__bill-amount { color: $ry-color-primary; font-size: $ry-font-base; font-weight: 600; }
.cd__bill--total { border-top: 2rpx solid $ry-border-color; }
.cd__bill--total .cd__bill-kind { font-weight: 600; }
.cd__bill--total .cd__bill-amount { font-weight: 700; }
.cd__bill-st { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.cd__bill-st--paid { color: $ry-color-success; }
.cd__bill-pay { margin: 8rpx 0 0; background: $ry-color-primary; color: #fff; font-size: $ry-font-sm; height: 56rpx; line-height: 56rpx; padding: 0 $ry-space-md; border-radius: 999rpx; &::after { border: none; } }
.cd__bill-note { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: $ry-space-sm; }
.cd__agree { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-md 0; }
/* 签名待确认提示条 */
.cd__signed-hint { position: fixed; left: $ry-space-md; right: $ry-space-md; bottom: calc(env(safe-area-inset-bottom) + 120rpx); display: flex; align-items: center; gap: $ry-space-sm; background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-sm $ry-space-md; }
.cd__signed-img { width: 96rpx; height: 60rpx; background: #fff; border-radius: 6rpx; }
.cd__signed-text { flex: 1; color: $ry-color-success; font-size: $ry-font-sm; }
.cd__signed-redo { color: $ry-color-primary; font-size: $ry-font-sm; }
/* 底部操作条 */
.cd__footer { display: flex; gap: $ry-space-md; padding: $ry-space-sm $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; }
.cd__btn { flex: 1; height: 96rpx; line-height: 96rpx; border-radius: $ry-radius-md; font-size: $ry-font-lg; &::after { border: none; } }
.cd__btn--decline { flex: 0 0 30%; background: $ry-bg-hover; color: $ry-color-error; }
.cd__btn--view { background: $ry-color-primary; color: #fff; }
.cd__btn--sign { background: $ry-color-primary; color: #fff; }
/* 完整合同入口卡片（原件全文） */
.cd__full { display: flex; align-items: center; justify-content: space-between; margin: $ry-space-md 0; padding: $ry-space-md; background: rgba(232, 113, 58, 0.10); border: 2rpx solid $ry-color-primary; border-radius: $ry-radius-md; &--hover { opacity: 0.7; } }
.cd__full-l { display: flex; flex-direction: column; flex: 1; }
.cd__full-t { color: $ry-color-primary; font-size: $ry-font-base; font-weight: 600; }
.cd__full-s { color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.cd__full-arrow { color: $ry-color-primary; font-size: 40rpx; padding-left: $ry-space-sm; }
</style>
