<template>
	<view class="sd ry-page">
		<RyNavBar :title="detail?.title || '在售房源'" bg="rgba(28,28,30,0.92)">
			<template #right><text class="sd__share" @tap="onShare">分享</text></template>
		</RyNavBar>

		<scroll-view v-if="detail" scroll-y class="sd__scroll">
			<swiper class="sd__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i" @tap="preview(i)">
					<image :src="m.src" mode="aspectFill" class="sd__gallery-img" />
				</swiper-item>
			</swiper>

			<view class="sd__body">
				<!-- 总价领衔（zillow 式）-->
				<view class="sd__price-row">
					<text class="sd__price">{{ wan(detail.total_price) }}<text class="sd__wan">万</text></text>
					<text v-if="detail.unit_price" class="sd__uprice">{{ detail.unit_price }} 元/㎡</text>
				</view>
				<text class="sd__spec">{{ detail.layout }} · {{ detail.area }}㎡{{ detail.floor ? ' · ' + detail.floor : '' }}</text>
				<text class="sd__title">{{ detail.title }}</text>

				<view class="sd__facts">
					<view class="sd__fact"><text class="sd__fact-k">户型</text><text class="sd__fact-v">{{ detail.layout }}</text></view>
					<view class="sd__fact"><text class="sd__fact-k">建面</text><text class="sd__fact-v">{{ detail.area }}㎡</text></view>
					<view class="sd__fact"><text class="sd__fact-k">朝向</text><text class="sd__fact-v">{{ detail.toward }}</text></view>
					<view class="sd__fact"><text class="sd__fact-k">楼层</text><text class="sd__fact-v">{{ detail.floor }}</text></view>
					<view class="sd__fact"><text class="sd__fact-k">建成</text><text class="sd__fact-v">{{ detail.year_built }}年</text></view>
					<view class="sd__fact"><text class="sd__fact-k">产权</text><text class="sd__fact-v">{{ detail.ownership }}</text></view>
				</view>
				<view v-if="detail.tax_note" class="sd__tax">{{ detail.tax_note }}</view>

				<view class="sd__addr">
					<RyIcon name="map-pin" :size="28" color="#AEAEB2" />
					<text class="sd__addr-txt">{{ address }}</text>
				</view>
				<!-- #ifdef MP-WEIXIN -->
				<map v-if="center" class="sd__map" :longitude="center.lng" :latitude="center.lat" :scale="16" :markers="markers" @tap="openLocation" />
				<!-- #endif -->

				<RySectionTitle title="房源介绍" />
				<text class="sd__desc">{{ detail.desc }}</text>

				<template v-if="detail.agent">
					<RySectionTitle title="专属顾问" />
					<view class="sd__agent">
						<image v-if="detail.agent.avatar" :src="detail.agent.avatar" class="sd__agent-avatar" mode="aspectFill" />
						<view class="sd__agent-info">
							<text class="sd__agent-name">{{ detail.agent.name }}</text>
							<text v-if="detail.agent.phone" class="sd__agent-phone">{{ detail.agent.phone }}</text>
						</view>
						<text class="sd__agent-chat" @tap="consult">咨询</text>
					</view>
				</template>
			</view>
		</scroll-view>

		<!-- 出售=合同类，不下单：咨询 + 预约看房 -->
		<view v-if="detail" class="sd__bar ry-safe-bottom">
			<view class="sd__bar-act" @tap="consult">
				<RyIcon name="message" :size="44" color="#AEAEB2" />
				<text class="sd__bar-label">咨询</text>
			</view>
			<button class="sd__bar-cta" @tap="viewing">预约看房</button>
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
import type { SaleDetail } from '@/shared/types/listing'

const detail = ref<SaleDetail | null>(null)
const id = ref(0)
const { openSupport } = useChat()
const { geocode } = useLocation()

const center = ref<LatLng | null>(null)
const markers = ref<any[]>([])

