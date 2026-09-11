<template>
	<view class="rl ry-page">
		<!-- 顶部：搜索 + 筛选入口 -->
		<view class="rl__top">
			<view class="rl__search">
				<RyIcon name="search" :size="32" color="#636366" />
				<input
					v-model="keyword"
					class="rl__search-input"
					placeholder="小区 / 商圈 / 地铁"
					placeholder-class="rl__ph"
					confirm-type="search"
					@confirm="reload"
				/>
				<view v-if="keyword" class="rl__search-clear" @tap="clearKeyword"><RyIcon name="close" :size="30" color="#636366" /></view>
			</view>
			<view class="rl__filter-btn" @tap="openSheet">
				<RyIcon name="sliders" :size="36" :color="activeCount ? '#E8713A' : '#AEAEB2'" />
				<view v-if="activeCount" class="rl__filter-badge">{{ activeCount }}</view>
			</view>
		</view>

		<!-- 住宿类型分段 -->
		<scroll-view scroll-x class="rl__modes" :show-scrollbar="false">
			<view
				v-for="m in modeOptions"
				:key="m.value"
				class="rl__mode"
				:class="{ 'rl__mode--on': mode === m.value }"
				@tap="switchMode(m.value)"
			>{{ m.label }}</view>
		</scroll-view>

		<!-- 快捷排序 + 区域 + 近地铁 -->
		<scroll-view scroll-x class="rl__quick" :show-scrollbar="false">
			<view class="rl__quick-row">
				<RyChip :label="districtChipLabel" icon="map-pin" :active="!!query.district_id" @tap="openSheet" />
				<view class="rl__divider" />
				<RyChip
					v-for="s in sortOptions"
					:key="s.value"
					:label="s.label"
					:icon="s.icon"
					:active="sort === s.value"
					@tap="setSort(s.value)"
				/>
				<view class="rl__divider" />
				<RyChip label="近地铁" icon="metro" :active="!!query.near_metro" @tap="toggleNearMetro" />
				<RyChip v-if="canInstant" label="可立即预订" icon="check-circle" :active="!!query.instant_book" @tap="toggleInstant" />
			</view>
		</scroll-view>

		<!-- 结果列表 -->
		<scroll-view scroll-y class="rl__list">
			<view class="rl__count" v-if="!loading">
				共 {{ rooms.length }} 套{{ modeLabel }}
				<text v-if="activeCount" class="rl__count-reset" @tap="resetAll">清除筛选</text>
			</view>
			<RyListSkeleton v-if="loading && rooms.length === 0" :rows="4" />
			<RyEmpty v-else-if="rooms.length === 0" icon="search-x" text="没有符合条件的房源">
				<button v-if="activeCount" class="rl__empty-reset" @tap="resetAll">重置筛选条件</button>
			</RyEmpty>

			<RyRoomCard v-for="r in rooms" :key="r.id" :room="r" @tap="goDetail">
				<template #action>
					<view class="rl__card-meta">
						<view v-if="r.rating" class="rl__rating">
							<RyIcon name="star" :size="26" color="#FF9F0A" :fill="true" />
							<text class="rl__rating-num">{{ r.rating }}</text>
						</view>
						<view v-if="r.metro_minutes" class="rl__metro">
							<RyIcon name="metro" :size="26" color="#AEAEB2" />
							<text class="rl__metro-txt">{{ r.metro_minutes }}分钟</text>
						</view>
					</view>
				</template>
			</RyRoomCard>
			<view v-if="rooms.length > 0" class="rl__end">已显示全部结果</view>
		</scroll-view>

		<!-- 高级筛选 弹层 -->
		<view v-if="sheetOpen" class="rl__mask" @tap="closeSheet" />
		<view class="rl__sheet" :class="{ 'rl__sheet--open': sheetOpen }">
			<view class="rl__sheet-head">
				<text class="rl__sheet-title">筛选</text>
				<view class="rl__sheet-close" @tap="closeSheet"><RyIcon name="close" :size="40" color="#AEAEB2" /></view>
			</view>

			<scroll-view scroll-y class="rl__sheet-body">
				<!-- 区域（区县 → 街道） -->
				<view class="rl__section">
					<text class="rl__section-title">区域</text>
					<view class="rl__chips">
						<RyChip label="不限" :active="draft.districtId === 0" @tap="pickDistrict(0)" />
						<RyChip
							v-for="d in areaTree"
							:key="d.id"
							:label="d.name"
							:active="draft.districtId === d.id"
							@tap="pickDistrict(d.id)"
						/>
					</view>
					<!-- 街道（选定区县后出现） -->
					<view v-if="subdistricts.length" class="rl__chips rl__chips--sub">
						<RyChip label="全部街道" :active="draft.subdistrictId === 0" @tap="draft.subdistrictId = 0" />
						<RyChip
							v-for="s in subdistricts"
							:key="s.id"
							:label="s.name"
							:active="draft.subdistrictId === s.id"
							@tap="draft.subdistrictId = s.id"
						/>
					</view>
				</view>

				<!-- 价格区间 -->
				<view class="rl__section">
					<text class="rl__section-title">价格（{{ priceUnit }}）</text>
					<view class="rl__price-inputs">
						<input v-model="draft.priceMin" class="rl__price-input" type="digit" placeholder="最低" placeholder-class="rl__ph" />
						<text class="rl__price-sep">—</text>
						<input v-model="draft.priceMax" class="rl__price-input" type="digit" placeholder="最高" placeholder-class="rl__ph" />
					</view>
					<view class="rl__chips">
						<RyChip
							v-for="band in priceBands"
							:key="band.label"
							:label="band.label"
							:active="draft.priceMin === String(band.min ?? '') && draft.priceMax === String(band.max ?? '')"
							@tap="pickBand(band)"
						/>
					</view>
				</view>

				<!-- 户型 -->
				<view class="rl__section">
					<text class="rl__section-title">户型</text>
					<view class="rl__chips">
						<RyChip label="不限" :active="draft.bedrooms === 0" @tap="draft.bedrooms = 0" />
						<RyChip label="一居" :active="draft.bedrooms === 1" @tap="draft.bedrooms = 1" />
						<RyChip label="两居" :active="draft.bedrooms === 2" @tap="draft.bedrooms = 2" />
						<RyChip label="三居及以上" :active="draft.bedrooms === 3" @tap="draft.bedrooms = 3" />
					</view>
				</view>

				<!-- 入住人数（民宿/短租才有意义） -->
				<view v-if="showGuests" class="rl__section">
					<text class="rl__section-title">入住人数</text>
					<view class="rl__stepper">
						<view class="rl__step-btn" :class="{ 'rl__step-btn--off': draft.guests <= 0 }" @tap="decGuests">
							<RyIcon name="close" :size="28" color="#FFFFFF" />
						</view>
						<text class="rl__step-val">{{ draft.guests > 0 ? draft.guests + ' 人' : '不限' }}</text>
						<view class="rl__step-btn" @tap="incGuests">
							<RyIcon name="plus" :size="28" color="#FFFFFF" />
						</view>
					</view>
				</view>

				<!-- 评分 -->
				<view class="rl__section">
					<text class="rl__section-title">评分</text>
					<view class="rl__chips">
						<RyChip label="不限" :active="draft.minRating === 0" @tap="draft.minRating = 0" />
						<RyChip label="4.0+" :active="draft.minRating === 4" @tap="draft.minRating = 4" />
						<RyChip label="4.5+" :active="draft.minRating === 4.5" @tap="draft.minRating = 4.5" />
						<RyChip label="4.8+" :active="draft.minRating === 4.8" @tap="draft.minRating = 4.8" />
					</view>
				</view>

				<!-- 设施 -->
				<view class="rl__section">
					<text class="rl__section-title">设施（已选 {{ draft.amenities.length }}）</text>
					<view class="rl__chips">
						<RyChip
							v-for="a in amenityOptions"
							:key="a.key"
							:label="a.name"
							:icon="a.icon"
							:active="draft.amenities.includes(a.key)"
							@tap="toggleAmenity(a.key)"
						/>
					</view>
				</view>
			</scroll-view>

			<view class="rl__sheet-foot ry-safe-bottom">
				<button class="rl__btn-reset" @tap="resetDraft">重置</button>
				<button class="rl__btn-apply" @tap="applyDraft">查看 {{ previewCount }} 套房源</button>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed, reactive, watch } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { roomApi } from '@/shared/api/room.api'
