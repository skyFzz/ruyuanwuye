<template>
	<view class="pt ry-page">
		<view class="pt__card">
			<text class="pt__label">当前积分</text>
			<text class="pt__balance">{{ info?.balance ?? 0 }}</text>
			<button class="pt__exchange" @tap="exchange">兑换优惠券</button>
		</view>

		<RySectionTitle title="积分明细" />
		<RyEmpty v-if="!loading && !info?.records.length" text="暂无积分记录" />
		<view v-for="r in info?.records" :key="r.id" class="pt__rec">
			<view class="pt__rec-main">
				<text class="pt__rec-reason">{{ r.reason }}</text>
				<text class="pt__rec-time">{{ r.created_at }}</text>
			</view>
			<text :class="['pt__rec-change', r.change > 0 ? 'pt__rec-change--up' : '']">
				{{ r.change > 0 ? '+' : '' }}{{ r.change }}
			</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { pointsApi } from '@/shared/api/customer.api'
import type { PointsInfo } from '@/shared/types/customer'

const info = ref<PointsInfo | null>(null)
const loading = ref(false)

async function load() {
	loading.value = true
	try {
		info.value = await pointsApi.get()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}
onShow(async () => {
	if (!(await ensureAuth())) return
	load()
})

function exchange() {
	uni.showToast({ title: '兑换功能即将上线', icon: 'none' })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.pt { padding: $ry-space-md; }
.pt__card {
	background: linear-gradient(135deg, #E8713A, #C85A2A);
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
}
.pt__label { color: rgba(255, 255, 255, 0.8); font-size: $ry-font-sm; }
.pt__balance { color: #fff; font-size: 88rpx; font-weight: 700; }
.pt__exchange {
	margin-top: $ry-space-sm;
	background: rgba(255, 255, 255, 0.2);
	color: #fff;
	font-size: $ry-font-base;
	border-radius: 999rpx;
	padding: 0 $ry-space-lg;
	&::after { border: none; }
}
.pt__rec {
	display: flex;
	justify-content: space-between;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
}
.pt__rec-reason { font-size: $ry-font-base; display: block; }
.pt__rec-time { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.pt__rec-change { font-size: $ry-font-lg; font-weight: 700; color: $ry-text-secondary; }
.pt__rec-change--up { color: $ry-color-success; }
</style>
