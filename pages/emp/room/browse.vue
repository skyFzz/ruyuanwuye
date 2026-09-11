<template>
	<view class="ry-page rb">
		<!-- 面包屑 -->
		<view class="rb__crumbs">
			<text class="rb__crumb" :class="{ 'rb__crumb--link': level !== 'project' }" @tap="goProjects">项目</text>
			<template v-if="curProject">
				<text class="rb__sep">/</text>
				<text class="rb__crumb" :class="{ 'rb__crumb--link': level === 'room' }" @tap="goProperties">{{ curProject.name }}</text>
			</template>
			<template v-if="level === 'room' && curProperty">
				<text class="rb__sep">/</text>
				<text class="rb__crumb">{{ curProperty.name }}</text>
			</template>
		</view>

		<!-- 项目搜索（仅项目层）。项目不绑定业务板块/主体——业务板块在物业上，故无需过滤。 -->
		<view v-if="level === 'project'" class="rb__search">
			<input v-model="keyword" class="rb__search-input" placeholder="搜索项目名称" placeholder-class="rb__search-ph" confirm-type="search" />
		</view>

		<scroll-view scroll-y class="rb__scroll">
			<view v-if="loading" class="rb__hint">加载中…</view>

			<!-- L1 项目：按 状态(运营中→筹备中→已终止) → 业务类别(合伙→全资→运营→未归类) 两级分组，
			     与后端管理台一致。仅当有项目已归类时才显示类别子标题。-->
			<template v-else-if="level === 'project'">
				<view v-if="canManage" class="rb__acts">
					<text class="rb__act" @tap="goCreateProject">＋新建项目</text>
				</view>
				<RyEmpty v-if="filteredProjects.length === 0" :text="keyword ? '无匹配项目' : '暂无项目'" />
				<block v-for="sec in projectSections" :key="sec.key">
					<view class="rb__sec">
						<text class="rb__sec-tag" :class="'rb__pstatus--' + sec.status">{{ sec.statusLabel }}</text>
						<text class="rb__sec-n">{{ sec.total }}</text>
					</view>
					<block v-for="cat in sec.cats" :key="cat.key">
						<view v-if="cat.showHeader" class="rb__cat">{{ cat.label }}<text class="rb__cat-n"> · {{ cat.rows.length }}</text></view>
						<RyCard v-for="p in cat.rows" :key="p.id" clickable @tap="openProject(p)">
							<view class="rb__row1">
								<text class="rb__name">{{ p.name }}</text>
							</view>
							<text class="rb__meta">{{ p.property_count }} 处物业 · {{ p.room_count }} 间 · 甲方 {{ p.entity_name || '—' }}</text>
							<view v-if="canManage" class="rb__cardacts" @tap.stop>
								<text class="rb__cardact" @tap="goEditProject(p)">编辑</text>
								<text class="rb__cardact rb__cardact--danger" @tap="onDeleteProject(p)">删除</text>
							</view>
						</RyCard>
					</block>
				</block>
			</template>

			<!-- L2 物业（楼房）-->
			<template v-else-if="level === 'property'">
				<view v-if="canManage" class="rb__acts">
					<text class="rb__act" @tap="openPropertyForm(null)">＋新建楼房</text>
				</view>
				<RyEmpty v-if="properties.length === 0" text="该项目下暂无物业" />
				<RyCard v-for="pr in properties" :key="pr.id" clickable @tap="openProperty(pr)">
					<view class="rb__row1">
						<text class="rb__name">{{ pr.name }}</text>
						<text class="rb__meta">{{ pr.rooms?.length || 0 }} 间</text>
					</view>
					<text class="rb__addr">{{ addrLine(pr) }}</text>
					<view class="rb__statline">
						<text class="rb__stat rb__stat--ok">空闲 {{ statOf(pr, 'available') }}</text>
						<text class="rb__stat rb__stat--warn">维修 {{ statOf(pr, 'maintenance') }}</text>
						<text class="rb__stat rb__stat--off">停用 {{ statOf(pr, 'disabled') }}</text>
					</view>
					<view v-if="canManage" class="rb__cardacts" @tap.stop>
						<text class="rb__cardact" @tap="openPropertyForm(pr)">编辑</text>
						<text class="rb__cardact rb__cardact--danger" @tap="onDeleteProperty(pr)">删除</text>
					</view>
				</RyCard>
			</template>

			<!-- L3 房间：按房型分组（镜像后端 buildingPanel）。房型=客户端房源详情载体。 -->
			<template v-else>
				<view v-if="canManage" class="rb__acts">
					<text class="rb__act" @tap="openTypeForm(null)">＋房型</text>
					<text class="rb__act" @tap="openRoomForm(null)">＋房间</text>
					<text class="rb__act" :class="{ 'rb__act--on': selMode }" @tap="toggleSel">{{ selMode ? '退出改派' : '批量改派' }}</text>
				</view>

				<RyEmpty v-if="!curProperty || !(curProperty.rooms && curProperty.rooms.length)" text="该物业下暂无房间" />

				<view v-for="g in roomGroups" :key="g.key" class="rb__group">
					<view class="rb__group-h">
						<text class="rb__group-title">{{ g.title }}<text class="rb__group-count"> · {{ g.rooms.length }} 间</text></text>
						<text v-if="canManage && g.typeId" class="rb__group-edit" @tap="editTypeById(g.typeId)">编辑房型详情 ›</text>
					</view>
					<view class="rb__grid">
						<view
							v-for="rm in g.rooms"
							:key="rm.id"
							class="rb__cell"
							:class="[ 'rb__cell--' + rm.status, { 'rb__cell--sel': selMode && selected.has(rm.id) } ]"
							@tap="onRoomTap(rm)"
						>
							<text class="rb__cell-no">{{ rm.room_no }}</text>
							<text class="rb__cell-st">{{ statusLabel(rm.status) }}</text>
						</view>
					</view>
				</view>
			</template>
		</scroll-view>

		<!-- 批量改派条 -->
		<view v-if="selMode" class="rb__regroup ry-safe-bottom">
			<text class="rb__regroup-cnt">已选 {{ selected.size }} 间 →</text>
			<picker :range="typePickNames" @change="(e:any)=>regroupIdx=+e.detail.value">
				<view class="rb__regroup-pick">{{ regroupIdx >= 0 ? roomTypes[regroupIdx].name : '选目标房型…' }}</view>
			</picker>
			<button class="rb__regroup-go" :disabled="selected.size === 0 || regroupIdx < 0" @tap="doReassign">改派</button>
		</view>

		<!-- 房间详情弹层 -->
		<view v-if="roomModal" class="rb__mask" @tap="roomModal = null" @touchmove.stop.prevent>
			<view class="rb__sheet" @tap.stop @touchmove.stop>
				<text class="rb__sheet-title">房间详情</text>
				<view class="rb__drow"><text class="rb__dk">房间号</text><text class="rb__dv">{{ roomModal.room_no }}</text></view>
				<view class="rb__drow"><text class="rb__dk">物业</text><text class="rb__dv">{{ roomModal.property_name }}</text></view>
				<view class="rb__drow"><text class="rb__dk">收款主体</text><text class="rb__dv">{{ roomModal.entity_name || '由所属项目决定' }}</text></view>
				<view class="rb__drow"><text class="rb__dk">房型</text><text class="rb__dv">{{ roomModal.type_name || '未分配' }}</text></view>
				<view class="rb__drow"><text class="rb__dk">日均价</text><text class="rb__dv">¥{{ roomModal.daily_price }} /晚</text></view>
				<view class="rb__drow"><text class="rb__dk">短租价</text><text class="rb__dv">¥{{ roomModal.short_rent_price }} /月</text></view>
				<view class="rb__drow"><text class="rb__dk">长租价</text><text class="rb__dv">¥{{ roomModal.long_rent_price }} /月</text></view>
				<view class="rb__drow"><text class="rb__dk">占用状态</text><text class="rb__dv">{{ occLabel(roomModal.occupancy) }}</text></view>
				<view class="rb__drow"><text class="rb__dk">运营状态</text><text class="rb__dv">{{ statusLabel(roomModal.status) }}{{ roomModal.status_note ? ' · ' + roomModal.status_note : '' }}</text></view>

				<block v-if="canManage">
					<text class="rb__sheet-sub">修改状态</text>
					<view class="rb__chips">
						<text v-for="s in statusOptions" :key="s.value" class="rb__chip" :class="{ 'rb__chip--on': editStatus === s.value }" @tap="editStatus = s.value">{{ s.label }}</text>
					</view>
					<input v-model="editNote" class="rb__input" placeholder="备注（选填）" placeholder-class="rb__ph" />
					<button class="rb__btn rb__btn--ok" @tap="saveStatus">保存状态</button>
					<view class="rb__sheet-foot">
						<text class="rb__link" @tap="editRoomFromModal">编辑房间</text>
						<text class="rb__link" @tap="managePhotosFromModal">管理照片</text>
						<text class="rb__link" @tap="archiveRoomFromModal">归档房间</text>
						<text class="rb__link rb__link--danger" @tap="deleteRoomFromModal">删除房间</text>
					</view>
				</block>
			</view>
		</view>

		<!-- 房间 新建/编辑 弹层 -->
		<view v-if="roomForm" class="rb__mask" @tap="roomForm = null" @touchmove.stop.prevent>
			<view class="rb__sheet" @tap.stop @touchmove.stop>
				<text class="rb__sheet-title">{{ roomForm.id ? '编辑房间' : '新建房间' }}</text>
				<text class="rb__label">房间号</text>
				<input v-model="roomForm.room_no" class="rb__input" placeholder="如 101" placeholder-class="rb__ph" />
				<text class="rb__label">房型</text>
				<picker :range="typePickNamesWithNone" @change="(e:any)=>roomForm && (roomForm.typeIdx = +e.detail.value)">
					<view class="rb__input rb__input--picker">{{ typePickNamesWithNone[roomForm.typeIdx] }}</view>
				</picker>
				<!-- 本间照片（仅新建）：暂存选图，创建成功后上传到本间相册（排在房型默认相册之前）。 -->
				<template v-if="!roomForm.id">
					<text class="rb__label">本间照片</text>
					<view class="rb__photos">
						<image v-for="(p, i) in roomPhotos" :key="i" :src="p" class="rb__photo" mode="aspectFill" @tap="roomPhotos.splice(i, 1)" />
						<view class="rb__photo rb__photo--add" @tap="pickRoomPhotos">＋</view>
					</view>
					<text class="rb__phint">本间专属照片，展示时排在房型默认照片之前；可留空（用房型默认照片）。点图可删。</text>
				</template>
				<button class="rb__btn rb__btn--ok" @tap="saveRoom">{{ roomForm.id ? '保存' : '添加房间' }}</button>
			</view>
		</view>

		<!-- 房型 新建/编辑 弹层 -->
		<RyRoomTypeForm v-if="typeForm" :model="typeForm" @close="typeForm = null" @saved="onTypeSaved" @manage-photos="onManageTypePhotos" />

		<!-- 楼房 新建/编辑 弹层 -->
		<RyPropertyForm v-if="propForm" :model="propForm" @close="propForm = null" @saved="onPropSaved" />

		<!-- 房源相册管理弹层（列出/上传/设封面/删除；新照片，客户端只展示本相册） -->
		<view v-if="album" class="rb__mask" @tap="album = null" @touchmove.stop.prevent>
			<view class="rb__sheet" @tap.stop @touchmove.stop>
				<text class="rb__sheet-title">相册管理</text>
				<text class="rb__album-sub">{{ album.title }}</text>
				<scroll-view scroll-y class="rb__album-scroll">
					<view v-if="album.loading" class="rb__phint">加载中…</view>
					<view v-else-if="album.items.length === 0" class="rb__phint">暂无照片，点下方「＋上传照片」。</view>
					<view v-else class="rb__photos">
						<view v-for="m in album.items" :key="m.id" class="rb__gm-cell">
							<image :src="mediaUrl(m.url)" class="rb__photo" mode="aspectFill" @tap="previewPhoto(m)" />
							<text v-if="m.is_cover" class="rb__gm-cover">封面</text>
							<view class="rb__gm-acts">
								<text v-if="!m.is_cover" class="rb__gm-act" @tap="setCover(m)">设封面</text>
								<text class="rb__gm-act rb__gm-act--danger" @tap="delPhoto(m)">删除</text>
							</view>
						</view>
					</view>
				</scroll-view>
				<button class="rb__btn rb__btn--ok" :loading="album.uploading" :disabled="album.uploading" @tap="uploadToAlbum">＋上传照片</button>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { useAuthStore } from '@/shared/stores/auth'