import { AMENITY_OPTIONS } from '@/shared/types/room'
import type { AmenityKey, AreaNode, RentMode, RoomListItem, RoomQuery, RoomSort } from '@/shared/types/room'
import type { IconName } from '@/uni_modules/ry-ui/components/RyIcon/icons'

const rooms = ref<RoomListItem[]>([])
const loading = ref(false)
const keyword = ref('')
const mode = ref<RentMode | ''>('')
const sort = ref<RoomSort>('recommended')
const sheetOpen = ref(false)
const previewCount = ref(0)
const amenityOptions = AMENITY_OPTIONS

// 区域树（区县 → 街道）
const areaTree = ref<AreaNode[]>([])
// 当前草稿选中的街道子列表（随所选区县联动）
const subdistricts = computed<AreaNode[]>(() => {
	const d = areaTree.value.find((a) => a.id === draft.districtId)
	return d?.children ?? []
})

// 已应用的高级筛选（价格/户型/人数/评分/设施 + near_metro/instant_book）
const query = reactive<RoomQuery>({})

const modeOptions: { value: RentMode | ''; label: string }[] = [
	{ value: '', label: '不限' },
	{ value: 'daily', label: '民宿' },
	{ value: 'short', label: '短租' },
	{ value: 'long', label: '长租' },
	{ value: 'sale', label: '出售' },
]
const sortOptions: { value: RoomSort; label: string; icon: IconName }[] = [
	{ value: 'recommended', label: '推荐', icon: 'award' },
	{ value: 'price_asc', label: '价格', icon: 'arrow-up-down' },
	{ value: 'rating', label: '好评', icon: 'star' },
	{ value: 'latest', label: '最新', icon: 'clock' },
]

