<template>
	<!-- @touchmove.stop.prevent 于遮罩：拦住滚动穿透（scroll-view 表单区自身仍可滚动）。 -->
	<view class="rtf__mask" @tap="$emit('close')" @touchmove.stop.prevent>
		<view class="rtf__sheet" @tap.stop>
			<view class="rtf__head">
				<text class="rtf__title">{{ isEdit ? '编辑房型' : '新建房型' }}</text>
				<text class="rtf__close" @tap="$emit('close')">✕</text>
			</view>
			<scroll-view scroll-y class="rtf__body">
				<text class="rtf__label">房型名称</text>
				<input v-model="f.name" class="rtf__input" placeholder="如 外滩一线江景·复式大床" placeholder-class="rtf__ph" />

				<view class="rtf__row">
					<view class="rtf__col">
						<text class="rtf__label">日均价（元/晚）</text>
						<input v-model="f.daily_price" class="rtf__input" type="digit" placeholder="0" placeholder-class="rtf__ph" />
					</view>
					<view class="rtf__col">
						<text class="rtf__label">短租价（元/月，&lt;3月）</text>
						<input v-model="f.short_rent_price" class="rtf__input" type="digit" placeholder="0" placeholder-class="rtf__ph" />
					</view>
				</view>
				<text class="rtf__label">长租价（元/月）</text>
				<input v-model="f.long_rent_price" class="rtf__input" type="digit" placeholder="0" placeholder-class="rtf__ph" />

				<view class="rtf__row">
					<view class="rtf__col">
						<text class="rtf__label">室</text>
						<picker :range="bedroomOpts" @change="(e:any)=>f.bedrooms=+e.detail.value+1">
							<view class="rtf__input rtf__input--picker">{{ f.bedrooms != null ? f.bedrooms + '室' : '请选择' }}</view>
						</picker>
					</view>
					<view class="rtf__col">
						<text class="rtf__label">厅</text>
						<picker :range="livingOpts" @change="(e:any)=>f.living_rooms=+e.detail.value">
							<view class="rtf__input rtf__input--picker">{{ f.living_rooms != null ? f.living_rooms + '厅' : '请选择' }}</view>
						</picker>
					</view>
				</view>

				<view class="rtf__row">
					<view class="rtf__col">
						<text class="rtf__label">床位</text>
						<picker :range="bedOpts" @change="(e:any)=>f.beds=+e.detail.value+1">
							<view class="rtf__input rtf__input--picker">{{ f.beds != null ? f.beds + '床' : '请选择' }}</view>
						</picker>
					</view>
					<view class="rtf__col">
						<text class="rtf__label">可住（人）</text>
						<picker :range="occOpts" @change="(e:any)=>f.max_occupancy=+e.detail.value+1">
							<view class="rtf__input rtf__input--picker">{{ f.max_occupancy }}人</view>
						</picker>
					</view>
				</view>

				<view class="rtf__row">
					<view class="rtf__col">
						<text class="rtf__label">面积（㎡）</text>
						<input v-model="f.area_sqm" class="rtf__input" type="digit" placeholder="0" placeholder-class="rtf__ph" />
					</view>
					<view class="rtf__col">
						<text class="rtf__label">评分</text>
						<picker :range="ratingOpts" @change="(e:any)=>f.rating=Number(ratingOpts[e.detail.value])">
							<view class="rtf__input rtf__input--picker">{{ f.rating != null ? f.rating + '分' : '请选择' }}</view>
						</picker>
					</view>
				</view>

				<text class="rtf__label">房屋配置</text>
				<view class="rtf__chips">
					<text v-for="a in amenities" :key="a.value" class="rtf__chip" :class="{ 'rtf__chip--on': f.amenities.includes(a.value) }" @tap="toggleAmenity(a.value)">{{ a.label }}</text>
				</view>

				<text class="rtf__label">入住须知</text>
				<view class="rtf__chips">
					<text v-for="r in rules" :key="r" class="rtf__chip" :class="{ 'rtf__chip--on': f.house_rules.includes(r) }" @tap="toggleRule(r)">{{ r }}</text>
				</view>

				<view class="rtf__row">
					<view class="rtf__col">
						<text class="rtf__label">入住时间</text>
						<picker :range="checkInOpts" @change="(e:any)=>f.check_in_time=checkInOpts[e.detail.value]">
							<view class="rtf__input rtf__input--picker">{{ f.check_in_time || '请选择' }}</view>
						</picker>
					</view>
					<view class="rtf__col">
						<text class="rtf__label">退房时间</text>
						<picker :range="checkOutOpts" @change="(e:any)=>f.check_out_time=checkOutOpts[e.detail.value]">
							<view class="rtf__input rtf__input--picker">{{ f.check_out_time || '请选择' }}</view>
						</picker>
					</view>
				</view>

				<text class="rtf__label">房源介绍</text>
				<textarea v-model="f.description" class="rtf__textarea" placeholder="整套独立空间，拎包入住…" placeholder-class="rtf__ph" />

				<!-- 默认相册（仅新建且楼栋已存在时）：暂存选图，创建成功后作为该房型所有房间的默认照片。 -->
				<template v-if="!isEdit && !model.defer">
					<text class="rtf__label">默认相册</text>
					<view class="rtf__photos">
						<image v-for="(p, i) in typePhotos" :key="i" :src="p" class="rtf__photo" mode="aspectFill" @tap="typePhotos.splice(i, 1)" />
						<view class="rtf__photo rtf__photo--add" @tap="pickTypePhotos">＋</view>
					</view>
					<text class="rtf__phint">该房型所有房间的默认照片；房间可再加专属照片排在其前。点图可删。</text>
				</template>
				<!-- 编辑时：进入相册管理（列出/上传/设封面/删除），由父页处理。 -->
				<template v-else-if="isEdit && model.source">
					<text class="rtf__label">默认相册</text>
					<view class="rtf__manage" @tap="$emit('manage-photos', model.source.id, f.name)">管理默认相册（图片）›</view>
				</template>
			</scroll-view>
			<button class="rtf__save" :loading="saving" :disabled="saving" @tap="save">{{ model.defer ? '确定' : (isEdit ? '保存房型' : '添加房型') }}</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { propertyApi } from '@/shared/api/property.api'
