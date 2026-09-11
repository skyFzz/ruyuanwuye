<template>
	<view class="cw">
		<web-view v-if="url && !errText" :src="url" @load="onLoaded" @error="onError" />
		<view v-else class="cw__hint">
			<text class="cw__hint-t">{{ errText || '加载中…' }}</text>
			<!-- 网页原件打不开（多为业务域名未登记）时的出路：小程序内看合同要点 / 复制链接 / 再试一次 -->
			<button v-if="errText && leaseId" class="cw__btn" @tap="goText">在小程序内查看合同要点</button>
			<button v-if="errText && url" class="cw__btn cw__btn--ghost" @tap="copyLink">复制链接到浏览器打开</button>
			<button v-if="errText && url" class="cw__btn cw__btn--ghost" @tap="retry">重新打开网页</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'

// 完整合同网页容器：从上一页带入已签发 token 的完整合同 URL（后端 contract-page）。
// web-view 需要该页面域名登记在小程序后台「业务域名」白名单，否则真机白屏 —— 且白名单
// 拦截是微信客户端行为，不一定触发 @error，所以除 @error 外还挂一个看门狗：等待窗口内
// 既没 @load 也没 @error 就按「打不开」处理，用带入的 id 回落到小程序内「合同要点」，
// 不让客户卡死在空白页。web-view 会铺满并覆盖同页其他组件，故兜底 UI 必须在它卸载后才显示。
// 窗口给到 20s（合同网页把公章和签名图以 base64 内联在同一份 HTML 里，弱网下几百 KB 要等），
// 重试再翻倍到上限 —— 超时只是「没等到」，不能确定是白名单还是网慢，所以别把窗口设得太紧。
const WATCHDOG_MS = 20000
const WATCHDOG_MAX_MS = 60000

const url = ref('')
const errText = ref('')
const leaseId = ref(0)
const loaded = ref(false)
let waitMs = WATCHDOG_MS
let watchdog: ReturnType<typeof setTimeout> | null = null

function clearWatchdog() {
	if (watchdog !== null) {
		clearTimeout(watchdog)
		watchdog = null
	}
}

function armWatchdog() {
	clearWatchdog()
	watchdog = setTimeout(() => {
		watchdog = null
		errText.value = '合同网页一直没能打开：可能网络较慢，也可能小程序后台未登记业务域名。可重试，或用下面的方式查看。'
	}, waitMs)
}

onLoad((q) => {
	leaseId.value = Number(q?.id || 0)
	const u = q?.url ? decodeURIComponent(q.url) : ''
	if (!u) {
		errText.value = '缺少合同地址'
		return
	}
	url.value = u
	armWatchdog()
})

// 切后台不计时（否则回来会把一个其实加载成功的网页误判成打不开）；回到前台若仍未加载成功再续上。
onHide(clearWatchdog)
onShow(() => {
	if (url.value && !loaded.value && !errText.value) armWatchdog()
})
onUnload(clearWatchdog)

// 网页加载成功（mp-weixin 支持 @load）→ 撤掉看门狗，正常渲染网页原件。
function onLoaded() {
	loaded.value = true
	clearWatchdog()
}

function onError() {
	clearWatchdog()
	errText.value = '合同网页加载失败（小程序后台可能未登记业务域名）'
}

function retry() {
	loaded.value = false
	errText.value = ''
	// 上一轮超时可能只是网慢，重试就多给点时间，别让弱网用户永远卡在同一个窗口上。
	waitMs = Math.min(waitMs * 2, WATCHDOG_MAX_MS)
	armWatchdog()
}

function goText() {
	uni.redirectTo({ url: `/pages/me/contract_text?id=${leaseId.value}` })
}

function copyLink() {
	uni.setClipboardData({
		data: url.value,
		success: () => uni.showToast({ title: '链接已复制，可在浏览器打开', icon: 'none' }),
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.cw { width: 100%; height: 100vh; }
.cw__hint { padding: 120rpx $ry-space-md; text-align: center; }
.cw__hint-t { display: block; color: $ry-text-secondary; font-size: $ry-font-base; line-height: 1.7; }
.cw__btn {
	margin: $ry-space-lg auto 0;
	max-width: 560rpx;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: $ry-radius-md;
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-base;
	&::after { border: none; }
	&--ghost { margin-top: $ry-space-sm; background: $ry-bg-elevated; color: $ry-text-primary; }
}
</style>
