<template>
	<view class="ct ry-page">
		<view class="ct__tip">合同长期可在此查看：进入详情可看合同要点；已签合同还能打开完整合同原件、下载合同文档；「待签约」合同点击进入即可本人签约。</view>
		<view class="ct__head">
			<input
				v-model="keyword"
				class="ct__search"
				placeholder="搜索合同号 / 房源 / 房号"
				placeholder-class="ct__search-ph"
				confirm-type="search"
			/>
			<view class="ct__tabs">
				<view
					v-for="t in TABS"
					:key="t.key"
					:class="['ct__tab', tab === t.key ? 'ct__tab--on' : '']"
					@tap="tab = t.key"
				>{{ t.label }}{{ counts[t.key] ? ' ' + counts[t.key] : '' }}</view>
			</view>
		</view>
		<scroll-view scroll-y class="ct__scroll">
			<RyEmpty v-if="!loading && filtered.length === 0" :text="emptyText" />
			<RyCard v-for="c in filtered" :key="c.id" clickable @tap="goDetail(c.id)">
				<view class="ct__row1">
					<text class="ct__room">{{ c.property }}{{ c.room_no ? ' · ' + c.room_no : '' }}</text>
					<RyStatusTag :label="statusLabel(c.status)" :type="statusType(c.status)" />
				</view>
				<text class="ct__no">{{ c.contract_no }}</text>
				<view class="ct__row3">
					<text class="ct__period">{{ c.term }}</text>
					<text class="ct__rent">¥{{ money(c.monthly_rent) }}/月</text>
				</view>
				<view v-if="c.status === 'pending_sign' && c.amends_contract_no" class="ct__cta">合同内容变更，待您重新签署 ›</view>
				<view v-else-if="c.status === 'pending_sign'" class="ct__cta">待您签约 ›</view>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { myLeaseApi } from '@/shared/api/lease.api'
import { LEASE_STATUS_LABEL, leaseStatusType, type ContractRow, type LeaseStatus } from '@/shared/types/lease'
import { formatMoney } from '@/shared/utils/format'
import { requestSubscribe } from '@/shared/composables/usePayment'
import { WX_TMPL } from '@/shared/api/config'

const rows = ref<ContractRow[]>([])
const loading = ref(false)
const keyword = ref('')
const money = formatMoney
const statusLabel = (s: LeaseStatus) => LEASE_STATUS_LABEL[s] ?? s
const statusType = leaseStatusType

// 状态分组筛选（纯前端，后端 /api/my/leases 一次返回本人全部合同）：
// 在租=已签/生效中；历史=到期/解约/关闭/拒签/过期。草稿只在「全部」里出现。
type TabKey = 'all' | 'pending' | 'live' | 'past'
const TABS: { key: TabKey; label: string }[] = [
	{ key: 'all', label: '全部' },
	{ key: 'pending', label: '待签约' },
	{ key: 'live', label: '在租' },
	{ key: 'past', label: '历史' },
]
const TAB_STATUS: Record<Exclude<TabKey, 'all'>, LeaseStatus[]> = {
	pending: ['pending_sign'],
	live: ['signed', 'active'],
	past: ['completed', 'terminated', 'closed', 'declined', 'expired', 'superseded'],
}
const tab = ref<TabKey>('all')

function inTab(s: LeaseStatus, k: TabKey): boolean {
	return k === 'all' || TAB_STATUS[k].includes(s)
}

const counts = computed<Record<TabKey, number>>(() => ({
	all: rows.value.length,
	pending: rows.value.filter((c) => inTab(c.status, 'pending')).length,
	live: rows.value.filter((c) => inTab(c.status, 'live')).length,
	past: rows.value.filter((c) => inTab(c.status, 'past')).length,
}))

const filtered = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	return rows.value.filter((c) => {
		if (!inTab(c.status, tab.value)) return false
		if (!kw) return true
		return (
			(c.contract_no || '').toLowerCase().includes(kw) ||
			(c.property || '').toLowerCase().includes(kw) ||
			(c.room_no || '').toLowerCase().includes(kw)
		)
	})
})

const emptyText = computed(() => {
	if (keyword.value.trim()) return '无匹配合同'
	if (tab.value !== 'all') return '该分类暂无合同'
	return '暂无合同'
})

async function load() {
	loading.value = true
	try {
		rows.value = await myLeaseApi.list()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onShow(async () => {
	if (!(await ensureAuth())) return
	load()
	// 订阅「合同待签约」通知——业务员为其起草合同时可推送提醒（一次性订阅按需续授权）。
	requestSubscribe([WX_TMPL.CONTRACT_SIGN])
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goDetail(id: number) {
	uni.navigateTo({ url: `/pages/me/contract_detail?id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ct { height: 100vh; display: flex; flex-direction: column; }
.ct__tip { padding: $ry-space-sm $ry-space-md 0; color: $ry-text-secondary; font-size: $ry-font-sm; }
.ct__head { padding: $ry-space-sm $ry-space-md; }
.ct__search { height: 72rpx; background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.ct__search-ph { color: $ry-text-placeholder; }
.ct__tabs { display: flex; gap: $ry-space-sm; margin-top: $ry-space-sm; }
.ct__tab {
	padding: 8rpx $ry-space-md;
	border-radius: 999rpx;
	background: $ry-bg-elevated;
	color: $ry-text-secondary;
	font-size: $ry-font-sm;
	&--on { background: $ry-color-primary; color: #fff; font-weight: 600; }
}
.ct__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.ct__row1 { display: flex; justify-content: space-between; align-items: center; }
.ct__room { font-size: $ry-font-base; font-weight: 600; }
.ct__no { color: $ry-text-placeholder; font-size: $ry-font-sm; display: block; margin: 4rpx 0; }
.ct__row3 { display: flex; justify-content: space-between; align-items: baseline; }
.ct__period { color: $ry-text-secondary; font-size: $ry-font-sm; }
.ct__rent { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.ct__cta { margin-top: $ry-space-xs; color: $ry-color-warning; font-size: $ry-font-sm; font-weight: 600; text-align: right; }
</style>
