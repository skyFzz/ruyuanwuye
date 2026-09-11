<template>
	<view class="ry-sec">
		<view class="ry-sec__bar" />
		<text class="ry-sec__title">{{ title }}</text>
		<view class="ry-sec__extra"><slot name="extra" /></view>
	</view>
</template>

<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-sec {
	display: flex;
	align-items: center;
	margin: $ry-space-md 0 $ry-space-sm;
}
.ry-sec__bar {
	width: 8rpx;
	height: 32rpx;
	background: $ry-color-primary;
	border-radius: $ry-radius-sm;
	margin-right: $ry-space-sm;
}
.ry-sec__title {
	font-size: $ry-font-lg;
	font-weight: 600;
	color: $ry-text-primary;
	flex: 1;
}
.ry-sec__extra { color: $ry-text-secondary; font-size: $ry-font-sm; }
</style>
