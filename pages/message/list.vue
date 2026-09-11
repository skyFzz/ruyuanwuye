<template>
	<view class="ml ry-page">
		<!-- 消息/客服会话「即将上线」占位（消息是 tab 页，不跳转）。
		     会话/客服 mock+真实逻辑保留于 <script>，待放开时恢复列表与联系客服入口。 -->
		<view class="ml__soon">
			<RyIcon name="message" :size="120" color="#48484A" :stroke="1.5" />
			<text class="ml__soon-title">消息即将上线</text>
			<text class="ml__soon-sub">在线客服与消息通知敬请期待</text>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useAuthStore } from '@/shared/stores/auth'
import { messageApi } from '@/shared/api/message.api'
import { useChat } from '@/shared/composables/useChat'
import type { Conversation } from '@/shared/types/message'

const auth = useAuthStore()
const loggedIn = computed(() => auth.isLoggedIn)
const convs = ref<Conversation[]>([])
const loading = ref(false)
const { openSupport } = useChat()

function goLogin() {
	uni.navigateTo({ url: '/pages/auth/login' })
}

function onContactSupport() {
	openSupport()
}

async function load() {
	loading.value = true
	try {
		convs.value = await messageApi.conversations()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

// 消息「即将上线」：暂不加载会话（load/openSupport 等逻辑保留，待放开时恢复）。
onShow(() => {})

function goChat(id: number) {
	uni.navigateTo({ url: `/pages/message/detail?conversation_id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.ml { height: 100vh; }
.ml__soon {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	height: 100%;
	padding: 0 $ry-space-lg;
}
.ml__soon-title { color: $ry-text-primary; font-size: $ry-font-lg; font-weight: 600; margin: $ry-space-md 0 $ry-space-xs; }
.ml__soon-sub { color: $ry-text-secondary; font-size: $ry-font-sm; }
</style>
