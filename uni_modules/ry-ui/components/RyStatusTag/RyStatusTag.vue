<template>
	<text class="ry-tag" :class="'ry-tag--' + type">{{ label }}</text>
</template>

<script setup lang="ts">
defineProps<{
	label: string
	type?: 'primary' | 'success' | 'danger' | 'warning' | 'default'
}>()
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-tag {
	display: inline-block;
	padding: 4rpx 16rpx;
	border-radius: $ry-radius-sm;
	font-size: $ry-font-sm;
	line-height: 1.4;
	&--primary { color: $ry-color-primary; background: rgba(232, 113, 58, 0.16); }
	&--success { color: $ry-color-success; background: rgba(52, 199, 89, 0.16); }
	&--danger  { color: $ry-color-error;   background: rgba(255, 69, 58, 0.16); }
	&--warning { color: $ry-color-warning; background: rgba(255, 159, 10, 0.16); }
	&--default { color: $ry-text-secondary; background: $ry-bg-hover; }
}
</style>