import { PERM } from '@/shared/types/auth'
import { projectApi } from '@/shared/api/project.api'
import { propertyApi } from '@/shared/api/property.api'
import { listingMediaApi, type ListingMediaItem } from '@/shared/api/room.api'
import { mediaUrl } from '@/shared/api/config'
import { useListingUpload } from '@/shared/composables/useListingUpload'
import {
	ROOM_STATUS_LABEL, OCCUPANCY_LABEL,
	type Property, type RoomBrief, type RoomStatus, type RoomType, type RoomDetail,
} from '@/shared/types/property'
import type { ProjectRow } from '@/shared/types/project'
import type { RoomTypeModel } from '@/uni_modules/ry-ui/components/RyRoomTypeForm/RyRoomTypeForm.vue'
import type { PropertyFormModel } from '@/uni_modules/ry-ui/components/RyPropertyForm/RyPropertyForm.vue'

const auth = useAuthStore()
const canManage = computed(() => auth.has(PERM.propertyManage))

const level = ref<'project' | 'property' | 'room'>('project')
const loading = ref(false)
const projects = ref<ProjectRow[]>([])
const keyword = ref('') // 项目名搜索
const curProject = ref<ProjectRow | null>(null)
const properties = ref<Property[]>([])
const curProperty = ref<Property | null>(null)

