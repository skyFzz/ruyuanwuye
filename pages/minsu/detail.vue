<template>
	<view class="md ry-page">
		<RyNavBar :title="detail?.title || '民宿详情'" bg="rgba(28,28,30,0.92)">
			<template #right><text class="md__share" @tap="onShare">分享</text></template>
		</RyNavBar>

		<scroll-view v-if="detail" scroll-y class="md__scroll">
			<swiper class="md__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i" @tap="preview(i)">
					<image :src="m.src" mode="aspectFill" class="md__gallery-img" />
				</swiper-item>
			</swiper>

			<view class="md__body">
				<view class="md__head">
					<text class="md__title">{{ detail.title }}</text>
					<text v-if="detail.rating" class="md__rating">★ {{ detail.rating }} · {{ detail.review_num }} 评价</text>
				</view>
				<text class="md__sub">{{ detail.bedrooms }}室 · {{ detail.beds }}床 · 可住{{ detail.capacity }}人{{ detail.area ? ' · ' + detail.area + '㎡' : '' }}</text>

				<view class="md__addr">
					<RyIcon name="map-pin" :size="28" color="#AEAEB2" />
					<text class="md__addr-txt">{{ address }}</text>
				</view>

				<!-- 位置地图（腾讯位置服务，绑定楼栋地址；仅微信小程序）-->
				<!-- #ifdef MP-WEIXIN -->
				<map v-if="center" class="md__map" :longitude="center.lng" :latitude="center.lat" :scale="16" :markers="markers" @tap="openLocation" />
				<!-- #endif -->

				<!-- 可订日历 -->
				<RySectionTitle title="选择入住日期" />
				<RyListSkeleton v-if="avLoading" :rows="1" />
				<RyCalendar v-else :availability="av" :check-in="checkIn" :check-out="checkOut" :month="month"
					@update:check-in="checkIn = $event" @update:check-out="checkOut = $event" @update:month="onMonth" @pick-booked="onPickBooked" />

				<!-- 配置 -->
				<RySectionTitle title="房屋配置" />
				<view class="md__tags">
					<view v-for="t in detail.tags" :key="t.name" class="md__facility">
						<RyIcon v-if="t.icon" :name="t.icon" :size="44" color="#AEAEB2" />
						<text class="md__facility-name">{{ t.name }}</text>
					</view>
				</view>

				<RySectionTitle title="房源介绍" />
				<text class="md__desc">{{ detail.desc }}</text>

				<RySectionTitle title="入住须知" />
				<view class="md__rules">
					<text v-for="r in detail.house_rules" :key="r" class="md__rule">· {{ r }}</text>
				</view>
			</view>
		</scroll-view>

		<view v-if="detail" class="md__bar ry-safe-bottom">
			<!-- 收藏：后端未就绪（纯 mock），暂下线以过审。放开后恢复此按钮。
			<view class="md__bar-act" @tap="onFavorite">
				<RyIcon name="star" :size="44" :color="detail.is_favorited ? '#E8713A' : '#AEAEB2'" :fill="detail.is_favorited" />
				<text class="md__bar-label" :class="{ 'md__bar-label--on': detail.is_favorited }">收藏</text>
			</view>
			-->
			<view class="md__bar-info">
				<template v-if="price">
					<text class="md__bar-price">¥{{ money(price.total) }}</text>
					<text class="md__bar-hint">{{ price.nights }}晚 · 日均¥{{ money(price.perNightAvg) }}{{ price.multiplier < 1 ? ' · 已享折扣' : '' }}</text>
				</template>
				<template v-else>
					<text class="md__bar-price">¥{{ detail.day_price }}<text class="md__bar-unit">/晚</text></text>
					<text class="md__bar-hint">请选择入住日期</text>
				</template>
			</view>
			<button class="md__bar-cta" @tap="book">立即预订</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listingApi } from '@/shared/api/listing.api'
import { miscApi } from '@/shared/api/customer.api'
import { useFavorite } from '@/shared/composables/useFavorite'
import { useLocation, type LatLng } from '@/shared/composables/useLocation'
import { requireAuthed } from '@/shared/composables/useAuthGuard'
import { formatMoney } from '@/shared/utils/format'
import { computePrice, type PriceResult } from '@/shared/utils/pricing'
import { ym } from '@/shared/utils/date'
import type { MinsuDetail } from '@/shared/types/listing'
import type { AvailabilityResp, DayAvailability } from '@/shared/types/booking'

const detail = ref<MinsuDetail | null>(null)
const id = ref(0)
const money = formatMoney
const { toggle } = useFavorite()
const { geocode } = useLocation()

const center = ref<LatLng | null>(null)
const markers = ref<any[]>([])

const av = ref<AvailabilityResp | null>(null)
const avLoading = ref(false)
const month = ref(ym(new Date()))
const checkIn = ref('')
const checkOut = ref('')
const dayMap = ref<Record<string, DayAvailability>>({})

const address = computed(() => {
	const d = detail.value
	if (!d) return ''
	const region = [d.district, d.subdistrict].filter(Boolean).join(' · ')
	return d.address ? (region ? `${region} · ${d.address}` : d.address) : region
})
const price = computed<PriceResult | null>(() => {
	if (!av.value || !checkIn.value || !checkOut.value) return null
	return computePrice(checkIn.value, checkOut.value, dayMap.value, av.value.discount)
})

