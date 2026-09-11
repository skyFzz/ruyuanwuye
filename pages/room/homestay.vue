<template>
	<view class="hs ry-page">
		<RyNavBar :title="detail?.title || '民宿预订'" bg="rgba(28,28,30,0.92)" />

		<scroll-view v-if="detail" scroll-y class="hs__scroll">
			<swiper class="hs__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i" @tap="preview(i)">
					<image :src="m.src" mode="aspectFill" class="hs__gallery-img" />
				</swiper-item>
			</swiper>

			<view class="hs__body">
				<text class="hs__title">{{ detail.title }}</text>
				<view class="hs__meta">
					<text class="hs__tag">{{ detail.area_name }}</text>
					<text class="hs__tag">{{ detail.type_txt }}</text>
					<text v-if="detail.area" class="hs__tag">{{ detail.area }}㎡</text>
				</view>
				<view class="hs__dayprice">
					<text class="hs__dayprice-num">¥{{ money(detail.pricing.day_price) }}</text>
					<text class="hs__dayprice-unit">/晚 起</text>
				</view>

				<!-- 可订日历 -->
				<RySectionTitle title="选择入住日期" />
				<RyListSkeleton v-if="avLoading" :rows="1" />
				<RyCalendar
					v-else
					:availability="availability"
					:check-in="checkIn"
					:check-out="checkOut"
					:month="month"
					@update:check-in="checkIn = $event"
					@update:check-out="checkOut = $event"
					@update:month="onMonthChange"
					@pick-booked="onPickBooked"
				/>
				<view class="hs__hint">
					<text class="hs__legend"><text class="hs__dot hs__dot--sold" />已订</text>
					<text class="hs__legend"><text class="hs__dot hs__dot--sel" />已选</text>
					<text class="hs__legend">周末价格略有上浮</text>
				</view>

				<!-- 折扣说明 -->
				<view v-if="availability" class="hs__discount">
					<text class="hs__discount-line">连住 {{ availability.discount.week.min_nights }} 晚享 {{ pct(availability.discount.week.multiplier) }}</text>
					<text class="hs__discount-line">连住 {{ availability.discount.month.min_nights }} 晚享 {{ pct(availability.discount.month.multiplier) }}</text>
				</view>

				<RySectionTitle title="房屋介绍" />
				<text class="hs__desc">{{ detail.desc }}</text>
			</view>
		</scroll-view>

		<!-- 底部结算条 -->
		<view v-if="detail" class="hs__bar ry-safe-bottom">
			<view class="hs__bar-info">
				<template v-if="price">
					<text class="hs__bar-price">¥{{ money(price.total) }}</text>
					<text class="hs__bar-sub">{{ price.nights }}晚 · 日均¥{{ money(price.perNightAvg) }}{{ price.multiplier < 1 ? ' · 已享折扣' : '' }}</text>
				</template>
				<template v-else>
					<text class="hs__bar-tip">请选择入住 / 退房日期</text>
				</template>
			</view>
			<button class="hs__bar-multi" @tap="addToMerge">多间</button>
			<button class="hs__bar-cta" :disabled="!price" @tap="book">立即预订</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { roomApi } from '@/shared/api/room.api'
import { requireLogin } from '@/shared/composables/useAuthGuard'
import { addMergeItem } from '@/shared/stores/mergeCart'
import { computePrice } from '@/shared/utils/pricing'
import { ym } from '@/shared/utils/date'
import { formatMoney } from '@/shared/utils/format'
import type { RoomDetail } from '@/shared/types/room'
import type { AvailabilityResp, DayAvailability } from '@/shared/types/booking'

const detail = ref<RoomDetail | null>(null)
const availability = ref<AvailabilityResp | null>(null)
const avLoading = ref(false)
const roomId = ref(0)
const month = ref(ym(new Date()))
const checkIn = ref('')
const checkOut = ref('')
const money = formatMoney

// 跨月场景下累计各月 days，供计价用（mock 单月即可，真实跨月需合并）
const dayMap = ref<Record<string, DayAvailability>>({})

const price = computed(() => {
	if (!availability.value || !checkIn.value || !checkOut.value) return null
	return computePrice(checkIn.value, checkOut.value, dayMap.value, availability.value.discount)
})

function pct(mult: number) {
	return Math.round(mult * 100) / 10 + '折'
}

