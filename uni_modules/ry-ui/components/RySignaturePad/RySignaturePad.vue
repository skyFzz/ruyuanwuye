<template>
	<view class="sp__mask" @touchmove.stop.prevent="noop">
		<view class="sp__sheet">
			<view class="sp__head">
				<text class="sp__title">手写签名</text>
				<text class="sp__close" @tap="$emit('close')">✕</text>
			</view>
			<text class="sp__tip">请在下方框内用手指签署您的姓名</text>

			<view class="sp__canvas-wrap">
				<canvas
					:canvas-id="cid"
					:id="cid"
					class="sp__canvas"
					disable-scroll
					@touchstart="onStart"
					@touchmove="onMove"
					@touchend="onEnd"
				/>
				<text v-if="empty" class="sp__placeholder">在此签名</text>
			</view>

			<view class="sp__actions">
				<button class="sp__btn sp__btn--ghost" @tap="clear">清空</button>
				<button class="sp__btn sp__btn--primary" :loading="saving" :disabled="saving" @tap="confirm">确认签名</button>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, onMounted, getCurrentInstance } from 'vue'
import { MY_MEDIA_UPLOAD_URL } from '@/shared/api/config'
import { getToken } from '@/shared/api/session'

// 手写签名板：canvas 采集笔迹 → canvasToTempFilePath → 上传得到 media_id。
// 端点走 /api/my/media（任意登录账号，客户可传）。移植自 legacy htz-signature。
const emit = defineEmits<{ (e: 'close'): void; (e: 'signed', mediaId: number, previewUrl: string): void }>()

// canvas id 需静态（真机 createCanvasContext 需匹配模板 canvas-id）
const cid = 'ry-sign-pad'
const empty = ref(true)
const saving = ref(false)

let ctx: any = null
let lastX = 0
let lastY = 0
const inst = getCurrentInstance()

onMounted(() => {
	ctx = uni.createCanvasContext(cid, inst?.proxy as any)
	ctx.setStrokeStyle('#111111')
	ctx.setLineWidth(4)
	ctx.setLineCap('round')
	ctx.setLineJoin('round')
})

function noop() {}

function onStart(e: any) {
	const t = e.touches[0]
	lastX = t.x
	lastY = t.y
	empty.value = false
}
function onMove(e: any) {
	const t = e.touches[0]
	ctx.beginPath()
	ctx.moveTo(lastX, lastY)
	ctx.lineTo(t.x, t.y)
	ctx.stroke()
	ctx.draw(true)
	lastX = t.x
	lastY = t.y
}
function onEnd() {}

function clear() {
	// 清空画布：用较大尺寸覆盖，避免拿不到精确宽高
	ctx.clearRect(0, 0, 2000, 2000)
	ctx.draw()
	empty.value = true
}

async function confirm() {
	if (empty.value) {
		uni.showToast({ title: '请先签名', icon: 'none' })
		return
	}
	saving.value = true
	try {
		// canvas → 临时文件
		const tempPath = await new Promise<string>((resolve, reject) => {
			uni.canvasToTempFilePath(
				{
					canvasId: cid,
					fileType: 'png',
					success: (r: any) => resolve(r.tempFilePath),
					fail: (err: any) => reject(new Error(err?.errMsg || '生成签名图失败')),
				},
				inst?.proxy as any
			)
		})
		// 上传到 /api/my/media（返回 MediaResp：{ id, url, ... }）
		const media = await uploadTemp(tempPath)
		emit('signed', media.id, media.url)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '签名保存失败', icon: 'none' })
	} finally {
		saving.value = false
	}
}

// 直接上传本地临时文件（canvas 临时路径），走 /api/my/media，返回 MediaResp（{ id, url }）
function uploadTemp(filePath: string): Promise<{ id: number; url: string }> {
	return new Promise((resolve, reject) => {
		uni.uploadFile({
			url: MY_MEDIA_UPLOAD_URL,
			filePath,
			name: 'file',
			header: { Authorization: `Bearer ${getToken()}` },
			success: (res: any) => {
				try {
					const body = JSON.parse(res.data)
					if (body.code === 0) resolve(body.data)
					else reject(new Error(body.message || '上传失败'))
				} catch {
					reject(new Error('上传响应解析失败'))
				}
			},
			fail: () => reject(new Error('上传失败，请重试')),
		})
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.sp__mask { position: fixed; inset: 0; background: $ry-bg-mask; z-index: 120; display: flex; align-items: flex-end; }
.sp__sheet { width: 100%; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; padding: $ry-space-md; padding-bottom: calc(env(safe-area-inset-bottom) + 24rpx); }
.sp__head { display: flex; justify-content: space-between; align-items: center; }
.sp__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.sp__close { font-size: 36rpx; color: $ry-text-secondary; padding: 0 $ry-space-sm; }
.sp__tip { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-xs 0 $ry-space-sm; }
.sp__canvas-wrap { position: relative; width: 100%; height: 420rpx; background: #fff; border-radius: $ry-radius-md; overflow: hidden; }
.sp__canvas { width: 100%; height: 420rpx; }
.sp__placeholder { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); color: #C7C7CC; font-size: $ry-font-lg; pointer-events: none; }
.sp__actions { display: flex; gap: $ry-space-md; margin-top: $ry-space-md; }
.sp__btn { flex: 1; height: 92rpx; line-height: 92rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } &[disabled] { opacity: 0.5; } }
.sp__btn--ghost { background: $ry-bg-elevated; color: $ry-text-primary; }
.sp__btn--primary { background: $ry-color-primary; color: #fff; }
</style>
