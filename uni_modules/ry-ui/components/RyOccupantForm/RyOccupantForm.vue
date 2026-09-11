<template>
	<view class="ocf__mask" @tap="$emit('close')">
		<view class="ocf__sheet" @tap.stop>
			<view class="ocf__head">
				<text class="ocf__title">{{ mode === 'staff' ? '核验入住人身份证' : '添加入住人' }}</text>
				<text class="ocf__close" @tap="$emit('close')">✕</text>
			</view>

			<!-- 前台：可拍身份证自动识别（OCR）填充姓名/证号 -->
			<block v-if="mode === 'staff'">
				<view class="ocf__shot" hover-class="ocf__shot--hover" @tap="scanId">
					<image v-if="idPreview" :src="idPreview" mode="aspectFit" class="ocf__shot-img" />
					<view v-else class="ocf__shot-empty">
						<RyIcon name="id-card" :size="64" color="#636366" />
						<text class="ocf__shot-text">{{ ocrLoading ? '识别中…' : '拍摄身份证自动识别（可手动录入）' }}</text>
					</view>
				</view>
				<text v-if="ocrDone" class="ocf__ok">已识别，请核对后确认</text>
			</block>
			<view v-else class="ocf__tip">请填写入住人证件信息；前台在办理入住时核验实体证件。</view>

			<text class="ocf__label">姓名</text>
			<input v-model="name" class="ocf__input" placeholder="与证件一致" placeholder-class="ocf__ph" />

			<text class="ocf__label">证件类型</text>
			<picker :range="idTypeLabels" @change="(e:any)=>idTypeIdx=+e.detail.value">
				<view class="ocf__input ocf__input--picker">{{ idTypeLabels[idTypeIdx] }}</view>
			</picker>

			<text class="ocf__label">证件号</text>
			<input v-model="idNo" class="ocf__input" placeholder="18 位身份证号" placeholder-class="ocf__ph" maxlength="18" />

			<text class="ocf__label">手机号<text class="ocf__req">*</text></text>
			<input v-model="phone" class="ocf__input" type="number" maxlength="11" placeholder="联系手机号" placeholder-class="ocf__ph" />

			<button class="ocf__save" :loading="saving" :disabled="saving" @tap="save">
				{{ mode === 'staff' ? '确认核验' : '保存' }}
			</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { myReservationApi, reservationApi } from '@/shared/api/booking.api'
import { identityApi } from '@/shared/api/customer.api'
import { useUpload } from '@/shared/composables/useUpload'
import { mediaUrl } from '@/shared/api/config'
import { isValidIdNumber, isValidPhone } from '@/shared/utils/format'
import { ID_TYPE_OPTIONS, type IDType } from '@/shared/types/booking'

// mode='self' → 客户预登记（未核验）；mode='staff' → 前台核验（OCR/手动，已核验）。
const props = defineProps<{ mode: 'self' | 'staff'; reservationNo: string }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()

// 身份证照片走 /api/my/media（任意登录账号可传）——前台(front_desk)无 expense.submit，
// 走员工端 /api/media 会 403；customer scope 对客户与前台都可用。
const { chooseAndUpload } = useUpload({ scope: 'customer' })
const idTypeLabels = ID_TYPE_OPTIONS.map((o) => o.label)
const idTypeIdx = ref(0)
const idType = computed<IDType>(() => ID_TYPE_OPTIONS[idTypeIdx.value].value)

const name = ref('')
const idNo = ref('')
const phone = ref('')
const idPreview = ref('')
const idImageUrl = ref('') // 上传后的相对地址，用于 OCR image_url
const ocrLoading = ref(false)
const ocrDone = ref(false)
const saving = ref(false)

