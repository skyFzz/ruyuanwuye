<template>
	<view class="me ry-page">
		<RyNavBar title="我的" :show-back="false" bg="#1C1C1E" />

		<!-- 系统公告横幅（面向客户的系统通知：升级/停机等，公开拉取）-->
		<RyAnnounceBanner ref="banner" scope="customer" />

		<!-- 用户头部：已登录=静态展示（不可点，头部无跳转目标）；未登录=点击去登录 -->
		<view class="me__header" :class="{ 'me__header--tap': !loggedIn }" @tap="onHeaderTap">
			<image v-if="loggedIn && user?.avatar" :src="user.avatar" class="me__avatar" mode="aspectFill" />
			<view v-else class="me__avatar me__avatar--ph">{{ loggedIn ? initial : '游' }}</view>
			<view class="me__info">
				<text class="me__name">{{ loggedIn ? (user?.real_name || '如元用户') : '点击登录 / 注册' }}</text>
				<view class="me__authrow">
					<text v-if="loggedIn" :class="['me__auth', authed ? 'me__auth--ok' : '']">
						{{ authed ? '已实名' : '未实名' }}
					</text>
				</view>
			</view>
			<text v-if="!loggedIn" class="me__arrow">›</text>
		</view>

		<!-- 快捷入口 -->
		<view class="me__quick">
			<view class="me__quick-item" @tap="go('/pages/order/list')">
				<RyIcon name="clipboard" :size="48" color="#E8713A" />
				<text class="me__quick-label">订单</text>
			</view>
			<view class="me__quick-item" @tap="go('/pages/me/bills')">
				<RyIcon name="file-text" :size="48" color="#E8713A" />
				<text class="me__quick-label">账单</text>
			</view>
			<view class="me__quick-item" @tap="go('/pages/me/contracts')">
				<RyIcon name="award" :size="48" color="#E8713A" />
				<text class="me__quick-label">合同</text>
			</view>
			<!-- 优惠券：后端未就绪，暂下线以过审（微信禁止上架不可体验的功能）。放开后恢复此入口。
			<view class="me__quick-item" @tap="comingSoon">
				<RyIcon name="ticket" :size="48" color="#636366" />
				<text class="me__quick-label">优惠券</text>
				<text class="me__quick-soon">即将上线</text>
			</view>
			-->
		</view>

		<!-- 资产（我的积分 / 红包）：后端未就绪，整组暂下线以过审。放开后恢复。
		<view class="me__group">
			<view class="me__item" hover-class="me__item--hover" @tap="comingSoon">
				<RyIcon name="award" :size="40" color="#AEAEB2" class="me__item-icon" />
				<text class="me__item-label">我的积分</text>
				<text class="me__item-arrow">即将上线</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
			<view class="me__item" hover-class="me__item--hover" @tap="comingSoon">
				<RyIcon name="gift" :size="40" color="#AEAEB2" class="me__item-icon" />
				<text class="me__item-label">红包</text>
				<text class="me__item-arrow">即将上线</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
		</view>
		-->

		<!-- 设置 / 其他 -->
		<view class="me__group">
			<view class="me__item" hover-class="me__item--hover" @tap="go('/pages/me/identity')">
				<RyIcon name="id-card" :size="40" color="#AEAEB2" class="me__item-icon" />
				<text class="me__item-label">实名认证</text>
				<text class="me__item-arrow">{{ authed ? '已认证' : '去认证' }}</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
			<!-- 合同签约「输入口令」入口已移除：客户在「我的合同」中找到待签约合同直接本人签约。 -->
			<!-- 意见反馈：后端未就绪，暂下线以过审。放开后恢复此入口。
			<view class="me__item" hover-class="me__item--hover" @tap="comingSoon">
				<RyIcon name="edit-3" :size="40" color="#AEAEB2" class="me__item-icon" />
				<text class="me__item-label">意见反馈</text>
				<text class="me__item-arrow">即将上线</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
			-->
			<view class="me__item" hover-class="me__item--hover" @tap="go('/pages/me/settings')">
				<RyIcon name="settings" :size="40" color="#AEAEB2" class="me__item-icon" />
				<text class="me__item-label">设置</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
		</view>

		<!-- 员工入口：切换到内部员工端 -->
		<view class="me__group">
			<view class="me__item" hover-class="me__item--hover" @tap="goEmployee">
				<RyIcon name="users" :size="40" color="#AEAEB2" class="me__item-icon" />
				<text class="me__item-label">员工登录</text>
				<text class="me__item-arrow">{{ hasEmp ? '进入员工端' : '内部员工' }}</text>
				<RyIcon name="chevron-right" :size="32" color="#636366" />
			</view>
		</view>

		<button v-if="loggedIn" class="me__logout" @tap="onLogout">退出登录</button>
	</view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useAuthStore } from '@/shared/stores/auth'

