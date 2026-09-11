<template>
	<view class="ry-page il">
		<view v-if="canManage" class="il__banner">管理员视图：可查看全部反馈并回复 / 关闭</view>

		<!-- 状态筛选 -->
		<scroll-view scroll-x class="il__filters" :show-scrollbar="false">
			<text
				v-for="f in filters"
				:key="f.value"
				class="il__chip"
				:class="{ 'il__chip--on': statusFilter === f.value }"
				@tap="statusFilter = f.value"
			>{{ f.label }}</text>
		</scroll-view>

		<scroll-view scroll-y class="il__scroll">
			<RyEmpty v-if="!loading && filtered.length === 0" text="暂无反馈" />

			<RyCard v-for="it in filtered" :key="it.id" clickable @tap="goThread(it)">
				<view class="il__row1">
					<text class="il__title">{{ it.title }}</text>
					<RyStatusTag :label="statusLabel(it.status)" :type="it.status === 'closed' ? 'default' : 'warning'" />
				</view>
				<text v-if="it.body" class="il__body">{{ it.body }}</text>
				<view class="il__row3">
					<text class="il__cat">{{ catLabel(it.category) }}</text>
					<text class="il__meta">{{ canManage ? it.reporter_name + ' · ' : '' }}{{ it.updated_at || it.created_at }}</text>
				</view>
			</RyCard>
		</scroll-view>

		<view class="il__fab" @tap="goSubmit">
			<text class="il__fab-plus">＋</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { issueApi } from '@/shared/api/issue.api'
import type { Issue } from '@/shared/types/issue'
import { issueCategoryLabel, issueStatusLabel } from '@/shared/types/issue'

const issues = ref<Issue[]>([])
const canManage = ref(false)
const loading = ref(false)
const statusFilter = ref('') // '' = 全部

const catLabel = issueCategoryLabel
const statusLabel = issueStatusLabel

const filters = [
	{ value: '', label: '全部' },
	{ value: 'open', label: '处理中' },
	{ value: 'closed', label: '已关闭' },
]

const filtered = computed(() =>
	issues.value.filter((it) => !statusFilter.value || it.status === statusFilter.value)
)

async function load() {
	loading.value = true
	try {
		const resp = await issueApi.list()
		issues.value = resp.issues || []
		canManage.value = !!resp.can_manage
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onShow(async () => {
	if (!(await ensureAuth())) return
	load()
})
onPullDownRefresh(async () => {
	await load()
	uni.stopPullDownRefresh()
})

function goSubmit() {
	uni.navigateTo({ url: '/pages/emp/issue/submit' })
}
function goThread(it: Issue) {
	// 会话页无单条 GET，头部内容随参数带过去；状态在会话页本地维护（管理员关闭后原地更新）。
	const p = new Array<string>()
	p.push(`id=${it.id}`)
	p.push(`status=${it.status}`)
	p.push(`category=${it.category}`)
	p.push(`title=${encodeURIComponent(it.title || '')}`)
	p.push(`body=${encodeURIComponent(it.body || '')}`)
	p.push(`reporter=${encodeURIComponent(it.reporter_name || '')}`)
	uni.navigateTo({ url: `/pages/emp/issue/thread?${p.join('&')}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.il { display: flex; flex-direction: column; height: 100vh; }
.il__banner { margin: $ry-space-sm $ry-space-md 0; padding: $ry-space-sm $ry-space-md; background: rgba(232,113,58,0.12); color: $ry-color-primary; font-size: $ry-font-sm; border-radius: $ry-radius-sm; }
.il__filters { white-space: nowrap; padding: $ry-space-sm $ry-space-md; }
.il__chip {
	display: inline-block; padding: 8rpx 24rpx; margin-right: $ry-space-sm;
	border-radius: $ry-radius-md; background: $ry-bg-elevated; color: $ry-text-secondary; font-size: $ry-font-sm;
	&--on { background: $ry-color-primary; color: #fff; }
}
.il__scroll { flex: 1; padding: 0 $ry-space-md $ry-space-sm; box-sizing: border-box; }
.il__row1 { display: flex; justify-content: space-between; align-items: center; }
.il__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; flex: 1; margin-right: $ry-space-sm; }
.il__body { display: block; margin: $ry-space-xs 0; color: $ry-text-secondary; font-size: $ry-font-base; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.il__row3 { display: flex; justify-content: space-between; align-items: baseline; margin-top: $ry-space-xs; }
.il__cat { color: $ry-color-primary; font-size: $ry-font-sm; }
.il__meta { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.il__fab {
	position: fixed; right: $ry-space-lg; bottom: calc(env(safe-area-inset-bottom) + 60rpx);
	width: 104rpx; height: 104rpx; border-radius: 50%; background: $ry-color-primary;
	display: flex; align-items: center; justify-content: center; box-shadow: 0 8rpx 24rpx rgba(232, 113, 58, 0.4);
}
.il__fab-plus { color: #fff; font-size: 60rpx; line-height: 1; }
</style>
