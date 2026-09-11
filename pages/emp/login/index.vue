<template>
	<view class="login ry-page">
		<RyNavBar :show-back="true" bg="transparent" title="" />

		<view class="login__brand">
			<text class="login__logo">如元</text>
			<text class="login__sub">内部登录</text>
		</view>

		<view class="login__form">
			<view class="login__field">
				<text class="login__label">账号</text>
				<input
					v-model="account"
					class="login__input"
					type="text"
					placeholder="请输入账号（手机号或员工账号）"
					placeholder-class="login__ph"
				/>
			</view>
			<view class="login__field">
				<text class="login__label">密码</text>
				<input
					v-model="password"
					class="login__input"
					password
					placeholder="请输入密码"
					placeholder-class="login__ph"
				/>
			</view>

			<button class="login__btn" :loading="loading" :disabled="loading" @tap="onLogin">
				登录
			</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/shared/stores/auth'
import { ApiError } from '@/shared/types/api'

const auth = useAuthStore()
// 员工「账号」是登录标识，可能是手机号，也可能是含字母/符号(#)的员工账号（后端按 account 精确匹配，
// 不做手机号格式校验）——因此不再用 type=number/maxlength/isValidPhone 限制。
const account = ref('')
const password = ref('')
const loading = ref(false)

async function onLogin() {
	if (!account.value.trim()) {
		uni.showToast({ title: '请输入账号', icon: 'none' })
		return
	}
	if (!password.value) {
		uni.showToast({ title: '请输入密码', icon: 'none' })
		return
	}
	loading.value = true
	try {
		await auth.login(account.value.trim(), password.value)
		uni.reLaunch({ url: '/pages/emp/workbench/index' })
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '登录失败，请重试'
		uni.showToast({ title: msg, icon: 'none' })
	} finally {
		loading.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.login {
	padding: 0 $ry-space-lg;
}
.login__brand {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding-top: 200rpx;
	padding-bottom: 100rpx;
}
.login__logo {
	font-size: 88rpx;
	font-weight: 700;
	color: $ry-color-primary;
	letter-spacing: 8rpx;
}
.login__sub {
	margin-top: $ry-space-sm;
	color: $ry-text-secondary;
	font-size: $ry-font-base;
}
.login__field {
	margin-bottom: $ry-space-md;
}
.login__label {
	display: block;
	color: $ry-text-secondary;
	font-size: $ry-font-sm;
	margin-bottom: $ry-space-xs;
}
.login__input {
	height: 96rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-lg;
}
.login__ph {
	color: $ry-text-placeholder;
}
.login__btn {
	margin-top: $ry-space-lg;
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-lg;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	&::after { border: none; }
}
</style>
