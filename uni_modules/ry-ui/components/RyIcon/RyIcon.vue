<template>
	<image
		class="ry-icon"
		:src="dataUri"
		:style="{ width: pxSize, height: pxSize }"
		mode="aspectFit"
	/>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ICON_PATHS, type IconName } from './icons'

const props = withDefaults(
	defineProps<{
		name: IconName
		size?: number // rpx
		color?: string
		stroke?: number // 线宽（svg 单位）
		fill?: boolean // star/award 等需要填充时传 true
	}>(),
	{ size: 40, color: '#FFFFFF', stroke: 2, fill: false }
)

const pxSize = computed(() => props.size + 'rpx')

// 组装内联 SVG → data-URI。color 在此注入，矢量、离线、无字体依赖。
const dataUri = computed(() => {
	const path = ICON_PATHS[props.name] || ICON_PATHS['help-circle']
	const fillAttr = props.fill ? props.color : 'none'
	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ` +
		`fill="${fillAttr}" stroke="${props.color}" stroke-width="${props.stroke}" ` +
		`stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
	// 用 encodeURIComponent（# 等字符需转义），小程序 image 支持 data:image/svg+xml,utf8
	return 'data:image/svg+xml,' + encodeURIComponent(svg)
})
</script>

<style lang="scss" scoped>
.ry-icon {
	display: inline-block;
	vertical-align: middle;
}
</style>
