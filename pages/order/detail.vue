<template>
	<view class="od ry-page">
		<scroll-view scroll-y class="od__scroll">
			<template v-if="d">
				<RyCard>
					<view class="od__head">
						<text class="od__title">{{ d.property }}{{ d.room_no ? ' · ' + d.room_no : '' }}</text>
						<RyStatusTag :label="statusLabel(d.status)" :type="statusType(d.status)" />
					</view>
					<view class="od__kv"><text class="od__k">单号</text><text class="od__v">{{ d.reservation_no }}</text></view>
					<view class="od__kv"><text class="od__k">入住</text><text class="od__v">{{ d.check_in }} → {{ d.check_out }}</text></view>
					<view class="od__kv"><text class="od__k">金额</text><text class="od__v od__v--amt">¥{{ money(d.amount) }}</text></view>
					<view class="od__kv"><text class="od__k">联系人</text><text class="od__v">{{ d.guest_name }}{{ d.guest_phone ? ' · ' + d.guest_phone : '' }}</text></view>
				</RyCard>

				<!-- 入住人实名登记 -->
				<view class="od__sec">
					<text class="od__sec-title">入住人</text>
					<text class="od__sec-add" @tap="showForm = true">＋ 添加入住人</text>
				</view>
				<view class="od__tip">按规定，入住前需完成入住人实名登记；到店后前台核验证件。</view>
				<RyEmpty v-if="occupants.length === 0" text="还没有添加入住人" />
				<RyCard v-for="o in occupants" :key="o.id">
					<view class="od__occ">
						<view class="od__occ-main">
							<text class="od__occ-name">{{ o.real_name }}</text>
							<text class="od__occ-id">{{ o.id_no }}{{ o.phone ? ' · ' + o.phone : '' }}</text>
						</view>
						<text :class="['od__occ-badge', o.verified ? 'od__occ-badge--ok' : '']">{{ o.verified ? '已核验' : '待核验' }}</text>
					</view>
				</RyCard>
			</template>
			<RyEmpty v-else-if="!loading" text="未找到该预订" />
		</scroll-view>

		<RyOccupantForm v-if="showForm" mode="self" :reservation-no="no" @close="showForm = false" @saved="onSaved" />
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { myReservationApi } from '@/shared/api/booking.api'
import { RES_STATUS_LABEL, resStatusType, type ReservationDetail, type Occupant } from '@/shared/types/booking'
import { formatMoney } from '@/shared/utils/format'

const d = ref<ReservationDetail | null>(null)
const occupants = ref<Occupant[]>([])
const loading = ref(false)
const showForm = ref(false)
const no = ref('')
const money = formatMoney
const statusLabel = (s: any) => RES_STATUS_LABEL[s] ?? s
const statusType = resStatusType

async function loadOccupants() {
	try {
		occupants.value = await myReservationApi.occupants(no.value)
	} catch {
		occupants.value = []
	}
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	no.value = q?.no || ''
	if (!no.value) return
	loading.value = true
	try {
		d.value = await myReservationApi.detail(no.value)
		await loadOccupants()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
})

async function onSaved() {
	showForm.value = false
	await loadOccupants()
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.od { height: 100vh; }
.od__scroll { height: 100vh; padding: $ry-space-md; box-sizing: border-box; }
.od__head { display: flex; justify-content: space-between; align-items: center; }
.od__title { font-size: $ry-font-lg; font-weight: 600; }
.od__kv { display: flex; justify-content: space-between; padding: 8rpx 0; }
.od__k { color: $ry-text-secondary; font-size: $ry-font-base; }
.od__v { color: $ry-text-primary; font-size: $ry-font-base; }
.od__v--amt { color: $ry-color-primary; font-weight: 700; }
.od__sec { display: flex; justify-content: space-between; align-items: baseline; margin: $ry-space-lg 0 $ry-space-xs; }
.od__sec-title { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.od__sec-add { color: $ry-color-primary; font-size: $ry-font-sm; }
.od__tip { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; }
.od__occ { display: flex; justify-content: space-between; align-items: center; }
.od__occ-name { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.od__occ-id { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.od__occ-badge { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 2rpx 16rpx; border-radius: $ry-radius-sm; }
.od__occ-badge--ok { color: $ry-color-success; background: rgba(52,199,89,0.16); }
</style>
