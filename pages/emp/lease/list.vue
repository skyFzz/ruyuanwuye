<template>
	<view class="ry-page llist">
		<view class="llist__head">
			<input
				v-model="keyword"
				class="llist__search"
				placeholder="搜索合同号 / 租客 / 房号"
				placeholder-class="llist__search-ph"
				confirm-type="search"
			/>
		</view>

		<scroll-view scroll-y class="llist__scroll">
			<RyEmpty v-if="!loading && filtered.length === 0" text="暂无合同" />

			<RyCard v-for="c in filtered" :key="c.id" clickable @tap="goDetail(c.id)">
				<view class="llist__row1">
					<text class="llist__tenant">{{ c.tenant_name }}</text>
					<RyStatusTag :label="statusLabel(c.status)" :type="statusType(c.status)" />
				</view>
				<view class="llist__place">{{ c.property }} · {{ c.room_no }}</view>
				<view class="llist__row3">
					<text class="llist__term">{{ c.term }}</text>
					<text class="llist__rent">¥{{ money(c.monthly_rent) }}/月</text>
				</view>
				<text class="llist__no">{{ c.contract_no }} · {{ c.pay_plan }}</text>
			</RyCard>
		</scroll-view>

		<view class="llist__fab" @tap="goCreate">
			<text class="llist__fab-plus">＋</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { leaseApi } from '@/shared/api/lease.api'
import { LEASE_STATUS_LABEL, leaseStatusType, type ContractRow } from '@/shared/types/lease'
import { formatMoney } from '@/shared/utils/format'

const rows = ref<ContractRow[]>([])
const loading = ref(false)
const keyword = ref('')
const money = formatMoney
const statusLabel = (s: any) => LEASE_STATUS_LABEL[s] ?? s
const statusType = leaseStatusType

const filtered = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	if (!kw) return rows.value
	return rows.value.filter(
		(c) =>
			c.contract_no.toLowerCase().includes(kw) ||
			(c.tenant_name || '').toLowerCase().includes(kw) ||
			(c.room_no || '').toLowerCase().includes(kw) ||
			(c.property || '').toLowerCase().includes(kw)
	)
})

async function load() {
	loading.value = true
	try {
		rows.value = await leaseApi.list()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onLoad((q) => {
	// 新建后跳回带上 contract_no：预填搜索，直接定位到刚生成的「待签约」合同
	if (q?.contract_no) keyword.value = q.contract_no
})

onShow(async () => {
	if (!(await ensureAuth())) return
	load()
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goCreate() {
	uni.navigateTo({ url: '/pages/emp/lease/create' })
}
function goDetail(id: number) {
	uni.navigateTo({ url: `/pages/emp/lease/detail?id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.llist { display: flex; flex-direction: column; height: 100vh; }
.llist__head { padding: $ry-space-sm $ry-space-md; }
.llist__search {
	height: 72rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.llist__search-ph { color: $ry-text-placeholder; }
.llist__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-sm; box-sizing: border-box; }
.llist__row1 { display: flex; justify-content: space-between; align-items: center; }
.llist__tenant { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.llist__place { margin: $ry-space-xs 0; color: $ry-text-secondary; font-size: $ry-font-base; }
.llist__row3 { display: flex; justify-content: space-between; align-items: baseline; }
.llist__term { color: $ry-text-secondary; font-size: $ry-font-sm; }
.llist__rent { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.llist__no { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.llist__fab {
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
.llist__fab-plus { color: #fff; font-size: 60rpx; line-height: 1; }
</style>
