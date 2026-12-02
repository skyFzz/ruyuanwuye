<template>
	<view class="ry-page list">
		<!-- 顶部：搜索 + 范围切换 -->
		<view class="list__head">
			<input
				v-model="keyword"
				class="list__search"
				placeholder="搜索单号 / 摘要 / 申请人"
				placeholder-class="list__search-ph"
				confirm-type="search"
			/>
			<view v-if="canViewAll" class="list__scope">
				<text class="list__scope-tab" :class="{ 'list__scope-tab--on': scope === 'mine' }" @tap="switchScope('mine')">我的</text>
				<text class="list__scope-tab" :class="{ 'list__scope-tab--on': scope === 'all' }" @tap="switchScope('all')">全部</text>
			</view>
		</view>

		<!-- 状态筛选 chips -->
		<scroll-view scroll-x class="list__filters" :show-scrollbar="false">
			<text
				v-for="f in statusFilters"
				:key="f.value"
				class="list__chip"
				:class="{ 'list__chip--on': statusFilter === f.value }"
				@tap="setStatus(f.value)"
			>{{ f.label }}</text>
		</scroll-view>

		<scroll-view scroll-y class="list__scroll">
			<RyEmpty v-if="!loading && filteredRows.length === 0" :text="emptyText" />

			<RyCard v-for="row in filteredRows" :key="row.id" clickable @tap="openRow(row)">
				<view class="list__row1">
					<text class="list__type">{{ row.type_label }}</text>
					<RyStatusTag :label="meta(row.approval_status).label" :type="meta(row.approval_status).type" />
				</view>
				<view class="list__summary">{{ row.summary || '（无摘要）' }}</view>
				<view class="list__row3">
					<text class="list__amount">¥{{ money(row.total_amount) }}</text>
					<text v-if="row.approval_status === 'draft'" class="list__meta" :class="{ 'list__meta--old': draftAge(row) >= 14 }">已存 {{ draftAge(row) }} 天</text>
					<text v-else class="list__meta">{{ row.applicant }} · {{ row.created_at }}</text>
				</view>
				<text class="list__no">{{ row.expense_no }}</text>
			</RyCard>
		</scroll-view>

		<view class="list__fab" @tap="goSubmit">
			<text class="list__fab-plus">＋</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { useAuthStore } from '@/shared/stores/auth'
import { expenseApi } from '@/shared/api/expense.api'
import { PERM } from '@/shared/types/auth'
import type { ExpenseListItem } from '@/shared/types/expense'
import { approvalStatusMeta, formatMoney } from '@/shared/utils/format'

const auth = useAuthStore()
const rows = ref<ExpenseListItem[]>([])
const loading = ref(false)
const scope = ref<'mine' | 'all'>('mine')
const keyword = ref('')
const statusFilter = ref('') // '' = 全部

const canViewAll = computed(() => auth.has(PERM.expenseViewAll))
const meta = approvalStatusMeta
const money = formatMoney

const statusFilters = computed(() => [
	{ value: '', label: '全部' },
	...(scope.value === 'mine' ? [{ value: 'draft', label: draftCount.value ? `草稿箱 ${draftCount.value}` : '草稿箱' }] : []),
	{ value: 'in_review', label: '审批中' },
	{ value: 'approved', label: '已通过' },
	{ value: 'rejected', label: '已驳回' },
])
const draftCount = computed(() => rows.value.filter((r) => r.approval_status === 'draft').length)

// 客户端过滤（关键词 + 状态）——对 mine/all 都生效，秒级查找自己的单
const filteredRows = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	return rows.value.filter((r) => {
		if (statusFilter.value && r.approval_status !== statusFilter.value) return false
		// 草稿只在「草稿箱」里显示，「全部」保持原样（只含已提交的单）。
		if (!statusFilter.value && r.approval_status === 'draft') return false
		if (!kw) return true
		return (
			(r.expense_no || '').toLowerCase().includes(kw) ||
			(r.summary || '').toLowerCase().includes(kw) ||
			(r.applicant || '').toLowerCase().includes(kw)
		)
	})
})

const emptyText = computed(() =>
	keyword.value || statusFilter.value ? '没有符合条件的报销单' : '暂无报销单'
)

