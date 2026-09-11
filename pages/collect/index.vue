<template>
	<view class="col ry-page">
		<!-- 收藏功能后端未就绪 → 展示「即将上线」占位（收藏是 tab 页，不跳转）。
		     mock 逻辑保留于 <script>，待后端收藏端点就绪后恢复列表。 -->
		<view class="col__soon">
			<RyIcon name="star" :size="120" color="#48484A" :stroke="1.5" />
			<text class="col__soon-title">收藏即将上线</text>
			<text class="col__soon-sub">敬请期待，先去看看房源吧</text>
			<button class="col__go" @tap="goHome">去逛逛</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { useAuthStore } from '@/shared/stores/auth'
import { favoriteApi } from '@/shared/api/room.api'
import type { RoomListItem } from '@/shared/types/room'

const auth = useAuthStore()
const loggedIn = computed(() => auth.isLoggedIn)
const rooms = ref<RoomListItem[]>([])
const loading = ref(false)

async function load() {
	loading.value = true
	try {
		rooms.value = await favoriteApi.list()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

// 收藏「即将上线」：暂不加载列表（后端收藏端点未建）。load()/unfav() 等 mock 逻辑
// 保留于下方，待后端就绪后在模板恢复列表并重新调用。
onShow(() => {})

function goLogin() {
	uni.navigateTo({ url: '/pages/auth/login' })
}
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goHome() {
	uni.switchTab({ url: '/pages/home/index' })
}
function goDetail(id: number) {
	const room = rooms.value.find((x) => x.id === id)
	const url = room?.is_homestay ? `/pages/room/homestay?id=${id}` : `/pages/room/detail?id=${id}`
	uni.navigateTo({ url })
}
async function unfav(id: number) {
	try {
		await favoriteApi.remove(id)
		rooms.value = rooms.value.filter((r) => r.id !== id)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.col { height: 100vh; }
.col__scroll { height: 100%; padding: $ry-space-md; box-sizing: border-box; }
.col__soon {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	height: 100%;
	padding: 0 $ry-space-lg;
}
.col__soon-title { color: $ry-text-primary; font-size: $ry-font-lg; font-weight: 600; margin: $ry-space-md 0 $ry-space-xs; }
.col__soon-sub { color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-lg; }
.col__go {
	margin-top: $ry-space-md;
	background: $ry-color-primary;
	color: #fff;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	&::after { border: none; }
}
</style>