const statusLabel = (s: any) => ROOM_STATUS_LABEL[s] ?? s
const occLabel = (o: any) => (o ? OCCUPANCY_LABEL[o] ?? o : '—')
const statusOptions: { value: RoomStatus; label: string }[] = [
	{ value: 'available', label: '空闲' },
	{ value: 'maintenance', label: '维修' },
	{ value: 'disabled', label: '停用' },
]

// ── 房型分组（镜像后端：按 room_type_id 分组；同名不同型不合并；'' = 未分配）──
const roomTypes = ref<RoomType[]>([]) // 当前物业房型（改派/新建房间用）
const typePickNames = computed(() => roomTypes.value.map((t) => t.name))
const typePickNamesWithNone = computed(() => ['（未分配）', ...roomTypes.value.map((t) => t.name)])

const roomGroups = computed(() => {
	const rooms = curProperty.value?.rooms ?? []
	const byType = new Map<string, RoomBrief[]>()
	for (const r of rooms) {
		const k = r.room_type_id ? String(r.room_type_id) : ''
		if (!byType.has(k)) byType.set(k, [])
		byType.get(k)!.push(r)
	}
	return Array.from(byType.entries()).map(([k, rs]) => {
		const r0 = rs[0]
		const bits = [r0.type_name || '未分配房型']
		if (k) {
			if (r0.bedrooms != null) bits.push(`${r0.bedrooms}室${r0.living_rooms != null ? r0.living_rooms + '厅' : ''}`)
			if (r0.area_sqm) bits.push(`${r0.area_sqm}㎡`)
			const price = r0.long_rent_price || r0.daily_price || r0.short_rent_price
			if (price) bits.push(`¥${price}`)
		}
		return { key: k || '__none__', typeId: k ? Number(k) : 0, title: bits.join(' · '), rooms: rs }
	})
})

