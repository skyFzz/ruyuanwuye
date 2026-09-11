<template>
	<view v-if="visible.length" class="ryab">
		<view
			v-for="a in visible"
			:key="a.id"
			class="ryab__item"
			:class="'ryab__item--' + a.level"
			hover-class="ryab__item--hover"
			@tap="toggle(a.id)"
		>
			<view class="ryab__icon">{{ levelIcon(a.level) }}</view>
			<view class="ryab__main">
				<view class="ryab__row">
					<text class="ryab__title">{{ a.title }}</text>
					<text v-if="a.body" class="ryab__more">{{ opened[a.id] ? '收起' : '详情' }}</text>
				</view>
				<text v-if="a.body && opened[a.id]" class="ryab__body">{{ a.body }}</text>
			</view>
			<text class="ryab__close" @tap.stop="dismiss(a.id)">×</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { announceApi } from '@/shared/api/announce.api'
import type { Announcement, AnnounceLevel } from '@/shared/types/announcement'

// scope 决定拉哪个受众：staff（员工端，需登录会话）/ customer（客户端，公开）。
const props = withDefaults(defineProps<{ scope?: 'staff' | 'customer' }>(), { scope: 'staff' })

const items = ref<Announcement[]>([])
const opened = reactive<Record<number, boolean>>({})
// 本会话内已手动关闭的公告 id（内存态，退出重进会再次出现——横幅本就是提醒，不做持久化免遗漏）。
const dismissed = ref<Set<number>>(new Set())

const visible = computed(() => items.value.filter((a) => !dismissed.value.has(a.id)))

async function load() {
	try {
		items.value = props.scope === 'customer' ? await announceApi.publicActive() : await announceApi.active()
	} catch {
		// 公告拉取失败绝不阻塞宿主页面（横幅是附加信息）——静默留空。
		items.value = []
	}
}

// 组件挂载即拉取。宿主页可在自己的 onShow 里调用 refresh() 让公告在返回页面时刷新
// （组件内不用页面级 onShow —— 那在自定义组件中跨端不保证触发）。
onMounted(() => {
	load()
})
// 暴露给宿主页：在其 onShow 中调用以刷新（管理员刚发布的公告能尽快出现）。
defineExpose({ refresh: load })

function toggle(id: number) {
	opened[id] = !opened[id]
}
function dismiss(id: number) {
	dismissed.value = new Set(dismissed.value).add(id)
}
function levelIcon(l: AnnounceLevel) {
	return l === 'critical' ? '⛔' : l === 'warning' ? '⚠️' : 'ℹ️'
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ryab { margin-bottom: $ry-space-md; }
.ryab__item {
	display: flex;
	align-items: flex-start;
	padding: $ry-space-sm $ry-space-md;
	border-radius: $ry-radius-md;
	margin-bottom: $ry-space-sm;
	&:last-child { margin-bottom: 0; }
	&--hover { opacity: 0.85; }
	/* info=蓝 / warning=黄 / critical=红 */
	&--info { background: rgba(10, 132, 255, 0.12); border: 2rpx solid rgba(10, 132, 255, 0.5); }
	&--warning { background: rgba(255, 159, 10, 0.14); border: 2rpx solid rgba(255, 159, 10, 0.6); }
	&--critical { background: rgba(230, 74, 74, 0.14); border: 2rpx solid rgba(230, 74, 74, 0.7); }
}
.ryab__icon { margin-right: $ry-space-sm; font-size: $ry-font-base; line-height: 1.5; }
.ryab__main { flex: 1; }
.ryab__row { display: flex; align-items: baseline; justify-content: space-between; }
.ryab__title { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; flex: 1; }
.ryab__more { color: $ry-text-secondary; font-size: $ry-font-sm; margin-left: $ry-space-sm; }
.ryab__body { display: block; color: $ry-text-primary; font-size: $ry-font-sm; line-height: 1.6; margin-top: $ry-space-xs; white-space: pre-wrap; }
.ryab__close { color: $ry-text-secondary; font-size: 36rpx; line-height: 1; padding: 0 4rpx 0 $ry-space-sm; }
</style>