function wan(yuan: number): string {
	return (Math.round((yuan / 10000) * 10) / 10).toString()
}
const address = computed(() => {
	const d = detail.value
	if (!d) return ''
	const region = [d.district, d.subdistrict].filter(Boolean).join(' · ')
	return d.address ? (region ? `${region} · ${d.address}` : d.address) : region
})

onLoad(async (opts) => {
	id.value = Number(opts?.id || 0)
	try {
		detail.value = await listingApi.saleDetail(id.value)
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
	miscApi.shareEvent({ content_type: 'Room', content_id: id.value, page: 'pages/sale/detail' })
	uni.showToast({ title: '点击右上角分享', icon: 'none' })
}
function consult() {
	openSupport({ first_message: detail.value?.title ? `你好，我想咨询在售房源「${detail.value.title}」` : undefined })
}
function viewing() {
	// 出售为合同类，不在小程序下单；预约看房 = 转客服/顾问跟进。
	openSupport({ first_message: detail.value?.title ? `我想预约看房：「${detail.value.title}」` : undefined })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.sd { display: flex; flex-direction: column; height: 100vh; }
.sd__share { color: #fff; font-size: $ry-font-base; }
.sd__scroll { flex: 1; }
.sd__gallery { width: 100%; height: 480rpx; }
.sd__gallery-img { width: 100%; height: 100%; }
.sd__body { padding: $ry-space-md; padding-bottom: 160rpx; }
.sd__price-row { display: flex; align-items: baseline; gap: $ry-space-sm; }
.sd__price { color: $ry-color-primary; font-size: 52rpx; font-weight: 800; }
.sd__wan { font-size: $ry-font-lg; font-weight: 600; }
.sd__uprice { font-size: $ry-font-sm; color: $ry-text-secondary; }
.sd__spec { display: block; font-size: $ry-font-lg; color: $ry-text-primary; margin: 6rpx 0; }
.sd__title { display: block; font-size: $ry-font-base; color: $ry-text-secondary; }
.sd__facts { display: flex; flex-wrap: wrap; background: $ry-bg-elevated; border-radius: $ry-radius-lg; padding: $ry-space-sm $ry-space-md; margin-top: $ry-space-md; }
.sd__fact { width: 50%; display: flex; padding: 10rpx 0; }
.sd__fact-k { color: $ry-text-secondary; font-size: $ry-font-sm; width: 120rpx; }
.sd__fact-v { color: $ry-text-primary; font-size: $ry-font-sm; flex: 1; }
.sd__tax { margin-top: $ry-space-sm; font-size: $ry-font-sm; color: $ry-color-success; }
.sd__addr { display: flex; align-items: center; gap: 8rpx; margin: $ry-space-md 0 $ry-space-sm; }
.sd__addr-txt { font-size: $ry-font-base; color: $ry-text-secondary; flex: 1; }
.sd__map { width: 100%; height: 320rpx; border-radius: $ry-radius-md; margin-bottom: $ry-space-sm; }
.sd__desc { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; }
.sd__agent { display: flex; align-items: center; background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-sm $ry-space-md; }
.sd__agent-avatar { width: 80rpx; height: 80rpx; border-radius: 50%; margin-right: $ry-space-sm; }
.sd__agent-info { flex: 1; }
.sd__agent-name { display: block; font-size: $ry-font-base; font-weight: 600; }
.sd__agent-phone { font-size: $ry-font-sm; color: $ry-text-secondary; }
.sd__agent-chat { color: $ry-color-primary; font-size: $ry-font-base; }
.sd__bar { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; background: $ry-bg-elevated; padding: $ry-space-sm $ry-space-md; border-top: 2rpx solid $ry-border-color; }
.sd__bar-act { display: flex; flex-direction: column; align-items: center; padding-right: $ry-space-md; }
.sd__bar-label { font-size: 20rpx; color: $ry-text-secondary; margin-top: 2rpx; }
.sd__bar-cta { flex: 1; margin-left: $ry-space-sm; background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