// 关键词过滤后的项目（无分组，供 projectSections 消费）
const filteredProjects = computed(() => {
	const kw = keyword.value.trim().toLowerCase()
	if (!kw) return projects.value
	return projects.value.filter((p) => p.name.toLowerCase().includes(kw) || (p.code || '').toLowerCase().includes(kw))
})

// 两级分组：状态(运营中→筹备中→已终止) → 业务类别(合伙→全资→运营→未归类)，与后端管理台一致。
// 仅当本状态段内有项目已归类时才显示类别子标题（否则整段不带类别标题，保持简洁）。
const STATUS_GROUPS: { code: string; label: string }[] = [
	{ code: 'active', label: '运营中' },
	{ code: 'planned', label: '筹备中' },
	{ code: 'terminated', label: '已终止' },
]
const CAT_ORDER: { key: string; label: string }[] = [
	{ key: 'partnership', label: '合伙' },
	{ key: 'wholly_owned', label: '全资' },
	{ key: 'managed', label: '运营' },
	{ key: '', label: '未归类' },
]
// 类别内排序：严格复刻后端 ORDER BY 尾链 `pr.sort, pr.name, pr.id`
//（sort=后台拖拽设定的类别内序号；名称/ID 仅为稳定 tiebreak）。
function compareBySort(a: ProjectRow, b: ProjectRow): number {
	const sa = a.sort ?? 0
	const sb = b.sort ?? 0
	if (sa !== sb) return sa - sb
	const na = a.name || ''
	const nb = b.name || ''
	if (na !== nb) return na < nb ? -1 : 1
	return a.id - b.id
}
const projectSections = computed(() => {
	const byStatus = new Map<string, ProjectRow[]>()
	for (const p of filteredProjects.value) {
		const k = p.status || 'active'
		if (!byStatus.has(k)) byStatus.set(k, [])
		byStatus.get(k)!.push(p)
	}
	const sections: {
		key: string; status: string; statusLabel: string; total: number
		cats: { key: string; label: string; showHeader: boolean; rows: ProjectRow[] }[]
	}[] = []
	// 已知状态按固定顺序；未知状态兜底附后。
	const ordered = [...STATUS_GROUPS.map((s) => s.code), ...[...byStatus.keys()].filter((k) => !STATUS_GROUPS.some((s) => s.code === k))]
	for (const code of ordered) {
		const g = byStatus.get(code)
		if (!g || !g.length) continue
		const statusLabel = STATUS_GROUPS.find((s) => s.code === code)?.label || code
		const anyCat = g.some((p) => !!(p.business_type || '').trim())
		const byCat = new Map<string, ProjectRow[]>()
		for (const p of g) {
			const k = p.business_type || ''
			if (!byCat.has(k)) byCat.set(k, [])
			byCat.get(k)!.push(p)
		}
		const cats = CAT_ORDER.filter((c) => (byCat.get(c.key) || []).length > 0).map((c) => ({
			key: c.key || '__none__',
			label: c.label,
			showHeader: anyCat, // 本状态段有任一归类才显示类别子标题
			// 类别内保持后端设计的严格顺序：与后端 ORDER BY 的 `sort, name, id` 尾链一致
			// （sort=管理员在后台拖拽设定的类别内序号）。显式排序，不依赖数组到达顺序。
			rows: byCat.get(c.key)!.slice().sort(compareBySort),
		}))
		sections.push({ key: code, status: code, statusLabel, total: g.length, cats })
	}
	return sections
})

function statOf(pr: Property, s: RoomStatus): number {
	return (pr.rooms || []).filter((r) => r.status === s).length
}

