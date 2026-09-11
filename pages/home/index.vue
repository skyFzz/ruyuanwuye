<template>
	<view class="home ry-page">
		<RyNavBar title="如元" :show-back="false" bg="#1C1C1E" />

		<!-- 搜索 -->
		<view class="home__search" @tap="goSearch">
			<RyIcon name="search" :size="32" color="#636366" />
			<text class="home__search-ph">搜索小区 / 商圈 / 地铁</text>
		</view>

		<scroll-view scroll-y class="home__scroll">
			<!-- banner -->
			<swiper class="home__banner" circular autoplay :interval="3500" indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="b in banners" :key="b.id" @tap="onBanner(b)">
					<image :src="b.image_url" mode="aspectFill" class="home__banner-img" />
				</swiper-item>
			</swiper>

			<!-- 四业务线入口 -->
			<view class="home__lines">
				<view v-for="b in lines" :key="b.line" class="home__line" hover-class="home__line--hover" @tap="goLine(b.line)">
					<view class="home__line-icon"><RyIcon :name="b.icon" :size="52" color="#E8713A" /></view>
					<text class="home__line-name">{{ b.name }}</text>
					<text class="home__line-desc">{{ b.desc }}</text>
				</view>
			</view>

			<!-- 民宿精选 -->
			<view class="home__sec">
				<view class="home__sec-head">
					<text class="home__sec-title">民宿精选</text>
					<text class="home__sec-more" @tap="goLine('minsu')">全部 ›</text>
				</view>
				<RyListSkeleton v-if="loading" :rows="2" />
				<view v-else class="home__minsu">
					<view v-for="it in minsu" :key="it.id" class="home__mcard" @tap="goDetail('minsu', it.id)">
						<image :src="it.cover" mode="aspectFill" class="home__mcard-img" />
						<text class="home__mcard-title">{{ it.title }}</text>
						<text class="home__mcard-price">¥{{ it.day_price }}<text class="home__unit">/晚</text></text>
					</view>
				</view>
			</view>

			<!-- 酒店推荐 -->
			<view class="home__sec home__sec--last">
				<view class="home__sec-head">
					<text class="home__sec-title">酒店推荐</text>
					<text class="home__sec-more" @tap="goLine('hotel')">全部 ›</text>
				</view>
				<RyListSkeleton v-if="loading" :rows="2" />
				<view v-else v-for="h in hotel" :key="h.id" class="home__hotel" hover-class="home__hotel--hover" @tap="goDetail('hotel', h.id)">
					<image :src="h.cover" mode="aspectFill" class="home__hotel-img" />
					<view class="home__hotel-body">
						<text class="home__hotel-title">{{ h.title }}</text>
						<text class="home__hotel-sub">{{ h.district }} · {{ h.room_type_count }} 个房型</text>
						<text class="home__hotel-price">¥{{ h.from_price }} <text class="home__unit">起/晚</text></text>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { roomApi } from '@/shared/api/room.api'
import { listingApi } from '@/shared/api/listing.api'
import { BIZ_LINES, listPath, detailPath, type BizLine, type MinsuListItem, type HotelListItem } from '@/shared/types/listing'
import type { Banner } from '@/shared/types/room'

const lines = BIZ_LINES
const banners = ref<Banner[]>([])
const minsu = ref<MinsuListItem[]>([])
const hotel = ref<HotelListItem[]>([])
const loading = ref(false)

async function load() {
	loading.value = true
	try {
		const [b, ms, ht] = await Promise.all([roomApi.banner(), listingApi.minsuList(), listingApi.hotelList()])
		banners.value = b
		minsu.value = ms.slice(0, 4)
		hotel.value = ht.slice(0, 2)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onShow(() => {
	if (minsu.value.length === 0) load()
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goSearch() {
	uni.navigateTo({ url: listPath('minsu') })
}
function goLine(line: BizLine) {
	uni.navigateTo({ url: listPath(line) })
}
function goDetail(line: BizLine, id: number) {
	uni.navigateTo({ url: detailPath(line, id) })
}
function onBanner(b: Banner) {
	if (!b.link) return
	if (b.link.startsWith('page:')) uni.navigateTo({ url: b.link.slice(5) })
	else if (b.link.startsWith('minsu:')) goDetail('minsu', Number(b.link.slice(6)))
	else if (b.link.startsWith('hotel:')) goDetail('hotel', Number(b.link.slice(6)))
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.home { display: flex; flex-direction: column; height: 100vh; }
.home__search {
	display: flex;
	align-items: center;
	margin: $ry-space-sm $ry-space-md;
	height: 72rpx;
	background: $ry-bg-elevated;
	border-radius: 999rpx;
	padding: 0 $ry-space-md;
}
.home__search-ph { color: $ry-text-placeholder; font-size: $ry-font-base; margin-left: $ry-space-xs; }
.home__scroll { flex: 1; padding: 0 $ry-space-md; box-sizing: border-box; }
.home__banner { width: 100%; height: 300rpx; border-radius: $ry-radius-lg; overflow: hidden; }
.home__banner-img { width: 100%; height: 100%; }

/* 四业务线入口 2×2 */
.home__lines {
	display: flex;
	flex-wrap: wrap;
	gap: $ry-space-sm;
	margin-top: $ry-space-md;
}
.home__line {
	width: calc(50% - #{$ry-space-sm} / 2);
	box-sizing: border-box;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-md;
	&--hover { background: $ry-bg-hover; }
}
.home__line-icon {
	width: 96rpx;
	height: 96rpx;
	border-radius: $ry-radius-md;
	background: rgba(232, 113, 58, 0.12);
	display: flex;
	align-items: center;
	justify-content: center;
}
.home__line-name { display: block; font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-top: $ry-space-sm; }
.home__line-desc { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 4rpx; }

.home__sec { margin-top: $ry-space-lg; }
.home__sec--last { padding-bottom: $ry-space-lg; }
.home__sec-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: $ry-space-sm; }
.home__sec-title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.home__sec-more { font-size: $ry-font-sm; color: $ry-text-secondary; }

/* 民宿横向卡 2 列 */
.home__minsu { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.home__mcard { width: calc(50% - #{$ry-space-sm} / 2); }
.home__mcard-img { width: 100%; height: 220rpx; border-radius: $ry-radius-md; }
.home__mcard-title { display: block; font-size: $ry-font-base; color: $ry-text-primary; margin-top: 8rpx; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.home__mcard-price { display: block; color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }

/* 酒店横条 */
.home__hotel { display: flex; background: $ry-bg-elevated; border-radius: $ry-radius-md; overflow: hidden; margin-bottom: $ry-space-sm; &--hover { opacity: 0.85; } }
.home__hotel-img { width: 220rpx; height: 160rpx; flex-shrink: 0; }
.home__hotel-body { flex: 1; padding: $ry-space-sm $ry-space-md; }
.home__hotel-title { display: block; font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.home__hotel-sub { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; margin: 6rpx 0; }
.home__hotel-price { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.home__unit { font-size: $ry-font-sm; font-weight: 400; }
</style>
