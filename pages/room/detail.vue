<template>
	<view class="rd ry-page">
		<RyNavBar :title="detail?.title || '房源详情'" bg="rgba(28,28,30,0.92)">
			<template #right>
				<text class="rd__share" @tap="onShare">分享</text>
			</template>
		</RyNavBar>

		<scroll-view v-if="detail" scroll-y class="rd__scroll">
			<!-- 图集 -->
			<swiper class="rd__gallery" circular indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="(m, i) in detail.images" :key="i" @tap="preview(i)">
					<image :src="m.src" mode="aspectFill" class="rd__gallery-img" />
				</swiper-item>
			</swiper>

			<view class="rd__body">
				<text class="rd__title">{{ detail.title }}</text>
				<view class="rd__meta">
					<text class="rd__tag">{{ detail.type_txt }}</text>
					<text v-if="detail.area" class="rd__tag">{{ detail.area }}㎡</text>
					<text v-if="detail.toward_txt" class="rd__tag">{{ detail.toward_txt }}</text>
					<text v-if="detail.metro" class="rd__tag">{{ detail.metro }}</text>
				</view>
				<view class="rd__addr">
					<RyIcon name="map-pin" :size="28" color="#AEAEB2" />
					<text class="rd__addr-txt">{{ detailAddress }}</text>
				</view>

				<!-- 位置地图（腾讯位置服务，仅微信小程序；地址解析成功才显示）-->
				<!-- #ifdef MP-WEIXIN -->
				<map
					v-if="center"
					class="rd__map"
					:longitude="center.lng"
					:latitude="center.lat"
					:scale="16"
					:markers="markers"
					@tap="openLocation"
				/>
				<!-- #endif -->

				<view class="rd__price-card">
					<RyPrice :pricing="detail.pricing" />
				</view>

				<!-- 设施 -->
				<RySectionTitle title="房屋配置" />
				<view class="rd__tags">
					<view v-for="t in detail.tags" :key="t.name" class="rd__facility">
						<RyIcon v-if="t.icon" :name="t.icon" :size="44" color="#AEAEB2" />
						<text class="rd__facility-name">{{ t.name }}</text>
					</view>
				</view>

				<!-- 描述 -->
				<RySectionTitle title="房源介绍" />
				<text class="rd__desc">{{ detail.desc }}</text>

				<!-- 管家 -->
				<RySectionTitle title="专属管家" />
				<view v-for="hk in detail.housekeepers" :key="hk.id" class="rd__hk">
					<image :src="hk.avatar" class="rd__hk-avatar" mode="aspectFill" />
					<text class="rd__hk-name">{{ hk.name }}</text>
					<text class="rd__hk-chat" @tap="contactHousekeeper">咨询</text>
				</view>

				<!-- 推荐 -->
				<RySectionTitle title="相似房源" />
				<RyRoomCard v-for="r in detail.recommend" :key="r.id" :room="r" @tap="goRoom" />
			</view>
		</scroll-view>

		<!-- 底部操作条 -->
		<view v-if="detail" class="rd__bar ry-safe-bottom">
			<!-- 收藏：后端未就绪（纯 mock），暂下线以过审。放开后恢复此按钮。
			<view class="rd__bar-act" @tap="onFavorite">
				<RyIcon name="star" :size="44" :color="detail.is_favorited ? '#E8713A' : '#AEAEB2'" :fill="detail.is_favorited" />
				<text class="rd__bar-label" :class="{ 'rd__bar-label--on': detail.is_favorited }">收藏</text>
			</view>
			-->
			<view class="rd__bar-act" @tap="contactHousekeeper">
				<RyIcon name="message" :size="44" color="#AEAEB2" />
				<text class="rd__bar-label">咨询</text>
			</view>
			<button class="rd__bar-cta" @tap="onCta">{{ detail.can_book ? '立即预订' : '预约看房' }}</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { roomApi } from '@/shared/api/room.api'
import { miscApi } from '@/shared/api/customer.api'
import { useFavorite } from '@/shared/composables/useFavorite'
import { useChat } from '@/shared/composables/useChat'
import { useLocation, type LatLng } from '@/shared/composables/useLocation'
import type { RoomDetail } from '@/shared/types/room'

const detail = ref<RoomDetail | null>(null)
const roomId = ref(0)
const { toggle } = useFavorite()
const { openSupport } = useChat()
const { geocode } = useLocation()

// 地图中心 + 标记（腾讯位置服务地理编码得到；解析失败则 center 为 null，不显示地图）
const center = ref<LatLng | null>(null)
const markers = ref<any[]>([])

const detailAddress = computed(() => {
	const d = detail.value
	if (!d) return ''
	const region = [d.district, d.subdistrict].filter(Boolean).join('·')
	if (d.address) return region ? `${region} · ${d.address}` : d.address
	return region || d.area_name
})