async function loadProjects() {
	loading.value = true
	try {
		projects.value = await projectApi.list()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

async function loadProperties(projectId: number) {
	loading.value = true
	try {
		properties.value = await propertyApi.list(projectId)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

let pendingProject: number | null = null
onLoad((q) => {
	if (q?.project) pendingProject = Number(q.project)
})

onShow(async () => {
	if (!(await ensureAuth())) return
	await loadProjects()
	// 新建后带 project 跳回：直接进入该项目物业层
	if (pendingProject) {
		const p = projects.value.find((x) => x.id === pendingProject)
		pendingProject = null
		if (p) await openProject(p)
	} else if (level.value === 'property' && curProject.value) {
		// 从编辑项目页返回：用最新列表同步 curProject（名称/状态/甲方可能已改），再刷新物业列表。
		curProject.value = projects.value.find((x) => x.id === curProject.value!.id) ?? curProject.value
		await loadProperties(curProject.value.id)
	} else if (level.value === 'room' && curProject.value) {
		curProject.value = projects.value.find((x) => x.id === curProject.value!.id) ?? curProject.value
		await refreshCurrent()
	}
})

onPullDownRefresh(async () => {
	if (level.value === 'project') await loadProjects()
	else if (curProject.value) await loadProperties(curProject.value.id)
	uni.stopPullDownRefresh()
})

// ── 项目 新建/编辑/删除 ──
function goCreateProject() {
	uni.navigateTo({ url: '/pages/emp/project/edit' })
}
function goEditProject(p: ProjectRow) {
	uni.navigateTo({ url: `/pages/emp/project/edit?id=${p.id}` })
}
async function onDeleteProject(p: ProjectRow) {
	// 先查依赖：有楼房/房间/合同/账目历史则不可删，提示改为「终止」。
	let deps: Awaited<ReturnType<typeof projectApi.deps>> | null = null
	try {
		deps = await projectApi.deps(p.id)
	} catch (e: any) {
		return uni.showToast({ title: e?.message || '依赖检查失败', icon: 'none' })
	}
	if (!deps.can_delete) {
		return uni.showModal({ title: '不能删除', content: deps.summary || '该项目仍有楼房/房间或合同/账目历史，请改为「终止」项目。', showCancel: false })
	}
	uni.showModal({
		title: '永久删除项目',
		content: `确认永久删除「${p.name}」？此操作不可恢复。`,
		success: async (r) => {
			if (!r.confirm) return
			try {
				await projectApi.hardDelete(p.id)
				uni.showToast({ title: '已删除', icon: 'success' })
				await loadProjects()
			} catch (e: any) {
				uni.showToast({ title: e?.message || '删除失败', icon: 'none' })
			}
		},
	})
}

async function openProject(p: ProjectRow) {
	curProject.value = p
	level.value = 'property'
	await loadProperties(p.id)
}
// ── 楼房 新建/编辑/删除 ──
const propForm = ref<PropertyFormModel | null>(null)
function addrLine(pr: Property): string {
	const bits = [pr.district_name, pr.subdistrict_name, pr.address].filter(Boolean)
	return bits.length ? bits.join(' · ') : (pr.address || '—')
}
function openPropertyForm(pr: Property | null) {
	if (!curProject.value) return
	propForm.value = { projectId: curProject.value.id, projectName: curProject.value.name, source: pr }
}
async function onPropSaved() {
	propForm.value = null
	if (curProject.value) await loadProperties(curProject.value.id)
}
async function onDeleteProperty(pr: Property) {
	let deps: Awaited<ReturnType<typeof propertyApi.propertyDeps>> | null = null
	try {
		deps = await propertyApi.propertyDeps(pr.id)
	} catch (e: any) {
		return uni.showToast({ title: e?.message || '依赖检查失败', icon: 'none' })
	}
	// 有历史 → 只能归档（软删）；无依赖 → 可永久删除。
	if (!deps.can_delete) {
		return uni.showModal({
			title: '不能永久删除',
			content: (deps.summary || '该楼房仍有合同/预订/账目等历史。') + '\n是否改为「归档」（隐藏但保留历史）？',
			confirmText: '归档',
			success: async (r) => {
				if (!r.confirm) return
				try {
					await propertyApi.archiveProperty(pr.id)
					uni.showToast({ title: '已归档', icon: 'success' })
					if (curProject.value) await loadProperties(curProject.value.id)
				} catch (e: any) {
					uni.showToast({ title: e?.message || '归档失败', icon: 'none' })
				}
			},
		})
	}
	uni.showModal({
		title: '永久删除楼房',
		content: `确认永久删除「${pr.name}」？此操作不可恢复。`,
		success: async (r) => {
			if (!r.confirm) return
			try {
				await propertyApi.hardDeleteProperty(pr.id)
				uni.showToast({ title: '已删除', icon: 'success' })
				if (curProject.value) await loadProperties(curProject.value.id)
			} catch (e: any) {
				uni.showToast({ title: e?.message || '删除失败', icon: 'none' })
			}
		},
	})
}

async function openProperty(pr: Property) {
	curProperty.value = pr
	level.value = 'room'
	await loadRoomTypes(pr.id)
}
async function loadRoomTypes(propertyId: number) {
	try {
		roomTypes.value = await propertyApi.roomTypes(propertyId)
	} catch {
		roomTypes.value = []
	}
}
// 增删改后刷新当前物业的房间 + 房型
async function refreshCurrent() {
	if (!curProject.value || !curProperty.value) return
	await loadProperties(curProject.value.id)
	curProperty.value = properties.value.find((p) => p.id === curProperty.value?.id) || null
	if (curProperty.value) await loadRoomTypes(curProperty.value.id)
}
function goProjects() {
	level.value = 'project'
	curProject.value = null
	curProperty.value = null
}
function goProperties() {
	if (level.value === 'room') {
		level.value = 'property'
		curProperty.value = null
	}
}

// ── 批量改派 ──
const selMode = ref(false)
const selected = ref<Set<number>>(new Set())
const regroupIdx = ref(-1)
function toggleSel() {
	selMode.value = !selMode.value
	selected.value = new Set()
	regroupIdx.value = -1
}
async function doReassign() {
	if (selected.value.size === 0 || regroupIdx.value < 0) return
	const target = roomTypes.value[regroupIdx.value]
	try {
		await propertyApi.reassignRooms({ room_ids: [...selected.value], room_type_id: target.id })
		uni.showToast({ title: '已改派', icon: 'success' })
		toggleSel()
		await refreshCurrent()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '改派失败', icon: 'none' })
	}
}

// ── 房间详情 / 状态 / 编辑 / 归档 ──
const roomModal = ref<RoomDetail | null>(null)
const editStatus = ref<RoomStatus>('available')
const editNote = ref('')

async function onRoomTap(rm: RoomBrief) {
	if (selMode.value) {
		const s = new Set(selected.value)
		s.has(rm.id) ? s.delete(rm.id) : s.add(rm.id)
		selected.value = s
		return
	}
	try {
		const d = await propertyApi.roomDetail(rm.id)
		roomModal.value = d
		editStatus.value = d.status
		editNote.value = ''
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	}
}
async function saveStatus() {
	if (!roomModal.value) return
	try {
		await propertyApi.setStatus(roomModal.value.id, editStatus.value, editNote.value.trim())
		uni.showToast({ title: '状态已更新', icon: 'success' })
		roomModal.value = null
		await refreshCurrent()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '保存失败', icon: 'none' })
	}
}
function editRoomFromModal() {
	if (!roomModal.value) return
	const d = roomModal.value
	roomModal.value = null
	openRoomForm({ id: d.id, room_no: d.room_no, room_type_id: d.room_type_id })
}
function archiveRoomFromModal() {
	if (!roomModal.value) return
	const id = roomModal.value.id
	uni.showModal({
		title: '归档房间', content: '确认归档该房间？归档后不再出现在房源中（保留历史）。',
		success: async (r) => {
			if (!r.confirm) return
			try {
				await propertyApi.archiveRoom(id)
				uni.showToast({ title: '已归档', icon: 'success' })
				roomModal.value = null
				await refreshCurrent()
			} catch (e: any) {
				uni.showToast({ title: e?.message || '归档失败', icon: 'none' })
			}
		},
	})
}
async function deleteRoomFromModal() {
	if (!roomModal.value) return
	const id = roomModal.value.id
	let deps: Awaited<ReturnType<typeof propertyApi.roomDeps>> | null = null
	try {
		deps = await propertyApi.roomDeps(id)
	} catch (e: any) {
		return uni.showToast({ title: e?.message || '依赖检查失败', icon: 'none' })
	}
	if (!deps.can_delete) {
		return uni.showModal({ title: '不能永久删除', content: (deps.summary || '该房间仍有合同/预订/账目历史。') + '请改用「归档房间」。', showCancel: false })
	}
	uni.showModal({
		title: '永久删除房间', content: '确认永久删除该房间？此操作不可恢复。',
		success: async (r) => {
			if (!r.confirm) return
			try {
				await propertyApi.hardDeleteRoom(id)
				uni.showToast({ title: '已删除', icon: 'success' })
				roomModal.value = null
				await refreshCurrent()
			} catch (e: any) {
				uni.showToast({ title: e?.message || '删除失败', icon: 'none' })
			}
		},
	})
}

