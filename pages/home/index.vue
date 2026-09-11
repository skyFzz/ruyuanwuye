<template>
	<view class="home ry-page">
		<RyNavBar title="如元" :show-back="false" bg="#1C1C1E" />

		<!-- 搜索 -->
		<view class="home__search" @tap="goSearch">
			<RyIcon name="search" :size="32" color="#636366" />
			<text class="home__search-ph">搜索小区 / 商圈 / 地铁</text>
		</view>
		<!-- 住期：选了就带进列表/详情，卡片上的价也换成这段日期的真实报价 -->
		<RyStayBar v-model:check-in="checkIn" v-model:check-out="checkOut" @change="load" />

		<scroll-view scroll-y class="home__scroll">
			<!-- 首图轮播 = 真实在售房源的封面。原来这里是 mock banner（picsum.photos 随机图）：
				 既过不了小程序的 request 域名白名单，也是明摆着的占位图。 -->
			<swiper v-if="heroes.length" class="home__banner" circular autoplay :interval="3500" indicator-dots indicator-active-color="#E8713A">
				<swiper-item v-for="h in heroes" :key="h.line + h.id" @tap="goDetail(h.line, h.id)">
					<image :src="h.cover" mode="aspectFill" class="home__banner-img" />
					<view class="home__banner-cap"><text class="home__banner-txt">{{ h.title }}</text></view>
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
						<!-- 选了住期挂后端报价；未定价挂「面议」，不挂 ¥0 -->
						<text v-if="it.stay_total != null && it.stay_total > 0" class="home__mcard-price">¥{{ it.stay_total }}<text class="home__unit">/{{ it.stay_nights || nights }}晚</text></text>
						<text v-else-if="it.day_price > 0" class="home__mcard-price">¥{{ it.day_price }}<text class="home__unit">/晚</text></text>
						<text v-else class="home__mcard-ask">价格面议</text>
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
						<text class="home__hotel-sub">{{ h.district }} · {{ h.room_type_count }} 个房型{{ h.free_rooms != null ? ' · 余' + h.free_rooms + '间' : '' }}</text>
						<text v-if="h.stay_total != null && h.stay_total > 0" class="home__hotel-price">¥{{ h.stay_total }} <text class="home__unit">/{{ h.stay_nights || nights }}晚起</text></text>
						<text v-else-if="h.from_price > 0" class="home__hotel-price">¥{{ h.from_price }} <text class="home__unit">起/晚</text></text>
						<text v-else class="home__mcard-ask">价格面议</text>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { listingApi } from '@/shared/api/listing.api'
import { daysBetween } from '@/shared/utils/date'
import { BIZ_LINES, listPath, detailPath, type BizLine, type MinsuListItem, type HotelListItem } from '@/shared/types/listing'

const lines = BIZ_LINES
const minsu = ref<MinsuListItem[]>([])
const hotel = ref<HotelListItem[]>([])
const loading = ref(false)
const checkIn = ref('')
const checkOut = ref('')
const nights = computed(() => (checkIn.value && checkOut.value ? daysBetween(checkIn.value, checkOut.value) : 0))

// 首图 = 真实房源封面（有图的才上），民宿在前、酒店补位，最多 5 张。
const heroes = computed(() =>
	[
		...minsu.value.map((it) => ({ line: 'minsu' as BizLine, id: it.id, cover: it.cover, title: it.title })),
		...hotel.value.map((it) => ({ line: 'hotel' as BizLine, id: it.id, cover: it.cover, title: it.title })),
	]
		.filter((h) => !!h.cover)
		.slice(0, 5),
)

async function load() {
	loading.value = true
	try {
		const stay = nights.value > 0 ? { check_in: checkIn.value, check_out: checkOut.value } : {}
		const [ms, ht] = await Promise.all([listingApi.minsuList(stay), listingApi.hotelList(stay)])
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

// 住期跟着跳转带走，客人不必在下一页重选。
const stayQuery = computed(() => (nights.value > 0 ? `check_in=${checkIn.value}&check_out=${checkOut.value}` : ''))
function goSearch() {
	goLine('minsu')
}
function goLine(line: BizLine) {
	const q = stayQuery.value ? `?${stayQuery.value}` : ''
	uni.navigateTo({ url: listPath(line) + q })
}
function goDetail(line: BizLine, id: number) {
	const q = stayQuery.value ? `&${stayQuery.value}` : ''
	uni.navigateTo({ url: detailPath(line, id) + q })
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
.home__banner-cap {
	position: absolute;
	left: 0; right: 0; bottom: 0;
	background: linear-gradient(transparent, rgba(0,0,0,0.65));
	padding: $ry-space-sm $ry-space-md;
}
.home__banner-txt { color: #fff; font-size: $ry-font-base; font-weight: 600; }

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
.home__mcard-ask { display: block; color: $ry-text-secondary; font-size: $ry-font-base; font-weight: 600; }

/* 酒店横条 */
.home__hotel { display: flex; background: $ry-bg-elevated; border-radius: $ry-radius-md; overflow: hidden; margin-bottom: $ry-space-sm; &--hover { opacity: 0.85; } }
.home__hotel-img { width: 220rpx; height: 160rpx; flex-shrink: 0; }
.home__hotel-body { flex: 1; padding: $ry-space-sm $ry-space-md; }
.home__hotel-title { display: block; font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.home__hotel-sub { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; margin: 6rpx 0; }
.home__hotel-price { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.home__unit { font-size: $ry-font-sm; font-weight: 400; }
</style>