const modeLabel = computed(() => modeOptions.find((m) => m.value === mode.value)?.label.replace('不限', '房源') || '房源')

// 快捷栏区域按钮文案：已选街道>区县>「区域」
const districtChipLabel = computed(() => {
	if (query.subdistrict_id) {
		for (const d of areaTree.value) {
			const s = d.children?.find((c) => c.id === query.subdistrict_id)
			if (s) return s.name
		}
	}
	if (query.district_id) {
		const d = areaTree.value.find((a) => a.id === query.district_id)
		if (d) return d.name
	}
	return '区域'
})
const canInstant = computed(() => mode.value === '' || mode.value === 'daily' || mode.value === 'short')
const showGuests = computed(() => mode.value === '' || mode.value === 'daily' || mode.value === 'short')

const priceUnit = computed(() => {
	if (mode.value === 'long') return '元/月'
	if (mode.value === 'sale') return '万'
	return '元/晚'
})
const priceBands = computed<{ label: string; min?: number; max?: number }[]>(() => {
	if (mode.value === 'long')
		return [
			{ label: '5千以下', max: 5000 },
			{ label: '5千-8千', min: 5000, max: 8000 },
			{ label: '8千-1.2万', min: 8000, max: 12000 },
			{ label: '1.2万以上', min: 12000 },
		]
	if (mode.value === 'sale')
		return [
			{ label: '500万以下', max: 5000000 },
			{ label: '500-800万', min: 5000000, max: 8000000 },
			{ label: '800万以上', min: 8000000 },
		]
	return [
		{ label: '400以下', max: 400 },
		{ label: '400-500', min: 400, max: 500 },
		{ label: '500-600', min: 500, max: 600 },
		{ label: '600以上', min: 600 },
	]
})