// ── 房间 新建/编辑 ──
interface RoomFormState { id?: number; room_no: string; typeIdx: number }
const roomForm = ref<RoomFormState | null>(null)
const roomPhotos = ref<string[]>([]) // 新建时暂存的本地图片路径，创建成功后上传到本间相册
function openRoomForm(seed: { id: number; room_no: string; room_type_id: number | null } | null) {
	roomPhotos.value = []
	if (seed) {
		const idx = seed.room_type_id ? roomTypes.value.findIndex((t) => t.id === seed.room_type_id) + 1 : 0
		roomForm.value = { id: seed.id, room_no: seed.room_no, typeIdx: idx < 0 ? 0 : idx }
	} else {
		roomForm.value = { room_no: '', typeIdx: 0 }
	}
}
async function pickRoomPhotos() {
	try {
		const c = await uni.chooseImage({ count: 9, sizeType: ['compressed'], sourceType: ['album', 'camera'] })
		roomPhotos.value.push(...((c.tempFilePaths as string[]) || []))
	} catch (e) { /* user cancelled */ }
}
async function saveRoom() {
	if (!roomForm.value || !curProperty.value) return
	const f = roomForm.value
	if (!f.room_no.trim()) return uni.showToast({ title: '请填写房间号', icon: 'none' })
	const typeId = f.typeIdx > 0 ? roomTypes.value[f.typeIdx - 1].id : null
	try {
		if (f.id) {
			await propertyApi.updateRoom(f.id, { room_no: f.room_no.trim(), room_type_id: typeId })
		} else {
			const { id } = await propertyApi.createRoom({ property_id: curProperty.value.id, room_no: f.room_no.trim(), room_type_id: typeId })
			// upload any staged photos to the new room's gallery (best-effort — room already created).
			if (roomPhotos.value.length && id) {
				try { await useListingUpload().uploadPaths(roomPhotos.value, 'room=' + id) }
				catch (e: any) { uni.showToast({ title: '房间已建，部分照片上传失败', icon: 'none' }) }
			}
		}
		uni.showToast({ title: '已保存', icon: 'success' })
		roomForm.value = null
		roomPhotos.value = []
		await refreshCurrent()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '保存失败', icon: 'none' })
	}
}

