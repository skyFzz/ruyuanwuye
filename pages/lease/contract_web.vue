<template>
	<view class="cw">
		<web-view v-if="url" :src="url" @error="onError" />
		<view v-else class="cw__hint">{{ errText || '加载中…' }}</view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

// 完整合同网页容器：从上一页带入已签发 token 的完整合同 URL（后端 contract-page）。
// web-view 需要该页面域名登记在小程序后台「业务域名」白名单，否则真机白屏。
const url = ref('')
const errText = ref('')

onLoad((q) => {
	const u = q?.url ? decodeURIComponent(q.url) : ''
	if (!u) {
		errText.value = '缺少合同地址'
		return
	}
	url.value = u
})

function onError() {
	errText.value = '合同网页加载失败，请确认已在小程序后台登记业务域名，或复制链接到浏览器打开'
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.cw { width: 100%; height: 100vh; }
.cw__hint { padding: 120rpx $ry-space-md; text-align: center; color: $ry-text-secondary; font-size: $ry-font-base; line-height: 1.7; }
</style>
