<template>
	<view class="ctx ry-page">
		<view v-if="loading" class="ctx__hint">
			<text class="ctx__hint-t">加载中…</text>
		</view>
		<view v-else-if="errText" class="ctx__hint">
			<text class="ctx__hint-t">{{ errText }}</text>
			<button v-if="leaseId" class="ctx__retry" @tap="load">重试</button>
		</view>
		<scroll-view v-else scroll-y class="ctx__scroll">
			<text class="ctx__lead">以下为合同要点（甲乙双方、租期、租金押金、水电煤单价、分期计划、补充条款）。</text>
			<!-- 后端 contract.html 是 rich-text 受限标签集（h2/h3/p/strong/table），本身不带配色；
			     纸面白底保证黑字与表格在暗色主题下也可读 -->
			<view class="ctx__paper">
				<rich-text :nodes="html" />
			</view>
			<text class="ctx__note">全部条款、交割清单与印章/签名见合同详情页的「完整合同原件」，或下载 .docx 合同文档。</text>
			<view class="ry-safe-bottom" />
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { myLeaseApi } from '@/shared/api/lease.api'

const html = ref('')
const loading = ref(true)
const errText = ref('')
const leaseId = ref(0)

onLoad((opts) => {
	leaseId.value = Number(opts?.id || 0)
})

async function load() {
	if (!leaseId.value) {
		loading.value = false
		errText.value = '缺少合同编号'
		return
	}
	loading.value = true
	errText.value = ''
	try {
		const r = await myLeaseApi.contractHtml(leaseId.value)
		html.value = r?.html || ''
		if (!html.value) errText.value = '合同要点暂不可用，请联系业务员'
	} catch (e: any) {
		errText.value = e?.message || '加载失败'
	} finally {
		loading.value = false
	}
}

// 拉数据放 onShow 而非 onLoad：未登录深链直达时 ensureAuth 会跳登录页，登录后
// navigateBack 回本页只触发 onShow —— 若只在 onLoad 拉数据会永远停在「加载中」。
// 已有内容则不重复请求；失败态由「重试」按钮再拉。
onShow(async () => {
	if (html.value || errText.value) return
	if (!(await ensureAuth())) return
	await load()
})
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ctx { height: 100vh; display: flex; flex-direction: column; }
.ctx__hint { padding: 120rpx $ry-space-md; text-align: center; }
.ctx__hint-t { display: block; color: $ry-text-secondary; font-size: $ry-font-base; line-height: 1.7; }
.ctx__retry {
	margin: $ry-space-lg auto 0;
	max-width: 400rpx;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: $ry-radius-md;
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-base;
	&::after { border: none; }
}
.ctx__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.ctx__lead { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; line-height: 1.6; }
.ctx__paper {
	background: #f7f6f2; /* 纸面底色（文书感），刻意脱离暗色主题 token —— rich-text 内容为黑字 */
	color: #1c1c1e;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	font-size: $ry-font-sm;
	line-height: 1.8;
	/* 不设 word-break:break-all —— 会把「2026-01-01」这类日期在分期计划表里断行成两截 */
}
.ctx__note { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; margin: $ry-space-md 0; line-height: 1.6; }
</style>
