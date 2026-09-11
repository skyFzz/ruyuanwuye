<template>
	<view class="rp ry-page">
		<view class="rp__card">
			<text class="rp__label">红包余额（元）</text>
			<text class="rp__balance">¥{{ money(info?.balance) }}</text>
			<text v-if="info && !info.withdrawable" class="rp__note">当前红包暂不支持提现，可用于抵扣订单</text>
		</view>

		<RySectionTitle title="红包记录" />
		<RyEmpty v-if="!loading && !info?.records.length" text="暂无红包记录" />
		<view v-for="r in info?.records" :key="r.id" class="rp__rec">
			<view>
				<text class="rp__rec-reason">{{ r.reason }}</text>
				<text class="rp__rec-time">{{ r.created_at }}</text>
			</view>
			<text class="rp__rec-amount">+¥{{ money(r.change) }}</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { couponApi } from '@/shared/api/customer.api'
import { formatMoney } from '@/shared/utils/format'
import type { RedpacketInfo } from '@/shared/types/customer'

const info = ref<RedpacketInfo | null>(null)
const loading = ref(false)
const money = formatMoney

async function load() {
	loading.value = true
	try {
		info.value = await couponApi.redpacket()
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
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rp { padding: $ry-space-md; }
.rp__card {
	background: linear-gradient(135deg, #FF453A, #C8302A);
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
}
.rp__label { color: rgba(255, 255, 255, 0.8); font-size: $ry-font-sm; }
.rp__balance { color: #fff; font-size: 80rpx; font-weight: 700; }
.rp__note { color: rgba(255, 255, 255, 0.85); font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.rp__rec {
	display: flex;
	justify-content: space-between;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
}
.rp__rec-reason { font-size: $ry-font-base; display: block; }
.rp__rec-time { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.rp__rec-amount { color: $ry-color-error; font-size: $ry-font-lg; font-weight: 700; }
</style>
