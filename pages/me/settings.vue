<template>
	<view class="set ry-page">
		<view class="set__group">
			<!-- 主题切换：亮色主题未就绪，暂下线以过审（暗色为唯一主题）。放开后恢复。
			<view class="set__item">
				<text class="set__label">主题</text>
				<view class="set__seg">
					<text :class="segClass('dark')" @tap="setTheme('dark')">暗色</text>
					<text :class="segClass('light')" @tap="setTheme('light')">亮色</text>
				</view>
			</view>
			-->
			<view class="set__item">
				<text class="set__label">订阅消息提醒</text>
				<switch :checked="settings.pushSubscribed" color="#E8713A" @change="onPush" />
			</view>
		</view>

		<view class="set__group">
			<view class="set__item" hover-class="set__item--hover" @tap="goAgreement">
				<text class="set__label">用户协议与隐私</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
			<view class="set__item" hover-class="set__item--hover" @tap="clearCache">
				<text class="set__label">清除缓存</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
			<view class="set__item">
				<text class="set__label">版本</text>
				<text class="set__value">v1.0.0</text>
			</view>
		</view>

		<button v-if="loggedIn" class="set__logout" @tap="onLogout">退出登录</button>
	</view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useSettings } from '@/shared/stores/settings'
import { useAuthStore } from '@/shared/stores/auth'
import { requestSubscribe } from '@/shared/composables/usePayment'
import { WX_TMPL } from '@/shared/api/config'

const settings = useSettings()
const auth = useAuthStore()
const loggedIn = computed(() => auth.isLoggedIn)

function segClass(t: 'dark' | 'light') {
	return settings.theme === t ? 'set__seg-item set__seg-item--on' : 'set__seg-item'
}
function setTheme(t: 'dark' | 'light') {
	settings.setTheme(t)
	if (t === 'light') uni.showToast({ title: '亮色主题即将上线', icon: 'none' })
}
async function onPush(e: any) {
	const on = e.detail.value
	settings.setPush(on)
	if (on) await requestSubscribe([WX_TMPL.BOOKING_STATUS, WX_TMPL.BILL_DUE, WX_TMPL.CONTRACT_SIGN])
}
function goAgreement() {
	uni.navigateTo({ url: '/pages/auth/agreement' })
}
function clearCache() {
	uni.showModal({
		title: '清除缓存',
		content: '将清除本地缓存（不含登录态），确定？',
		success: (r) => {
			if (!r.confirm) return
			try {
				uni.removeStorageSync('ry_merge_cart')
				uni.removeStorageSync('ry_share_attr')
			} catch (e) {}
			uni.showToast({ title: '已清除', icon: 'none' })
		},
	})
}
function onLogout() {
	uni.showModal({
		title: '退出登录',
		content: '确定退出当前账号？',
		success: (r) => {
			if (r.confirm) auth.logout()
		},
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.set { padding: $ry-space-md; }
.set__group {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	margin-bottom: $ry-space-md;
}
.set__item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: $ry-space-md 0;
	border-bottom: 2rpx solid $ry-border-color;
	&:last-child { border-bottom: none; }
	&--hover { opacity: 0.6; }
}
.set__label { font-size: $ry-font-base; }
.set__value { color: $ry-text-secondary; font-size: $ry-font-base; }
.set__arrow { color: $ry-text-secondary; font-size: $ry-font-lg; }
.set__seg { display: flex; background: $ry-bg-hover; border-radius: $ry-radius-sm; overflow: hidden; }
.set__seg-item {
	padding: 8rpx 28rpx;
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
	&--on { background: $ry-color-primary; color: #fff; }
}
.set__logout {
	background: $ry-bg-elevated;
	color: $ry-color-error;
	font-size: $ry-font-lg;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	&::after { border: none; }
}
</style>