// ── 房源相册管理（列出/上传/设封面/删除）──
// owner = 'room=<id>' / 'room_type=<id>'（与后端一致）。客户端只展示新相册（旧照片不显示）。
interface AlbumState { owner: string; title: string; items: ListingMediaItem[]; loading: boolean; uploading: boolean }
const album = ref<AlbumState | null>(null)
async function openAlbum(owner: string, title: string) {
	album.value = { owner, title, items: [], loading: true, uploading: false }
	await refreshAlbum()
}
async function refreshAlbum() {
	if (!album.value) return
	album.value.loading = true
	try {
		album.value.items = (await listingMediaApi.list(album.value.owner)) || []
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		album.value.loading = false
	}
}
async function uploadToAlbum() {
	if (!album.value || album.value.uploading) return
	album.value.uploading = true
	try {
		const n = await useListingUpload().chooseAndUpload(album.value.owner, 9)
		if (n > 0) { uni.showToast({ title: '已上传 ' + n + ' 张', icon: 'success' }); await refreshAlbum() }
	} catch (e: any) {
		if (e?.message) uni.showToast({ title: e.message, icon: 'none' }) // ignore cancel
	} finally {
		album.value.uploading = false
	}
}
async function setCover(m: ListingMediaItem) {
	try { await listingMediaApi.setCover(m.id); await refreshAlbum() }
	catch (e: any) { uni.showToast({ title: e?.message || '设置失败', icon: 'none' }) }
}
function delPhoto(m: ListingMediaItem) {
	uni.showModal({
		title: '删除照片', content: '确认删除这张照片？', success: async (r) => {
			if (!r.confirm) return
			try { await listingMediaApi.remove(m.id); await refreshAlbum() }
			catch (e: any) { uni.showToast({ title: e?.message || '删除失败', icon: 'none' }) }
		},
	})
}
function previewPhoto(m: ListingMediaItem) {
	if (!album.value) return
	const urls = album.value.items.map((x) => mediaUrl(x.url))
	uni.previewImage({ urls, current: mediaUrl(m.url) })
}
// entry: from the room detail sheet → manage THIS room's album.
function managePhotosFromModal() {
	if (!roomModal.value) return
	const r = roomModal.value
	roomModal.value = null
	openAlbum('room=' + r.id, '房间 ' + r.room_no + '（本间照片，排在房型默认之前）')
}
// entry: RyRoomTypeForm (edit mode) asks to manage the room-type default album.
function onManageTypePhotos(typeId: number, name: string) {
	typeForm.value = null
	openAlbum('room_type=' + typeId, '房型「' + name + '」默认相册')
}

