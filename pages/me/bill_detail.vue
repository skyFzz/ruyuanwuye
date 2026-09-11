<template>
	<view class="bd ry-page">
		<block v-if="bill">
			<view class="bd__head">
				<RyStatusTag :label="meta(bill.status).label" :type="meta(bill.status).type" />
				<text class="bd__amount">¥{{ money(bill.payable_amount) }}</text>
				<text class="bd__desc">{{ bill.desc }}</text>
			</view>

			<view class="bd__group">
				<view class="bd__item"><text class="bd__k">账单编号</text><text class="bd__v">#{{ bill.id }}</text></view>
				<view v-if="bill.room_title" class="bd__item"><text class="bd__k">房源</text><text class="bd__v">{{ bill.room_title }}</text></view>
				<view v-if="bill.start_date" class="bd__item"><text class="bd__k">入住</text><text class="bd__v">{{ bill.start_date }}</text></view>
				<view v-if="bill.end_date" class="bd__item"><text class="bd__k">退房</text><text class="bd__v">{{ bill.end_date }}</text></view>
				<view v-if="bill.due_date" class="bd__item"><text class="bd__k">应付日</text><text class="bd__v">{{ bill.due_date }}</text></view>
				<view v-if="bill.created_at" class="bd__item"><text class="bd__k">创建时间</text><text class="bd__v">{{ bill.created_at }}</text></view>
			</view>

			<!-- 多间明细 -->
			<block v-if="bill.lines && bill.lines.length">
				<RySectionTitle title="房间明细" />
				<view class="bd__group">
					<view v-for="(l, i) in bill.lines" :key="i" class="bd__item">
						<text class="bd__k">{{ l.title }}</text>
						<text class="bd__v">¥{{ money(l.amount) }}</text>
					</view>
				</view>
			</block>

			<view v-if="bill.status === 'pending'" class="bd__bar ry-safe-bottom">
				<button class="bd__pay" @tap="goPay">去支付 ¥{{ money(bill.payable_amount) }}</button>
			</view>
		</block>
		<RyEmpty v-else text="加载中…" icon="clock" />
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { billApi } from '@/shared/api/bill.api'
import { billStatusMeta, formatMoney } from '@/shared/utils/format'
import type { BillDetail } from '@/shared/types/bill'

const bill = ref<BillDetail | null>(null)
const billId = ref(0)
const meta = billStatusMeta
const money = formatMoney

onLoad(async (opts) => {
	billId.value = Number(opts?.id || 0)
	try {
		bill.value = await billApi.detail(billId.value)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

function goPay() {
	uni.navigateTo({ url: `/pages/pay/index?bill_id=${billId.value}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.bd { padding: $ry-space-md; padding-bottom: 160rpx; }
.bd__head {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-bottom: $ry-space-md;
}
.bd__amount { color: $ry-color-primary; font-size: 64rpx; font-weight: 700; margin: $ry-space-xs 0; }
.bd__desc { color: $ry-text-secondary; font-size: $ry-font-base; }
.bd__group {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	margin-bottom: $ry-space-md;
}
.bd__item {
	display: flex;
	justify-content: space-between;
	padding: $ry-space-md 0;
	border-bottom: 2rpx solid $ry-border-color;
	&:last-child { border-bottom: none; }
}
.bd__k { color: $ry-text-secondary; font-size: $ry-font-base; }
.bd__v { color: $ry-text-primary; font-size: $ry-font-base; }
.bd__bar {
	position: fixed;
	left: 0; right: 0; bottom: 0;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.bd__pay {
	background: $ry-color-primary;
	color: #fff;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
}
</style>
