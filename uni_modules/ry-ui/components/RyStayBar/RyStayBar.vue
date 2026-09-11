<template>
	<view class="rsb">
		<view class="rsb__cell">
			<text class="rsb__label">入住</text>
			<RyDatePicker :model-value="checkIn" :min-date="today" title="选择入住日期" placeholder="请选择"
				@update:model-value="onIn" />
		</view>
		<view class="rsb__nights">
			<text class="rsb__nights-txt">{{ nights > 0 ? nights + '晚' : '—' }}</text>
		</view>
		<view class="rsb__cell">
			<text class="rsb__label">退房</text>
			<RyDatePicker :model-value="checkOut" :min-date="minOut" title="选择退房日期" placeholder="请选择"
				@update:model-value="onOut" />
		</view>
		<text v-if="nights > 0" class="rsb__clear" @tap="clear">清除</text>
	</view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ymd, addDays, daysBetween } from '@/shared/utils/date'

// 列表页住期筛选条。带上住期后后端按预订引擎筛掉这几晚订不了的房，并回填该住期的真实报价，
// 所以这不只是个筛选器 —— 它决定卡片上挂的是「起价」还是「这段日期真能订的总价」。
const props = defineProps<{
	checkIn: string // 'YYYY-MM-DD' 或 ''
	checkOut: string
}>()
const emit = defineEmits<{
	(e: 'update:checkIn', v: string): void
	(e: 'update:checkOut', v: string): void
	(e: 'change'): void // 住期变完整/被清空时触发一次，页面据此重查
}>()

const today = ymd(new Date())
// 退房日最早是入住次日：0 晚的住期后端一律拒（check_out 必须 > check_in）。
const minOut = computed(() => (props.checkIn ? addDays(props.checkIn, 1) : addDays(today, 1)))
const nights = computed(() =>
	props.checkIn && props.checkOut ? Math.max(0, daysBetween(props.checkIn, props.checkOut)) : 0,
)

function onIn(v: string) {
	emit('update:checkIn', v)
	// 入住日推到退房日之后时旧退房日就非法了，清掉而不是留一个负数晚的区间。
	if (props.checkOut && props.checkOut <= v) {
		emit('update:checkOut', '')
		return
	}
	if (props.checkOut) emit('change')
}
function onOut(v: string) {
	emit('update:checkOut', v)
	if (props.checkIn) emit('change')
}
function clear() {
	emit('update:checkIn', '')
	emit('update:checkOut', '')
	emit('change')
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rsb {
	display: flex;
	align-items: center;
	gap: $ry-space-xs;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-xs $ry-space-sm;
	margin: 0 $ry-space-md $ry-space-sm;
}
.rsb__cell { flex: 1; min-width: 0; }
.rsb__label { display: block; color: $ry-text-secondary; font-size: 20rpx; padding-left: $ry-space-md; }
.rsb__nights { width: 80rpx; text-align: center; }
.rsb__nights-txt { color: $ry-color-primary; font-size: $ry-font-sm; font-weight: 600; }
.rsb__clear { color: $ry-text-secondary; font-size: $ry-font-sm; padding: 0 $ry-space-xs; }
</style>
