<template>
	<view class="ry-page ld">
		<scroll-view scroll-y class="ld__scroll">
			<template v-if="d">
				<RyCard>
					<view class="ld__head">
						<text class="ld__tenant">{{ d.contract.tenant_name }}</text>
						<RyStatusTag :label="statusLabel(d.contract.status)" :type="statusType(d.contract.status)" />
					</view>
					<text class="ld__rent">¥{{ money(d.contract.monthly_rent) }}/月 · {{ d.contract.pay_plan }}</text>
					<view class="ld__kv"><text class="ld__k">合同号</text><text class="ld__v">{{ d.contract.contract_no }}</text></view>
					<view class="ld__kv"><text class="ld__k">房源</text><text class="ld__v">{{ d.contract.property }} · {{ d.contract.room_no }}</text></view>
					<view class="ld__kv"><text class="ld__k">租期</text><text class="ld__v">{{ d.contract.term }}</text></view>
					<view class="ld__kv"><text class="ld__k">押金</text><text class="ld__v">¥{{ money(d.contract.deposit) }}</text></view>
					<view class="ld__kv"><text class="ld__k">电话</text><text class="ld__v">{{ d.contract.tenant_phone || '—' }}</text></view>
					<view class="ld__kv"><text class="ld__k">公司</text><text class="ld__v">{{ d.entity }}</text></view>
					<view class="ld__kv"><text class="ld__k">项目</text><text class="ld__v">{{ d.project }}</text></view>
					<view class="ld__kv"><text class="ld__k">签约人</text><text class="ld__v">{{ d.signatory }}</text></view>
					<!-- 重签链（0097） -->
					<view v-if="d.contract.amends_contract_no" class="ld__kv" @tap="goLease(d.amendment?.amends_contract_id)"><text class="ld__k">重签自</text><text class="ld__v ld__link">{{ d.contract.amends_contract_no }} ›</text></view>
					<view v-if="d.contract.superseded_by_contract_no" class="ld__kv" @tap="goLease(d.amendment?.superseded_by_contract_id)"><text class="ld__k">已被替代</text><text class="ld__v ld__link">{{ d.contract.superseded_by_contract_no }} ›</text></view>
					<view v-if="d.contract.open_amendment_no" class="ld__kv" @tap="goLease(d.amendment?.open_amendment_id)"><text class="ld__k">重签中</text><text class="ld__v ld__link">{{ d.contract.open_amendment_no }}（待客户签署）›</text></view>
				</RyCard>

				<!-- 签约进度（待签约 / 已拒签 / 已过期） -->
				<template v-if="ss && showTracker">
					<view class="ld__sec-title">签约进度</view>
					<RyCard>
						<view class="ld__track">
							<text class="ld__track-status" :class="'is-' + ss.status">{{ statusLabel(ss.status) }}</text>
							<text v-if="ss.status === 'pending_sign'" class="ld__track-sub">等待客户在其账号确认签约</text>
							<text v-else-if="ss.status === 'signed'" class="ld__track-sub">客户已于 {{ ss.signed_at }} 签约</text>
							<text v-else-if="ss.status === 'declined'" class="ld__track-sub">客户已拒签{{ ss.decline_reason ? '：' + ss.decline_reason : '' }}</text>
						</view>

						<template v-if="ss.status === 'pending_sign'">
							<view class="ld__notice">请提醒客户打开如元小程序「我的 → 合同」，找到该「待签约」合同本人手写签名确认。</view>
							<button class="ld__edit" @tap="onEdit">编辑合同（改租金/租期等）</button>
							<button class="ld__void" @tap="onVoid">撤销该待签约合同</button>
						</template>
					</RyCard>
				</template>

				<!-- 解约信息（违约/提前退租）。只在本系统办过解约时下发，旧库导入的「已解约」合同
					 没有这些事实，就什么都不显示。办理入口在后台（财务/总经理权限）。 -->
				<template v-if="d.termination">
					<view class="ld__sec-title">解约信息（违约/提前退租）</view>
					<RyCard>
						<view class="ld__kv"><text class="ld__k">实际退租</text><text class="ld__v">{{ d.termination.terminated_on }}（含当日）</text></view>
						<view class="ld__kv"><text class="ld__k">可再出租</text><text class="ld__v">{{ d.termination.vacant_from }} 起</text></view>
						<view class="ld__kv"><text class="ld__k">性质</text><text class="ld__v">{{ d.termination.kind_label || d.termination.kind }}</text></view>
						<view class="ld__kv"><text class="ld__k">违约金</text><text class="ld__v">¥{{ money(d.termination.penalty_amount) }}（仅记录，实收实退走财务）</text></view>
						<view class="ld__kv"><text class="ld__k">原因</text><text class="ld__v">{{ d.termination.reason }}</text></view>
						<view class="ld__kv"><text class="ld__k">经办</text><text class="ld__v">{{ d.termination.operator || '—' }} · {{ d.termination.terminated_at }}</text></view>
					</RyCard>
				</template>

				<!-- 续签：任意状态可发起（预填房源/租客/费率，新租期由员工设定，创建新合同）。 -->
				<template v-if="d">
					<button class="ld__renew" @tap="onRenew">↻ 续签（基于此合同新建）</button>
					<!-- 重签：已签约/履约中的合同改内容（同房源、同租客、日期可不变）。客户签署新版本前原合同照常有效。 -->
					<button v-if="canAmend" class="ld__renew" @tap="onAmend">✍ 重签（修改合同内容，客户重新签署）</button>
				</template>

				<!-- 账单计划（签约后生成） -->
				<template v-if="d.bills && d.bills.length">
					<view class="ld__sec-title">账单计划（{{ d.bills.length }} 笔）</view>
					<RyCard>
						<view v-for="b in d.bills" :key="b.period_no" class="ld__bill">
							<view class="ld__bill-l">
								<text class="ld__bill-kind">{{ b.kind === 'deposit' ? '押金' : '第' + b.period_no + '期' }}</text>
								<text class="ld__bill-period">{{ b.period || '—' }}</text>
								<text class="ld__bill-due">{{ b.due_date }} 到期</text>
							</view>
							<view class="ld__bill-r">
								<text class="ld__bill-amt">¥{{ money(b.amount) }}</text>
								<RyStatusTag :label="billLabel(b.status)" :type="billType(b.status)" />
							</view>
						</view>
					</RyCard>
				</template>
				<view v-else-if="d.contract.status === 'pending_sign'" class="ld__hint">账单将在客户签约后自动生成</view>
			</template>
			<RyEmpty v-else-if="!loading" text="未找到该合同" />
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { leaseApi } from '@/shared/api/lease.api'
import {
	LEASE_STATUS_LABEL,
	leaseStatusType,
	BILL_STATUS_LABEL,
	type LeaseDetail,
	type SignStatusResp,
	type BillStatus,
} from '@/shared/types/lease'
import { formatMoney } from '@/shared/utils/format'
import { useAuthStore } from '@/shared/stores/auth'
import { PERM } from '@/shared/types/auth'

