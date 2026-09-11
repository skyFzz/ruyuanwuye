<template>
	<view class="ry-page me">
		<view class="me__header">
			<view class="me__avatar">{{ initial }}</view>
			<view class="me__info">
				<text class="me__name">{{ user?.real_name || '未登录' }}</text>
				<text class="me__role">{{ user?.is_employee ? '员工' : '—' }}</text>
			</view>
		</view>

		<!-- 管理入口（按权限显隐） -->
		<view v-if="showAdmin" class="me__group">
			<text class="me__group-title">管理</text>
			<view v-if="can(PERM.employeeView)" class="me__item" hover-class="me__item--hover" @tap="go('/pages/emp/admin/employees')">
				<text class="me__item-label">员工管理</text>
				<text class="me__item-arrow">›</text>
			</view>
			<view v-if="can(PERM.auditView)" class="me__item" hover-class="me__item--hover" @tap="go('/pages/emp/admin/audit')">
				<text class="me__item-label">审计日志</text>
				<text class="me__item-arrow">›</text>
			</view>
			<view v-if="can(PERM.announcementManage)" class="me__item" hover-class="me__item--hover" @tap="go('/pages/emp/admin/announcements')">
				<text class="me__item-label">系统公告</text>
				<text class="me__item-arrow">›</text>
			</view>
		</view>

		<!-- 帮助与支持（全员可用） -->
		<view class="me__group">
			<text class="me__group-title">帮助与支持</text>
			<view class="me__item" hover-class="me__item--hover" @tap="go('/pages/emp/issue/list')">
				<text class="me__item-label">问题反馈{{ canManageIssue ? '（管理）' : '' }}</text>
				<text class="me__item-arrow">›</text>
			</view>
		</view>

		<!-- 权限一览（透明度） -->
		<view class="me__group">
			<text class="me__group-title">我的权限</text>
			<view class="me__perms">
				<text v-for="p in permissions" :key="p" class="me__perm">{{ p }}</text>
				<text v-if="permissions.length === 0" class="me__perm-empty">无</text>
			</view>
		</view>

		<button class="me__switch" @tap="backToCustomer">切换回客户端</button>
		<button class="me__logout" @tap="onLogout">退出登录</button>
	</view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { useAuthStore } from '@/shared/stores/auth'
import { PERM } from '@/shared/types/auth'

const auth = useAuthStore()
const user = computed(() => auth.user)
const permissions = computed(() => auth.permissions)
const initial = computed(() => (auth.user?.real_name || '?').charAt(0))

function can(p: string) {
	return auth.has(p)
}
const showAdmin = computed(() =>
	auth.hasAny([PERM.employeeView, PERM.auditView, PERM.announcementManage])
)
// 仅提示：管理员入口标「（管理）」；入口本身全员可见（后端按权限决定看本人 or 全部）。
const canManageIssue = computed(() => auth.has(PERM.issueManage))

onShow(async () => {
	await ensureAuth()
})

function go(url: string) {
	uni.navigateTo({ url })
}
// 切换回客户端视图（不登出员工会话；员工 token 仍保留，可再从「我的-员工登录」回来）
function backToCustomer() {
	auth.switchRole('customer')
	// 切回客户端 = 落到客户首页 tab（tab 页必须 switchTab）。
	uni.switchTab({ url: '/pages/home/index' })
}
function onLogout() {
	uni.showModal({
		title: '退出登录',
		content: '确定退出当前账号？',
		success: (r) => {
			if (r.confirm) auth.logout()
		},
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.me { padding: $ry-space-md; }
.me__header {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-md;
}
.me__avatar {
	width: 100rpx;
	height: 100rpx;
	border-radius: 50%;
	background: $ry-color-primary;
	color: #fff;
	font-size: 44rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-right: $ry-space-md;
}
.me__name { display: block; font-size: $ry-font-xl; font-weight: 600; }
.me__role { color: $ry-text-secondary; font-size: $ry-font-sm; }
.me__group {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
	margin-bottom: $ry-space-md;
}
.me__group-title { color: $ry-text-secondary; font-size: $ry-font-sm; }
.me__item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: $ry-space-md 0;
	border-bottom: 2rpx solid $ry-border-color;
	&:last-child { border-bottom: none; }
	&--hover { opacity: 0.6; }
}
.me__item-label { font-size: $ry-font-base; }
.me__item-arrow { color: $ry-text-secondary; font-size: $ry-font-lg; }
.me__perms { display: flex; flex-wrap: wrap; gap: $ry-space-xs; padding: $ry-space-sm 0; }
.me__perm {
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
	background: $ry-bg-hover;
	border-radius: $ry-radius-sm;
	padding: 4rpx 16rpx;
}
.me__perm-empty { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.me__switch {
	margin-top: $ry-space-lg;
	background: $ry-color-primary;
	color: #fff;
	font-size: $ry-font-lg;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	&::after { border: none; }
}
.me__logout {
	margin-top: $ry-space-sm;
	background: $ry-bg-elevated;
	color: $ry-color-error;
	font-size: $ry-font-lg;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	&::after { border: none; }
}
</style>
