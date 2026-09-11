<template>
	<view class="rp">
		<!-- 已选 -->
		<view v-if="selected" class="rp__selected" @tap="open">
			<view class="rp__sel-main">
				<text class="rp__sel-room">{{ selected.property }} · {{ selected.room.room_no }}</text>
				<text class="rp__sel-type">{{ selected.room.type_name || '未分房型' }} · ¥{{ roomPrice(selected.room) }}</text>
			</view>
			<text class="rp__sel-change">更换</text>
		</view>
		<view v-else class="rp__placeholder" @tap="open">
			<text class="rp__ph-text">选择房源</text>
			<text class="rp__ph-arrow">›</text>
		</view>

		<!-- 弹层：项目 → 楼栋 → 房间 三级级联 -->
		<view v-if="show" class="rp__mask" @tap="close">
			<view class="rp__panel" @tap.stop>
				<view class="rp__panel-head">
					<text class="rp__panel-title">{{ stageTitle }}</text>
					<text class="rp__panel-close" @tap="close">关闭</text>
				</view>

				<!-- 面包屑：已选层级可点击回退 -->
				<view class="rp__crumbs">
					<text class="rp__crumb" :class="{ 'rp__crumb--on': stage === 'project' }" @tap="toStage('project')">项目</text>
					<text class="rp__crumb-sep">›</text>
					<text
						class="rp__crumb"
						:class="{ 'rp__crumb--on': stage === 'building', 'rp__crumb--muted': !curProject }"
						@tap="curProject && toStage('building')"
					>{{ curProject ? curProject.name : '楼栋' }}</text>
					<text class="rp__crumb-sep">›</text>
					<text class="rp__crumb" :class="{ 'rp__crumb--on': stage === 'room', 'rp__crumb--muted': !curBuilding }">{{ curBuilding ? curBuilding.name : '房间' }}</text>
				</view>

				<input
					v-model="keyword"
					class="rp__search"
					:placeholder="searchPlaceholder"
					placeholder-class="rp__search-ph"
					confirm-type="search"
				/>

				<scroll-view scroll-y class="rp__list">
					<view v-if="loading" class="rp__hint">加载中…</view>

					<!-- ① 项目（按业务类别固定顺序分组；组间加淡分隔线，不显示组名）-->
					<template v-else-if="stage === 'project'">
						<view v-if="projectsFiltered.length === 0" class="rp__hint">无匹配项目</view>
						<template v-for="(p, i) in projectsFiltered" :key="p.id">
							<view v-if="groupBoundary(i)" class="rp__group-div" />
							<view class="rp__row" hover-class="rp__row--hover" @tap="pickProject(p)">
								<text class="rp__row-name">{{ p.name }}</text>
								<text class="rp__row-arrow">›</text>
							</view>
						</template>
					</template>

					<!-- ② 楼栋 -->
					<template v-else-if="stage === 'building'">
						<view v-if="buildingsFiltered.length === 0" class="rp__hint">该项目下暂无可用楼栋</view>
						<view
							v-for="b in buildingsFiltered"
							:key="b.id"
							class="rp__row"
							hover-class="rp__row--hover"
							@tap="pickBuilding(b)"
						>
							<view class="rp__row-l">
								<text class="rp__row-name">{{ b.name }}</text>
								<text class="rp__row-sub">{{ b.address }}</text>
							</view>
							<view class="rp__row-r">
								<text class="rp__row-count">{{ usableRooms(b).length }} 间可选</text>
								<text class="rp__row-arrow">›</text>
							</view>
						</view>
					</template>

					<!-- ③ 房间（单元） -->
					<template v-else>
						<view v-if="roomsFiltered.length === 0" class="rp__hint">{{ keyword.trim() ? '无匹配房间' : '该楼栋暂无房间，请先在「全部房源」为其添加房间' }}</view>
						<view
							v-for="r in roomsFiltered"
							:key="r.id"
							class="rp__room"
							:class="{ 'rp__room--disabled': !roomUsable(r) }"
							hover-class="rp__room--hover"
							@tap="pickRoom(r)"
						>
							<view class="rp__room-l">
								<text class="rp__room-no">{{ r.room_no }}</text>
								<text class="rp__room-type">{{ r.type_name || '未分房型' }}</text>
							</view>
							<view class="rp__room-r">
								<text class="rp__room-price">¥{{ roomPrice(r) }}</text>
								<text v-if="r.status !== 'available'" class="rp__room-status">{{ statusLabel(r.status) }}</text>
							</view>
						</view>
					</template>
				</scroll-view>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { propertyApi } from '@/shared/api/property.api'
