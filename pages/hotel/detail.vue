<template>
	<view class="hd ry-page">
		<RyNavBar :title="detail?.title || '酒店详情'" bg="rgba(28,28,30,0.92)">
			<template #right><text class="hd__share" @tap="onShare">分享</text></template>
		</RyNavBar>

		<scroll-view v-if="detail" scroll-y class="hd__scroll">
			<swiper v-if="detail.images.length" class="hd__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i">
					<!-- 相册里混着看房视频（后端 kind='video'）：<image> 渲染 mp4 只会是一格黑框 -->
					<video v-if="isVideo(m)" :src="m.src" class="hd__gallery-img" object-fit="contain" :show-fullscreen-btn="true" />
					<image v-else :src="m.src" mode="aspectFill" class="hd__gallery-img" @tap="preview(i)" />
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
						<text class="hd__rt-spec">{{ specOf(rt) }}</text>
						<view class="hd__rt-amen">
							<text v-for="a in rt.amenities" :key="a" class="hd__rt-tag">{{ a }}</text>
						</view>
						<view class="hd__rt-foot">
							<view class="hd__rt-price">
								<!-- 未定价的房型不能挂 ¥0：显示「面议」，并且不给下单入口（后端也会以
									 unpriced 拒单，先在这里说清楚） -->
								<template v-if="rt.price > 0">
									<text class="hd__rt-num">¥{{ rt.price }}</text><text class="hd__rt-unit">/晚</text>
								</template>
								<text v-else class="hd__rt-ask">价格面议</text>
								<text v-if="rt.stock != null" class="hd__rt-stock">{{ rt.stock > 0 ? '仅剩 ' + rt.stock + ' 间' : '售罄' }}</text>
							</view>
							<button class="hd__rt-cta" :disabled="rt.price <= 0" @tap="pick(rt)">订房</button>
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
					@update:check-in="checkIn = $event" @update:check-out="checkOut = $event" @update:month="onMonth"
					@pick-booked="onPickBooked" @too-short="onTooShort" />
				<text v-if="quoteErr" class="hd__sheet-err">{{ quoteErr }}</text>
				<view class="hd__sheet-bar">
					<view class="hd__sheet-info">
						<template v-if="quote">
							<text class="hd__sheet-total">¥{{ money(quote.total) }}</text>
							<text class="hd__sheet-hint">{{ quote.nights }}晚 · 日均¥{{ money(quote.avg_night) }}</text>
						</template>
						<text v-else class="hd__sheet-hint">{{ quoting ? '报价中…' : '请选择入住与退房日期' }}</text>
					</view>
					<button class="hd__sheet-cta" :disabled="quoting" @tap="book">确认预订</button>
				</view>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { stayApi } from '@/shared/api/stay.api'
import { bookingApi } from '@/shared/api/booking.api'
import { miscApi } from '@/shared/api/customer.api'
import { useLocation, type LatLng } from '@/shared/composables/useLocation'
import { requireAuthed } from '@/shared/composables/useAuthGuard'
import { formatMoney } from '@/shared/utils/format'
import { ym } from '@/shared/utils/date'
import type { Media } from '@/shared/types/listing'
import type { HotelDetail, HotelRoomType } from '@/shared/types/stay'
import type { AvailabilityResp, Quote } from '@/shared/types/booking'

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
// 报价由后端出（与 hold 同源）。酒店按**房型**报价，服务端派房。
const quote = ref<Quote | null>(null)
const quoting = ref(false)
const quoteErr = ref('')
// 从列表页带过来的住期（整栋筛选用的那一段），打开房型弹层时预选。
const stayIn = ref('')
const stayOut = ref('')

const address = computed(() => {
	const d = detail.value
	if (!d) return ''
	const region = [d.district, d.subdistrict].filter(Boolean).join(' · ')
	return d.address ? (region ? `${region} · ${d.address}` : d.address) : region
})
function isVideo(m: Media) {
	return m.kind === 'video' || (m.mime || '').indexOf('video/') === 0
}
// 规格行：后端未填的字段直接省掉，别渲染成「undefined · undefined㎡」。
function specOf(rt: HotelRoomType): string {
	return [rt.bed, rt.area ? rt.area + '㎡' : '', rt.capacity ? `可住${rt.capacity}人` : '']
		.filter(Boolean)
		.join(' · ')
}

