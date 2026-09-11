<template>
	<!-- @touchmove.stop.prevent 于遮罩：拦住触摸滑动，避免滚动穿透到底层页面（微信小程序遮罩需显式拦截）。
	     表单区是 scroll-view，自身仍可正常滚动。 -->
	<view class="pf__mask" @tap="$emit('close')" @touchmove.stop.prevent>
		<view class="pf__sheet" @tap.stop>
			<view class="pf__head">
				<text class="pf__title">{{ isEdit ? '编辑楼房' : '新建楼房' }}</text>
				<text class="pf__close" @tap="$emit('close')">✕</text>
			</view>
			<scroll-view scroll-y class="pf__body">
				<!-- 所属项目：新建可选；编辑固定展示（不换项目） -->
				<text class="pf__label">所属项目</text>
				<view v-if="isEdit" class="pf__input pf__input--ro">{{ projectName }}</view>
				<picker v-else :range="projectNames" :value="projIdx" @change="(e:any)=>projectId = projects[+e.detail.value].id">
					<view class="pf__input pf__input--picker" :class="{ 'pf__input--ph': !projectId }">{{ projectName || '请选择项目' }}</view>
				</picker>

				<text class="pf__label">楼房名称 <text class="pf__req">*</text></text>
				<input v-model="f.name" class="pf__input" placeholder="必填，楼房地址即为名称，如 东方路1381号" placeholder-class="pf__ph" />

				<view class="pf__switch-row" @tap="toggleOperated">
					<view>
						<text class="pf__label pf__label--inline">整栋运营</text>
						<text class="pf__hint">整栋作为酒店委托运营</text>
					</view>
					<view class="pf__switch" :class="{ 'pf__switch--on': f.is_operated }"><view class="pf__switch-knob" /></view>
				</view>
				<block v-if="f.is_operated">
					<text class="pf__label">运营方 <text class="pf__req">*</text></text>
					<picker :range="operatorNames" :value="operatorIdx" @change="(e:any)=>f.operator_entity_id = operatorEntities[+e.detail.value].id">
						<view class="pf__input pf__input--picker" :class="{ 'pf__input--ph': !f.operator_entity_id }">{{ entityName(f.operator_entity_id) || '请选择运营方（优泽/文述）' }}</view>
					</picker>
				</block>

				<text class="pf__section">行政区划</text>
				<text class="pf__label">省/直辖市</text>
				<picker :range="provinceNames" :value="provIdx" @change="onPickProvince">
					<view class="pf__input pf__input--picker" :class="{ 'pf__input--ph': !f.province_id }">{{ areaName(provinces, f.province_id) || '请选择' }}</view>
				</picker>
				<text class="pf__label">区/县</text>
				<picker :range="districtNames" :disabled="!f.province_id || districts.length === 0" :value="distIdx" @change="onPickDistrict">
					<view class="pf__input pf__input--picker" :class="{ 'pf__input--ph': !f.district_id }">{{ areaName(districts, f.district_id) || (f.province_id ? '请选择区/县' : '请先选择省') }}</view>
				</picker>
				<text class="pf__label">街道/镇</text>
				<picker :range="streetNames" :disabled="!f.district_id || streets.length === 0" :value="streetIdx" @change="(e:any)=>f.subdistrict_id = streets[+e.detail.value].id">
					<view class="pf__input pf__input--picker" :class="{ 'pf__input--ph': !f.subdistrict_id }">{{ areaName(streets, f.subdistrict_id) || (f.district_id ? '请选择街道/镇' : '请先选择区/县') }}</view>
				</picker>

				<text class="pf__label">收房日期</text>
				<RyDatePicker v-model="acquiredOn" :root-portal="true" :z-index="10000" placeholder="选择日期" title="收房日期" />

				<text class="pf__label">对客形态</text>
				<picker :range="listingNames" :value="listingIdx" @change="(e:any)=>f.listing_mode = listingOpts[+e.detail.value].value">
					<view class="pf__input pf__input--picker" :class="{ 'pf__input--ph': !f.listing_mode }">{{ listingLabel(f.listing_mode) || '请选择' }}</view>
				</picker>
			</scroll-view>
			<button class="pf__save" :loading="saving" :disabled="saving" @tap="save">{{ isEdit ? '保存修改' : '创建楼房' }}</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { propertyApi } from '@/shared/api/property.api'