onLoad(async (opts) => {
	id.value = Number(opts?.id || 0)
	try {
		detail.value = await listingApi.minsuDetail(id.value)
		resolveLocation()
		loadAv()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

async function loadAv() {
	if (!detail.value) return
	avLoading.value = true
	try {
		const r = await listingApi.availability(detail.value.day_price, month.value)
		av.value = r
		for (const d of r.days) dayMap.value[d.date] = d
	} finally {
		avLoading.value = false
	}
}
function onMonth(m: string) {
	month.value = m
	loadAv()
}
function onPickBooked() {
	uni.showToast({ title: '所选日期含已订，请重选', icon: 'none' })
}

async function resolveLocation() {
	if (!address.value) return
	const loc = await geocode(address.value.startsWith('上海') ? address.value : '上海市' + address.value)
	if (!loc) return
	center.value = loc
	markers.value = [{ id: 1, latitude: loc.lat, longitude: loc.lng, width: 30, height: 30, callout: { content: detail.value?.address || address.value, color: '#333', fontSize: 13, borderRadius: 8, bgColor: '#fff', padding: 6, display: 'ALWAYS' } }]
}
function openLocation() {
	if (!center.value) return
	uni.openLocation({ latitude: center.value.lat, longitude: center.value.lng, name: detail.value?.title || '房源位置', address: detail.value?.address || address.value })
}

function preview(i: number) {
	if (!detail.value) return
	uni.previewImage({ current: i, urls: detail.value.images.map((m) => m.src) })
}
async function onFavorite() {
	if (!detail.value) return
	detail.value.is_favorited = await toggle(id.value, !!detail.value.is_favorited)
}
function onShare() {
	miscApi.shareEvent({ content_type: 'Room', content_id: id.value, page: 'pages/minsu/detail' })
	uni.showToast({ title: '点击右上角分享', icon: 'none' })
}
async function book() {
	if (!price.value) {
		uni.showToast({ title: '请先选择入住和退房日期', icon: 'none' })
		return
	}
	if (price.value.bookedHit) {
		uni.showToast({ title: '所选日期含已订，请重选', icon: 'none' })
		return
	}
	// 预订前必须已登录 + 已实名（否则引导去登录/实名）。
	if (!detail.value || !(await requireAuthed())) return
	const q = [
		`room_id=${id.value}`,
		`title=${encodeURIComponent(detail.value.title)}`,
		`check_in=${checkIn.value}`,
		`check_out=${checkOut.value}`,
		`nights=${price.value.nights}`,
		`amount=${price.value.total}`,
	].join('&')
	uni.navigateTo({ url: `/pages/pay/index?source=reservation&${q}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.md { display: flex; flex-direction: column; height: 100vh; }
.md__share { color: #fff; font-size: $ry-font-base; }
.md__scroll { flex: 1; }
.md__gallery { width: 100%; height: 520rpx; }
.md__gallery-img { width: 100%; height: 100%; }
.md__body { padding: $ry-space-md; padding-bottom: 180rpx; }
.md__head { display: flex; justify-content: space-between; align-items: baseline; }
.md__title { font-size: 40rpx; font-weight: 700; flex: 1; }
.md__rating { color: $ry-color-warning; font-size: $ry-font-sm; margin-left: $ry-space-sm; }
.md__sub { display: block; color: $ry-text-secondary; font-size: $ry-font-base; margin: 8rpx 0; }
.md__addr { display: flex; align-items: center; gap: 8rpx; margin: $ry-space-sm 0; }
.md__addr-txt { font-size: $ry-font-base; color: $ry-text-secondary; flex: 1; }
.md__map { width: 100%; height: 320rpx; border-radius: $ry-radius-md; margin-bottom: $ry-space-sm; }
.md__tags { display: flex; flex-wrap: wrap; gap: $ry-space-md; }
.md__facility { display: flex; flex-direction: column; align-items: center; width: 110rpx; gap: 8rpx; }
.md__facility-name { font-size: $ry-font-sm; color: $ry-text-secondary; }
.md__desc { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; }
.md__rules { display: flex; flex-direction: column; gap: 6rpx; }
.md__rule { font-size: $ry-font-sm; color: $ry-text-secondary; }
.md__bar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; background: $ry-bg-elevated; padding: $ry-space-sm $ry-space-md; border-top: 2rpx solid $ry-border-color; }
.md__bar-act { display: flex; flex-direction: column; align-items: center; padding-right: $ry-space-md; }
.md__bar-label { font-size: 20rpx; color: $ry-text-secondary; margin-top: 2rpx; }
.md__bar-label--on { color: $ry-color-primary; }
.md__bar-info { flex: 1; }
.md__bar-price { color: $ry-color-primary; font-size: 36rpx; font-weight: 700; }
.md__bar-unit { font-size: $ry-font-sm; font-weight: 400; }
.md__bar-hint { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; }
.md__bar-cta { background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; padding: 0 $ry-space-lg; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
