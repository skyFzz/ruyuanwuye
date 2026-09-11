<template>
	<view class="cp ry-page">
		<view class="cp__tabs">
			<text v-for="t in tabs" :key="t.v" :class="filterClass(t.v)" @tap="filter = t.v">{{ t.l }}</text>
		</view>

		<scroll-view scroll-y class="cp__scroll">
			<RyEmpty v-if="!loading && shown.length === 0" text="暂无优惠券" />
			<view v-for="c in shown" :key="c.id" class="cp__item" :class="{ 'cp__item--dim': c.status === 'expired' || c.status === 'used' }">
				<view class="cp__left">
					<text class="cp__amount">¥{{ money(c.amount) }}</text>
					<text v-if="c.threshold" class="cp__threshold">满{{ money(c.threshold) }}可用</text>
				</view>
				<view class="cp__mid">
					<text class="cp__name">{{ c.name }}</text>
					<text class="cp__exp">{{ c.use_end_time ? '有效期至 ' + c.use_end_time : '长期有效' }}</text>
				</view>
				<view class="cp__right">
					<button v-if="c.status === 'claimable'" class="cp__claim" @tap="claim(c.id)">领取</button>
					<text v-else-if="c.status === 'available'" class="cp__status cp__status--ok">可用</text>
					<text v-else class="cp__status">{{ c.status === 'used' ? '已用' : '过期' }}</text>
				</view>
			</view>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { couponApi } from '@/shared/api/customer.api'
import { formatMoney } from '@/shared/utils/format'
import type { Coupon, CouponStatus } from '@/shared/types/customer'

const list = ref<Coupon[]>([])
const loading = ref(false)
const filter = ref<'all' | CouponStatus>('all')
const money = formatMoney

const tabs: { l: string; v: 'all' | CouponStatus }[] = [
	{ l: '全部', v: 'all' }, { l: '可用', v: 'available' }, { l: '可领', v: 'claimable' }, { l: '已失效', v: 'expired' },
]

const shown = computed(() => {
	if (filter.value === 'all') return list.value
	if (filter.value === 'expired') return list.value.filter((c) => c.status === 'expired' || c.status === 'used')
	return list.value.filter((c) => c.status === filter.value)
})

function filterClass(v: string) {
	return filter.value === v ? 'cp__tab cp__tab--on' : 'cp__tab'
}

async function load() {
	loading.value = true
	try {
		list.value = await couponApi.list()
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

async function claim(id: number) {
	try {
		await couponApi.claim(id)
		uni.showToast({ title: '领取成功', icon: 'none' })
		load()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '领取失败', icon: 'none' })
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.cp { height: 100vh; display: flex; flex-direction: column; }
.cp__tabs { display: flex; padding: $ry-space-sm $ry-space-md; gap: $ry-space-md; }
.cp__tab { color: $ry-text-secondary; font-size: $ry-font-base; padding-bottom: 6rpx; }
.cp__tab--on { color: $ry-color-primary; border-bottom: 4rpx solid $ry-color-primary; }
.cp__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-md; box-sizing: border-box; }
.cp__item {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
	&--dim { opacity: 0.45; }
}
.cp__left {
	width: 180rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	border-right: 2rpx dashed $ry-border-color;
}
.cp__amount { color: $ry-color-primary; font-size: 48rpx; font-weight: 700; }
.cp__threshold { color: $ry-text-secondary; font-size: 20rpx; }
.cp__mid { flex: 1; padding: 0 $ry-space-md; }
.cp__name { font-size: $ry-font-base; font-weight: 600; display: block; }
.cp__exp { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.cp__claim {
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-sm;
	height: 56rpx;
	line-height: 56rpx;
	padding: 0 $ry-space-md;
	border-radius: 999rpx;
	margin: 0;
	&::after { border: none; }
}
.cp__status { color: $ry-text-secondary; font-size: $ry-font-sm; }
.cp__status--ok { color: $ry-color-success; }
</style>
