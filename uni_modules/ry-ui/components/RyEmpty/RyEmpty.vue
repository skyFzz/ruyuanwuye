<template>
	<view class="ry-empty">
		<RyIcon :name="icon" :size="120" color="#48484A" :stroke="1.5" />
		<text class="ry-empty__text">{{ text }}</text>
		<slot />
	</view>
</template>

<script setup lang="ts">
import type { IconName } from '../RyIcon/icons'
withDefaults(
	defineProps<{ text?: string; icon?: IconName }>(),
	{ text: '暂无数据', icon: 'inbox' }
)
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 120rpx 40rpx;
	&__text { color: $ry-text-secondary; font-size: $ry-font-base; margin-top: $ry-space-md; }
}
</style>
