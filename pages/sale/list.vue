<template>
	<view class="sl ry-page">
		<RyNavBar title="出售" bg="#1C1C1E" />
		<view class="sl__search">
			<RyIcon name="search" :size="30" color="#636366" />
			<input v-model="kw" class="sl__search-input" placeholder="小区 / 商圈 / 地铁" placeholder-class="sl__ph" confirm-type="search" @confirm="load" />
		</view>

		<scroll-view scroll-y class="sl__scroll">
			<RyListSkeleton v-if="loading" :rows="3" />
			<RyEmpty v-else-if="items.length === 0" text="暂无在售房源" />
			<!-- zillow 式：大图卡，总价领衔 -->
			<view v-for="it in items" :key="it.id" class="sl__card" hover-class="sl__card--hover" @tap="go(it.id)">
				<image :src="it.cover" mode="aspectFill" class="sl__cover" />
				<view class="sl__body">
					<view class="sl__price-row">
						<text class="sl__price">{{ wan(it.total_price) }}<text class="sl__unit">万</text></text>
						<text v-if="it.unit_price" class="sl__uprice">{{ it.unit_price }} 元/㎡</text>
					</view>
					<text v-if="specLine(it)" class="sl__spec">{{ specLine(it) }}</text>
					<text class="sl__title">{{ it.title }}</text>
					<text v-if="locLine(it)" class="sl__loc">{{ locLine(it) }}</text>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { estateApi } from '@/shared/api/estate.api'
import { detailPath } from '@/shared/types/listing'
import type { SaleListItem } from '@/shared/types/estate'

const items = ref<SaleListItem[]>([])
const loading = ref(false)
const kw = ref('')

// 元 → 万元（保留 1 位，去尾零）
function wan(yuan: number): string {
	const v = yuan / 10000
	return (Math.round(v * 10) / 10).toString()
}

// 后端浏览卡字段精简（无户型/面积/朝向/地铁/年份）→ 仅拼有值片段，缺省整行不显示。
function specLine(it: SaleListItem): string {
	return [it.layout, it.area ? it.area + '㎡' : '', it.floor].filter(Boolean).join(' · ')
}
function locLine(it: SaleListItem): string {
	const geo = [it.district, it.subdistrict].filter(Boolean).join(' · ')
	const metro = it.metro ? `${it.metro}${it.metro_minutes ? ' ' + it.metro_minutes + '分钟' : ''}` : ''
	const year = it.year_built ? it.year_built + '年建' : ''
	return [geo, metro, year].filter(Boolean).join(' · ')
}

async function load() {
	loading.value = true
	try {
		items.value = await estateApi.saleList({ keyword: kw.value })
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}
onLoad(() => load())
function go(id: number) {
	uni.navigateTo({ url: detailPath('sale', id) })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.sl { display: flex; flex-direction: column; height: 100vh; }
.sl__search { display: flex; align-items: center; margin: $ry-space-sm $ry-space-md; height: 72rpx; background: $ry-bg-elevated; border-radius: 999rpx; padding: 0 $ry-space-md; }
.sl__search-input { flex: 1; margin-left: $ry-space-xs; color: $ry-text-primary; font-size: $ry-font-base; }
.sl__ph { color: $ry-text-placeholder; }
.sl__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.sl__card { background: $ry-bg-elevated; border-radius: $ry-radius-lg; overflow: hidden; margin-bottom: $ry-space-md; &--hover { opacity: 0.9; } }
.sl__cover { width: 100%; height: 380rpx; }
.sl__body { padding: $ry-space-sm $ry-space-md $ry-space-md; }
.sl__price-row { display: flex; align-items: baseline; gap: $ry-space-sm; }
.sl__price { color: $ry-color-primary; font-size: 44rpx; font-weight: 800; }
.sl__unit { font-size: $ry-font-base; font-weight: 600; }
.sl__uprice { font-size: $ry-font-sm; color: $ry-text-secondary; }
.sl__spec { display: block; font-size: $ry-font-base; color: $ry-text-primary; margin: 6rpx 0; }
.sl__title { display: block; font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.sl__loc { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 4rpx; }
</style>
