<template>
	<view class="ry-nav" :style="{ background: bg }">
		<view class="ry-nav__status" :style="{ height: statusBarHeight + 'px' }" />
		<view class="ry-nav__bar">
			<view v-if="showBack" class="ry-nav__back" @tap="onBack">
				<RyIcon name="arrow-left" :size="40" :color="color" />
			</view>
			<text class="ry-nav__title" :style="{ color }">{{ title }}</text>
			<view class="ry-nav__right"><slot name="right" /></view>
		</view>
	</view>
	<!-- 占位，避免内容被固定导航条遮挡 -->
	<view class="ry-nav__placeholder" :style="{ height: statusBarHeight + 44 + 'px' }" />
</template>

<script setup lang="ts">
import { ref } from 'vue'

withDefaults(
	defineProps<{ title?: string; showBack?: boolean; bg?: string; color?: string }>(),
	{ title: '', showBack: true, bg: 'transparent', color: '#FFFFFF' }
)

const statusBarHeight = ref(20)
try {
	const info = uni.getSystemInfoSync()
	statusBarHeight.value = info.statusBarHeight || 20
} catch (e) {
	// ignore
}

function onBack() {
	const pages = getCurrentPages()
	if (pages.length > 1) uni.navigateBack()
	else uni.switchTab({ url: '/pages/home/index' })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-nav {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	z-index: 100;
}
.ry-nav__bar {
	height: 44px;
	display: flex;
	align-items: center;
	justify-content: center;
	position: relative;
	padding: 0 88rpx;
}
.ry-nav__back {
	position: absolute;
	left: $ry-space-sm;
	width: 64rpx;
	height: 64rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(0, 0, 0, 0.3);
	border-radius: 50%;
}
.ry-nav__back-icon {
	color: #fff;
	font-size: 48rpx;
	line-height: 1;
	margin-top: -6rpx;
}
.ry-nav__title {
	font-size: $ry-font-lg;
	font-weight: 600;
	max-width: 60%;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}
.ry-nav__right {
	position: absolute;
	right: $ry-space-sm;
}
</style>
