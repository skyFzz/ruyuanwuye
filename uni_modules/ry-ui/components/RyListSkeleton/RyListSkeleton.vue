<template>
	<view class="ry-sk">
		<view v-for="n in rows" :key="n" class="ry-sk__card">
			<view class="ry-sk__img" />
			<view class="ry-sk__lines">
				<view class="ry-sk__line ry-sk__line--lg" />
				<view class="ry-sk__line ry-sk__line--md" />
				<view class="ry-sk__line ry-sk__line--sm" />
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ rows?: number }>(), { rows: 3 })
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-sk__card {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	overflow: hidden;
	margin-bottom: $ry-space-md;
}
.ry-sk__img { width: 100%; height: 320rpx; background: $ry-bg-hover; }
.ry-sk__lines { padding: $ry-space-md; }
.ry-sk__line {
	height: 28rpx;
	background: $ry-bg-hover;
	border-radius: $ry-radius-sm;
	margin-bottom: $ry-space-sm;
	animation: ry-sk-pulse 1.2s ease-in-out infinite;
}
.ry-sk__line--lg { width: 70%; }
.ry-sk__line--md { width: 50%; }
.ry-sk__line--sm { width: 35%; }
@keyframes ry-sk-pulse {
	0%, 100% { opacity: 1; }
	50% { opacity: 0.4; }
}
</style>