// 前台拍身份证 → 上传 → OCR 识别姓名/证号回填（失败不阻断，可手填）。
async function scanId() {
	if (ocrLoading.value) return
	ocrLoading.value = true
	try {
		const [media] = await chooseAndUpload(1)
		if (!media) return
		idPreview.value = mediaUrl(media.url)
		idImageUrl.value = media.url
		try {
			const r = await identityApi.ocr(media.url)
			if (r.name) name.value = r.name
			if (r.id_no) idNo.value = r.id_no
			ocrDone.value = true
		} catch (e: any) {
			uni.showToast({ title: e?.message || '识别失败，请手动录入', icon: 'none' })
		}
	} catch (e: any) {
		uni.showToast({ title: e?.message || '上传失败', icon: 'none' })
	} finally {
		ocrLoading.value = false
	}
}

async function save() {
	// 大陆身份证做本地校验；其他证件类型仅要求非空（后端仍会复核）。
	if (!name.value.trim()) return uni.showToast({ title: '请输入姓名', icon: 'none' })
	if (idType.value === 'mainland') {
		if (!isValidIdNumber(idNo.value)) return uni.showToast({ title: '请输入正确的身份证号', icon: 'none' })
	} else if (!idNo.value.trim()) {
		return uni.showToast({ title: '请输入证件号', icon: 'none' })
	}
	// 手机号必填（后端 ValidateIdentity 强制），且须为合法大陆手机号。
	if (!isValidPhone(phone.value)) return uni.showToast({ title: '请输入正确的手机号', icon: 'none' })

	saving.value = true
	try {
		const ph = phone.value.trim()
		if (props.mode === 'staff') {
			// OCR 成功才走 image_url 路径（后端以识别为准）；OCR 失败/未识别则回落手动录入，
			// 避免拍了照但 OCR 未配置(503)/识别失败(502)时反复重发 image_url 而无法手填。
			await reservationApi.verifyOccupant(props.reservationNo, ocrDone.value
				? { image_url: idImageUrl.value, id_type: idType.value, phone: ph }
				: { real_name: name.value.trim(), id_no: idNo.value.trim(), id_type: idType.value, phone: ph })
		} else {
			await myReservationApi.addOccupant(props.reservationNo, {
				real_name: name.value.trim(), id_no: idNo.value.trim(), id_type: idType.value, phone: ph,
			})
		}
		uni.showToast({ title: '已保存', icon: 'success' })
		emit('saved')
	} catch (e: any) {
		uni.showToast({ title: e?.message || '保存失败', icon: 'none' })
	} finally {
		saving.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ocf__mask { position: fixed; inset: 0; background: $ry-bg-mask; z-index: 110; display: flex; align-items: flex-end; }
.ocf__sheet { width: 100%; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; padding: $ry-space-md; padding-bottom: calc(env(safe-area-inset-bottom) + 24rpx); max-height: 88vh; overflow-y: auto; }
.ocf__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $ry-space-sm; }
.ocf__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.ocf__close { font-size: 36rpx; color: $ry-text-secondary; padding: 0 $ry-space-sm; }
.ocf__tip { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; }
.ocf__shot { height: 260rpx; background: $ry-bg-elevated; border-radius: $ry-radius-md; display: flex; align-items: center; justify-content: center; overflow: hidden; &--hover { opacity: 0.85; } }
.ocf__shot-img { width: 100%; height: 100%; }
.ocf__shot-empty { display: flex; flex-direction: column; align-items: center; gap: $ry-space-sm; }
.ocf__shot-text { color: $ry-text-secondary; font-size: $ry-font-sm; }
.ocf__ok { display: block; color: $ry-color-success; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.ocf__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-md 0 $ry-space-xs; }
.ocf__req { color: $ry-color-error; margin-left: 4rpx; }
.ocf__input { height: 84rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.ocf__input--picker { line-height: 84rpx; }
.ocf__ph { color: $ry-text-placeholder; }
.ocf__save { margin-top: $ry-space-md; background: $ry-color-primary; color: #fff; height: 92rpx; line-height: 92rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } &[disabled] { opacity: 0.5; } }
</style>