// 弹层内的草稿状态（点「查看」才应用）
const draft = reactive({
	districtId: 0, // 区县 admin_area id，0=不限
	subdistrictId: 0, // 街道 id，0=不限
	priceMin: '',
	priceMax: '',
	bedrooms: 0,
	guests: 0,
	minRating: 0,
	amenities: [] as AmenityKey[],
})

function pickDistrict(id: number) {
	if (draft.districtId === id) return
	draft.districtId = id
	draft.subdistrictId = 0 // 切区县时清街道
}

// 顶部 badge：已应用的高级筛选项数量
const activeCount = computed(() => {
	let n = 0
	if (query.district_id) n++
	if (query.subdistrict_id) n++
	if (query.price_min != null || query.price_max != null) n++
	if (query.bedrooms) n++
	if (query.guests) n++
	if (query.min_rating) n++
	if (query.amenities?.length) n += query.amenities.length
	if (query.near_metro) n++
	if (query.instant_book) n++
	return n
})

function buildQuery(useDraft: boolean): RoomQuery {
	const q: RoomQuery = {
		keyword: keyword.value || undefined,
		mode: mode.value,
		sort: sort.value,
		near_metro: query.near_metro,
		instant_book: query.instant_book,
	}
	const src = useDraft ? draftToQuery() : query
	q.district_id = src.district_id
	q.subdistrict_id = src.subdistrict_id
	q.price_min = src.price_min
	q.price_max = src.price_max
	q.bedrooms = src.bedrooms
	q.guests = src.guests
	q.min_rating = src.min_rating
	q.amenities = src.amenities
	return q
}

function draftToQuery(): RoomQuery {
	return {
		district_id: draft.districtId || undefined,
		subdistrict_id: draft.subdistrictId || undefined,
		price_min: draft.priceMin ? Number(draft.priceMin) : undefined,
		price_max: draft.priceMax ? Number(draft.priceMax) : undefined,
		bedrooms: draft.bedrooms || undefined,
		guests: draft.guests || undefined,
		min_rating: draft.minRating || undefined,
		amenities: draft.amenities.length ? draft.amenities.slice() : undefined,
	}
}

