<template>
	<view class="fb ry-page">
		<view class="fb__field">
			<textarea
				v-model="content"
				class="fb__textarea"
				placeholder="请描述您遇到的问题或建议…"
				placeholder-class="fb__ph"
				maxlength="500"
			/>
			<text class="fb__count">{{ content.length }}/500</text>
		</view>

		<RySectionTitle title="上传图片（选填）" />
		<RyMediaPicker v-model="media" :max="3" />

		<view class="fb__field fb__field--row">
			<text class="fb__label">联系方式</text>
			<input v-model="contact" class="fb__input" placeholder="手机号 / 微信（选填）" placeholder-class="fb__ph" />
		</view>

		<button class="fb__submit" :loading="submitting" :disabled="submitting" @tap="submit">提交反馈</button>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { miscApi } from '@/shared/api/customer.api'
import type { MediaItem } from '@/shared/types/message'

const content = ref('')
const contact = ref('')
const media = ref<MediaItem[]>([])
const submitting = ref(false)

onShow(async () => {
	await ensureAuth()
})

async function submit() {
	if (!content.value.trim()) {
		uni.showToast({ title: '请填写反馈内容', icon: 'none' })
		return
	}
	submitting.value = true
	try {
		const res = await miscApi.feedback({
			content: content.value,
			contact: contact.value,
			media_ids: media.value.map((m) => m.media_id),
		})
		uni.showToast({ title: res.message || '已提交', icon: 'none' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '提交失败', icon: 'none' })
	} finally {
		submitting.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.fb { padding: $ry-space-md; }
.fb__field {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	position: relative;
	margin-bottom: $ry-space-sm;
	&--row { display: flex; align-items: center; }
}
.fb__textarea { width: 100%; height: 240rpx; color: $ry-text-primary; font-size: $ry-font-base; }
.fb__count { position: absolute; right: $ry-space-md; bottom: $ry-space-sm; color: $ry-text-placeholder; font-size: $ry-font-sm; }
.fb__label { color: $ry-text-secondary; font-size: $ry-font-base; margin-right: $ry-space-md; }
.fb__input { flex: 1; color: $ry-text-primary; font-size: $ry-font-base; }
.fb__ph { color: $ry-text-placeholder; }
.fb__submit {
	margin-top: $ry-space-lg;
	background: $ry-color-primary;
	color: #fff;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	font-size: $ry-font-lg;
	&::after { border: none; }
}
</style>