import {
	ROOM_STATUS_LABEL,
	orderProjectsByType,
	isProjectGroupBoundary,
	type Property,
	type ProjectLookup,
	type RoomBrief,
} from '@/shared/types/property'

export interface PickedRoom {
	property: string
	property_id: number
	entity_id: number
	project_id: number
	room: RoomBrief
}

const props = defineProps<{
	modelValue: PickedRoom | null
	// usage prop 保留仅为兼容调用方；用途已废弃(0051)，房间不再按用途过滤。
	usage?: 'hotel' | 'lease'
}>()
const emit = defineEmits<{ (e: 'update:modelValue', v: PickedRoom): void }>()

const selected = computed(() => props.modelValue)
const show = ref(false)
const loading = ref(false)
const keyword = ref('')

type Stage = 'project' | 'building' | 'room'
const stage = ref<Stage>('project')

const projects = ref<ProjectLookup[]>([])
const buildings = ref<Property[]>([]) // 当前项目下的楼栋（含 rooms）
const curProject = ref<ProjectLookup | null>(null)
const curBuilding = ref<Property | null>(null)

const statusLabel = (s: any) => ROOM_STATUS_LABEL[s] ?? s
// 价格：长租场景优先长租价，否则日均价（房间价来自所属房型）
const roomPrice = (r: RoomBrief) => r.long_rent_price || r.daily_price || 0

// 仅按运营状态判断可选（用途已废弃）
function roomUsable(r: RoomBrief): boolean {
	return r.status === 'available'
}
// 楼栋下的房间（全部；仅状态在 roomUsable 里判断）。
// ⚠️ 后端 Property.rooms 为 `omitempty`——无房间的楼栋返回时**没有 rooms 字段**（undefined）。
// 必须兜底成 []，否则模板里 usableRooms(b).length 读 undefined.length 会渲染报错，整个弹层卡在「加载中」。
function usableRooms(b: Property): RoomBrief[] {
	return b.rooms || []
}

const stageTitle = computed(() =>
	stage.value === 'project' ? '选择项目' : stage.value === 'building' ? '选择楼栋' : '选择房间'
)
const searchPlaceholder = computed(() =>
	stage.value === 'project' ? '搜索项目名称' : stage.value === 'building' ? '搜索楼栋 / 地址' : '搜索房号'
)

async function open() {
	show.value = true
	// 每次打开回到项目层，保留已加载的项目列表
	stage.value = 'project'
	keyword.value = ''
	if (projects.value.length === 0) {
		loading.value = true
		try {
			projects.value = await propertyApi.projects()
		} catch (e: any) {
			// 不吞错：拉取失败要给出提示，否则界面停在空白/「加载中」无从判断。
			uni.showToast({ title: e?.message || '项目加载失败', icon: 'none' })
		} finally {
			loading.value = false
		}
	}
}
function close() {
	show.value = false
}

function toStage(s: Stage) {
	if (s === 'building' && !curProject.value) return
	stage.value = s
	keyword.value = ''
}

async function pickProject(p: ProjectLookup) {
	curProject.value = p
	curBuilding.value = null
	stage.value = 'building'
	keyword.value = ''
	loading.value = true
	try {
		buildings.value = await propertyApi.list(p.id)
	} catch (e: any) {
		// 不吞错：某项目楼栋拉取失败（如后端 500）要提示，否则停在「加载中…」空白无从判断。
		buildings.value = []
		uni.showToast({ title: e?.message || '楼栋加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

function pickBuilding(b: Property) {
	curBuilding.value = b
	stage.value = 'room'
	keyword.value = ''
}

function pickRoom(r: RoomBrief) {
	if (!roomUsable(r)) {
		uni.showToast({ title: statusLabel(r.status) + '，不可用', icon: 'none' })
		return
	}
	const b = curBuilding.value!
	emit('update:modelValue', {
		property: b.name,
		property_id: b.id,
		entity_id: b.entity_id,
		project_id: b.project_id,
		room: r,
	})
	close()
}

const projectsFiltered = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	const base = kw
		? projects.value.filter((p) => p.name.toLowerCase().includes(kw) || (p.code || '').toLowerCase().includes(kw))
		: projects.value
	// 按业务类别固定顺序分组（组含义对用户隐藏，只体现为顺序 + 组间分隔线）。
	return orderProjectsByType(base)
})
// 第 i 项是否是新一组的起点（与前一项业务类别不同）——用于插入分隔线，不显示组名。
function groupBoundary(i: number): boolean {
	if (i === 0) return false
	return isProjectGroupBoundary(projectsFiltered.value[i - 1], projectsFiltered.value[i])
}

// 展示该项目下**全部**楼栋（含 0 间的）——与「全部房源」列表/后台一致，避免刚建的楼栋神秘消失。
// 无房间的楼栋显示「0 间可选」，点进去房间层给「无匹配房间」提示，员工可据此去补房间。
const buildingsFiltered = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	return buildings.value
		.filter((b) => !kw || b.name.toLowerCase().includes(kw) || (b.address || '').toLowerCase().includes(kw))
})

