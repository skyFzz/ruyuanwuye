<template>
	<view class="ml ry-page">
		<RyNavBar title="民宿" bg="#1C1C1E" />
		<view class="ml__search">
			<RyIcon name="search" :size="30" color="#636366" />
			<input v-model="kw" class="ml__search-input" placeholder="目的地 / 房源名" placeholder-class="ml__ph" confirm-type="search" @confirm="load" />
		</view>
		<!-- 住期：带上后后端按预订引擎筛掉这几晚订不了的房，并回填该住期的真实报价 -->
		<RyStayBar v-model:check-in="checkIn" v-model:check-out="checkOut" @change="load" />

		<scroll-view scroll-y class="ml__scroll">
			<RyListSkeleton v-if="loading" :rows="3" />
			<RyEmpty v-else-if="items.length === 0" :text="nights > 0 ? '所选日期暂无可订房源' : '暂无民宿'" />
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
						<!-- 选了住期就挂**这段日期的后端报价**（与下单同源），否则挂日均起价。
							 未定价的房源显示「面议」——绝不挂 ¥0。 -->
						<template v-if="it.stay_total != null && it.stay_total > 0">
							<text class="ml__price">¥{{ it.stay_total }}<text class="ml__unit">/{{ it.stay_nights || nights }}晚</text></text>
						</template>
						<template v-else-if="it.day_price > 0">
							<text class="ml__price">¥{{ it.day_price }}<text class="ml__unit">/晚</text></text>
						</template>
						<text v-else class="ml__ask">价格面议</text>
						<text v-if="it.short_rent_price" class="ml__price2">短租 ¥{{ it.short_rent_price }}<text class="ml__unit">/月</text></text>
					</view>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { stayApi } from '@/shared/api/stay.api'
import { daysBetween } from '@/shared/utils/date'
import { detailPath } from '@/shared/types/listing'
import type { MinsuListItem } from '@/shared/types/stay'

const items = ref<MinsuListItem[]>([])
const loading = ref(false)
const kw = ref('')
const checkIn = ref('')
const checkOut = ref('')
const nights = computed(() => (checkIn.value && checkOut.value ? daysBetween(checkIn.value, checkOut.value) : 0))

async function load() {
	loading.value = true
	try {
		// 住期只在完整时才传：只有一端的话后端 filterFrom 解析不到区间，等于没筛。
		items.value = await stayApi.minsuList({
			keyword: kw.value,
			...(nights.value > 0 ? { check_in: checkIn.value, check_out: checkOut.value } : {}),
		})
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}
onLoad((q) => {
	// 首页带过来的住期（如有）沿用，避免客人在首页选完日期进列表又要重选。
	checkIn.value = q?.check_in || ''
	checkOut.value = q?.check_out || ''
	load()
})
function go(id: number) {
	// 住期一并带进详情页：详情页的日历据此预选这段日期并直接报价。
	const q = nights.value > 0 ? `&check_in=${checkIn.value}&check_out=${checkOut.value}` : ''
	uni.navigateTo({ url: detailPath('minsu', id) + q })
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
.ml__ask { color: $ry-text-secondary; font-size: $ry-font-lg; font-weight: 600; }
.ml__unit { font-size: $ry-font-sm; font-weight: 400; color: $ry-text-secondary; }
</style>
