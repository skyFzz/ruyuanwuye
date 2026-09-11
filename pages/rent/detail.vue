<template>
	<view class="rd ry-page">
		<RyNavBar :title="detail?.title || '出租房源'" bg="rgba(28,28,30,0.92)">
			<template #right><text class="rd__share" @tap="onShare">分享</text></template>
		</RyNavBar>

		<scroll-view v-if="detail" scroll-y class="rd__scroll">
			<swiper class="rd__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i" @tap="preview(i)">
					<image :src="m.src" mode="aspectFill" class="rd__gallery-img" />
				</swiper-item>
			</swiper>

			<view class="rd__body">
				<text class="rd__title">{{ detail.title }}</text>
				<view class="rd__price-row">
					<text class="rd__price">¥{{ money(detail.month_price) }}<text class="rd__unit">/月</text></text>
					<text v-if="detail.pay_plan" class="rd__plan">{{ detail.pay_plan }}</text>
				</view>

				<!-- 关键信息表（appfolio 式清单）-->
				<view class="rd__facts">
					<view class="rd__fact"><text class="rd__fact-k">户型</text><text class="rd__fact-v">{{ detail.layout }}</text></view>
					<view class="rd__fact"><text class="rd__fact-k">面积</text><text class="rd__fact-v">{{ detail.area }}㎡</text></view>
					<view class="rd__fact"><text class="rd__fact-k">朝向</text><text class="rd__fact-v">{{ detail.toward }}</text></view>
					<view class="rd__fact"><text class="rd__fact-k">楼层</text><text class="rd__fact-v">{{ detail.floor }}</text></view>
					<view class="rd__fact"><text class="rd__fact-k">装修</text><text class="rd__fact-v">{{ detail.renovation }}</text></view>
					<view class="rd__fact"><text class="rd__fact-k">可入住</text><text class="rd__fact-v">{{ detail.available_from }}</text></view>
				</view>
				<view v-if="detail.deposit_note" class="rd__deposit">{{ detail.deposit_note }}</view>

				<view class="rd__addr">
					<RyIcon name="map-pin" :size="28" color="#AEAEB2" />
					<text class="rd__addr-txt">{{ address }}</text>
				</view>
				<!-- #ifdef MP-WEIXIN -->
				<map v-if="center" class="rd__map" :longitude="center.lng" :latitude="center.lat" :scale="16" :markers="markers" @tap="openLocation" />
				<!-- #endif -->

				<RySectionTitle title="配置" />
				<view class="rd__tags">
					<view v-for="t in detail.tags" :key="t.name" class="rd__facility">
						<RyIcon v-if="t.icon" :name="t.icon" :size="44" color="#AEAEB2" />
						<text class="rd__facility-name">{{ t.name }}</text>
					</view>
				</view>

				<RySectionTitle title="房源介绍" />
				<text class="rd__desc">{{ detail.desc }}</text>

				<template v-if="detail.housekeeper">
					<RySectionTitle title="专属管家" />
					<view class="rd__hk">
						<image v-if="detail.housekeeper.avatar" :src="detail.housekeeper.avatar" class="rd__hk-avatar" mode="aspectFill" />
						<text class="rd__hk-name">{{ detail.housekeeper.name }}</text>
						<text class="rd__hk-chat" @tap="consult">咨询</text>
					</view>
				</template>
			</view>
		</scroll-view>

		<!-- 长租=合同类，不下单：咨询 + 提交租房意向 -->
		<view v-if="detail" class="rd__bar ry-safe-bottom">
			<view class="rd__bar-act" @tap="consult">
				<RyIcon name="message" :size="44" color="#AEAEB2" />
				<text class="rd__bar-label">咨询</text>
			</view>
			<button class="rd__bar-cta" @tap="intent">提交租房意向</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listingApi } from '@/shared/api/listing.api'
import { miscApi } from '@/shared/api/customer.api'
import { useChat } from '@/shared/composables/useChat'
import { useLocation, type LatLng } from '@/shared/composables/useLocation'
import { formatMoney } from '@/shared/utils/format'
import type { RentDetail } from '@/shared/types/listing'

