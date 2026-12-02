<template>
	<view class="ry-cal">
		<!-- 月份切换 -->
		<view class="ry-cal__head">
			<view class="ry-cal__nav" :class="{ 'ry-cal__nav--off': !canPrev }" @tap="prev">
				<RyIcon name="chevron-left" :size="40" :color="canPrev ? '#E8713A' : '#48484A'" />
			</view>
			<text class="ry-cal__month">{{ monthLabel }}</text>
			<view class="ry-cal__nav" @tap="next">
				<RyIcon name="chevron-right" :size="40" color="#E8713A" />
			</view>
		</view>

		<!-- 星期表头 -->
		<view class="ry-cal__week">
			<text v-for="w in weekLabels" :key="w" class="ry-cal__wd">{{ w }}</text>
		</view>

		<!-- 日期网格 -->
		<view class="ry-cal__grid">
			<view v-for="n in leading" :key="'b' + n" class="ry-cal__cell ry-cal__cell--blank" />
			<view
				v-for="d in days"
				:key="d.date"
				class="ry-cal__cell"
				:class="cellClass(d)"
				@tap="onTap(d)"
			>
				<text class="ry-cal__day">{{ dayNum(d.date) }}</text>
				<text v-if="!d.booked && !isPast(d.date)" class="ry-cal__price">¥{{ d.price }}</text>
				<!-- 不可订的**原因**（已订/维修中/未上架/无报价），不是一律「已订」。
					 过去的日子不标原因：路客云（PMS）不卖过去的晚，映射房间本月已过的每一格都会
					 带着 closed 下发，整排「不可订」只是噪音 —— 过去的格子本来就置灰、点不了。 -->
				<text v-else-if="d.booked && !isPast(d.date)" class="ry-cal__sold">{{ unavailLabel(d.reason) }}</text>
				<!-- 酒店房型日历：紧张时露出余房数（余房充足就不打扰） -->
				<text v-if="scarce(d)" class="ry-cal__left">余{{ d.free }}</text>
				<text v-if="tagOf(d.date)" class="ry-cal__tag">{{ tagOf(d.date) }}</text>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { unavailLabel } from '@/shared/types/booking'
import type { AvailabilityResp, DayAvailability } from '@/shared/types/booking'
import { firstWeekday, ym, daysBetween, nightsRange } from '@/shared/utils/date'

const props = defineProps<{
	availability: AvailabilityResp | null
	checkIn: string // 'YYYY-MM-DD' 或 ''
	checkOut: string // 'YYYY-MM-DD' 或 ''
	month: string // 当前展示月 'YYYY-MM'
	minMonth?: string // 不可往前翻的下限（默认当前月）
}>()

const emit = defineEmits<{
	(e: 'update:checkIn', v: string): void
	(e: 'update:checkOut', v: string): void
	(e: 'update:month', v: string): void
	(e: 'pickBooked'): void // 选中区间跨越已订日
	(e: 'tooShort', minStay: number): void // 不足入住日要求的最少连住晚数
}>()

const weekLabels = ['日', '一', '二', '三', '四', '五', '六']

const days = computed<DayAvailability[]>(() => props.availability?.days ?? [])
const byDate = computed(() => {
	const m: Record<string, DayAvailability> = {}
	for (const d of days.value) m[d.date] = d
	return m
})
// 余房数只在酒店房型日历里有（单间日历不下发 free）。余 >5 不显示：满屏「余12」是噪音。
function scarce(d: DayAvailability) {
	return !d.booked && !isPast(d.date) && d.free != null && d.free > 0 && d.free <= 5
}
const leading = computed(() => firstWeekday(props.month))
const monthLabel = computed(() => {
	const [y, m] = props.month.split('-')
	return `${y}年${Number(m)}月`
})

const todayYm = ym(new Date())
const minM = computed(() => props.minMonth || todayYm)
const canPrev = computed(() => props.month > minM.value)

const todayStr = (() => {
	const d = new Date()
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})()

function dayNum(date: string) {
	return Number(date.slice(-2))
}
function isPast(date: string) {
	return date < todayStr
}
function tagOf(date: string) {
	if (date === props.checkIn) return '入住'
	if (date === props.checkOut) return '退房'
	return ''
}