const auth = useAuthStore()
const user = computed(() => auth.user)
const loggedIn = computed(() => auth.isLoggedIn)
const authed = computed(() => auth.isAuthed)
const initial = computed(() => (auth.user?.real_name || '?').charAt(0))
const hasEmp = computed(() => auth.hasEmployeeSession)
const banner = ref<{ refresh: () => void } | null>(null)

onShow(() => {
	banner.value?.refresh()
	if (auth.isLoggedIn && !auth.user) auth.fetchMe().catch(() => {})
})

// 员工入口：已有员工会话 → 直接切换进入；否则去员工登录页。
function goEmployee() {
	if (auth.hasEmployeeSession) {
		auth.switchRole('employee')
		uni.reLaunch({ url: '/pages/emp/workbench/index' })
	} else {
		uni.navigateTo({ url: '/pages/emp/login/index' })
	}
}

// 尚无后端端点的功能（订单/合同/优惠券/积分/红包/意见反馈）：提示即将上线，不跳转。
// 对应页面(mock)代码保留，仅暂不从此处入口进入，待后端就绪再放开。
function comingSoon() {
	uni.showToast({ title: '即将上线', icon: 'none' })
}

function onHeaderTap() {
	if (!loggedIn.value) uni.navigateTo({ url: '/pages/auth/login' })
}
function go(url: string) {
	if (!loggedIn.value) {
		uni.navigateTo({ url: '/pages/auth/login' })
		return
	}
	uni.navigateTo({ url })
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
.me { padding: 0 $ry-space-md $ry-space-lg; }
.me__header {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-md;
	margin-bottom: $ry-space-md;
	&--tap:active { opacity: 0.7; } /* 仅未登录（可点去登录）时有按压反馈 */
}
.me__avatar { width: 112rpx; height: 112rpx; border-radius: 50%; margin-right: $ry-space-md; }
.me__avatar--ph {
	background: $ry-color-primary;
	color: #fff;
	font-size: 48rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}
.me__info { flex: 1; }
.me__name { display: block; font-size: 36rpx; font-weight: 600; }
.me__authrow { margin-top: 6rpx; }
.me__auth {
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
	background: $ry-bg-hover;
	padding: 2rpx 16rpx;
	border-radius: $ry-radius-sm;
	&--ok { color: $ry-color-success; background: rgba(52, 199, 89, 0.16); }
}
.me__arrow { color: $ry-text-secondary; font-size: 40rpx; }
.me__quick {
	display: flex;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-md 0;
	margin-bottom: $ry-space-md;
}
.me__quick-item { flex: 1; display: flex; flex-direction: column; align-items: center; }
.me__quick-label { font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 6rpx; }
.me__quick-soon { font-size: 18rpx; color: $ry-text-placeholder; margin-top: 2rpx; }
.me__group {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: 0 $ry-space-md;
	margin-bottom: $ry-space-md;
}
.me__item {
	display: flex;
	align-items: center;
	padding: $ry-space-md 0;
	border-bottom: 2rpx solid $ry-border-color;
	&:last-child { border-bottom: none; }
	&--hover { opacity: 0.6; }
}
.me__item-icon { margin-right: $ry-space-sm; }
.me__item-label { flex: 1; font-size: $ry-font-base; }
.me__item-arrow { color: $ry-text-secondary; font-size: $ry-font-sm; margin-right: $ry-space-xs; }
.me__logout {
	background: $ry-bg-elevated;
	color: $ry-color-error;
	font-size: $ry-font-lg;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: $ry-radius-md;
	&::after { border: none; }
}
</style>
