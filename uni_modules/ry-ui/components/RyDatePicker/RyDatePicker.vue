<template>
	<view>
		<!-- 触发器：沿用页面内联样式，展示中文日期 -->
		<view class="rdp__trigger" :class="{ 'rdp__trigger--ph': !modelValue }" @tap="open">
			{{ modelValue ? display(modelValue) : (placeholder || '请选择') }}
		</view>

		<!-- 底部弹层：wd-datetime-picker-view 始终渲染中文 年/月/日，不受系统语言影响。
		     zIndex/rootPortal 可选透传——放在自定义浮层(如公告表单 mask)内时需抬高层级以免被遮挡。 -->
		<wd-popup v-model="show" position="bottom" :safe-area-inset-bottom="true" :z-index="zIndex" :root-portal="rootPortal">
			<view class="rdp__panel">
				<view class="rdp__bar">
					<text class="rdp__cancel" @tap="show = false">取消</text>
					<text class="rdp__title">{{ title || '选择日期' }}</text>
					<text class="rdp__ok" @tap="confirm">确定</text>
				</view>
				<wd-datetime-picker-view
					v-model="ts"
					type="date"
					:min-date="minTs"
					:max-date="maxTs"
				/>
				<!-- minTs/maxTs 为 computed，随 :min-date/:max-date（如租期 minEnd 跟随起租日）响应式更新 -->
			</view>
		</wd-popup>
	</view>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'

const props = withDefaults(
	defineProps<{
		modelValue: string // YYYY-MM-DD
		placeholder?: string
		title?: string
		minDate?: string // YYYY-MM-DD
		maxDate?: string
		zIndex?: number // 弹层层级：默认沿用 wd-popup(10)，放进自定义 mask 内时传更高值
		rootPortal?: boolean // true = 脱离父级层叠上下文渲染到根，避开被 mask 遮挡
	}>(),
	{ zIndex: 10, rootPortal: false } // 与 wd-popup 原生默认一致——不改变既有页面行为
)
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()

const show = ref(false)
const ts = ref<number>(Date.now())

// 响应式：min-date/max-date 变化（如租期到期跟随起租日 minEnd）时同步更新，不再只算一次。
const minTs = computed(() => (props.minDate ? toTs(props.minDate) : new Date(2000, 0, 1).getTime()))
const maxTs = computed(() => (props.maxDate ? toTs(props.maxDate) : new Date(new Date().getFullYear() + 10, 11, 31).getTime()))

function toTs(ymd: string): number {
	const [y, m, d] = ymd.split('-').map(Number)
	return new Date(y, (m || 1) - 1, d || 1).getTime()
}
function toYmd(t: number): string {
	const d = new Date(t)
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function display(ymd: string): string {
	const [y, m, d] = ymd.split('-')
	return `${y}年${Number(m)}月${Number(d)}日`
}

function open() {
	ts.value = props.modelValue ? toTs(props.modelValue) : Date.now()
	show.value = true
}
function confirm() {
	emit('update:modelValue', toYmd(ts.value))
	show.value = false
}

watch(
	() => props.modelValue,
	(v) => {
		if (v) ts.value = toTs(v)
	}
)
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.rdp__trigger {
	height: 88rpx;
	line-height: 88rpx;
	background: $ry-bg-base;
	border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
	&--ph { color: $ry-text-placeholder; }
}
.rdp__panel { background: $ry-bg-elevated; border-radius: $ry-radius-lg $ry-radius-lg 0 0; }
.rdp__bar { display: flex; justify-content: space-between; align-items: center; padding: $ry-space-md; border-bottom: 2rpx solid $ry-border-color; }
.rdp__cancel { color: $ry-text-secondary; font-size: $ry-font-base; }
.rdp__title { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.rdp__ok { color: $ry-color-primary; font-size: $ry-font-base; }
</style>
