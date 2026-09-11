<template>
	<view class="ry-page wb">
		<!-- 系统公告横幅（系统管理员发布的全员广播：系统更新/停机等）-->
		<RyAnnounceBanner ref="banner" scope="staff" />

		<!-- 快捷新建 -->
		<view class="wb__actions">
			<view class="wb__action" hover-class="wb__action--hover" @tap="go('/pages/emp/expense/submit')">
				<text class="wb__action-icon">报</text>
				<text class="wb__action-text">申请报销</text>
			</view>
			<view v-if="canLease" class="wb__action" hover-class="wb__action--hover" @tap="go('/pages/emp/lease/create')">
				<text class="wb__action-icon">租</text>
				<text class="wb__action-text">新建合同</text>
			</view>
			<!-- 新建项目 / 新建房源已从小程序移除：房源与项目维护在 PMS 后台进行。 -->
		</view>

		<!-- 列表入口 -->
		<view class="wb__group">
			<view class="wb__entry" hover-class="wb__entry--hover" @tap="go('/pages/emp/expense/list')">
				<text class="wb__entry-label">我的报销单</text>
				<text class="wb__entry-arrow">›</text>
			</view>
			<view v-if="canActApproval" class="wb__entry" hover-class="wb__entry--hover" @tap="go('/pages/emp/expense/inbox')">
				<view class="wb__entry-label-wrap">
					<text class="wb__entry-label">待我审批</text>
					<text v-if="inboxCount > 0" class="wb__badge">{{ inboxCount > 99 ? '99+' : inboxCount }}</text>
				</view>
				<text class="wb__entry-arrow">›</text>
			</view>
			<view v-if="canViewAllExpense" class="wb__entry" hover-class="wb__entry--hover" @tap="go('/pages/emp/expense/list?scope=all')">
				<text class="wb__entry-label">全部报销</text>
				<text class="wb__entry-arrow">›</text>
			</view>
			<view v-if="canViewBooking" class="wb__entry" hover-class="wb__entry--hover" @tap="go('/pages/emp/order/list')">
				<text class="wb__entry-label">短租订单</text>
				<text class="wb__entry-arrow">›</text>
			</view>
			<view v-if="canLease" class="wb__entry" hover-class="wb__entry--hover" @tap="go('/pages/emp/lease/list')">
				<text class="wb__entry-label">长租合同</text>
				<text class="wb__entry-arrow">›</text>
			</view>
			<view v-if="canViewProperty" class="wb__entry" hover-class="wb__entry--hover" @tap="go('/pages/emp/room/browse')">
				<text class="wb__entry-label">全部房源</text>
				<text class="wb__entry-arrow">›</text>
			</view>
		</view>

		<view class="wb__hello">
			<text class="wb__hello-name">{{ user?.real_name || '' }}</text>
			<text class="wb__hello-sub">如元 · 员工工作台</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { useAuthStore } from '@/shared/stores/auth'
import { PERM } from '@/shared/types/auth'
import { expenseApi } from '@/shared/api/expense.api'
import { useStaffNotify } from '@/shared/composables/useStaffNotify'

const auth = useAuthStore()
const user = computed(() => auth.user)
const canViewBooking = computed(() => auth.has(PERM.bookingView)) // 短租订单：仅查看（下单由客户端自助）
const canLease = computed(() => auth.has(PERM.leaseManage))
const canViewProperty = computed(() => auth.has(PERM.propertyView))
const canActApproval = computed(() => auth.has(PERM.expenseAct)) // 待我审批：审批链持有者
const canViewAllExpense = computed(() => auth.has(PERM.expenseViewAll)) // 全部报销：财务/管理者

const inboxCount = ref(0)
const banner = ref<{ refresh: () => void } | null>(null)
const { bindStaffOpenid } = useStaffNotify()

onShow(async () => {
	banner.value?.refresh()
	if (!(await ensureAuth())) return
	// 绑定员工微信 openid（仅推送用，静默）——审批链上的人才需要。
	if (canActApproval.value) bindStaffOpenid()
	// 待我审批红点：仅审批人拉取，失败静默（不阻塞工作台）。
	if (canActApproval.value) {
		try {
			inboxCount.value = (await expenseApi.inbox()).length
		} catch {
			inboxCount.value = 0
		}
	}
})

function go(url: string) {
	uni.navigateTo({ url })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.wb { padding: $ry-space-md; }
.wb__actions {
	display: flex;
	gap: $ry-space-sm;
	margin-bottom: $ry-space-md;
}
.wb__action {
	flex: 1;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	&--hover { background: $ry-bg-hover; }
}
.wb__action-icon {
	width: 72rpx;
	height: 72rpx;
	line-height: 72rpx;
	text-align: center;
	border-radius: $ry-radius-md;
	background: rgba(232, 113, 58, 0.16);
	color: $ry-color-primary;
	font-size: $ry-font-lg;
	font-weight: 600;
	margin-bottom: $ry-space-xs;
}
.wb__action-text { color: $ry-text-primary; font-size: $ry-font-sm; }
.wb__group {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: 0 $ry-space-md;
}
.wb__entry {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: $ry-space-md 0;
	border-bottom: 2rpx solid $ry-border-color;
	&:last-child { border-bottom: none; }
	&--hover { opacity: 0.6; }
}
.wb__entry-label-wrap { display: flex; align-items: center; gap: $ry-space-sm; }
.wb__entry-label { color: $ry-text-primary; font-size: $ry-font-base; }
.wb__badge {
	min-width: 32rpx;
	height: 32rpx;
	line-height: 32rpx;
	padding: 0 10rpx;
	border-radius: 16rpx;
	background: $ry-color-error;
	color: #fff;
	font-size: 20rpx;
	text-align: center;
}
.wb__entry-arrow { color: $ry-text-secondary; font-size: $ry-font-lg; }
.wb__hello {
	margin-top: $ry-space-lg;
	text-align: center;
}
.wb__hello-name { display: block; color: $ry-text-primary; font-size: $ry-font-lg; }
.wb__hello-sub { color: $ry-text-secondary; font-size: $ry-font-sm; }
</style>
