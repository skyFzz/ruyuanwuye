<template>
	<view class="ry-page audit">
		<scroll-view scroll-y class="audit__scroll">
			<RyEmpty v-if="!loading && rows.length === 0" text="暂无审计记录" />
			<RyCard v-for="r in rows" :key="r.id">
				<view class="audit__row1">
					<text class="audit__action">{{ actionLabel(r.action) }}</text>
					<text class="audit__time">{{ r.at }}</text>
				</view>
				<text class="audit__ref">{{ refLabel(r.ref_type) }}{{ r.ref_id ? ' 第' + r.ref_id + '号' : '' }}</text>
				<text v-if="detail(r.after)" class="audit__detail">{{ detail(r.after) }}</text>
				<text v-if="r.actor" class="audit__actor">操作人：{{ r.actor }}</text>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { adminApi, type AuditRow } from '@/shared/api/admin.api'
import { auditActionLabel, auditRefLabel, auditDetail } from '@/shared/utils/format'

const rows = ref<AuditRow[]>([])
const loading = ref(false)
const actionLabel = auditActionLabel
const refLabel = auditRefLabel
const detail = auditDetail

async function load() {
	loading.value = true
	try {
		rows.value = await adminApi.audit()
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
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.audit { height: 100vh; }
.audit__scroll { height: 100vh; padding: $ry-space-sm $ry-space-md; box-sizing: border-box; }
.audit__row1 { display: flex; justify-content: space-between; align-items: center; }
.audit__action { font-size: $ry-font-base; font-weight: 600; color: $ry-color-primary; }
.audit__time { color: $ry-text-secondary; font-size: $ry-font-sm; }
.audit__ref { display: block; color: $ry-text-primary; font-size: $ry-font-base; margin-top: 4rpx; }
.audit__detail { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.audit__actor { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
</style>
