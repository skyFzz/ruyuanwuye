<template>
	<view class="ct ry-page">
		<view class="ct__tip">「待签约」合同点击进入即可查看条款并本人签约。</view>
		<view class="ct__head">
			<input
				v-model="keyword"
				class="ct__search"
				placeholder="搜索合同号 / 房源 / 房号"
				placeholder-class="ct__search-ph"
				confirm-type="search"
			/>
		</view>
		<scroll-view scroll-y class="ct__scroll">
			<RyEmpty v-if="!loading && filtered.length === 0" :text="keyword ? '无匹配合同' : '暂无合同'" />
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
				<view v-if="c.status === 'pending_sign'" class="ct__cta">待您签约 ›</view>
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

const filtered = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	if (!kw) return rows.value
	return rows.value.filter(
		(c) =>
			(c.contract_no || '').toLowerCase().includes(kw) ||
			(c.property || '').toLowerCase().includes(kw) ||
			(c.room_no || '').toLowerCase().includes(kw)
	)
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
.ct__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.ct__row1 { display: flex; justify-content: space-between; align-items: center; }
.ct__room { font-size: $ry-font-base; font-weight: 600; }
.ct__no { color: $ry-text-placeholder; font-size: $ry-font-sm; display: block; margin: 4rpx 0; }
.ct__row3 { display: flex; justify-content: space-between; align-items: baseline; }
.ct__period { color: $ry-text-secondary; font-size: $ry-font-sm; }
.ct__rent { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.ct__cta { margin-top: $ry-space-xs; color: $ry-color-warning; font-size: $ry-font-sm; font-weight: 600; text-align: right; }
</style>
