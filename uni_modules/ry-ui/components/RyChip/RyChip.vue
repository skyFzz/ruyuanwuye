<template>
	<view class="ry-chip" :class="{ 'ry-chip--on': active }" hover-class="ry-chip--hover" @tap="$emit('tap')">
		<RyIcon v-if="icon" :name="icon" :size="32" :color="active ? '#E8713A' : '#AEAEB2'" class="ry-chip__icon" />
		<text class="ry-chip__label">{{ label }}</text>
	</view>
</template>

<script setup lang="ts">
import type { IconName } from '../RyIcon/icons'
defineProps<{ label: string; active?: boolean; icon?: IconName }>()
defineEmits<{ (e: 'tap'): void }>()
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-chip {
	display: inline-flex;
	align-items: center;
	padding: 12rpx 28rpx;
	border-radius: 999rpx;
	background: $ry-bg-hover;
	border: 2rpx solid transparent;
	&--on {
		background: rgba(232, 113, 58, 0.14);
		border-color: $ry-color-primary;
	}
	&--hover { opacity: 0.8; }
}
.ry-chip__icon { margin-right: 8rpx; }
.ry-chip__label {
	font-size: $ry-font-base;
	color: $ry-text-secondary;
}
.ry-chip--on .ry-chip__label { color: $ry-color-primary; }
</style>
