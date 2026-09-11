<template>
	<view class="ry-price">
		<view v-if="pricing.month_price" class="ry-price__item ry-price__item--main">
			<text class="ry-price__num">¥{{ money(pricing.month_price) }}</text>
			<text class="ry-price__unit">/月</text>
		</view>
		<view v-if="pricing.day_price" class="ry-price__item">
			<text class="ry-price__num">¥{{ money(pricing.day_price) }}</text>
			<text class="ry-price__unit">/天</text>
		</view>
		<view v-if="pricing.short_price" class="ry-price__item">
			<text class="ry-price__num">¥{{ money(pricing.short_price) }}</text>
			<text class="ry-price__unit">/短租</text>
		</view>
		<view v-if="pricing.sale_price" class="ry-price__item ry-price__item--sale">
			<text class="ry-price__num">{{ wan(pricing.sale_price) }}</text>
			<text class="ry-price__unit">万 出售</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import type { RoomPricing } from '@/shared/types/room'
import { formatMoney, formatWan } from '@/shared/utils/format'

defineProps<{ pricing: RoomPricing }>()
const money = formatMoney
const wan = formatWan
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-price {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: $ry-space-md;
}
.ry-price__item {
	display: flex;
	align-items: baseline;
}
.ry-price__num {
	color: $ry-color-primary;
	font-size: $ry-font-lg;
	font-weight: 700;
}
.ry-price__unit {
	color: $ry-text-secondary;
	font-size: $ry-font-sm;
	margin-left: 2rpx;
}
.ry-price__item--main .ry-price__num {
	font-size: 44rpx;
}
.ry-price__item--sale .ry-price__num {
	color: $ry-color-warning;
}
</style>
