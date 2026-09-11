<template>
	<view class="ml ry-page">
		<RyNavBar title="民宿" bg="#1C1C1E" />
		<view class="ml__search">
			<RyIcon name="search" :size="30" color="#636366" />
			<input v-model="kw" class="ml__search-input" placeholder="目的地 / 房源名" placeholder-class="ml__ph" confirm-type="search" @confirm="load" />
		</view>

		<scroll-view scroll-y class="ml__scroll">
			<RyListSkeleton v-if="loading" :rows="3" />
			<RyEmpty v-else-if="items.length === 0" text="暂无民宿" />
			<!-- airbnb 式：大图 + 评分 + 价格 -->
			<view v-for="it in items" :key="it.id" class="ml__card" @tap="go(it.id)">
				<image :src="it.cover" mode="aspectFill" class="ml__cover" />
				<view class="ml__body">
					<view class="ml__row1">
						<text class="ml__title">{{ it.title }}</text>
						<text v-if="it.rating" class="ml__rating">★ {{ it.rating }}</text>
					</view>
					<text class="ml__meta">{{ it.district }}{{ it.subdistrict ? ' · ' + it.subdistrict : '' }}{{ it.bedrooms ? ' · ' + it.bedrooms + '室' : '' }}{{ it.capacity ? ' · 可住' + it.capacity + '人' : '' }}</text>
					<view class="ml__tags">
						<text v-for="t in it.tags" :key="t" class="ml__tag">{{ t }}</text>
						<text v-if="it.instant_book" class="ml__tag ml__tag--hot">可立即预订</text>
					</view>
					<view class="ml__prices">
						<text class="ml__price">¥{{ it.day_price }}<text class="ml__unit">/晚</text></text>
						<text v-if="it.short_rent_price" class="ml__price2">短租 ¥{{ it.short_rent_price }}<text class="ml__unit">/月</text></text>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listingApi } from '@/shared/api/listing.api'
import { detailPath, type MinsuListItem } from '@/shared/types/listing'

const items = ref<MinsuListItem[]>([])
const loading = ref(false)
const kw = ref('')

async function load() {
	loading.value = true
	try {
		items.value = await listingApi.minsuList({ keyword: kw.value })
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}
onLoad(() => load())
function go(id: number) {
	uni.navigateTo({ url: detailPath('minsu', id) })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ml { display: flex; flex-direction: column; height: 100vh; }
.ml__search { display: flex; align-items: center; margin: $ry-space-sm $ry-space-md; height: 72rpx; background: $ry-bg-elevated; border-radius: 999rpx; padding: 0 $ry-space-md; }
.ml__search-input { flex: 1; margin-left: $ry-space-xs; color: $ry-text-primary; font-size: $ry-font-base; }
.ml__ph { color: $ry-text-placeholder; }
.ml__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.ml__card { margin-bottom: $ry-space-lg; }
.ml__cover { width: 100%; height: 440rpx; border-radius: $ry-radius-lg; }
.ml__body { padding-top: $ry-space-sm; }
.ml__row1 { display: flex; justify-content: space-between; align-items: baseline; }
.ml__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; flex: 1; }
.ml__rating { color: $ry-color-warning; font-size: $ry-font-base; margin-left: $ry-space-sm; }
.ml__meta { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: 6rpx 0; }
.ml__tags { display: flex; flex-wrap: wrap; gap: $ry-space-xs; margin-bottom: 8rpx; }
.ml__tag { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 2rpx 14rpx; border-radius: $ry-radius-sm; }
.ml__tag--hot { color: $ry-color-primary; background: rgba(232,113,58,0.16); }
.ml__prices { display: flex; align-items: baseline; gap: $ry-space-sm; flex-wrap: wrap; }
.ml__price { color: $ry-color-primary; font-size: $ry-font-xl; font-weight: 700; }
.ml__price2 { color: $ry-text-secondary; font-size: $ry-font-base; font-weight: 600; }
.ml__unit { font-size: $ry-font-sm; font-weight: 400; color: $ry-text-secondary; }
</style>
