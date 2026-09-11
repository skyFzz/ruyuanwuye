<template>
	<view class="bills ry-page">
		<scroll-view scroll-y class="bills__scroll">
			<RyEmpty v-if="!loading && rows.length === 0" text="暂无账单" />
			<RyCard v-for="b in rows" :key="b.id" clickable @tap="goDetail(b.id)">
				<view class="bills__row1">
					<text class="bills__desc">{{ b.desc }}</text>
					<RyStatusTag :label="meta(b.status).label" :type="meta(b.status).type" />
				</view>
				<view class="bills__row2">
					<text class="bills__amount">¥{{ money(b.amount) }}</text>
					<text v-if="b.due_date" class="bills__due">应付日 {{ b.due_date }}</text>
				</view>
				<view v-if="b.status === 'pending'" class="bills__actions">
					<button class="bills__pay" @tap.stop="goPay(b.id)">去支付</button>
				</view>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { billApi } from '@/shared/api/bill.api'
import { billStatusMeta, formatMoney } from '@/shared/utils/format'
import type { BillListItem } from '@/shared/types/bill'

const rows = ref<BillListItem[]>([])
const loading = ref(false)
const meta = billStatusMeta
const money = formatMoney

async function load() {
	loading.value = true
	try {
		rows.value = await billApi.list()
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
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goDetail(id: number) {
	uni.navigateTo({ url: `/pages/me/bill_detail?id=${id}` })
}
function goPay(id: number) {
	uni.navigateTo({ url: `/pages/pay/index?bill_id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.bills { height: 100vh; }
.bills__scroll { height: 100%; padding: $ry-space-md; box-sizing: border-box; }
.bills__row1 { display: flex; justify-content: space-between; align-items: center; }
.bills__desc { font-size: $ry-font-base; font-weight: 600; }
.bills__row2 { display: flex; justify-content: space-between; align-items: baseline; margin-top: $ry-space-xs; }
.bills__amount { color: $ry-color-primary; font-size: $ry-font-xl; font-weight: 700; }
.bills__due { color: $ry-text-secondary; font-size: $ry-font-sm; }
.bills__actions { display: flex; justify-content: flex-end; margin-top: $ry-space-sm; }
.bills__pay {
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-sm;
	height: 64rpx;
	line-height: 64rpx;
	padding: 0 $ry-space-lg;
	border-radius: 999rpx;
	margin: 0;
	&::after { border: none; }
}
</style>
