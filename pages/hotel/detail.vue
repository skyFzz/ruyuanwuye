<template>
	<view class="hd ry-page">
		<RyNavBar :title="detail?.title || '酒店详情'" bg="rgba(28,28,30,0.92)">
			<template #right><text class="hd__share" @tap="onShare">分享</text></template>
		</RyNavBar>

		<scroll-view v-if="detail" scroll-y class="hd__scroll">
			<swiper class="hd__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i" @tap="preview(i)">
					<image :src="m.src" mode="aspectFill" class="hd__gallery-img" />
				</swiper-item>
			</swiper>

			<view class="hd__body">
				<view class="hd__head">
					<text class="hd__title">{{ detail.title }}</text>
					<text v-if="detail.star" class="hd__star">{{ '★'.repeat(detail.star) }}</text>
				</view>
				<view class="hd__meta">
					<text v-if="detail.rating" class="hd__score">{{ detail.rating }} 分</text>
					<text class="hd__reviews">{{ detail.review_num }} 条评价</text>
					<text class="hd__times">入住 {{ detail.check_in }} · 退房 {{ detail.check_out }}</text>
				</view>

				<view class="hd__addr">
					<RyIcon name="map-pin" :size="28" color="#AEAEB2" />
					<text class="hd__addr-txt">{{ address }}</text>
				</view>

				<!-- 位置地图（腾讯位置服务，绑定楼栋；仅微信小程序）-->
				<!-- #ifdef MP-WEIXIN -->
				<map v-if="center" class="hd__map" :longitude="center.lng" :latitude="center.lat" :scale="16" :markers="markers" @tap="openLocation" />
				<!-- #endif -->

				<!-- 设施 -->
				<view class="hd__facilities">
					<view v-for="f in detail.facilities" :key="f.name" class="hd__facility">
						<RyIcon v-if="f.icon" :name="f.icon" :size="40" color="#AEAEB2" />
						<text class="hd__facility-name">{{ f.name }}</text>
					</view>
				</view>

				<!-- 房型列表：整栋物业下的可订房型 -->
				<RySectionTitle title="选择房型" />
				<view v-for="rt in detail.room_types" :key="rt.id" class="hd__rt">
					<image :src="rt.cover" mode="aspectFill" class="hd__rt-cover" />
					<view class="hd__rt-info">
						<text class="hd__rt-name">{{ rt.name }}</text>
						<text class="hd__rt-spec">{{ rt.bed }} · {{ rt.area }}㎡ · 可住{{ rt.capacity }}人</text>
						<view class="hd__rt-amen">
							<text v-for="a in rt.amenities" :key="a" class="hd__rt-tag">{{ a }}</text>
						</view>
						<view class="hd__rt-foot">
							<view class="hd__rt-price">
								<text class="hd__rt-num">¥{{ rt.price }}</text><text class="hd__rt-unit">/晚</text>
								<text v-if="rt.stock != null" class="hd__rt-stock">{{ rt.stock > 0 ? '仅剩 ' + rt.stock + ' 间' : '售罄' }}</text>
							</view>
							<button class="hd__rt-cta" :disabled="rt.stock === 0" @tap="pick(rt)">订房</button>
						</view>
					</view>
				</view>

				<RySectionTitle title="酒店介绍" />
				<text class="hd__desc">{{ detail.desc }}</text>
			</view>
		</scroll-view>

		<!-- 房型下单：选择日期弹层 -->
		<view v-if="picked" class="hd__sheet-mask" @tap="closeSheet">
			<view class="hd__sheet" @tap.stop>
				<view class="hd__sheet-head">
					<text class="hd__sheet-title">{{ picked.name }} · ¥{{ picked.price }}/晚</text>
					<text class="hd__sheet-close" @tap="closeSheet">✕</text>
				</view>
				<RyListSkeleton v-if="avLoading" :rows="1" />
				<RyCalendar v-else :availability="av" :check-in="checkIn" :check-out="checkOut" :month="month"
					@update:check-in="checkIn = $event" @update:check-out="checkOut = $event" @update:month="onMonth" @pick-booked="onPickBooked" />
				<view class="hd__sheet-bar">
					<view class="hd__sheet-info">
						<template v-if="price">
							<text class="hd__sheet-total">¥{{ money(price.total) }}</text>
							<text class="hd__sheet-hint">{{ price.nights }}晚 · 日均¥{{ money(price.perNightAvg) }}</text>
						</template>
						<text v-else class="hd__sheet-hint">请选择入住与退房日期</text>
					</view>
					<button class="hd__sheet-cta" @tap="book">确认预订</button>
				</view>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listingApi } from '@/shared/api/listing.api'
import { miscApi } from '@/shared/api/customer.api'
import { useLocation, type LatLng } from '@/shared/composables/useLocation'
import { requireAuthed } from '@/shared/composables/useAuthGuard'
import { formatMoney } from '@/shared/utils/format'
import { computePrice, type PriceResult } from '@/shared/utils/pricing'
import { ym } from '@/shared/utils/date'
import type { HotelDetail, HotelRoomType } from '@/shared/types/listing'
import type { AvailabilityResp, DayAvailability } from '@/shared/types/booking'

const detail = ref<HotelDetail | null>(null)
const id = ref(0)
const money = formatMoney
const { geocode } = useLocation()

const center = ref<LatLng | null>(null)
const markers = ref<any[]>([])

// 选中房型 + 该房型的可订日历
const picked = ref<HotelRoomType | null>(null)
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
		detail.value = await listingApi.hotelDetail(id.value)
		resolveLocation()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

