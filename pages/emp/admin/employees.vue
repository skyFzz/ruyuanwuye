<template>
	<view class="ry-page emps">
		<scroll-view scroll-y class="emps__scroll">
			<RyEmpty v-if="!loading && rows.length === 0" text="暂无员工" />
			<RyCard v-for="e in rows" :key="e.id">
				<view class="emps__row">
					<view class="emps__info">
						<text class="emps__name">{{ e.real_name }}</text>
						<text class="emps__dept">{{ e.department_name || '—' }}{{ e.employee_no ? ' · ' + e.employee_no : '' }}</text>
					</view>
					<view class="emps__right">
						<RyStatusTag :label="statusLabel(e.employment_status)" :type="statusType(e.employment_status)" />
						<text
							v-if="canTerminate && e.employment_status === 'active'"
							class="emps__term"
							@tap="onTerminate(e.id, e.real_name)"
						>离职</text>
					</view>
				</view>
			</RyCard>
		</scroll-view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { useAuthStore } from '@/shared/stores/auth'
import { adminApi, type EmployeeRow } from '@/shared/api/admin.api'
import { PERM } from '@/shared/types/auth'

const auth = useAuthStore()
const rows = ref<EmployeeRow[]>([])
const loading = ref(false)
const canTerminate = computed(() => auth.has(PERM.employeeTerminate))

async function load() {
	loading.value = true
	try {
		rows.value = await adminApi.employees()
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

function statusLabel(s: string) {
	return s === 'active' ? '在职' : s === 'on_leave' ? '休假' : '已离职'
}
function statusType(s: string): 'success' | 'warning' | 'danger' {
	return s === 'active' ? 'success' : s === 'on_leave' ? 'warning' : 'danger'
}

async function onTerminate(id: number, name: string) {
	const r = await new Promise<{ confirm: boolean; content: string }>((resolve) => {
		uni.showModal({
			title: `确认离职：${name}`,
			editable: true,
			placeholderText: '离职原因（必填）',
			success: (res) => resolve({ confirm: !!res.confirm, content: (res as any).content || '' }),
		})
	})
	if (!r.confirm) return
	if (!r.content.trim()) {
		uni.showToast({ title: '请填写离职原因', icon: 'none' })
		return
	}
	try {
		const resp = await adminApi.terminate(id, r.content.trim())
		uni.showToast({ title: resp.message || '已离职', icon: 'success' })
		load()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.emps { height: 100vh; }
.emps__scroll { height: 100vh; padding: $ry-space-sm $ry-space-md; box-sizing: border-box; }
.emps__row { display: flex; justify-content: space-between; align-items: center; }
.emps__name { display: block; font-size: $ry-font-lg; font-weight: 600; }
.emps__dept { color: $ry-text-secondary; font-size: $ry-font-sm; }
.emps__right { display: flex; align-items: center; gap: $ry-space-md; }
.emps__term { color: $ry-color-error; font-size: $ry-font-sm; }
</style>
