<template>
	<view class="id ry-page">
		<!-- 已认证 -->
		<view v-if="verified" class="id__done">
			<RyIcon name="check-circle" :size="120" color="#34C759" />
			<text class="id__done-title">已完成实名认证</text>
			<text class="id__done-name">{{ identity?.real_name }}</text>
			<text class="id__done-id">{{ maskId(identity?.id_no) }}</text>
		</view>

		<block v-else>
			<RySectionTitle title="身份证正面" />
			<view class="id__shot" hover-class="id__shot--hover" @tap="shootAndOcr">
				<image v-if="frontPreview" :src="frontPreview" mode="aspectFit" class="id__shot-img" />
				<view v-else class="id__shot-empty">
					<RyIcon name="id-card" :size="72" color="#636366" />
				</view>
			</view>
			<text v-if="ocrDone" class="id__ocr-ok">已识别，请核对姓名与证件号后提交</text>

			<RySectionTitle title="身份证反面" />
			<view class="id__shot" hover-class="id__shot--hover" @tap="shootBack">
				<image v-if="backPreview" :src="backPreview" mode="aspectFit" class="id__shot-img" />
				<view v-else class="id__shot-empty">
					<RyIcon name="id-card" :size="72" color="#636366" />
				</view>
			</view>

			<RySectionTitle title="识别结果" />
			<view class="id__field">
				<text class="id__label">姓名</text>
				<input v-model="name" class="id__input" :disabled="true" placeholder="拍摄正面后自动识别" placeholder-class="id__ph" />
			</view>
			<view class="id__field">
				<text class="id__label">身份证号</text>
				<input v-model="idNo" class="id__input" :disabled="true" placeholder="拍摄正面后自动识别" placeholder-class="id__ph" maxlength="18" />
			</view>
			<view class="id__field">
				<text class="id__label">手机号</text>
				<input v-model="phone" class="id__input" type="number" maxlength="11" placeholder="联系手机号" placeholder-class="id__ph" />
			</view>

			<button class="id__submit" :loading="submitting" :disabled="submitting" @tap="submit">提交认证</button>
		</block>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { identityApi } from '@/shared/api/customer.api'
import { useUpload } from '@/shared/composables/useUpload'
import { useAuthStore } from '@/shared/stores/auth'
import { mediaUrl, WX_TMPL } from '@/shared/api/config'
import { requestSubscribe } from '@/shared/composables/usePayment'
import { isValidPhone } from '@/shared/utils/format'
import type { CustomerIdentity } from '@/shared/types/customer'

const verified = ref(false)
const identity = ref<CustomerIdentity | null>(null)
const name = ref('')
const idNo = ref('')
const phone = ref('')
// 正面：预览 + 上传后的相对 url（后端 OCR 用）+ media id（留存）
const frontPreview = ref('')
const frontUrl = ref('')
const frontMediaId = ref(0)
// 反面：预览 + media id（留存，不 OCR）
const backPreview = ref('')
const backMediaId = ref(0)
const ocrLoading = ref(false)
const ocrDone = ref(false)
const backLoading = ref(false)
const submitting = ref(false)
const auth = useAuthStore()
// 实名身份证照片走 /api/my/media（任意登录账号可传）。
const { chooseAndUpload } = useUpload({ scope: 'customer' })

