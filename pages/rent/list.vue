<template>
	<view class="rl ry-page">
		<RyNavBar title="出租" bg="#1C1C1E" />
		<view class="rl__search">
			<RyIcon name="search" :size="30" color="#636366" />
			<input v-model="kw" class="rl__search-input" placeholder="小区 / 商圈 / 地铁" placeholder-class="rl__ph" confirm-type="search" @confirm="load" />
		</view>

		<scroll-view scroll-y class="rl__scroll">
			<RyListSkeleton v-if="loading" :rows="4" />
			<RyEmpty v-else-if="items.length === 0" text="暂无出租房源" />
			<!-- appfolio 式：信息密集的单元行 -->
			<view v-for="it in items" :key="it.id" class="rl__row" hover-class="rl__row--hover" @tap="go(it.id)">
				<image :src="it.cover" mode="aspectFill" class="rl__thumb" />
				<view class="rl__info">
					<text class="rl__title">{{ it.title }}</text>
					<text v-if="specLine(it)" class="rl__spec">{{ specLine(it) }}</text>
					<text v-if="locLine(it)" class="rl__loc">{{ locLine(it) }}</text>
					<view class="rl__foot">
						<text class="rl__price">¥{{ money(it.month_price) }}<text class="rl__unit">/月</text></text>
						<text v-if="it.pay_plan" class="rl__plan">{{ it.pay_plan }}</text>
					</view>
					<text v-if="it.available_from" class="rl__avail">可入住 {{ it.available_from }}</text>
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
import type { RentListItem } from '@/shared/types/estate'
import { formatMoney } from '@/shared/utils/format'

const items = ref<RentListItem[]>([])
const loading = ref(false)
const kw = ref('')
const money = formatMoney

// 后端浏览卡字段较精简（无户型/朝向/地铁等）→ 仅拼接有值的片段，缺省整行不显示。
function specLine(it: RentListItem): string {
	return [it.layout, it.area ? it.area + '㎡' : '', it.toward, it.floor].filter(Boolean).join(' · ')
}
function locLine(it: RentListItem): string {
	const geo = [it.district, it.subdistrict].filter(Boolean).join(' · ')
	const metro = it.metro ? `${it.metro}${it.metro_minutes ? ' ' + it.metro_minutes + '分钟' : ''}` : ''
	return [geo, metro].filter(Boolean).join(' · ')
}

async function load() {
	loading.value = true
	try {
		items.value = await estateApi.rentList({ keyword: kw.value })
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}
onLoad(() => load())
function go(id: number) {
	uni.navigateTo({ url: detailPath('rent', id) })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rl { display: flex; flex-direction: column; height: 100vh; }
.rl__search { display: flex; align-items: center; margin: $ry-space-sm $ry-space-md; height: 72rpx; background: $ry-bg-elevated; border-radius: 999rpx; padding: 0 $ry-space-md; }
.rl__search-input { flex: 1; margin-left: $ry-space-xs; color: $ry-text-primary; font-size: $ry-font-base; }
.rl__ph { color: $ry-text-placeholder; }
.rl__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.rl__row { display: flex; padding: $ry-space-sm 0; border-bottom: 2rpx solid $ry-border-color; &--hover { opacity: 0.85; } }
.rl__thumb { width: 200rpx; height: 160rpx; border-radius: $ry-radius-md; flex-shrink: 0; }
.rl__info { flex: 1; padding-left: $ry-space-md; display: flex; flex-direction: column; }
.rl__title { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rl__spec { font-size: $ry-font-sm; color: $ry-text-primary; margin: 4rpx 0; }
.rl__loc { font-size: $ry-font-sm; color: $ry-text-secondary; }
.rl__foot { display: flex; align-items: baseline; gap: $ry-space-sm; margin-top: 4rpx; }
.rl__price { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.rl__unit { font-size: $ry-font-sm; font-weight: 400; color: $ry-text-secondary; }
.rl__plan { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 2rpx 12rpx; border-radius: $ry-radius-sm; }
.rl__avail { font-size: $ry-font-sm; color: $ry-color-success; margin-top: 2rpx; }
</style>
