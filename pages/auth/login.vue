<template>
	<view class="login ry-page">
		<RyNavBar :show-back="true" bg="transparent" title="" />

		<view class="login__brand">
			<text class="login__logo">如元</text>
			<text class="login__sub">找房 · 民宿 · 长租</text>
		</view>

		<!-- 微信登录（客户唯一登录方式，仅小程序）。客户无手机+密码账号——微信一键即注册。 -->
		<!-- #ifdef MP-WEIXIN -->
		<view class="login__pane">
			<button class="login__wx" :loading="wxLoading" :disabled="wxLoading" @tap="onWechatLogin">
				<RyIcon name="message" :size="36" color="#FFFFFF" /><text class="login__wx-text">微信一键登录</text>
			</button>
		</view>
		<!-- #endif -->

		<!-- 手机 + 密码登录：仅非小程序端（H5/App，无微信一键）使用 -->
		<!-- #ifndef MP-WEIXIN -->
		<view class="login__pane login__form">
			<view class="login__field">
				<text class="login__label">手机号</text>
				<input
					v-model="phone"
					class="login__input"
					type="number"
					maxlength="11"
					placeholder="请输入手机号"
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
			<button class="login__btn" :loading="loading" :disabled="loading" @tap="onPhoneLogin">
				登录
			</button>
		</view>
		<!-- #endif -->


		<view class="login__agree" @tap="goAgreement">
			<view :class="['login__check', agreed ? 'login__check--on' : '']" @tap.stop="agreed = !agreed">
				<RyIcon v-if="agreed" name="check" :size="24" color="#FFFFFF" :stroke="3" />
			</view>
			<text class="login__agree-text">登录即代表同意 <text class="login__link">《用户协议》</text> 与 <text class="login__link">《隐私政策》</text></text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/shared/stores/auth'
import { isValidPhone } from '@/shared/utils/format'
import { ApiError } from '@/shared/types/api'

const auth = useAuthStore()
const phone = ref('')
const password = ref('')
const loading = ref(false)
const wxLoading = ref(false)
const agreed = ref(false)
// 客户端：小程序=微信一键（唯一）；H5/App=手机+密码（唯一）。不再有方式切换。

function checkAgree(): boolean {
	if (!agreed.value) {
		uni.showToast({ title: '请先同意用户协议与隐私政策', icon: 'none' })
		return false
	}
	return true
}

async function onWechatLogin() {
	if (!checkAgree()) return
	wxLoading.value = true
	try {
		await auth.wechatLogin()
		afterLogin()
	} catch (e: any) {
		uni.showToast({ title: e instanceof ApiError ? e.message : '微信登录失败', icon: 'none' })
	} finally {
		wxLoading.value = false
	}
}

async function onPhoneLogin() {
	if (!checkAgree()) return
	if (!isValidPhone(phone.value)) {
		uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
		return
	}
	if (!password.value) {
		uni.showToast({ title: '请输入密码', icon: 'none' })
		return
	}
	loading.value = true
	try {
		await auth.phoneLogin(phone.value, password.value)
		afterLogin()
	} catch (e: any) {
		uni.showToast({ title: e instanceof ApiError ? e.message : '登录失败，请重试', icon: 'none' })
	} finally {
		loading.value = false
	}
}

function afterLogin() {
	uni.showToast({ title: '登录成功', icon: 'success' })
	const pages = getCurrentPages()
	// 首页已恢复为 tab（v2.10）→ 无返回栈时落回首页 tab。tab 页只能 switchTab，
	// navigateTo/redirectTo 会静默失败。
	if (pages.length > 1) setTimeout(() => uni.navigateBack(), 600)
	else setTimeout(() => uni.switchTab({ url: '/pages/home/index' }), 600)
}

function goAgreement() {
	uni.navigateTo({ url: '/pages/auth/agreement' })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.login { padding: 0 $ry-space-lg; }
.login__brand {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding-top: 160rpx;
	padding-bottom: 80rpx;
}
.login__logo { font-size: 96rpx; font-weight: 700; color: $ry-color-primary; letter-spacing: 8rpx; }
.login__sub { margin-top: $ry-space-sm; color: $ry-text-secondary; font-size: $ry-font-base; }
.login__wx {
	background: $ry-color-success;
	color: #fff;
	font-size: $ry-font-lg;
	height: 96rpx;
	border-radius: $ry-radius-md;
	display: flex;
	align-items: center;
	justify-content: center;
	&::after { border: none; }
}
.login__wx-text { margin-left: 12rpx; }
.login__field { margin-bottom: $ry-space-md; }
.login__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.login__input {
	height: 96rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-lg;
}
.login__ph { color: $ry-text-placeholder; }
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
.login__agree {
	display: flex;
	align-items: center;
	margin-top: $ry-space-lg;
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
}
.login__check {
	width: 36rpx;
	height: 36rpx;
	border: 2rpx solid $ry-text-placeholder;
	border-radius: 50%;
	margin-right: $ry-space-xs;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	&--on { background: $ry-color-primary; border-color: $ry-color-primary; }
}
.login__link { color: $ry-color-primary; }
</style>
