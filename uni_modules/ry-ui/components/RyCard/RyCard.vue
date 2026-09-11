<template>
	<view class="ry-card" :hover-class="clickable ? 'ry-card--hover' : ''" @tap="onTap">
		<slot />
	</view>
</template>

<script setup lang="ts">
const props = defineProps<{ clickable?: boolean }>()
const emit = defineEmits<{ (e: 'tap'): void }>()
function onTap() {
	if (props.clickable) emit('tap')
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-card {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
	&--hover { background: $ry-bg-hover; }
}
</style>