import { projectApi } from '@/shared/api/project.api'
import {
	LISTING_MODE_OPTIONS,
	listingModeLabel,
	type PropertyInput,
	type Property,
	type AreaNode,
	type ListingMode,
} from '@/shared/types/property'
import type { EntityLookup } from '@/shared/types/project'
import type { ProjectLookup } from '@/shared/types/property'

// model：
//   - source=Property → 编辑（落库 PATCH）
//   - source=null + projectId → 新建（落库 POST）
export interface PropertyFormModel {
	projectId: number
	projectName: string
	source?: Property | null
}
const props = defineProps<{ model: PropertyFormModel }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()

const listingOpts = LISTING_MODE_OPTIONS
const listingNames = LISTING_MODE_OPTIONS.map((x) => x.label)
const listingLabel = listingModeLabel

const isEdit = computed(() => !!props.model.source)
const saving = ref(false)
const s = props.model.source ?? null

const projectId = ref(props.model.projectId || 0)
const acquiredOn = ref((s?.acquired_on || '').slice(0, 10))

const f = reactive<PropertyInput>({
	name: s?.name ?? '',
	project_id: projectId.value,
	// entity_id 必须回填：后端 UpdateProperty 无条件写 default_entity_id，省略会被默认成 1（篡改主体）。
	entity_id: s?.entity_id,
	province_id: s?.province_id ?? null,
	// city_id 一并保留：后端 SetPropertyAreas 无条件写 city_id，省略会把已有市级清空。
	city_id: s?.city_id ?? null,
	district_id: s?.district_id ?? null,
	subdistrict_id: s?.subdistrict_id ?? null,
	listing_mode: (s?.listing_mode as ListingMode) ?? '',
	is_operated: s?.is_operated ?? false,
	operator_entity_id: s?.operator_entity_id ?? null,
})

// 对客形态选中项。缺了它 picker 的 :value 是 undefined —— 编辑已有楼房时滚轮永远停在第一项，
// 顺手一划就把 listing_mode 改成了别的业务线。listing_mode 决定这栋楼在 /api/browse/* 里
// 归到民宿/酒店/长租哪条线，改错等于房源从客户端整条消失。
const listingIdx = computed(() => Math.max(0, listingOpts.findIndex((x) => x.value === f.listing_mode)))

// 项目下拉（新建时选项目；编辑固定）
const projects = ref<ProjectLookup[]>([])
const projectNames = computed(() => projects.value.map((p) => p.name))
const projIdx = computed(() => Math.max(0, projects.value.findIndex((p) => p.id === projectId.value)))
const projectName = computed(() => props.model.projectName || projects.value.find((p) => p.id === projectId.value)?.name || '')

// 主体（运营方仅 优泽/文述）
const entities = ref<EntityLookup[]>([])
const operatorEntities = computed(() => entities.value.filter((e) => e.code === 'youze' || e.code === 'wenshu'))
const operatorNames = computed(() => operatorEntities.value.map((e) => e.name))
const operatorIdx = computed(() => Math.max(0, operatorEntities.value.findIndex((e) => e.id === f.operator_entity_id)))
const entityName = (id?: number | null) => entities.value.find((e) => e.id === id)?.name || ''

// 行政区划三级
const provinces = ref<AreaNode[]>([])
const districts = ref<AreaNode[]>([])
const streets = ref<AreaNode[]>([])
const provinceNames = computed(() => provinces.value.map((a) => a.name))
const districtNames = computed(() => districts.value.map((a) => a.name))
const streetNames = computed(() => streets.value.map((a) => a.name))
const provIdx = computed(() => Math.max(0, provinces.value.findIndex((a) => a.id === f.province_id)))
const distIdx = computed(() => Math.max(0, districts.value.findIndex((a) => a.id === f.district_id)))
const streetIdx = computed(() => Math.max(0, streets.value.findIndex((a) => a.id === f.subdistrict_id)))
const areaName = (list: AreaNode[], id?: number | null) => list.find((a) => a.id === id)?.name || ''

