<template>
	<view class="ol ry-page">
		<scroll-view scroll-y class="ol__scroll">
			<RyEmpty v-if="!loading && orders.length === 0" text="还没有预订" />
			<RyCard v-for="o in orders" :key="o.reservation_no" clickable @tap="goDetail(o.reservation_no)">
				<view class="ol__head">
					<text class="ol__room">{{ o.property }}{{ o.room_no ? ' · ' + o.room_no : '' }}</text>
					<RyStatusTag :label="statusLabel(o.status)" :type="statusType(o.status)" />
				</view>
				<view class="ol__detail">
					<text class="ol__dates">{{ o.stay }}</text>
					<text class="ol__guest">{{ o.guest_name }}{{ o.guest_phone ? ' · ' + o.guest_phone : '' }}</text>
					<view class="ol__row">
						<text class="ol__amount">¥{{ money(o.amount) }}</text>
						<text class="ol__no">{{ o.reservation_no }}</text>
					</view>
				</view>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { myReservationApi } from '@/shared/api/booking.api'
import { RES_STATUS_LABEL, resStatusType, type ReservationRow, type ReservationStatus } from '@/shared/types/booking'
import { formatMoney } from '@/shared/utils/format'

const orders = ref<ReservationRow[]>([])
const loading = ref(false)
const money = formatMoney
const statusLabel = (s: ReservationStatus) => RES_STATUS_LABEL[s] ?? s
const statusType = resStatusType

async function load() {
	loading.value = true
	try {
		orders.value = await myReservationApi.list()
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
	uni.navigateTo({ url: `/pages/order/detail?no=${no}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ol { height: 100vh; }
.ol__scroll { height: 100%; padding: $ry-space-md; box-sizing: border-box; }
.ol__head { display: flex; justify-content: space-between; align-items: center; }
.ol__room { font-size: $ry-font-base; font-weight: 600; flex: 1; }
.ol__detail { margin-top: $ry-space-sm; display: flex; flex-direction: column; gap: 4rpx; }
.ol__dates { font-size: $ry-font-sm; color: $ry-text-secondary; }
.ol__guest { font-size: $ry-font-sm; color: $ry-text-secondary; }
.ol__row { display: flex; justify-content: space-between; align-items: baseline; margin-top: 4rpx; }
.ol__amount { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.ol__no { color: $ry-text-placeholder; font-size: $ry-font-sm; }
</style>
