<template>
	<view class="ry-page olist">
		<view class="olist__head">
			<input
				v-model="keyword"
				class="olist__search"
				placeholder="搜索单号 / 客人 / 房号"
				placeholder-class="olist__search-ph"
				confirm-type="search"
			/>
		</view>

		<scroll-view scroll-y class="olist__scroll">
			<RyEmpty v-if="!loading && filtered.length === 0" text="暂无订单" />

			<RyCard v-for="r in filtered" :key="r.reservation_no" clickable @tap="goDetail(r.reservation_no)">
				<view class="olist__row1">
					<text class="olist__guest">{{ r.guest_name }}</text>
					<RyStatusTag :label="statusLabel(r.status)" :type="statusType(r.status)" />
				</view>
				<view class="olist__place">{{ r.property }} · {{ r.room_no }}</view>
				<view class="olist__row3">
					<text class="olist__stay">{{ r.stay }}</text>
					<text class="olist__amount">¥{{ money(r.amount) }}</text>
				</view>
				<text class="olist__no">{{ r.reservation_no }} · {{ r.channel }}</text>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { reservationApi } from '@/shared/api/booking.api'
import { RES_STATUS_LABEL, resStatusType, type ReservationRow } from '@/shared/types/booking'
import { formatMoney } from '@/shared/utils/format'

const rows = ref<ReservationRow[]>([])
const loading = ref(false)
const keyword = ref('')
const money = formatMoney
const statusLabel = (s: any) => RES_STATUS_LABEL[s] ?? s
const statusType = resStatusType

const filtered = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	if (!kw) return rows.value
	return rows.value.filter(
		(r) =>
			r.reservation_no.toLowerCase().includes(kw) ||
			(r.guest_name || '').toLowerCase().includes(kw) ||
			(r.room_no || '').toLowerCase().includes(kw) ||
			(r.property || '').toLowerCase().includes(kw)
	)
})

async function load() {
	loading.value = true
	try {
		rows.value = await reservationApi.list()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onShow(async () => {
	if (!(await ensureAuth())) return
	load()
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goDetail(no: string) {
	uni.navigateTo({ url: `/pages/emp/order/detail?no=${no}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.olist { display: flex; flex-direction: column; height: 100vh; }
.olist__head { padding: $ry-space-sm $ry-space-md; }
.olist__search {
	height: 72rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.olist__search-ph { color: $ry-text-placeholder; }
.olist__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-sm; box-sizing: border-box; }
.olist__row1 { display: flex; justify-content: space-between; align-items: center; }
.olist__guest { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.olist__place { margin: $ry-space-xs 0; color: $ry-text-secondary; font-size: $ry-font-base; }
.olist__row3 { display: flex; justify-content: space-between; align-items: baseline; }
.olist__stay { color: $ry-text-secondary; font-size: $ry-font-sm; }
.olist__amount { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.olist__no { color: $ry-text-placeholder; font-size: $ry-font-sm; }
</style>