onLoad(async (opts) => {
	roomId.value = Number(opts?.id || 0)
	try {
		detail.value = await roomApi.detail(roomId.value)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
	loadAvailability()
})

async function loadAvailability() {
	avLoading.value = true
	try {
		const av = await roomApi.availability(roomId.value, month.value)
		availability.value = av
		for (const d of av.days) dayMap.value[d.date] = d
	} catch (e: any) {
		uni.showToast({ title: e?.message || '日历加载失败', icon: 'none' })
	} finally {
		avLoading.value = false
	}
}

function onMonthChange(m: string) {
	month.value = m
	loadAvailability()
}
function onPickBooked() {
	uni.showToast({ title: '所选日期含已订房，请重新选择', icon: 'none' })
}

function preview(i: number) {
	if (!detail.value) return
	uni.previewImage({ current: i, urls: detail.value.images.map((m) => m.src) })
}

function ensureSelection(): boolean {
	if (!price.value) {
		uni.showToast({ title: '请先选择入住和退房日期', icon: 'none' })
		return false
	}
	if (price.value.bookedHit) {
		uni.showToast({ title: '所选日期含已订房，请重新选择', icon: 'none' })
		return false
	}
	return true
}

function book() {
	if (!ensureSelection() || !detail.value || !price.value) return
	// 短租下单：只需登录（姓名/手机在结算页填）；身份证在实名/入住时采集，不阻断下单。
	if (!requireLogin()) return
	// 把预订意向带到收银台：结算页占位下单(hold)→支付，避免未支付先占库。
	const q = [
		`room_id=${roomId.value}`,
		`title=${encodeURIComponent(detail.value.title)}`,
		`check_in=${checkIn.value}`,
		`check_out=${checkOut.value}`,
		`nights=${price.value.nights}`,
		`amount=${price.value.total}`,
	].join('&')
	uni.navigateTo({ url: `/pages/pay/index?source=reservation&${q}` })
}

function addToMerge() {
	if (!ensureSelection() || !detail.value || !price.value) return
	addMergeItem({
		room_id: roomId.value,
		title: detail.value.title,
		start_date: checkIn.value,
		nights: price.value.nights,
		day_price: price.value.perNightAvg,
		total_amount: price.value.total,
		company: availability.value?.company,
	})
	uni.showModal({
		title: '已加入多间',
		content: '继续选择其他房源，或前往结算？',
		confirmText: '去结算',
		cancelText: '继续选',
		success: (r) => {
			if (r.confirm) uni.navigateTo({ url: '/pages/order/create?mode=merge' })
		},
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.hs { display: flex; flex-direction: column; height: 100vh; }
.hs__scroll { flex: 1; }
.hs__gallery { width: 100%; height: 480rpx; }
.hs__gallery-img { width: 100%; height: 100%; }
.hs__body { padding: $ry-space-md; padding-bottom: 180rpx; }
.hs__title { font-size: 40rpx; font-weight: 700; display: block; margin-bottom: $ry-space-sm; }
.hs__meta { display: flex; flex-wrap: wrap; gap: $ry-space-xs; margin-bottom: $ry-space-sm; }
.hs__tag { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 4rpx 16rpx; border-radius: $ry-radius-sm; }
.hs__dayprice { display: flex; align-items: baseline; }
.hs__dayprice-num { color: $ry-color-primary; font-size: 48rpx; font-weight: 700; }
.hs__dayprice-unit { color: $ry-text-secondary; font-size: $ry-font-sm; margin-left: 4rpx; }
.hs__hint { display: flex; align-items: center; gap: $ry-space-md; margin-top: $ry-space-sm; }
.hs__legend { display: flex; align-items: center; font-size: $ry-font-sm; color: $ry-text-secondary; }
.hs__dot { width: 20rpx; height: 20rpx; border-radius: 4rpx; margin-right: 6rpx; }
.hs__dot--sold { background: $ry-text-disable; }
.hs__dot--sel { background: $ry-color-primary; }
.hs__discount {
	margin-top: $ry-space-md;
	background: rgba(232, 113, 58, 0.12);
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
}
.hs__discount-line { display: block; color: $ry-color-primary; font-size: $ry-font-sm; }
.hs__desc { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; }
.hs__bar {
	position: fixed;
	left: 0; right: 0; bottom: 0;
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.hs__bar-info { flex: 1; display: flex; flex-direction: column; }
.hs__bar-price { color: $ry-color-primary; font-size: 40rpx; font-weight: 700; }
.hs__bar-sub { color: $ry-text-secondary; font-size: 20rpx; }
.hs__bar-tip { color: $ry-text-secondary; font-size: $ry-font-base; }
.hs__bar-multi {
	background: $ry-bg-hover;
	color: $ry-text-primary;
	height: 88rpx;
	line-height: 88rpx;
	padding: 0 $ry-space-md;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	margin-right: $ry-space-sm;
	&::after { border: none; }
}
.hs__bar-cta {
	background: $ry-color-primary;
	color: #fff;
	height: 88rpx;
	line-height: 88rpx;
	padding: 0 $ry-space-lg;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
	&[disabled] { opacity: 0.5; }
}
</style>