async function pick(rt: HotelRoomType) {
	if (rt.stock === 0) return
	picked.value = rt
	checkIn.value = ''
	checkOut.value = ''
	dayMap.value = {}
	await loadAv()
}
function closeSheet() {
	picked.value = null
}
async function loadAv() {
	if (!picked.value) return
	avLoading.value = true
	try {
		const r = await listingApi.availability(picked.value.price, month.value)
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
	// 酒店经纬度若已知直接用；否则地理编码楼栋地址
	const known = (detail.value as any)?.lat && (detail.value as any)?.lng
	const loc = known ? { lat: (detail.value as any).lat, lng: (detail.value as any).lng } : await geocode(address.value.startsWith('上海') ? address.value : '上海市' + address.value)
	if (!loc) return
	center.value = loc
	markers.value = [{ id: 1, latitude: loc.lat, longitude: loc.lng, width: 30, height: 30, callout: { content: detail.value?.title || address.value, color: '#333', fontSize: 13, borderRadius: 8, bgColor: '#fff', padding: 6, display: 'ALWAYS' } }]
}
function openLocation() {
	if (!center.value) return
	uni.openLocation({ latitude: center.value.lat, longitude: center.value.lng, name: detail.value?.title || '酒店位置', address: detail.value?.address || address.value })
}

function preview(i: number) {
	if (!detail.value) return
	uni.previewImage({ current: i, urls: detail.value.images.map((m) => m.src) })
}
function onShare() {
	miscApi.shareEvent({ content_type: 'Room', content_id: id.value, page: 'pages/hotel/detail' })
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
	if (!detail.value || !picked.value || !(await requireAuthed())) return
	const title = `${detail.value.title} · ${picked.value.name}`
	const q = [
		`room_id=${picked.value.id}`,
		`title=${encodeURIComponent(title)}`,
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
.hd { display: flex; flex-direction: column; height: 100vh; }
.hd__share { color: #fff; font-size: $ry-font-base; }
.hd__scroll { flex: 1; }
.hd__gallery { width: 100%; height: 480rpx; }
.hd__gallery-img { width: 100%; height: 100%; }
.hd__body { padding: $ry-space-md; padding-bottom: $ry-space-lg; }
.hd__head { display: flex; justify-content: space-between; align-items: baseline; }
.hd__title { font-size: 38rpx; font-weight: 700; flex: 1; }
.hd__star { color: $ry-color-warning; font-size: $ry-font-base; }
.hd__meta { display: flex; flex-wrap: wrap; gap: $ry-space-sm; margin: 8rpx 0; }
.hd__score { color: $ry-color-warning; font-size: $ry-font-sm; font-weight: 600; }
.hd__reviews, .hd__times { font-size: $ry-font-sm; color: $ry-text-secondary; }
.hd__addr { display: flex; align-items: center; gap: 8rpx; margin: $ry-space-sm 0; }
.hd__addr-txt { font-size: $ry-font-base; color: $ry-text-secondary; flex: 1; }
.hd__map { width: 100%; height: 320rpx; border-radius: $ry-radius-md; margin-bottom: $ry-space-sm; }
.hd__facilities { display: flex; flex-wrap: wrap; gap: $ry-space-md; margin: $ry-space-sm 0; }
.hd__facility { display: flex; flex-direction: column; align-items: center; width: 100rpx; gap: 6rpx; }
.hd__facility-name { font-size: $ry-font-sm; color: $ry-text-secondary; }
/* 房型卡 */
.hd__rt { display: flex; background: $ry-bg-elevated; border-radius: $ry-radius-lg; overflow: hidden; margin-bottom: $ry-space-sm; }
.hd__rt-cover { width: 200rpx; height: 200rpx; flex-shrink: 0; }
.hd__rt-info { flex: 1; padding: $ry-space-sm $ry-space-md; display: flex; flex-direction: column; }
.hd__rt-name { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.hd__rt-spec { font-size: $ry-font-sm; color: $ry-text-secondary; margin: 4rpx 0; }
.hd__rt-amen { display: flex; flex-wrap: wrap; gap: $ry-space-xs; margin-bottom: 4rpx; }
.hd__rt-tag { font-size: 20rpx; color: $ry-text-secondary; background: $ry-bg-hover; padding: 2rpx 12rpx; border-radius: $ry-radius-sm; }
.hd__rt-foot { display: flex; justify-content: space-between; align-items: flex-end; margin-top: auto; }
.hd__rt-price { display: flex; align-items: baseline; gap: 6rpx; flex-wrap: wrap; }
.hd__rt-num { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.hd__rt-unit { font-size: $ry-font-sm; color: $ry-text-secondary; }
.hd__rt-stock { font-size: 20rpx; color: $ry-color-warning; }
.hd__rt-cta { background: $ry-color-primary; color: #fff; font-size: $ry-font-sm; height: 60rpx; line-height: 60rpx; padding: 0 $ry-space-md; border-radius: 999rpx; &::after { border: none; } &[disabled] { opacity: 0.45; } }
.hd__desc { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; }
/* 下单弹层 */
.hd__sheet-mask { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 50; display: flex; align-items: flex-end; }
.hd__sheet { width: 100%; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; padding: $ry-space-md; max-height: 88vh; display: flex; flex-direction: column; }
.hd__sheet-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $ry-space-sm; }
.hd__sheet-title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.hd__sheet-close { font-size: 36rpx; color: $ry-text-secondary; padding: 0 $ry-space-sm; }
.hd__sheet-bar { display: flex; align-items: center; margin-top: $ry-space-md; padding-bottom: env(safe-area-inset-bottom); }
.hd__sheet-info { flex: 1; }
.hd__sheet-total { color: $ry-color-primary; font-size: 36rpx; font-weight: 700; }
.hd__sheet-hint { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; }
.hd__sheet-cta { background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; padding: 0 $ry-space-lg; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
