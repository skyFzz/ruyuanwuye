<template>
	<view class="ry-page pe">
		<scroll-view scroll-y class="pe__scroll">
			<view class="pe__title">{{ isEdit ? '编辑项目' : '新建项目' }}</view>

			<!-- 项目编号（编辑时只读展示）-->
			<view v-if="isEdit" class="pe__field">
				<text class="pe__label">项目编号</text>
				<view class="pe__input pe__input--ro">{{ form.code || '—' }}</view>
			</view>

			<view class="pe__field">
				<text class="pe__label">项目名称 <text class="pe__req">*</text></text>
				<input v-model="form.name" class="pe__input" placeholder="必填" placeholder-class="pe__ph" maxlength="60" />
			</view>

			<view class="pe__field">
				<text class="pe__label">业务类别</text>
				<picker :range="btNames" :value="btIdx" @change="(e:any)=>form.business_type = bizTypes[+e.detail.value].value">
					<view class="pe__input pe__input--picker">{{ btLabel(form.business_type) }}</view>
				</picker>
				<text class="pe__hint">仅用于分组/展示，不再决定收款主体</text>
			</view>

			<view class="pe__field">
				<text class="pe__label">默认收款主体 <text class="pe__req">*</text></text>
				<picker :range="entityNames" :value="entityIdx" @change="(e:any)=>form.legal_entity_id = pickEntities[+e.detail.value].id">
					<view class="pe__input pe__input--picker" :class="{ 'pe__input--ph': !form.legal_entity_id }">
						{{ entityName(form.legal_entity_id) || '请选择' }}
					</view>
				</picker>
				<text class="pe__hint">合同/预订甲方（≥3月或不拆分时用它）</text>
			</view>

			<view class="pe__field">
				<view class="pe__switch-row" @tap="toggleSplit">
					<text class="pe__label pe__label--inline">出租期拆分</text>
					<view class="pe__switch" :class="{ 'pe__switch--on': form.split_short_stay }">
						<view class="pe__switch-knob" />
					</view>
				</view>
				<text class="pe__hint">启用「出租&lt;3月走短租主体，≥3月走默认主体」</text>
			</view>

			<view v-if="form.split_short_stay" class="pe__field">
				<text class="pe__label">短租收款主体 <text class="pe__req">*</text></text>
				<picker :range="shortNames" :value="shortIdx" @change="(e:any)=>form.short_stay_entity_id = shortEntities[+e.detail.value].id">
					<view class="pe__input pe__input--picker" :class="{ 'pe__input--ph': !form.short_stay_entity_id }">
						{{ entityName(form.short_stay_entity_id) || '请选择' }}
					</view>
				</picker>
				<text class="pe__hint">出租&lt;3个月的收款主体（优泽/文述）</text>
			</view>

			<view class="pe__field">
				<text class="pe__label">状态</text>
				<picker :range="stNames" :value="stIdx" @change="(e:any)=>form.status = statuses[+e.detail.value].value">
					<view class="pe__input pe__input--picker">{{ stLabel(form.status) }}</view>
				</picker>
			</view>

			<view v-if="form.status === 'terminated'" class="pe__field">
				<text class="pe__label">终止日期</text>
				<RyDatePicker v-model="terminatedOn" placeholder="选择日期" title="终止日期" />
			</view>

			<view class="ry-safe-bottom" />
		</scroll-view>

		<view class="pe__footer ry-safe-bottom">
			<button class="pe__btn" :loading="saving" :disabled="saving" @tap="onSubmit">{{ isEdit ? '保存修改' : '创建项目' }}</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { projectApi } from '@/shared/api/project.api'
import {
	BUSINESS_TYPE_OPTIONS,
	PROJECT_STATUS_OPTIONS,
	businessTypeLabel,
	projectStatusLabel,
	type ProjectInput,
	type ProjectStatus,
	type EntityLookup,
} from '@/shared/types/project'
import { ApiError } from '@/shared/types/api'

const bizTypes = BUSINESS_TYPE_OPTIONS
const btNames = BUSINESS_TYPE_OPTIONS.map((x) => x.label)
const statuses = PROJECT_STATUS_OPTIONS
const stNames = PROJECT_STATUS_OPTIONS.map((x) => x.label)
const btLabel = businessTypeLabel
const stLabel = projectStatusLabel

let projectId = 0
const isEdit = ref(false)
const saving = ref(false)
const terminatedOn = ref('') // 单独持有（终止时随 form.terminated_on 提交）

const form = reactive<ProjectInput>({
	code: '',
	name: '',
	legal_entity_id: 0,
	business_type: '',
	status: 'active' as ProjectStatus,
	terminated_on: null,
	split_short_stay: false,
	short_stay_entity_id: null,
	sort: 0,
})