import { useListingUpload } from '@/shared/composables/useListingUpload'
import { RT_AMENITIES, RT_RULES, type RoomType, type RoomTypeInput } from '@/shared/types/property'

// model：
//   - property_id>0 + source=null → 新建（直接落库）
//   - property_id>0 + source=RoomType → 编辑（直接落库）
//   - defer=true → 延迟模式：楼栋尚未创建（新建房源流程），不落库，save 时 emit('submit', input)
//     并可用 draft 预填（回填正在编辑的草稿）
export interface RoomTypeModel {
	property_id: number
	source?: RoomType | null
	defer?: boolean
	draft?: RoomTypeInput | null
}

const props = defineProps<{ model: RoomTypeModel }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void; (e: 'submit', v: RoomTypeInput): void; (e: 'manage-photos', typeId: number, name: string): void }>()

const amenities = RT_AMENITIES
const rules = RT_RULES
const isEdit = computed(() => !!props.model.source)
const saving = ref(false)

// 预填来源：编辑=已有房型；延迟模式=草稿（回填）；否则空。
const seed = props.model.source ?? props.model.draft ?? null

const bedroomOpts = Array.from({ length: 6 }, (_, i) => `${i + 1}室`)
const livingOpts = Array.from({ length: 5 }, (_, i) => `${i}厅`)
const bedOpts = Array.from({ length: 8 }, (_, i) => `${i + 1}床`)
const occOpts = Array.from({ length: 10 }, (_, i) => `${i + 1}人`)
const ratingOpts = Array.from({ length: 21 }, (_, i) => (5 - i * 0.1).toFixed(1)) // 5.0 → 3.0
const checkInOpts = ['12:00', '13:00', '14:00', '15:00', '16:00', '18:00']
const checkOutOpts = ['10:00', '11:00', '12:00', '13:00', '14:00']

const s = seed
const f = reactive<RoomTypeInput>({
	name: s?.name ?? '',
	daily_price: s?.daily_price ?? 0,
	short_rent_price: s?.short_rent_price ?? 0,
	long_rent_price: s?.long_rent_price ?? 0,
	max_occupancy: s?.max_occupancy ?? 2,
	bedrooms: s?.bedrooms ?? null,
	living_rooms: s?.living_rooms ?? null,
	beds: s?.beds ?? null,
	area_sqm: s?.area_sqm ?? null,
	rating: s?.rating ?? null,
	amenities: [...(s?.amenities ?? [])],
	house_rules: [...(s?.house_rules ?? [])],
	description: s?.description ?? '',
	check_in_time: s?.check_in_time ?? '',
	check_out_time: s?.check_out_time ?? '',
})

