<template>
	<view class="ry-page inbox">
		<view class="inbox__tip">仅显示当前节点由您审批的报销单。通过后自动流转下一节点，驳回退回提交人。</view>

		<scroll-view scroll-y class="inbox__scroll">
			<RyEmpty v-if="!loading && rows.length === 0" text="暂无待审批的报销单" />

			<RyCard v-for="row in rows" :key="row.id" clickable @tap="goDetail(row.id)">
				<view class="inbox__row1">
					<text class="inbox__type">{{ row.type_label }}</text>
					<RyStatusTag :label="meta(row.approval_status).label" :type="meta(row.approval_status).type" />
				</view>
				<view class="inbox__summary">{{ row.summary || '（无摘要）' }}</view>
				<view class="inbox__row3">
					<text class="inbox__amount">¥{{ money(row.total_amount) }}</text>
					<text class="inbox__meta">{{ row.applicant }} · {{ row.created_at }}</text>
				</view>
				<text class="inbox__no">{{ row.expense_no }}</text>

				<!-- 审批动作：阻止冒泡，避免触发卡片跳转 -->
				<view class="inbox__acts" @tap.stop>
					<button class="inbox__btn inbox__btn--reject" :disabled="acting === row.id" @tap="onReject(row)">驳回</button>
					<button class="inbox__btn inbox__btn--approve" :loading="acting === row.id" :disabled="acting === row.id" @tap="onApprove(row)">通过</button>
				</view>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { expenseApi } from '@/shared/api/expense.api'
import type { ExpenseListItem } from '@/shared/types/expense'
import { approvalStatusMeta, formatMoney } from '@/shared/utils/format'
import { useStaffNotify } from '@/shared/composables/useStaffNotify'

const { ensureApprovalNotify } = useStaffNotify()

const rows = ref<ExpenseListItem[]>([])
const loading = ref(false)
const acting = ref<number | null>(null) // 正在处理的单 id（防重复点击）
const meta = approvalStatusMeta
const money = formatMoney

async function load() {
	loading.value = true
	try {
		rows.value = await expenseApi.inbox()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onShow(async () => {
	if (!(await ensureAuth())) return
	load()
	// 请求「审批通知」订阅授权 —— 为下一条待审批推送预留额度（一次性订阅每次授权限一条）。
	ensureApprovalNotify()
})

onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goDetail(id: number) {
	uni.navigateTo({ url: `/pages/emp/expense/detail?id=${id}` })
}

function onApprove(row: ExpenseListItem) {
	if (acting.value !== null) return
	uni.showModal({
		title: '通过审批',
		content: `确认通过「${row.type_label} ¥${money(row.total_amount)}」？`,
		editable: true,
		placeholderText: '审批意见（选填）',
		success: async (r) => {
			if (!r.confirm) return
			await decide(row, true, (r as any).content || '')
		},
	})
}

function onReject(row: ExpenseListItem) {
	if (acting.value !== null) return
	uni.showModal({
		title: '驳回报销单',
		editable: true,
		placeholderText: '请填写驳回原因（必填）',
		success: async (r) => {
			if (!r.confirm) return
			const reason = ((r as any).content || '').trim()
			// 后端强制驳回原因；本地先拦一道，避免白跑一次 400。
			if (!reason) {
				uni.showToast({ title: '驳回必须填写原因', icon: 'none' })
				return
			}
			await decide(row, false, reason)
		},
	})
}

// 通过/驳回统一走这里：处理返回文案 + SoD/非当前审批人(403) 等业务拒绝，并从列表移除已决单。
// note = 通过时为可选批注(comment)，驳回时为必填原因(reason)——分别下发到对应字段。
async function decide(row: ExpenseListItem, approve: boolean, note: string) {
	acting.value = row.id
	try {
		const res = approve
			? await expenseApi.approve(row.id, note)
			: await expenseApi.reject(row.id, note)
		uni.showToast({ title: res?.message || (approve ? '已通过' : '已驳回'), icon: 'none' })
		// 无论进入下一节点还是终态，本人对该单的待办都已消解 → 从收件箱移除。
		rows.value = rows.value.filter((x) => x.id !== row.id)
	} catch (e: any) {
		// 403（SoD/非当前审批人）已不再触发登出，message 会正常抛到这里。
		uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
		// 可能是并发下别人已处理/节点已变，刷新一次以对齐真实状态。
		load()
	} finally {
		acting.value = null
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.inbox { display: flex; flex-direction: column; height: 100vh; }
.inbox__tip {
	margin: $ry-space-sm $ry-space-md 0;
	background: rgba(232, 113, 58, 0.12);
	color: $ry-color-primary;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
	font-size: $ry-font-sm;
	line-height: 1.6;
}
.inbox__scroll { flex: 1; padding: $ry-space-sm $ry-space-md; box-sizing: border-box; }
.inbox__row1 { display: flex; justify-content: space-between; align-items: center; }
.inbox__type { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.inbox__summary { margin: $ry-space-xs 0; color: $ry-text-secondary; font-size: $ry-font-base; }
.inbox__row3 { display: flex; justify-content: space-between; align-items: baseline; margin-top: $ry-space-xs; }
.inbox__amount { color: $ry-color-primary; font-size: $ry-font-xl; font-weight: 700; }
.inbox__meta { color: $ry-text-secondary; font-size: $ry-font-sm; }
.inbox__no { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: 4rpx; }
.inbox__acts {
	display: flex;
	gap: $ry-space-sm;
	margin-top: $ry-space-md;
	padding-top: $ry-space-sm;
	border-top: 2rpx solid $ry-border-color;
}
.inbox__btn {
	flex: 1;
	height: 76rpx;
	line-height: 76rpx;
	border-radius: $ry-radius-md;
	font-size: $ry-font-base;
	&::after { border: none; }
	&[disabled] { opacity: 0.5; }
	&--reject { background: $ry-bg-elevated; color: $ry-color-error; }
	&--approve { background: $ry-color-primary; color: #fff; }
}
</style>