// 收款主体下拉：全部主体（排除 unassigned 占位）；短租主体仅 优泽/文述（运营主体）。
const entities = ref<EntityLookup[]>([])
const pickEntities = computed(() => entities.value.filter((e) => e.code !== 'unassigned'))
const shortEntities = computed(() => entities.value.filter((e) => e.code === 'youze' || e.code === 'wenshu'))
const entityNames = computed(() => pickEntities.value.map((e) => e.name))
const shortNames = computed(() => shortEntities.value.map((e) => e.name))
const entityName = (id?: number | null) => entities.value.find((e) => e.id === id)?.name || ''
const btIdx = computed(() => Math.max(0, bizTypes.findIndex((x) => x.value === (form.business_type || ''))))
const stIdx = computed(() => Math.max(0, statuses.findIndex((x) => x.value === form.status)))
const entityIdx = computed(() => Math.max(0, pickEntities.value.findIndex((e) => e.id === form.legal_entity_id)))
const shortIdx = computed(() => Math.max(0, shortEntities.value.findIndex((e) => e.id === form.short_stay_entity_id)))

function toggleSplit() {
	form.split_short_stay = !form.split_short_stay
	if (!form.split_short_stay) form.short_stay_entity_id = null
	// 开启拆分且只有一个可选短租主体时自动选中
	else if (!form.short_stay_entity_id && shortEntities.value.length === 1) form.short_stay_entity_id = shortEntities.value[0].id
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	projectId = Number(q?.id) || 0
	isEdit.value = !!projectId
	try {
		entities.value = await projectApi.entities()
	} catch {
		entities.value = []
	}
	if (projectId) {
		try {
			const d = await projectApi.detail(projectId)
			const p = d.project
			form.code = p.code
			form.name = p.name
			form.legal_entity_id = p.entity_id
			form.business_type = p.business_type || ''
			form.status = (p.status as ProjectStatus) || 'active'
			form.split_short_stay = !!p.split_short_stay
			form.short_stay_entity_id = p.short_stay_entity_id ?? null
			form.sort = p.sort ?? 0
			terminatedOn.value = (p.terminated_on || '').slice(0, 10)
		} catch (e: any) {
			uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
		}
	}
})

async function onSubmit() {
	if (!form.name.trim()) return uni.showToast({ title: '请填写项目名称', icon: 'none' })
	if (!form.legal_entity_id) return uni.showToast({ title: '请选择默认收款主体', icon: 'none' })
	if (form.split_short_stay && !form.short_stay_entity_id) return uni.showToast({ title: '请选择短租收款主体', icon: 'none' })
	const body: ProjectInput = {
		...form,
		name: form.name.trim(),
		terminated_on: form.status === 'terminated' ? terminatedOn.value || null : null,
	}
	saving.value = true
	try {
		if (isEdit.value) {
			await projectApi.update(projectId, body)
			uni.showToast({ title: '已保存', icon: 'success' })
		} else {
			await projectApi.create(body)
			uni.showToast({ title: '已创建', icon: 'success' })
		}
		setTimeout(() => uni.navigateBack(), 700)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '保存失败，请重试'
		uni.showModal({ title: '保存失败', content: msg, showCancel: false })
	} finally {
		saving.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.pe { height: 100vh; display: flex; flex-direction: column; }
.pe__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.pe__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-bottom: $ry-space-md; }
.pe__field { margin-bottom: $ry-space-lg; }
.pe__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.pe__label--inline { margin-bottom: 0; }
.pe__req { color: $ry-color-error; margin-left: 4rpx; }
.pe__hint { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.pe__input { height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.pe__input--picker { line-height: 88rpx; }
.pe__input--ph { color: $ry-text-placeholder; }
.pe__input--ro { color: $ry-text-secondary; }
.pe__ph { color: $ry-text-placeholder; }
.pe__switch-row { display: flex; align-items: center; justify-content: space-between; height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; }
.pe__switch { width: 88rpx; height: 48rpx; border-radius: 999rpx; background: $ry-border-color; position: relative; transition: background 0.2s; }
.pe__switch--on { background: $ry-color-primary; }
.pe__switch-knob { position: absolute; top: 4rpx; left: 4rpx; width: 40rpx; height: 40rpx; border-radius: 50%; background: #fff; transition: left 0.2s; }
.pe__switch--on .pe__switch-knob { left: 44rpx; }
.pe__footer { padding: $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; }
.pe__btn { background: $ry-color-primary; color: #fff; height: 92rpx; line-height: 92rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