const detail = ref<RentDetail | null>(null)
const id = ref(0)
const money = formatMoney
const { openSupport } = useChat()
const { geocode } = useLocation()

const center = ref<LatLng | null>(null)
const markers = ref<any[]>([])

const address = computed(() => {
	const d = detail.value
	if (!d) return ''
	const region = [d.district, d.subdistrict].filter(Boolean).join(' · ')
	return d.address ? (region ? `${region} · ${d.address}` : d.address) : region
})

onLoad(async (opts) => {
	id.value = Number(opts?.id || 0)
	try {
		detail.value = await listingApi.rentDetail(id.value)
		resolveLocation()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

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
function onShare() {
	miscApi.shareEvent({ content_type: 'Room', content_id: id.value, page: 'pages/rent/detail' })
	uni.showToast({ title: '点击右上角分享', icon: 'none' })
}
function consult() {
	openSupport({ first_message: detail.value?.title ? `你好，我想咨询出租房源「${detail.value.title}」` : undefined })
}
function intent() {
	// 长租为合同类，不在小程序下单；提交意向 = 转客服跟进签约。
	openSupport({ first_message: detail.value?.title ? `我想租「${detail.value.title}」，请安排看房与签约。` : undefined })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rd { display: flex; flex-direction: column; height: 100vh; }
.rd__share { color: #fff; font-size: $ry-font-base; }
.rd__scroll { flex: 1; }
.rd__gallery { width: 100%; height: 480rpx; }
.rd__gallery-img { width: 100%; height: 100%; }
.rd__body { padding: $ry-space-md; padding-bottom: 160rpx; }
.rd__title { font-size: 40rpx; font-weight: 700; display: block; }
.rd__price-row { display: flex; align-items: baseline; gap: $ry-space-sm; margin: 8rpx 0 $ry-space-sm; }
.rd__price { color: $ry-color-primary; font-size: 44rpx; font-weight: 800; }
.rd__unit { font-size: $ry-font-base; font-weight: 400; color: $ry-text-secondary; }
.rd__plan { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 4rpx 16rpx; border-radius: $ry-radius-sm; }
.rd__facts { display: flex; flex-wrap: wrap; background: $ry-bg-elevated; border-radius: $ry-radius-lg; padding: $ry-space-sm $ry-space-md; }
.rd__fact { width: 50%; display: flex; padding: 10rpx 0; }
.rd__fact-k { color: $ry-text-secondary; font-size: $ry-font-sm; width: 120rpx; }
.rd__fact-v { color: $ry-text-primary; font-size: $ry-font-sm; flex: 1; }
.rd__deposit { margin-top: $ry-space-sm; font-size: $ry-font-sm; color: $ry-color-warning; }
.rd__addr { display: flex; align-items: center; gap: 8rpx; margin: $ry-space-md 0 $ry-space-sm; }
.rd__addr-txt { font-size: $ry-font-base; color: $ry-text-secondary; flex: 1; }
.rd__map { width: 100%; height: 320rpx; border-radius: $ry-radius-md; margin-bottom: $ry-space-sm; }
.rd__tags { display: flex; flex-wrap: wrap; gap: $ry-space-md; }
.rd__facility { display: flex; flex-direction: column; align-items: center; width: 110rpx; gap: 8rpx; }
.rd__facility-name { font-size: $ry-font-sm; color: $ry-text-secondary; }
.rd__desc { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; }
.rd__hk { display: flex; align-items: center; background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-sm $ry-space-md; }
.rd__hk-avatar { width: 72rpx; height: 72rpx; border-radius: 50%; margin-right: $ry-space-sm; }
.rd__hk-name { flex: 1; font-size: $ry-font-base; }
.rd__hk-chat { color: $ry-color-primary; font-size: $ry-font-base; }
.rd__bar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; background: $ry-bg-elevated; padding: $ry-space-sm $ry-space-md; border-top: 2rpx solid $ry-border-color; }
.rd__bar-act { display: flex; flex-direction: column; align-items: center; padding-right: $ry-space-md; }
.rd__bar-label { font-size: 20rpx; color: $ry-text-secondary; margin-top: 2rpx; }
.rd__bar-cta { flex: 1; margin-left: $ry-space-sm; background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