// 是否在已选区间内
function inRange(date: string): boolean {
	if (!props.checkIn || !props.checkOut) return false
	return date >= props.checkIn && date <= props.checkOut
}

function cellClass(d: DayAvailability) {
	return {
		'ry-cal__cell--past': isPast(d.date),
		'ry-cal__cell--sold': d.booked,
		'ry-cal__cell--start': d.date === props.checkIn,
		'ry-cal__cell--end': d.date === props.checkOut,
		'ry-cal__cell--in': inRange(d.date) && d.date !== props.checkIn && d.date !== props.checkOut,
	}
}

function onTap(d: DayAvailability) {
	if (isPast(d.date) || d.booked) return

	// 无 checkIn 或 已有完整区间 → 重新作为入住起点
	if (!props.checkIn || (props.checkIn && props.checkOut)) {
		emit('update:checkIn', d.date)
		emit('update:checkOut', '')
		return
	}

	// 已有 checkIn，选 checkOut
	if (d.date <= props.checkIn) {
		// 点更早或同日 → 重设起点
		emit('update:checkIn', d.date)
		emit('update:checkOut', '')
		return
	}

	// 校验区间内无已订日（退房日不计入住，故用 [checkIn, d.date)）
	const range = nightsRange(props.checkIn, d.date)
	const bookedSet = new Set(days.value.filter((x) => x.booked).map((x) => x.date))
	const hit = range.some((r) => bookedSet.has(r))
	if (hit) {
		emit('pickBooked')
		// 重设起点为本次点击
		emit('update:checkIn', d.date)
		emit('update:checkOut', '')
		return
	}
	// 最少连住（后端按入住日下发 min_stay）：不足就当场拦，别等 quote/hold 才报错。
	// 起点保留 —— 客人只是要往后再点一天，把 checkIn 清了等于让他重来。
	const need = byDate.value[props.checkIn]?.min_stay ?? 1
	if (range.length < need) {
		emit('tooShort', need)
		return
	}
	emit('update:checkOut', d.date)
}

function prev() {
	if (!canPrev.value) return
	emit('update:month', shift(props.month, -1))
}
function next() {
	emit('update:month', shift(props.month, 1))
}
function shift(month: string, delta: number) {
	const [y, m] = month.split('-').map(Number)
	const d = new Date(y, m - 1 + delta, 1)
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ry-cal {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-md;
}
.ry-cal__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 $ry-space-md $ry-space-sm;
}
.ry-cal__month { font-size: $ry-font-lg; font-weight: 600; }
.ry-cal__nav {
	width: 64rpx;
	text-align: center;
	font-size: 48rpx;
	color: $ry-color-primary;
	&--off { color: $ry-text-disable; }
}
.ry-cal__week {
	display: flex;
}
.ry-cal__wd {
	flex: 1;
	text-align: center;
	color: $ry-text-secondary;
	font-size: $ry-font-sm;
	padding: $ry-space-xs 0;
}
.ry-cal__grid {
	display: flex;
	flex-wrap: wrap;
}
.ry-cal__cell {
	width: calc(100% / 7);
	height: 96rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	position: relative;
	&--blank { background: transparent; }
	&--past { opacity: 0.3; }
	&--sold { opacity: 0.45; }
	&--in { background: rgba(232, 113, 58, 0.16); }
	&--start, &--end { background: $ry-color-primary; border-radius: $ry-radius-md; }
}
.ry-cal__day { font-size: $ry-font-base; color: $ry-text-primary; }
.ry-cal__price { font-size: 18rpx; color: $ry-text-secondary; }
.ry-cal__sold { font-size: 18rpx; color: $ry-text-placeholder; }
.ry-cal__left {
	position: absolute;
	top: 2rpx;
	right: 6rpx;
	font-size: 16rpx;
	color: $ry-color-primary;
}
.ry-cal__cell--start .ry-cal__day,
.ry-cal__cell--end .ry-cal__day,
.ry-cal__cell--start .ry-cal__price,
.ry-cal__cell--end .ry-cal__price { color: #fff; }
.ry-cal__tag {
	position: absolute;
	bottom: 2rpx;
	font-size: 16rpx;
	color: #fff;
}
</style>
