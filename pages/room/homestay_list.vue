<template>
	<view class="hl ry-page">
		<scroll-view scroll-y class="hl__scroll">
			<RyListSkeleton v-if="loading && rooms.length === 0" :rows="4" />
			<RyEmpty v-else-if="rooms.length === 0" text="暂无民宿" />
			<RyRoomCard v-for="r in rooms" :key="r.id" :room="r" @tap="goHomestay" />
		</scroll-view>

		<!-- 多间结算悬浮入口 -->
		<view v-if="cart.count > 0" class="hl__cart" @tap="goMerge">
			<text class="hl__cart-text">已选 {{ cart.count }} 间 · ¥{{ money(cart.total) }}</text>
			<text class="hl__cart-go">去结算 ›</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { roomApi } from '@/shared/api/room.api'
import { useMergeCart } from '@/shared/stores/mergeCart'
import { formatMoney } from '@/shared/utils/format'
import type { RoomListItem } from '@/shared/types/room'

const rooms = ref<RoomListItem[]>([])
const loading = ref(false)
const cart = useMergeCart()
const money = formatMoney

async function load() {
	loading.value = true
	try {
		const r = await roomApi.list({ homestay: true })
		rooms.value = r.list
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onShow(() => {
	if (rooms.value.length === 0) load()
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goHomestay(id: number) {
	uni.navigateTo({ url: `/pages/room/homestay?id=${id}` })
}
function goMerge() {
	uni.navigateTo({ url: '/pages/order/create?mode=merge' })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.hl { display: flex; flex-direction: column; height: 100vh; }
.hl__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.hl__cart {
	position: fixed;
	left: $ry-space-md;
	right: $ry-space-md;
	bottom: calc(env(safe-area-inset-bottom) + 24rpx);
	height: 96rpx;
	background: $ry-color-primary;
	border-radius: 999rpx;
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 $ry-space-lg;
	box-shadow: 0 8rpx 24rpx rgba(232, 113, 58, 0.4);
}
.hl__cart-text { color: #fff; font-size: $ry-font-base; font-weight: 600; }
.hl__cart-go { color: #fff; font-size: $ry-font-base; }
</style>