const d = ref<LeaseDetail | null>(null)
const ss = ref<SignStatusResp | null>(null)
const leaseId = ref(0)
const loading = ref(false)
const money = formatMoney
const statusLabel = (s: any) => LEASE_STATUS_LABEL[s] ?? s
const statusType = leaseStatusType
const billLabel = (s: any) => BILL_STATUS_LABEL[s] ?? s
function billType(s: BillStatus): 'success' | 'warning' | 'danger' | 'default' {
	if (s === 'paid') return 'success'
	if (s === 'due') return 'danger'
	if (s === 'waived' || s === 'cancelled') return 'default'
	return 'warning'
}

const auth = useAuthStore()
const canAmend = computed(() => {
	const c = d.value?.contract
	return !!c && auth.has(PERM.leaseAmend) && (c.status === 'signed' || c.status === 'active') && !c.open_amendment_no
})

const showTracker = computed(() =>
	ss.value ? ['pending_sign', 'declined', 'expired'].includes(ss.value.status) : false
)

async function loadAll() {
	loading.value = true
	try {
		d.value = await leaseApi.detail(leaseId.value)
		// 仅在需要跟踪时拉签约状态（拿到 token 供分享）
		try {
			ss.value = await leaseApi.signStatus(leaseId.value)
		} catch {
			ss.value = null
		}
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	leaseId.value = Number(q?.id)
	if (!leaseId.value) return
	await loadAll()
})