// ── 房型 新建/编辑（详情表单在 RyRoomTypeForm）──
const typeForm = ref<RoomTypeModel | null>(null)
function openTypeForm(t: RoomType | null) {
	if (!curProperty.value) return
	typeForm.value = { property_id: curProperty.value.id, source: t }
}
function editTypeById(typeId: number) {
	const t = roomTypes.value.find((x) => x.id === typeId)
	if (t) openTypeForm(t)
	else uni.showToast({ title: '房型不存在', icon: 'none' })
}
async function onTypeSaved() {
	typeForm.value = null
	await refreshCurrent()
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rb { display: flex; flex-direction: column; height: 100vh; }
.rb__crumbs { display: flex; align-items: center; flex-wrap: wrap; padding: $ry-space-sm $ry-space-md; gap: 8rpx; }
.rb__crumb { color: $ry-text-secondary; font-size: $ry-font-base; }
.rb__crumb--link { color: $ry-color-primary; }
.rb__sep { color: $ry-text-placeholder; }
.rb__search { padding: 0 $ry-space-md $ry-space-sm; }
.rb__search-input { height: 72rpx; background: $ry-bg-elevated; border-radius: 999rpx; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.rb__search-ph { color: $ry-text-placeholder; }
.rb__scroll { flex: 1; min-height: 0; padding: 0 $ry-space-md $ry-space-sm; box-sizing: border-box; }
.rb__hint { color: $ry-text-secondary; text-align: center; padding: 120rpx 0; font-size: $ry-font-base; }
.rb__row1 { display: flex; justify-content: space-between; align-items: center; }
.rb__name { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.rb__meta { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
/* 卡内操作 */
.rb__cardacts { display: flex; gap: $ry-space-lg; margin-top: $ry-space-sm; padding-top: $ry-space-sm; border-top: 2rpx solid $ry-border-color; }
.rb__cardact { color: $ry-color-primary; font-size: $ry-font-base; }
.rb__cardact--danger { color: $ry-color-error; }
/* 项目分组：状态段头 + 业务类别子标题（对齐后端管理台）*/
.rb__sec { display: flex; align-items: center; gap: $ry-space-sm; margin: $ry-space-md $ry-space-xs $ry-space-xs; }
.rb__sec-tag { font-size: $ry-font-sm; padding: 2rpx 16rpx; border-radius: $ry-radius-sm;
	&.rb__pstatus--active { color: $ry-color-success; background: rgba(52,199,89,0.16); }
	&.rb__pstatus--planned { color: $ry-color-warning; background: rgba(255,159,10,0.16); }
	&.rb__pstatus--terminated { color: $ry-text-secondary; background: $ry-bg-hover; }
}
.rb__sec-n { color: $ry-text-secondary; font-size: $ry-font-sm; }
.rb__cat { color: $ry-text-secondary; font-size: $ry-font-sm; font-weight: 600; margin: $ry-space-sm $ry-space-xs $ry-space-xs; }
.rb__cat-n { color: $ry-text-placeholder; font-weight: 400; }
.rb__addr { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.rb__statline { display: flex; gap: $ry-space-md; margin-top: $ry-space-sm; }
.rb__stat { font-size: $ry-font-sm; }
.rb__stat--ok { color: $ry-color-success; }
.rb__stat--warn { color: $ry-color-warning; }
.rb__stat--off { color: $ry-color-error; }
/* 管理操作条 */
.rb__acts { display: flex; gap: $ry-space-sm; margin-bottom: $ry-space-sm; }
.rb__act { padding: 10rpx 24rpx; border-radius: $ry-radius-md; background: $ry-bg-elevated; color: $ry-color-primary; font-size: $ry-font-sm; }
.rb__act--on { background: $ry-color-primary; color: #fff; }
/* 房型分组 */
.rb__group { margin-bottom: $ry-space-md; }
.rb__group-h { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: $ry-space-xs; }
.rb__group-title { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.rb__group-count { color: $ry-text-secondary; font-weight: 400; font-size: $ry-font-sm; }
.rb__group-edit { color: $ry-color-primary; font-size: $ry-font-sm; }
/* 房间网格 */
.rb__grid { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.rb__cell { width: calc(25% - #{$ry-space-sm} * 3 / 4); box-sizing: border-box; background: $ry-bg-elevated; border: 2rpx solid transparent; border-radius: $ry-radius-md; padding: $ry-space-sm 0; display: flex; flex-direction: column; align-items: center; gap: 4rpx; }
.rb__cell--maintenance { background: rgba(255,159,10,0.12); }
.rb__cell--disabled { opacity: 0.5; }
.rb__cell--sel { border-color: $ry-color-primary; background: rgba(232,113,58,0.16); }
.rb__cell-no { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.rb__cell-st { color: $ry-text-secondary; font-size: 20rpx; }
/* 改派条 */
.rb__regroup { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: $ry-space-sm; background: $ry-bg-elevated; padding: $ry-space-sm $ry-space-md; border-top: 2rpx solid $ry-border-color; }
.rb__regroup-cnt { color: $ry-text-secondary; font-size: $ry-font-sm; }
.rb__regroup-pick { flex: 1; height: 72rpx; line-height: 72rpx; background: $ry-bg-base; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-sm; }
.rb__regroup-go { background: $ry-color-primary; color: #fff; font-size: $ry-font-sm; height: 72rpx; line-height: 72rpx; padding: 0 $ry-space-lg; border-radius: 999rpx; &::after { border: none; } &[disabled] { opacity: 0.5; } }
/* 弹层 */
.rb__mask { position: fixed; inset: 0; background: $ry-bg-mask; z-index: 100; display: flex; align-items: flex-end; }
.rb__sheet { width: 100%; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; padding: $ry-space-md; padding-bottom: calc(env(safe-area-inset-bottom) + 24rpx); max-height: 86vh; overflow-y: auto; }
.rb__sheet-title { display: block; font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-bottom: $ry-space-sm; }
.rb__sheet-sub { display: block; color: $ry-text-primary; font-weight: 600; font-size: $ry-font-base; margin: $ry-space-md 0 $ry-space-xs; }
.rb__sheet-foot { display: flex; justify-content: space-between; margin-top: $ry-space-md; }
.rb__drow { display: flex; justify-content: space-between; padding: 8rpx 0; }
.rb__dk { color: $ry-text-secondary; font-size: $ry-font-base; }
.rb__dv { color: $ry-text-primary; font-size: $ry-font-base; }
.rb__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-sm 0 $ry-space-xs; }
.rb__phint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; line-height: 1.5; }
.rb__photos { display: flex; flex-wrap: wrap; gap: 12rpx; }
.rb__photo { width: 140rpx; height: 140rpx; border-radius: 12rpx; background: $ry-bg-hover; object-fit: cover; }
.rb__photo--add { display: flex; align-items: center; justify-content: center; font-size: 56rpx; color: $ry-text-secondary; border: 2rpx dashed $ry-border-color; }
.rb__album-sub { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: $ry-space-xs 0 $ry-space-sm; }
.rb__album-scroll { max-height: 720rpx; }
.rb__gm-cell { position: relative; width: 140rpx; }
.rb__gm-cover { position: absolute; top: 6rpx; left: 6rpx; background: rgba(0,0,0,.6); color: #fff; font-size: 20rpx; padding: 2rpx 10rpx; border-radius: 999rpx; }
.rb__gm-acts { display: flex; gap: 16rpx; justify-content: center; margin-top: 6rpx; }
.rb__gm-act { color: $ry-color-primary; font-size: $ry-font-sm; }
.rb__gm-act--danger { color: $ry-color-error; }
.rb__input { height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.rb__input--picker { line-height: 88rpx; }
.rb__ph { color: $ry-text-placeholder; }
.rb__chips { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.rb__chip { padding: 10rpx 24rpx; border-radius: $ry-radius-md; background: $ry-bg-elevated; color: $ry-text-secondary; font-size: $ry-font-sm; &--on { background: $ry-color-primary; color: #fff; } }
.rb__btn { margin-top: $ry-space-md; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-base; &::after { border: none; } }
.rb__btn--ok { background: $ry-color-primary; color: #fff; }
.rb__link { color: $ry-color-primary; font-size: $ry-font-base; }
.rb__link--danger { color: $ry-color-error; }
</style>
