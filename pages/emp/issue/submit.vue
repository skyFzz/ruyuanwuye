<template>
	<view class="ry-page is">
		<scroll-view scroll-y class="is__scroll">
			<view class="is__field">
				<text class="is__label">分类</text>
				<view class="is__cats">
					<view
						v-for="c in cats"
						:key="c.value"
						class="is__cat"
						:class="{ 'is__cat--on': form.category === c.value }"
						hover-class="is__cat--hover"
						@tap="form.category = c.value"
					>
						<text class="is__cat-t">{{ c.label }}</text>
					</view>
				</view>
			</view>

			<view class="is__field">
				<text class="is__label">标题 <text class="is__req">*</text></text>
				<input v-model="form.title" class="is__input" placeholder="一句话描述问题" placeholder-class="is__ph" maxlength="60" />
			</view>

			<view class="is__field">
				<text class="is__label">详细描述</text>
				<textarea v-model="form.body" class="is__textarea" placeholder="发生了什么？复现步骤、涉及的单号 / 页面、期望结果…" placeholder-class="is__ph" maxlength="1000" />
			</view>

			<view class="ry-safe-bottom" />
		</scroll-view>

		<view class="is__footer ry-safe-bottom">
			<button class="is__btn" :loading="submitting" :disabled="submitting" @tap="onSubmit">提交反馈</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { issueApi } from '@/shared/api/issue.api'
import { ISSUE_CATEGORIES, type IssueCategory } from '@/shared/types/issue'
import { ApiError } from '@/shared/types/api'

const cats = ISSUE_CATEGORIES
const submitting = ref(false)
const form = reactive<{ category: IssueCategory; title: string; body: string }>({
	category: 'backend',
	title: '',
	body: '',
})

onLoad(async () => {
	await ensureAuth()
})

async function onSubmit() {
	if (!form.title.trim()) {
		uni.showToast({ title: '请填写标题', icon: 'none' })
		return
	}
	submitting.value = true
	try {
		const resp = await issueApi.create({ category: form.category, title: form.title.trim(), body: form.body.trim() })
		uni.showToast({ title: resp.message || '已提交', icon: 'success' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '提交失败，请重试'
		uni.showModal({ title: '提交失败', content: msg, showCancel: false })
	} finally {
		submitting.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.is { height: 100vh; display: flex; flex-direction: column; }
.is__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.is__field { margin-bottom: $ry-space-lg; }
.is__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.is__req { color: $ry-color-error; margin-left: 4rpx; }
.is__cats { display: flex; gap: $ry-space-sm; }
.is__cat {
	flex: 1; background: $ry-bg-elevated; border: 2rpx solid transparent; border-radius: $ry-radius-md;
	padding: $ry-space-md 0; text-align: center;
	&--hover { background: $ry-bg-hover; }
	&--on { border-color: $ry-color-primary; background: rgba(232,113,58,0.12); }
}
.is__cat-t { color: $ry-text-primary; font-size: $ry-font-base; }
.is__input {
	height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base;
}
.is__textarea {
	width: 100%; min-height: 260rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm;
	padding: $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; box-sizing: border-box;
}
.is__ph { color: $ry-text-placeholder; }
.is__footer { padding: $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; }
.is__btn { background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