async function load() {
	loading.value = true
	try {
		const r = await roomApi.list(buildQuery(false))
		rooms.value = r.list
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}
function reload() {
	load()
}

function switchMode(m: RentMode | '') {
	if (mode.value === m) return
	mode.value = m
	// 切换类型时清掉与价格相关的筛选（单位变了）
	query.price_min = undefined
	query.price_max = undefined
	draft.priceMin = ''
	draft.priceMax = ''
	if (!canInstant.value) query.instant_book = undefined
	load()
}
function setSort(s: RoomSort) {
	sort.value = s
	load()
}
function toggleNearMetro() {
	query.near_metro = !query.near_metro
	load()
}
function toggleInstant() {
	query.instant_book = !query.instant_book
	load()
}
function clearKeyword() {
	keyword.value = ''
	load()
}

// ── 弹层 ──
function openSheet() {
	// 用已应用值回填草稿
	draft.districtId = query.district_id ?? 0
	draft.subdistrictId = query.subdistrict_id ?? 0
	draft.priceMin = query.price_min != null ? String(query.price_min) : ''
	draft.priceMax = query.price_max != null ? String(query.price_max) : ''
	draft.bedrooms = query.bedrooms ?? 0
	draft.guests = query.guests ?? 0
	draft.minRating = query.min_rating ?? 0
	draft.amenities = query.amenities ? query.amenities.slice() : []
	sheetOpen.value = true
	updatePreview()
}
function closeSheet() {
	sheetOpen.value = false
}
function pickBand(band: { min?: number; max?: number }) {
	draft.priceMin = band.min != null ? String(band.min) : ''
	draft.priceMax = band.max != null ? String(band.max) : ''
}
function toggleAmenity(key: AmenityKey) {
	const i = draft.amenities.indexOf(key)
	if (i >= 0) draft.amenities.splice(i, 1)
	else draft.amenities.push(key)
}
function incGuests() {
	draft.guests = Math.min(draft.guests + 1, 10)
}
function decGuests() {
	draft.guests = Math.max(draft.guests - 1, 0)
}
function resetDraft() {
	draft.districtId = 0
	draft.subdistrictId = 0
	draft.priceMin = ''
	draft.priceMax = ''
	draft.bedrooms = 0
	draft.guests = 0
	draft.minRating = 0
	draft.amenities = []
}
function applyDraft() {
	const d = draftToQuery()
	query.district_id = d.district_id
	query.subdistrict_id = d.subdistrict_id
	query.price_min = d.price_min
	query.price_max = d.price_max
	query.bedrooms = d.bedrooms
	query.guests = d.guests
	query.min_rating = d.min_rating
	query.amenities = d.amenities
	sheetOpen.value = false
	load()
}
function resetAll() {
	resetDraft()
	query.district_id = undefined
	query.subdistrict_id = undefined
	query.price_min = undefined
	query.price_max = undefined
	query.bedrooms = undefined
	query.guests = undefined
	query.min_rating = undefined
	query.amenities = undefined
	query.near_metro = undefined
	query.instant_book = undefined
	load()
}

// 弹层内实时预览命中数量
async function updatePreview() {
	try {
		const r = await roomApi.list(buildQuery(true))
		previewCount.value = r.list.length
	} catch (e) {
		previewCount.value = 0
	}
}
// 草稿变化时刷新预览
watch(
	() => [
		draft.districtId,
		draft.subdistrictId,
		draft.priceMin,
		draft.priceMax,
		draft.bedrooms,
		draft.guests,
		draft.minRating,
		draft.amenities.length,
	],
	() => {
		if (sheetOpen.value) updatePreview()
	}
)

onLoad(async (opts) => {
	if (opts?.mode) mode.value = opts.mode as RentMode
	if (opts?.homestay) {
		mode.value = 'daily'
	}
	if (opts?.keyword) keyword.value = opts.keyword
	// 加载区域树（区县→街道），失败不阻断列表
	roomApi.areas().then((t) => (areaTree.value = t)).catch(() => {})
	load()
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goDetail(id: number) {
	const room = rooms.value.find((x) => x.id === id)
	const url = room?.is_homestay ? `/pages/room/homestay?id=${id}` : `/pages/room/detail?id=${id}`
	uni.navigateTo({ url })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rl { display: flex; flex-direction: column; height: 100vh; }

/* 顶部搜索 */
.rl__top { display: flex; align-items: center; padding: $ry-space-sm $ry-space-md; gap: $ry-space-sm; }
.rl__search {
	flex: 1;
	display: flex;
	align-items: center;
	height: 72rpx;
	background: $ry-bg-elevated;
	border-radius: 999rpx;
	padding: 0 $ry-space-md;
}
.rl__search-input { flex: 1; color: $ry-text-primary; font-size: $ry-font-base; margin: 0 $ry-space-xs; }
.rl__search-clear { padding: 4rpx; display: flex; align-items: center; }
.rl__ph { color: $ry-text-placeholder; }
.rl__filter-btn {
	width: 72rpx;
	height: 72rpx;
	border-radius: $ry-radius-md;
	background: $ry-bg-elevated;
	display: flex;
	align-items: center;
	justify-content: center;
	position: relative;
}
.rl__filter-badge {
	position: absolute;
	top: -6rpx;
	right: -6rpx;
	min-width: 32rpx;
	height: 32rpx;
	padding: 0 8rpx;
	background: $ry-color-primary;
	color: #fff;
	font-size: 20rpx;
	line-height: 32rpx;
	text-align: center;
	border-radius: 16rpx;
}

/* 类型分段 */
.rl__modes { white-space: nowrap; padding: 0 $ry-space-md; }
.rl__mode {
	display: inline-block;
	padding: 12rpx 8rpx;
	margin-right: $ry-space-lg;
	font-size: $ry-font-lg;
	color: $ry-text-secondary;
	position: relative;
	&--on {
		color: $ry-text-primary;
		font-weight: 700;
	}
	&--on::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 40rpx;
		height: 6rpx;
		border-radius: 3rpx;
		background: $ry-color-primary;
	}
}

/* 快捷排序 */
.rl__quick { white-space: nowrap; padding: $ry-space-sm $ry-space-md; }
.rl__quick-row { display: inline-flex; align-items: center; gap: $ry-space-sm; }
.rl__divider { width: 2rpx; height: 40rpx; background: $ry-border-color; margin: 0 4rpx; }

/* 列表 */
.rl__list { flex: 1; padding: 0 $ry-space-md; box-sizing: border-box; }
.rl__count {
	display: flex;
	justify-content: space-between;
	align-items: center;
	color: $ry-text-secondary;
	font-size: $ry-font-sm;
	padding: $ry-space-sm 0;
}
.rl__count-reset { color: $ry-color-primary; }
.rl__card-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 6rpx; }
.rl__rating { display: flex; align-items: center; }
.rl__rating-num { color: $ry-color-warning; font-size: $ry-font-sm; font-weight: 600; margin-left: 4rpx; }
.rl__metro { display: flex; align-items: center; }
.rl__metro-txt { color: $ry-text-secondary; font-size: $ry-font-sm; margin-left: 4rpx; }
.rl__end { text-align: center; color: $ry-text-placeholder; font-size: $ry-font-sm; padding: $ry-space-md 0; }
.rl__empty-reset {
	margin-top: $ry-space-md;
	background: $ry-color-primary;
	color: #fff;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	&::after { border: none; }
}

/* 弹层 */
.rl__mask {
	position: fixed;
	inset: 0;
	background: $ry-bg-mask;
	z-index: 100;
}
.rl__sheet {
	position: fixed;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 101;
	background: $ry-bg-base;
	border-radius: $ry-radius-lg $ry-radius-lg 0 0;
	transform: translateY(100%);
	transition: transform 0.25s ease;
	max-height: 82vh;
	display: flex;
	flex-direction: column;
	&--open { transform: translateY(0); }
}
.rl__sheet-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: $ry-space-md;
	border-bottom: 2rpx solid $ry-border-color;
}
.rl__sheet-title { font-size: $ry-font-lg; font-weight: 700; }
.rl__sheet-close { padding: 8rpx; display: flex; align-items: center; }
.rl__sheet-body { padding: 0 $ry-space-md; flex: 1; }
.rl__section { padding: $ry-space-md 0; border-bottom: 2rpx solid $ry-border-color; }
.rl__section-title { display: block; font-size: $ry-font-base; font-weight: 600; margin-bottom: $ry-space-sm; }
.rl__chips { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.rl__chips--sub {
	margin-top: $ry-space-sm;
	padding-top: $ry-space-sm;
	border-top: 2rpx dashed $ry-border-color;
}
.rl__price-inputs { display: flex; align-items: center; margin-bottom: $ry-space-sm; }
.rl__price-input {
	flex: 1;
	height: 80rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	text-align: center;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.rl__price-sep { margin: 0 $ry-space-md; color: $ry-text-secondary; }
.rl__stepper { display: flex; align-items: center; gap: $ry-space-lg; }
.rl__step-btn {
	width: 64rpx;
	height: 64rpx;
	border-radius: 50%;
	background: $ry-color-primary;
	display: flex;
	align-items: center;
	justify-content: center;
	&--off { background: $ry-bg-hover; }
}
.rl__step-val { font-size: $ry-font-lg; min-width: 120rpx; text-align: center; }
.rl__sheet-foot {
	display: flex;
	gap: $ry-space-md;
	padding: $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.rl__btn-reset {
	width: 200rpx;
	background: $ry-bg-hover;
	color: $ry-text-primary;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	&::after { border: none; }
}
.rl__btn-apply {
	flex: 1;
	background: $ry-color-primary;
	color: #fff;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
}
</style>