onShow(async () => {
	if (!(await ensureAuth())) return
	try {
		const res = await identityApi.my()
		verified.value = res.verified
		identity.value = res.identity
		if (!phone.value) phone.value = auth.user?.phone || ''
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
})

async function shootAndOcr() {
	if (ocrLoading.value) return
	ocrLoading.value = true
	try {
		const [media] = await chooseAndUpload(1)
		if (!media) return
		frontPreview.value = mediaUrl(media.url)
		frontUrl.value = media.url // 相对地址，提交时作 image_url 供后端 OCR
		frontMediaId.value = media.id // 留存
		try {
			const r = await identityApi.ocr(media.url)
			if (r.name) name.value = r.name
			if (r.id_no) idNo.value = r.id_no
			ocrDone.value = true
		} catch (e: any) {
			// OCR 未配置/失败：不阻断，提示手填（提交时后端会再 OCR 一次）
			uni.showToast({ title: e?.message || '识别失败，请手动填写', icon: 'none' })
		}
	} catch (e: any) {
		uni.showToast({ title: e?.message || '上传失败', icon: 'none' })
	} finally {
		ocrLoading.value = false
	}
}

async function shootBack() {
	if (backLoading.value) return
	backLoading.value = true
	try {
		const [media] = await chooseAndUpload(1)
		if (!media) return
		backPreview.value = mediaUrl(media.url)
		backMediaId.value = media.id
	} catch (e: any) {
		uni.showToast({ title: e?.message || '上传失败', icon: 'none' })
	} finally {
		backLoading.value = false
	}
}

async function submit() {
	if (!frontUrl.value) return uni.showToast({ title: '请上传身份证正面', icon: 'none' })
	if (!backMediaId.value) return uni.showToast({ title: '请上传身份证反面（反面）', icon: 'none' })

	if (!ocrDone.value && !name.value.trim()) return uni.showToast({ title: '未识别到证件信息，请重拍清晰的正面', icon: 'none' })
	if (phone.value && !isValidPhone(phone.value)) return uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
	submitting.value = true
	try {
		await identityApi.verify({
			image_url: frontUrl.value,
			id_image_front: frontMediaId.value || undefined,
			id_image_back: backMediaId.value || undefined,
			real_name: name.value.trim(),
			id_no: idNo.value.trim(),
			phone: phone.value.trim() || undefined,
		})
		// POST 返回裸 identity（非 {verified,identity}）——以权威 GET 复核状态，避免响应体差异。
		const res = await identityApi.my()
		verified.value = res.verified
		identity.value = res.identity
		await auth.fetchMe().catch(() => {})
		// 实名后即具备签约资格——订阅「合同待签约」通知，业务员起草合同时可推送提醒。
		requestSubscribe([WX_TMPL.CONTRACT_SIGN]).catch(() => {})
		uni.showToast({ title: '认证成功', icon: 'success' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '认证失败', icon: 'none' })
	} finally {
		submitting.value = false
	}
}

function maskId(id?: string): string {
	if (!id || id.length < 8) return id || ''
	return id.slice(0, 4) + '**********' + id.slice(-4)
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.id { padding: $ry-space-md; }
.id__done { display: flex; flex-direction: column; align-items: center; padding: 120rpx 0; }
.id__done-title { font-size: $ry-font-lg; font-weight: 600; margin-top: $ry-space-md; }
.id__done-name { font-size: $ry-font-base; margin-top: $ry-space-sm; }
.id__done-id { color: $ry-text-secondary; font-size: $ry-font-base; margin-top: 4rpx; }
.id__tip {
	background: rgba(232, 113, 58, 0.12);
	color: $ry-color-primary;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
	font-size: $ry-font-sm;
	line-height: 1.6;
}
.id__shot {
	height: 320rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	display: flex;
	align-items: center;
	justify-content: center;
	overflow: hidden;
	&--hover { opacity: 0.85; }
}
.id__shot-img { width: 100%; height: 100%; }
.id__shot-empty { display: flex; flex-direction: column; align-items: center; gap: $ry-space-sm; }
.id__shot-text { color: $ry-text-secondary; font-size: $ry-font-sm; }
.id__ocr-ok { display: block; color: $ry-color-success; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.id__field {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
	margin-bottom: $ry-space-sm;
}
.id__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: 4rpx; }
.id__input { height: 72rpx; color: $ry-text-primary; font-size: $ry-font-base; }
.id__ph { color: $ry-text-placeholder; }
.id__submit {
	margin-top: $ry-space-lg;
	background: $ry-color-primary;
	color: #fff;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	font-size: $ry-font-lg;
	&::after { border: none; }
}
.id__hint { display: block; text-align: center; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: $ry-space-sm; }
</style>