const roomsFiltered = computed(() => {
	if (!curBuilding.value) return []
	const kw = keyword.value.trim().toLowerCase()
	return usableRooms(curBuilding.value).filter((r) => !kw || r.room_no.toLowerCase().includes(kw))
})
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rp__selected,
.rp__placeholder {
	display: flex;
	justify-content: space-between;
	align-items: center;
	height: 96rpx;
	background: $ry-bg-base;
	border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md;
}
.rp__sel-room { display: block; color: $ry-text-primary; font-size: $ry-font-base; }
.rp__sel-type { color: $ry-text-secondary; font-size: $ry-font-sm; }
.rp__sel-change { color: $ry-color-primary; font-size: $ry-font-sm; }
.rp__ph-text { color: $ry-text-placeholder; font-size: $ry-font-base; }
.rp__ph-arrow { color: $ry-text-secondary; font-size: $ry-font-lg; }

.rp__mask {
	position: fixed;
	inset: 0;
	background: $ry-bg-mask;
	z-index: 100;
	display: flex;
	align-items: flex-end;
}
.rp__panel {
	width: 100%;
	height: 80vh;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg $ry-radius-lg 0 0;
	display: flex;
	flex-direction: column;
	padding: $ry-space-md;
	box-sizing: border-box;
}
.rp__panel-head { display: flex; justify-content: space-between; align-items: center; }
.rp__panel-title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.rp__panel-close { color: $ry-text-secondary; font-size: $ry-font-base; }

/* 面包屑 */
.rp__crumbs { display: flex; align-items: center; flex-wrap: wrap; margin-top: $ry-space-sm; }
.rp__crumb { color: $ry-text-secondary; font-size: $ry-font-sm; max-width: 240rpx; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rp__crumb--on { color: $ry-color-primary; font-weight: 600; }
.rp__crumb--muted { color: $ry-text-placeholder; }
.rp__crumb-sep { color: $ry-text-placeholder; font-size: $ry-font-sm; margin: 0 $ry-space-xs; }

.rp__search {
	height: 80rpx;
	background: $ry-bg-base;
	border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md;
	margin: $ry-space-sm 0;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.rp__search-ph { color: $ry-text-placeholder; }
/* flex 列中的 scroll-view 必须 min-height:0（否则被内容撑高、内部不滚动）。
   面板固定 80vh、头部/面包屑/搜索占固定高，列表吃剩余空间并在其内部滚动。 */
.rp__list { flex: 1; min-height: 0; height: 0; }
.rp__hint { color: $ry-text-secondary; text-align: center; padding: $ry-space-lg; font-size: $ry-font-base; }

/* 项目 / 楼栋行 */
.rp__row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: $ry-space-md;
	background: $ry-bg-base;
	border-radius: $ry-radius-sm;
	margin-top: $ry-space-xs;
	&--hover { background: $ry-bg-hover; }
}
/* 业务类别分组分隔线（不显示组名，仅在两组之间留一条淡线 + 间距）*/
.rp__group-div { height: 2rpx; background: $ry-border-color; margin: $ry-space-md $ry-space-sm; opacity: 0.6; }
.rp__row-l { flex: 1; min-width: 0; }
.rp__row-name { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.rp__row-sub { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.rp__row-r { display: flex; align-items: center; gap: $ry-space-xs; }
.rp__row-count { color: $ry-text-secondary; font-size: $ry-font-sm; }
.rp__row-arrow { color: $ry-text-secondary; font-size: $ry-font-lg; }

/* 房间行 */
.rp__room {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: $ry-space-sm $ry-space-md;
	background: $ry-bg-base;
	border-radius: $ry-radius-sm;
	margin-top: $ry-space-xs;
	&--hover { background: $ry-bg-hover; }
	&--disabled { opacity: 0.4; }
}
.rp__room-no { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.rp__room-type { color: $ry-text-secondary; font-size: $ry-font-sm; margin-left: $ry-space-xs; }
.rp__room-r { text-align: right; }
.rp__room-price { color: $ry-color-primary; font-size: $ry-font-base; }
.rp__room-status { color: $ry-color-warning; font-size: $ry-font-sm; margin-left: $ry-space-xs; }
</style>