// 新建房型时暂存的默认相册图片（本地路径），创建成功后上传到该房型相册。
const typePhotos = ref<string[]>([])
async function pickTypePhotos() {
	try {
		const c = await uni.chooseImage({ count: 9, sizeType: ['compressed'], sourceType: ['album', 'camera'] })
		typePhotos.value.push(...((c.tempFilePaths as string[]) || []))
	} catch (e) { /* cancelled */ }
}

function toggleAmenity(v: string) {
	const i = f.amenities.indexOf(v)
	i >= 0 ? f.amenities.splice(i, 1) : f.amenities.push(v)
}
function toggleRule(v: string) {
	const i = f.house_rules.indexOf(v)
	i >= 0 ? f.house_rules.splice(i, 1) : f.house_rules.push(v)
}

async function save() {
	if (!f.name.trim()) return uni.showToast({ title: '请填写房型名称', icon: 'none' })
	// 价格/面积输入期为字符串 → 归一为数字（空/非法→0，面积→null）。
	const numOr = (v: unknown, fallback: number) => {
		const n = Number(v)
		return v === '' || v == null || isNaN(n) ? fallback : n
	}
	const body: RoomTypeInput = {
		...f, name: f.name.trim(),
		daily_price: numOr(f.daily_price, 0),
		short_rent_price: numOr(f.short_rent_price, 0),
		long_rent_price: numOr(f.long_rent_price, 0),
		area_sqm: f.area_sqm === '' || f.area_sqm == null ? null : numOr(f.area_sqm, 0),
		amenities: [...f.amenities], house_rules: [...f.house_rules],
	}
	// 延迟模式：楼栋未建，交回给调用方（新建房源流程在提交时统一落库）
	if (props.model.defer) {
		emit('submit', body)
		return
	}
	saving.value = true
	try {
		if (props.model.source) {
			await propertyApi.updateRoomType(props.model.source.id, body)
		} else {
			const { id } = await propertyApi.createRoomType(props.model.property_id, body)
			// upload staged default photos to the new room_type's gallery (best-effort).
			if (typePhotos.value.length && id) {
				try { await useListingUpload().uploadPaths(typePhotos.value, 'room_type=' + id) }
				catch (e: any) { uni.showToast({ title: '房型已建，部分照片上传失败', icon: 'none' }) }
			}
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
.rtf__mask { position: fixed; inset: 0; background: $ry-bg-mask; z-index: 110; display: flex; align-items: flex-end; }
.rtf__sheet { width: 100%; height: 88vh; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; display: flex; flex-direction: column; padding: $ry-space-md; box-sizing: border-box; }
.rtf__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: $ry-space-sm; }
.rtf__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.rtf__close { font-size: 36rpx; color: $ry-text-secondary; padding: 0 $ry-space-sm; }
/* flex 列中的 scroll-view 必须 min-height:0，否则被内容撑高、内部不滚动（mp-weixin flex+scroll-view 陷阱）*/
.rtf__body { flex: 1; min-height: 0; }
.rtf__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-sm 0 $ry-space-xs; }
.rtf__input { height: 84rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.rtf__input--picker { line-height: 84rpx; }
.rtf__ph { color: $ry-text-placeholder; }
.rtf__photos { display: flex; flex-wrap: wrap; gap: 12rpx; }
.rtf__photo { width: 140rpx; height: 140rpx; border-radius: 12rpx; background: $ry-bg-elevated; object-fit: cover; }
.rtf__photo--add { display: flex; align-items: center; justify-content: center; font-size: 56rpx; color: $ry-text-secondary; border: 2rpx dashed $ry-border-color; }
.rtf__phint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; line-height: 1.5; }
.rtf__manage { color: $ry-color-primary; font-size: $ry-font-base; padding: $ry-space-sm 0; }
.rtf__textarea { width: 100%; box-sizing: border-box; min-height: 140rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: $ry-space-sm $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.rtf__row { display: flex; gap: $ry-space-sm; }
.rtf__col { flex: 1; }
.rtf__chips { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.rtf__chip { padding: 10rpx 24rpx; border-radius: $ry-radius-md; background: $ry-bg-elevated; color: $ry-text-secondary; font-size: $ry-font-sm; &--on { background: $ry-color-primary; color: #fff; } }
.rtf__save { margin-top: $ry-space-sm; background: $ry-color-primary; color: #fff; height: 92rpx; line-height: 92rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } &[disabled] { opacity: 0.5; } }
</style>
