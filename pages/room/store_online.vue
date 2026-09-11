<template>
	<view class="so ry-page">
		<view class="so__head">
			<text class="so__title">在线门店</text>
			<text class="so__sub">运营民宿 · 实时可订</text>
		</view>
		<scroll-view scroll-y class="so__scroll">
			<RyListSkeleton v-if="loading && rooms.length === 0" :rows="4" />
			<RyEmpty v-else-if="rooms.length === 0" text="暂无在线房源" />
			<RyRoomCard v-for="r in rooms" :key="r.id" :room="r" @tap="goHomestay" />
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { roomApi } from '@/shared/api/room.api'
import type { RoomListItem } from '@/shared/types/room'

const rooms = ref<RoomListItem[]>([])
const loading = ref(false)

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
function goHomestay(id: number) {
	uni.navigateTo({ url: `/pages/room/homestay?id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.so { display: flex; flex-direction: column; height: 100vh; }
.so__head { padding: $ry-space-md; }
.so__title { font-size: 40rpx; font-weight: 700; display: block; }
.so__sub { color: $ry-text-secondary; font-size: $ry-font-sm; }
.so__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
</style>