onLoad(async (opts) => {
	id.value = Number(opts?.id || 0)
	// 列表页带过来的住期：选房型时直接预选，省得客人在弹层里再点一遍。
	stayIn.value = opts?.check_in || ''
	stayOut.value = opts?.check_out || ''
	try {
		detail.value = await stayApi.hotelDetail(id.value)
		resolveLocation()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

// 从收银台返回时重拉所选房型的日历与报价（理由同民宿详情：余房数可能来自路客云，
// 刚被订走的晚要立刻显示出来）。首次进入没有选中房型，跳过。
let shownOnce = false
onShow(() => {
	if (!shownOnce) {
		shownOnce = true
		return
	}
	if (!picked.value) return
	loadAv()
	refreshQuote()
})

async function pick(rt: HotelRoomType) {
	if (rt.price <= 0) return
	picked.value = rt
	quote.value = null
	quoteErr.value = ''
	// 预选列表页的住期（有则用），否则清空让客人自己选。
	checkIn.value = stayIn.value
	checkOut.value = stayOut.value
	month.value = (stayIn.value || ym(new Date())).slice(0, 7)
	await loadAv()
	await refreshQuote()
}
function closeSheet() {
	picked.value = null
}
async function loadAv() {
	if (!picked.value) return
	avLoading.value = true
	try {
		// 酒店是**房型**粒度：日历给的是每晚余房数（free/total），房间由服务端在 hold 时派。
		av.value = await bookingApi.monthTypeAvailability(picked.value.id, month.value)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '可订日期加载失败', icon: 'none' })
	} finally {
		avLoading.value = false
	}
}
function onMonth(m: string) {
	month.value = m
	loadAv()
}
function onPickBooked() {
	uni.showToast({ title: '所选日期含满房的晚，请重选', icon: 'none' })
}
function onTooShort(minStay: number) {
	uni.showToast({ title: `该入住日最少连住 ${minStay} 晚`, icon: 'none' })
}

// 向后端要报价（按 room_type）。改动任一端先清旧报价。
async function refreshQuote() {
	quote.value = null
	quoteErr.value = ''
	if (!checkIn.value || !checkOut.value || !picked.value) return
	quoting.value = true
	const rtId = picked.value.id
	const ci = checkIn.value
	const co = checkOut.value
	try {
		const q = await bookingApi.quote({ roomType: rtId, checkIn: ci, checkOut: co })
		// 弹层可能已切到别的房型/改了日期/关掉：迟到的报价不许覆盖当前状态。
		if (picked.value?.id === rtId && checkIn.value === ci && checkOut.value === co) quote.value = q
	} catch (e: any) {
		if (picked.value?.id === rtId && checkIn.value === ci && checkOut.value === co) {
			quoteErr.value = e?.message || '该住期暂不可订'
		}
	} finally {
		quoting.value = false
	}
}
// 换房型时日期常常没变（沿用列表页带来的住期），光靠 watch 不会触发 —— pick() 里显式再报一次。
watch([checkIn, checkOut], () => refreshQuote())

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
	const photos = detail.value.images.filter((m) => !isVideo(m)).map((m) => m.src)
	const cur = photos.indexOf(detail.value.images[i]?.src)
	uni.previewImage({ current: cur < 0 ? 0 : cur, urls: photos })
}
function onShare() {
	miscApi.shareEvent({ content_type: 'Room', content_id: id.value, page: 'pages/hotel/detail' })
	uni.showToast({ title: '点击右上角分享', icon: 'none' })
}
async function book() {
	if (quoting.value) return
	if (!checkIn.value || !checkOut.value) {
		uni.showToast({ title: '请先选择入住和退房日期', icon: 'none' })
		return
	}
	if (!quote.value) {
		uni.showToast({ title: quoteErr.value || '该住期暂不可订，请重选', icon: 'none' })
		return
	}
	// 预订前必须已登录 + 已实名（否则引导去登录/实名）。
	if (!detail.value || !picked.value || !(await requireAuthed())) return
	const title = `${detail.value.title} · ${picked.value.name}`
	// ⚠️ 传 room_type（不是 room_id）：picked.id 是 **room_type_id**，派房必须在服务端。
	// 旧代码把它当 room_id 传给 hold，等于让客户端指定房间号 —— 要么 404，要么订到
	// 一个和展示的房型/价格都不同的房间。
	const q = [
		`room_type=${picked.value.id}`,
		`title=${encodeURIComponent(title)}`,
		`check_in=${quote.value.check_in}`,
		`check_out=${quote.value.check_out}`,
		`nights=${quote.value.nights}`,
		`amount=${quote.value.total}`,
	].join('&')
	uni.navigateTo({ url: `/pages/order/pay?${q}` })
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
.hd__rt-ask { font-size: $ry-font-base; font-weight: 600; color: $ry-text-secondary; }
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
.hd__sheet-err { display: block; font-size: $ry-font-sm; color: $ry-color-warning; padding: $ry-space-xs $ry-space-sm 0; }
.hd__sheet-cta { background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; padding: 0 $ry-space-lg; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