onLoad(async (opts) => {
	roomId.value = Number(opts?.id || 0)
	try {
		detail.value = await roomApi.detail(roomId.value)
		resolveLocation()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

// 地址 → 经纬度（腾讯 LBS）。地址前缀「上海市」提高命中率（沿用旧逻辑）。
async function resolveLocation() {
	const addr = detailAddress.value
	if (!addr) return
	const loc = await geocode(addr.startsWith('上海') ? addr : '上海市' + addr)
	if (!loc) return
	center.value = loc
	markers.value = [
		{
			id: 1,
			latitude: loc.lat,
			longitude: loc.lng,
			width: 30,
			height: 30,
			callout: {
				content: detail.value?.address || addr,
				color: '#333',
				fontSize: 13,
				borderRadius: 8,
				bgColor: '#fff',
				padding: 6,
				display: 'ALWAYS',
			},
		},
	]
}

// 点地图 → 打开系统地图 App 导航
function openLocation() {
	if (!center.value) return
	uni.openLocation({
		latitude: center.value.lat,
		longitude: center.value.lng,
		name: detail.value?.title || '房源位置',
		address: detail.value?.address || detailAddress.value,
	})
}

function preview(i: number) {
	if (!detail.value) return
	uni.previewImage({ current: i, urls: detail.value.images.map((m) => m.src) })
}
async function onFavorite() {
	if (!detail.value) return
	detail.value.is_favorited = await toggle(roomId.value, detail.value.is_favorited)
}
function onShare() {
	miscApi.shareEvent({ content_type: 'Room', content_id: roomId.value, page: 'pages/room/detail' })
	uni.showToast({ title: '点击右上角分享', icon: 'none' })
}
function contactHousekeeper() {
	openSupport({
		first_message: detail.value?.title ? `你好，我想咨询「${detail.value.title}」` : undefined,
	})
}
function goRoom(id: number) {
	const r = detail.value?.recommend.find((x) => x.id === id)
	const url = r?.is_homestay ? `/pages/room/homestay?id=${id}` : `/pages/room/detail?id=${id}`
	uni.redirectTo({ url })
}
function onCta() {
	if (!detail.value) return
	if (detail.value.can_book) {
		uni.navigateTo({ url: `/pages/room/homestay?id=${roomId.value}` })
	} else {
		contactHousekeeper()
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rd { display: flex; flex-direction: column; height: 100vh; }
.rd__share { color: #fff; font-size: $ry-font-base; }
.rd__scroll { flex: 1; }
.rd__gallery { width: 100%; height: 520rpx; }
.rd__gallery-img { width: 100%; height: 100%; }
.rd__body { padding: $ry-space-md; padding-bottom: 160rpx; }
.rd__title { font-size: 40rpx; font-weight: 700; display: block; margin-bottom: $ry-space-sm; }
.rd__meta { display: flex; flex-wrap: wrap; gap: $ry-space-xs; margin-bottom: $ry-space-sm; }
.rd__tag { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 4rpx 16rpx; border-radius: $ry-radius-sm; }
.rd__addr { display: flex; align-items: center; gap: 8rpx; margin-bottom: $ry-space-md; }
.rd__addr-txt { font-size: $ry-font-base; color: $ry-text-secondary; flex: 1; }
.rd__map { width: 100%; height: 320rpx; border-radius: $ry-radius-md; margin-bottom: $ry-space-md; }
.rd__price-card { background: $ry-bg-elevated; border-radius: $ry-radius-lg; padding: $ry-space-md; }
.rd__tags { display: flex; flex-wrap: wrap; gap: $ry-space-md; }
.rd__facility { display: flex; flex-direction: column; align-items: center; width: 110rpx; gap: 8rpx; }
.rd__facility-name { font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 4rpx; }
.rd__desc { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; }
.rd__hk {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
}
.rd__hk-avatar { width: 72rpx; height: 72rpx; border-radius: 50%; margin-right: $ry-space-sm; }
.rd__hk-name { flex: 1; font-size: $ry-font-base; }
.rd__hk-chat { color: $ry-color-primary; font-size: $ry-font-base; }
.rd__bar {
	position: fixed;
	left: 0; right: 0; bottom: 0;
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.rd__bar-act { display: flex; flex-direction: column; align-items: center; padding: 0 $ry-space-md; }
.rd__bar-label { font-size: 20rpx; color: $ry-text-secondary; margin-top: 2rpx; }
.rd__bar-label--on { color: $ry-color-primary; }
.rd__bar-cta {
	flex: 1;
	margin-left: $ry-space-sm;
	background: $ry-color-primary;
	color: #fff;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
}
</style>
