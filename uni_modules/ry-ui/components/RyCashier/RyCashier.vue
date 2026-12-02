<template>
	<view class="ry-cash">
		<!-- 支付方式 -->
		<RySectionTitle title="支付方式" />
		<view class="ry-cash__method" :class="{ 'ry-cash__method--on': method === 'wechat' }" @tap="pick('wechat')">
			<view class="ry-cash__tile ry-cash__tile--wx"><RyIcon name="message" :size="40" color="#FFFFFF" /></view>
			<text class="ry-cash__name">微信支付</text>
			<RyIcon :name="method === 'wechat' ? 'check-circle' : 'circle'" :size="40" :color="method === 'wechat' ? '#E8713A' : '#48484A'" :fill="false" />
		</view>
		<!-- 扫码/支付链接（丰付 UnifyPay）。小程序里也要给 —— 旧小程序的收银台正是「扫码支付 +
			 微信支付」两个按钮。 -->
		<view class="ry-cash__method" :class="{ 'ry-cash__method--on': method === 'link' }" @tap="pick('link')">
			<view class="ry-cash__tile ry-cash__tile--link"><RyIcon name="link" :size="40" color="#FFFFFF" /></view>
			<text class="ry-cash__name">扫码支付 / 支付链接</text>
			<RyIcon :name="method === 'link' ? 'check-circle' : 'circle'" :size="40" :color="method === 'link' ? '#E8713A' : '#48484A'" />
		</view>

		<!-- 小程序模拟器无法弹出微信收银台（uni.requestPayment 仅真机可用）。只在选了微信支付时
			 提示——选扫码时模拟器也能正常出二维码，别让人以为要换真机。 -->
		<!-- #ifdef MP-WEIXIN -->
		<view v-if="method === 'wechat'" class="ry-cash__sim">真机上将唤起微信支付；模拟器不弹出收银台。</view>
		<!-- #endif -->

		<!-- 扫码支付的收款二维码（后端渲染 PNG）。展示期间后台轮询到账，成功自动关闭。 -->
		<view v-if="qrUrl" class="ry-cash__mask">
			<view class="ry-cash__qr">
				<text class="ry-cash__qr-title">请扫码支付 ¥{{ money(amount) }}</text>
				<!-- show-menu-by-longpress：本机付款扫不了自己的屏幕，长按「识别图中二维码」才走得通
					 （旧小程序的二维码同样开了这个属性）。 -->
				<image :src="qrUrl" mode="aspectFit" class="ry-cash__qr-img" show-menu-by-longpress />
				<text class="ry-cash__qr-hint">支付宝 / 微信 扫一扫，或长按上方二维码识别</text>
				<text v-if="payUrl" class="ry-cash__qr-copy" @tap="emit('copy')">复制支付链接（粘贴到浏览器打开）</text>
				<text class="ry-cash__qr-hint">支付完成后本页将自动跳转</text>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
// 收银的通用界面：支付方式选择 + 扫码二维码浮层。配套逻辑见 shared/composables/useCashier。
// 不认识任何业务（预订 / 账单）——两个收银台页面各自在它上面放自己的金额卡和业务表单。
import { formatMoney } from '@/shared/utils/format'
import type { CashierMethod } from '@/shared/composables/useCashier'

defineProps<{
	method: CashierMethod
	amount: number
	qrUrl?: string
	payUrl?: string
}>()
const emit = defineEmits<{
	(e: 'update:method', m: CashierMethod): void
	(e: 'copy'): void
}>()
const money = formatMoney
function pick(m: CashierMethod) {
	emit('update:method', m)
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-cash__method {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
	border: 2rpx solid transparent;
	&--on { border-color: $ry-color-primary; }
}
.ry-cash__tile {
	width: 64rpx;
	height: 64rpx;
	border-radius: $ry-radius-sm;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-right: $ry-space-sm;
	&--wx { background: #07C160; }
	&--link { background: #5A8DEE; }
}
.ry-cash__name { flex: 1; font-size: $ry-font-base; }
.ry-cash__sim { color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.ry-cash__mask {
	position: fixed;
	left: 0; right: 0; top: 0; bottom: 0;
	background: $ry-bg-mask;
	z-index: 60;
	display: flex;
	align-items: center;
	justify-content: center;
}
.ry-cash__qr {
	background: #fff;
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 520rpx;
}
.ry-cash__qr-title { color: #1C1C1E; font-size: $ry-font-lg; font-weight: 600; }
.ry-cash__qr-img { width: 400rpx; height: 400rpx; margin: $ry-space-md 0; }
.ry-cash__qr-hint { color: #8E8E93; font-size: $ry-font-sm; text-align: center; }
.ry-cash__qr-copy { color: $ry-color-primary; font-size: $ry-font-sm; margin: $ry-space-sm 0; }
</style>