async function load() {
	loading.value = true
	try {
		if (scope.value === 'all' && canViewAll.value) {
			rows.value = await expenseApi.listAll()
		} else {
			const [submitted, drafts] = await Promise.all([expenseApi.listMine(), expenseApi.listMine('draft')])
			rows.value = [...drafts, ...submitted]
		}
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

function switchScope(s: 'mine' | 'all') {
	if (scope.value === s) return
	scope.value = s
	if (statusFilter.value === 'draft') statusFilter.value = ''
	load()
}
function setStatus(v: string) {
	statusFilter.value = v
}

// 从工作台「全部报销」进入时带 scope=all，直接切到「全部」范围（需 expense.view_all）。
onLoad((q) => {
	if (q?.scope === 'all' && auth.has(PERM.expenseViewAll)) {
		scope.value = 'all'
		uni.setNavigationBarTitle({ title: '全部报销' })
	}
})

onShow(async () => {
	if (!(await ensureAuth())) return
	load()
})

onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goSubmit() {
	uni.navigateTo({ url: '/pages/emp/expense/submit' })
}
function goDetail(id: number) {
	uni.navigateTo({ url: `/pages/emp/expense/detail?id=${id}` })
}
// 草稿直接进编辑页（补发票 / 提交）；其余进详情。
function openRow(row: ExpenseListItem) {
	if (row.approval_status === 'draft') uni.navigateTo({ url: `/pages/emp/expense/edit?id=${row.id}` })
	else goDetail(row.id)
}
// 草稿已存天数（created_at 形如 "YYYY-MM-DD HH:mm"，北京时间）。久置的草稿标红，防止漏报。
function draftAge(row: ExpenseListItem): number {
	const t = new Date((row.created_at || '').replace(' ', 'T') + ':00+08:00').getTime()
	return isNaN(t) ? 0 : Math.max(0, Math.floor((Date.now() - t) / 86400000))
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.list {
	display: flex;
	flex-direction: column;
	height: 100vh;
}
.list__head {
	display: flex;
	align-items: center;
	gap: $ry-space-sm;
	padding: $ry-space-sm $ry-space-md;
}
.list__search {
	flex: 1;
	height: 72rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.list__search-ph { color: $ry-text-placeholder; }
.list__scope {
	display: flex;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	overflow: hidden;
}
.list__scope-tab {
	padding: 12rpx 24rpx;
	color: $ry-text-secondary;
	font-size: $ry-font-base;
	&--on { background: $ry-color-primary; color: #fff; }
}
.list__filters {
	white-space: nowrap;
	padding: 0 $ry-space-md $ry-space-sm;
}
.list__chip {
	display: inline-block;
	padding: 8rpx 24rpx;
	margin-right: $ry-space-sm;
	border-radius: $ry-radius-md;
	background: $ry-bg-elevated;
	color: $ry-text-secondary;
	font-size: $ry-font-sm;
	&--on { background: $ry-color-primary; color: #fff; }
}
.list__scroll {
	flex: 1;
	padding: 0 $ry-space-md $ry-space-sm;
	box-sizing: border-box;
}
.list__row1 {
	display: flex;
	justify-content: space-between;
	align-items: center;
}
.list__type { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.list__summary {
	margin: $ry-space-xs 0;
	color: $ry-text-secondary;
	font-size: $ry-font-base;
}
.list__row3 {
	display: flex;
	justify-content: space-between;
	align-items: baseline;
	margin-top: $ry-space-xs;
}
.list__amount { color: $ry-color-primary; font-size: $ry-font-xl; font-weight: 700; }
.list__meta { color: $ry-text-secondary; font-size: $ry-font-sm; }
.list__meta--old { color: $ry-color-error; }
.list__no { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.list__fab {
	position: fixed;
	right: $ry-space-lg;
	bottom: calc(env(safe-area-inset-bottom) + 60rpx);
	width: 104rpx;
	height: 104rpx;
	border-radius: 50%;
	background: $ry-color-primary;
	display: flex;
	align-items: center;
	justify-content: center;
	box-shadow: 0 8rpx 24rpx rgba(232, 113, 58, 0.4);
}
.list__fab-plus { color: #fff; font-size: 60rpx; line-height: 1; }
</style>
