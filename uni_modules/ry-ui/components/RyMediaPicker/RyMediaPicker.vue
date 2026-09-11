<template>
	<view class="ry-media">
		<view class="ry-media__grid">
			<view v-for="(item, idx) in items" :key="idx" class="ry-media__thumb">
				<image :src="item.preview" mode="aspectFill" class="ry-media__img" @tap="preview(idx)" />
				<text class="ry-media__del" @tap.stop="remove(idx)">×</text>
			</view>
			<view v-if="items.length < max" class="ry-media__add" hover-class="ry-media__add--hover" @tap="add">
				<text class="ry-media__plus">＋</text>
				<text class="ry-media__hint">{{ uploading ? '上传中…' : '拍照/相册' }}</text>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useUpload } from '@/shared/composables/useUpload'
import { mediaUrl } from '@/shared/api/config'
// MediaItem 的单一定义在 types/media；此处 re-export 以兼容既有从组件导入的页面。
import type { MediaItem } from '@/shared/types/media'
export type { MediaItem }

const props = withDefaults(defineProps<{ modelValue: MediaItem[]; max?: number }>(), {
	max: 9,
})
const emit = defineEmits<{ (e: 'update:modelValue', v: MediaItem[]): void }>()

const items = ref<MediaItem[]>([...props.modelValue])
const uploading = ref(false)
const { chooseAndUpload } = useUpload()

// 父级重置 modelValue（如清空表单）时同步内部（避免只初始化一次导致不同步）
watch(
	() => props.modelValue,
	(v) => {
		if (v.length !== items.value.length) items.value = [...v]
	}
)

async function add() {
	if (uploading.value) return
	uploading.value = true
	try {
		const remaining = props.max - items.value.length
		const uploaded = await chooseAndUpload(remaining)
		for (const m of uploaded) {
			items.value.push({ media_id: m.id, preview: mediaUrl(m.url) })
		}
		// 发送新数组引用，父级 watch/v-model 才会感知变化（不可复用同一引用）
		emit('update:modelValue', [...items.value])
	} catch (e: any) {
		uni.showToast({ title: e?.message || '上传失败', icon: 'none' })
	} finally {
		uploading.value = false
	}
}

function remove(idx: number) {
	items.value.splice(idx, 1)
	emit('update:modelValue', [...items.value])
}

function preview(idx: number) {
	uni.previewImage({
		current: idx,
		urls: items.value.map((i) => i.preview),
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-media__grid {
	display: flex;
	flex-wrap: wrap;
	gap: $ry-space-sm;
}
.ry-media__thumb,
.ry-media__add {
	width: 160rpx;
	height: 160rpx;
	border-radius: $ry-radius-md;
	overflow: hidden;
	position: relative;
}
.ry-media__img { width: 100%; height: 100%; }
.ry-media__del {
	position: absolute;
	top: 0;
	right: 0;
	width: 40rpx;
	height: 40rpx;
	line-height: 40rpx;
	text-align: center;
	color: #fff;
	background: rgba(0, 0, 0, 0.6);
	border-bottom-left-radius: $ry-radius-md;
}
.ry-media__add {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	background: $ry-bg-elevated;
	border: 2rpx dashed $ry-border-color;
	&--hover { background: $ry-bg-hover; }
}
.ry-media__plus { font-size: 48rpx; color: $ry-text-secondary; }
.ry-media__hint { font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 4rpx; }
</style>
