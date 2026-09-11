<template>
	<view class="rst">
		<!-- 步骤指示 -->
		<view class="rst__steps">
			<view
				v-for="(s, i) in steps"
				:key="i"
				class="rst__step"
				:class="{ 'rst__step--on': i === modelValue, 'rst__step--done': i < modelValue }"
				@tap="onDot(i)"
			>
				<text class="rst__dot">{{ i < modelValue ? '✓' : i + 1 }}</text>
				<text class="rst__label">{{ s }}</text>
			</view>
		</view>

		<!-- 各步内容（调用方用 v-show 控制显示当前步） -->
		<scroll-view scroll-y class="rst__scroll">
			<slot />
			<view class="ry-safe-bottom" />
		</scroll-view>

		<!-- 底部导航 -->
		<view class="rst__footer ry-safe-bottom">
			<button v-if="modelValue > 0" class="rst__nav rst__nav--back" @tap="prev">上一步</button>
			<button v-if="modelValue < steps.length - 1" class="rst__nav rst__nav--next" @tap="next">
				{{ nextLabel || '下一步' }}
			</button>
			<button
				v-else
				class="rst__nav rst__nav--submit"
				:loading="submitting"
				:disabled="submitting"
				@tap="$emit('submit')"
			>{{ submitLabel || '提交' }}</button>
		</view>
	</view>
</template>

<script setup lang="ts">
const props = defineProps<{
	modelValue: number // 当前步索引
	steps: string[]
	submitting?: boolean
	nextLabel?: string
	submitLabel?: string
	// 返回错误文案则拦截前进；返回 '' 放行。可选。
	validateStep?: (step: number) => string
}>()
const emit = defineEmits<{
	(e: 'update:modelValue', v: number): void
	(e: 'submit'): void
}>()

function next() {
	if (props.validateStep) {
		const err = props.validateStep(props.modelValue)
		if (err) {
			uni.showToast({ title: err, icon: 'none' })
			return
		}
	}
	if (props.modelValue < props.steps.length - 1) emit('update:modelValue', props.modelValue + 1)
}
function prev() {
	if (props.modelValue > 0) emit('update:modelValue', props.modelValue - 1)
}
// 点击已完成的步骤圆点可回跳（不可向前跳）
function onDot(i: number) {
	if (i < props.modelValue) emit('update:modelValue', i)
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rst { display: flex; flex-direction: column; height: 100vh; }
.rst__steps { display: flex; padding: $ry-space-sm $ry-space-md; background: $ry-bg-elevated; }
.rst__step { flex: 1; display: flex; flex-direction: column; align-items: center; }
.rst__dot {
	width: 48rpx; height: 48rpx; line-height: 48rpx; text-align: center;
	border-radius: 50%; background: $ry-bg-hover; color: $ry-text-secondary; font-size: $ry-font-sm;
}
.rst__step--on .rst__dot { background: $ry-color-primary; color: #fff; }
.rst__step--done .rst__dot { background: $ry-color-success; color: #fff; }
.rst__label { font-size: 20rpx; color: $ry-text-secondary; margin-top: 4rpx; }
.rst__step--on .rst__label { color: $ry-color-primary; }
.rst__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.rst__footer { display: flex; gap: $ry-space-md; padding: $ry-space-sm $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; }
.rst__nav { flex: 1; height: 96rpx; line-height: 96rpx; border-radius: $ry-radius-md; font-size: $ry-font-lg; &::after { border: none; } }
.rst__nav--back { background: $ry-bg-hover; color: $ry-text-primary; flex: 0 0 30%; }
.rst__nav--next { background: $ry-color-primary; color: #fff; }
.rst__nav--submit { background: $ry-color-primary; color: #fff; }
</style>