function toggleOperated() {
	f.is_operated = !f.is_operated
	if (!f.is_operated) f.operator_entity_id = null
	else if (!f.operator_entity_id && operatorEntities.value.length === 1) f.operator_entity_id = operatorEntities.value[0].id
}

async function onPickProvince(e: any) {
	const p = provinces.value[+e.detail.value]
	f.province_id = p.id
	f.district_id = null
	f.subdistrict_id = null
	districts.value = []
	streets.value = []
	districts.value = await propertyApi.areas({ parent: p.id })
}
async function onPickDistrict(e: any) {
	const d = districts.value[+e.detail.value]
	f.district_id = d.id
	f.subdistrict_id = null
	streets.value = await propertyApi.areas({ parent: d.id })
}

onMounted(async () => {
	// 主体 + 省份并行拉取
	try { entities.value = await projectApi.entities() } catch { entities.value = [] }
	try { provinces.value = await propertyApi.areas({ level: 2 }) } catch { provinces.value = [] }
	if (!isEdit.value) {
		try { projects.value = await propertyApi.projects() } catch { projects.value = [] }
	}
	// 编辑：回填已选区县/街道的下级列表
	if (f.province_id) {
		try { districts.value = await propertyApi.areas({ parent: f.province_id }) } catch { /* ignore */ }
	}
	if (f.district_id) {
		try { streets.value = await propertyApi.areas({ parent: f.district_id }) } catch { /* ignore */ }
	}
})

async function save() {
	if (!f.name.trim()) return uni.showToast({ title: '请填写楼房名称', icon: 'none' })
	if (!projectId.value) return uni.showToast({ title: '请选择所属项目', icon: 'none' })
	if (f.is_operated && !f.operator_entity_id) return uni.showToast({ title: '请选择运营方', icon: 'none' })
	const body: PropertyInput = {
		...f,
		name: f.name.trim(),
		address: f.name.trim(),
		project_id: projectId.value,
		acquired_on: acquiredOn.value || null,
	}
	saving.value = true
	try {
		if (props.model.source) await propertyApi.updateProperty(props.model.source.id, body)
		else await propertyApi.createProperty(body)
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
.pf__mask { position: fixed; inset: 0; background: $ry-bg-mask; z-index: 110; display: flex; align-items: flex-end; }
.pf__sheet { width: 100%; max-height: 88vh; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; display: flex; flex-direction: column; padding: $ry-space-md; box-sizing: border-box; }
.pf__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $ry-space-sm; }
.pf__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.pf__close { font-size: 36rpx; color: $ry-text-secondary; padding: 0 $ry-space-sm; }
/* flex 列中的 scroll-view 必须 min-height:0，否则被内容撑高、内部不滚动（mp-weixin flex+scroll-view 陷阱）*/
.pf__body { flex: 1; min-height: 0; }
.pf__section { display: block; font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; margin: $ry-space-md 0 $ry-space-xs; }
.pf__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-sm 0 $ry-space-xs; }
.pf__label--inline { margin: 0; }
.pf__req { color: $ry-color-error; margin-left: 4rpx; }
.pf__hint { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; }
.pf__input { height: 84rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.pf__input--picker { line-height: 84rpx; }
.pf__input--ph { color: $ry-text-placeholder; }
.pf__input--ro { color: $ry-text-secondary; }
.pf__ph { color: $ry-text-placeholder; }
.pf__switch-row { display: flex; align-items: center; justify-content: space-between; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: $ry-space-sm $ry-space-md; margin-top: $ry-space-sm; }
.pf__switch { width: 88rpx; height: 48rpx; border-radius: 999rpx; background: $ry-border-color; position: relative; flex: 0 0 auto; }
.pf__switch--on { background: $ry-color-primary; }
.pf__switch-knob { position: absolute; top: 4rpx; left: 4rpx; width: 40rpx; height: 40rpx; border-radius: 50%; background: #fff; transition: left 0.2s; }
.pf__switch--on .pf__switch-knob { left: 44rpx; }
.pf__save { margin-top: $ry-space-sm; background: $ry-color-primary; color: #fff; height: 92rpx; line-height: 92rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } &[disabled] { opacity: 0.5; } }
</style>