// 回到本页时刷新（客户可能已在其账号签约）
onShow(() => {
	if (leaseId.value && d.value) loadAll()
})

function onVoid() {
	uni.showModal({
		title: '撤销待签约合同',
		editable: true,
		placeholderText: '撤销原因（选填）',
		success: async (r) => {
			if (!r.confirm) return
			try {
				await leaseApi.decline(leaseId.value, (r as any).content || '')
				uni.showToast({ title: '已撤销', icon: 'success' })
				loadAll()
			} catch (e: any) {
				uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
			}
		},
	})
}

// 编辑待签约合同：跳创建页 edit 模式（预填 + PUT 就地改，保持同一合同号）。
function onEdit() {
	uni.navigateTo({ url: `/pages/emp/lease/create?edit=${leaseId.value}` })
}
// 续签：跳创建页 renew 模式（预填房源/租客/费率，新租期由员工设定，创建新合同）。
function onRenew() {
	uni.navigateTo({ url: `/pages/emp/lease/create?renew=${leaseId.value}` })
}
// 重签：跳创建页 amend 模式（预填全部内容含原租期，房源/租客锁定）。
function onAmend() {
	uni.navigateTo({ url: `/pages/emp/lease/create?amend=${leaseId.value}` })
}
function goLease(id?: number) {
	if (id) uni.navigateTo({ url: `/pages/emp/lease/detail?id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ld { height: 100vh; }
.ld__scroll { height: 100vh; padding: $ry-space-md; box-sizing: border-box; }
.ld__head { display: flex; justify-content: space-between; align-items: center; }
.ld__tenant { font-size: $ry-font-lg; font-weight: 600; }
.ld__rent { display: block; color: $ry-color-primary; font-size: 44rpx; font-weight: 700; margin: $ry-space-sm 0; }
.ld__kv { display: flex; justify-content: space-between; padding: 8rpx 0; }
.ld__k { color: $ry-text-secondary; font-size: $ry-font-base; }
.ld__v { color: $ry-text-primary; font-size: $ry-font-base; max-width: 60%; text-align: right; }
.ld__sec-title { color: $ry-text-secondary; font-size: $ry-font-base; margin: $ry-space-md 0 $ry-space-sm; }
.ld__track { padding-bottom: $ry-space-sm; }
.ld__track-status {
	font-size: $ry-font-lg;
	font-weight: 600;
	&.is-pending_sign { color: $ry-color-warning; }
	&.is-signed { color: $ry-color-success; }
	&.is-declined { color: $ry-color-error; }
	&.is-expired { color: $ry-text-secondary; }
}
.ld__track-sub { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.ld__notice { display: block; margin-top: $ry-space-sm; color: $ry-text-secondary; font-size: $ry-font-sm; line-height: 1.6; }
.ld__void { margin-top: $ry-space-md; background: $ry-bg-hover; color: $ry-color-error; font-size: $ry-font-base; &::after { border: none; } }
.ld__edit { margin-top: $ry-space-md; background: $ry-color-primary; color: #fff; font-size: $ry-font-base; &::after { border: none; } }
.ld__link { color: $ry-color-primary; }
.ld__renew { margin-top: $ry-space-md; background: $ry-bg-hover; color: $ry-color-primary; font-size: $ry-font-base; &::after { border: none; } }
.ld__hint { color: $ry-text-secondary; font-size: $ry-font-sm; text-align: center; padding: $ry-space-md; }
.ld__bill { display: flex; justify-content: space-between; align-items: center; padding: $ry-space-sm 0; border-top: 2rpx solid $ry-border-color; }
.ld__bill:first-child { border-top: none; }
.ld__bill-kind { display: block; color: $ry-text-primary; font-size: $ry-font-base; }
.ld__bill-period { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; }
.ld__bill-due { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.ld__bill-r { text-align: right; }
.ld__bill-amt { display: block; color: $ry-color-primary; font-size: $ry-font-base; margin-bottom: 4rpx; }
</style>
