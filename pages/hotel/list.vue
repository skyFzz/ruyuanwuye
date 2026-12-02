<template>
	<view class="hl ry-page">
		<RyNavBar title="酒店" bg="#1C1C1E" />
		<view class="hl__search">
			<RyIcon name="search" :size="30" color="#636366" />
			<input v-model="kw" class="hl__search-input" placeholder="城市 / 酒店名" placeholder-class="hl__ph" confirm-type="search" @confirm="load" />
		</view>
		<!-- 住期：带上后后端剔掉这几晚 0 空房的物业，并回填余房数与该住期报价 -->
		<RyStayBar v-model:check-in="checkIn" v-model:check-out="checkOut" @change="load" />

		<scroll-view scroll-y class="hl__scroll">
			<RyListSkeleton v-if="loading" :rows="3" />
			<RyEmpty v-else-if="items.length === 0" :text="nights > 0 ? '所选日期暂无可订酒店' : '暂无酒店'" />
			<!-- booking 式：横向物业卡（整栋，从¥起，房型数）-->
			<view v-for="it in items" :key="it.id" class="hl__card" hover-class="hl__card--hover" @tap="go(it.id)">
				<image :src="it.cover" mode="aspectFill" class="hl__cover" />
				<view class="hl__body">
					<view class="hl__row1">
						<text class="hl__title">{{ it.title }}</text>
						<text v-if="it.star" class="hl__star">{{ '★'.repeat(it.star) }}</text>
					</view>
					<text class="hl__meta">{{ it.district }}{{ it.subdistrict ? ' · ' + it.subdistrict : '' }}</text>
					<view class="hl__row2">
						<text v-if="it.rating" class="hl__rating">{{ it.rating }} 分 · {{ it.review_num }} 评价</text>
						<text class="hl__types">{{ it.room_type_count }} 个房型{{ it.free_rooms != null ? ' · 余' + it.free_rooms + '间' : '' }}</text>
					</view>
					<view class="hl__row3">
						<!-- 选了住期就挂这段日期最便宜的可订总价（后端报的），否则挂起价；未定价显示面议 -->
						<text v-if="it.stay_total != null && it.stay_total > 0" class="hl__from">¥{{ it.stay_total }} <text class="hl__unit">/{{ it.stay_nights || nights }}晚起</text></text>
						<text v-else-if="it.from_price > 0" class="hl__from">¥{{ it.from_price }} <text class="hl__unit">起/晚</text></text>
						<text v-else class="hl__ask">价格面议</text>
						<text class="hl__cta">订房</text>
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
import type { HotelListItem } from '@/shared/types/stay'

const items = ref<HotelListItem[]>([])
const loading = ref(false)
const kw = ref('')
const checkIn = ref('')
const checkOut = ref('')
const nights = computed(() => (checkIn.value && checkOut.value ? daysBetween(checkIn.value, checkOut.value) : 0))

async function load() {
	loading.value = true
	try {
		items.value = await stayApi.hotelList({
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
	checkIn.value = q?.check_in || ''
	checkOut.value = q?.check_out || ''
	load()
})
function go(id: number) {
	const q = nights.value > 0 ? `&check_in=${checkIn.value}&check_out=${checkOut.value}` : ''
	uni.navigateTo({ url: detailPath('hotel', id) + q })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.hl { display: flex; flex-direction: column; height: 100vh; }
.hl__search { display: flex; align-items: center; margin: $ry-space-sm $ry-space-md; height: 72rpx; background: $ry-bg-elevated; border-radius: 999rpx; padding: 0 $ry-space-md; }
.hl__search-input { flex: 1; margin-left: $ry-space-xs; color: $ry-text-primary; font-size: $ry-font-base; }
.hl__ph { color: $ry-text-placeholder; }
.hl__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.hl__card { display: flex; background: $ry-bg-elevated; border-radius: $ry-radius-lg; overflow: hidden; margin-bottom: $ry-space-sm; &--hover { opacity: 0.9; } }
.hl__cover { width: 240rpx; height: 200rpx; flex-shrink: 0; }
.hl__body { flex: 1; padding: $ry-space-sm $ry-space-md; display: flex; flex-direction: column; }
.hl__row1 { display: flex; justify-content: space-between; align-items: baseline; }
.hl__title { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; flex: 1; }
.hl__star { color: $ry-color-warning; font-size: $ry-font-sm; }
.hl__meta { font-size: $ry-font-sm; color: $ry-text-secondary; margin: 4rpx 0; }
.hl__row2 { display: flex; justify-content: space-between; }
.hl__rating { font-size: $ry-font-sm; color: $ry-color-warning; }
.hl__types { font-size: $ry-font-sm; color: $ry-text-secondary; }
.hl__row3 { display: flex; justify-content: space-between; align-items: center; margin-top: auto; }
.hl__from { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; }
.hl__unit { font-size: $ry-font-sm; font-weight: 400; color: $ry-text-secondary; }
.hl__ask { color: $ry-text-secondary; font-size: $ry-font-base; font-weight: 600; }
.hl__cta { background: $ry-color-primary; color: #fff; font-size: $ry-font-sm; padding: 8rpx 28rpx; border-radius: 999rpx; }
</style>
