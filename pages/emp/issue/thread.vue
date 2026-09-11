<template>
	<view class="ry-page it">
		<scroll-view scroll-y class="it__scroll" :scroll-into-view="anchor" scroll-with-animation>
			<!-- 原始反馈（报障人提交内容）-->
			<view class="it__head">
				<view class="it__head-row">
					<text class="it__title">{{ title }}</text>
					<RyStatusTag :label="statusLabel(status)" :type="status === 'closed' ? 'default' : 'warning'" />
				</view>
				<text class="it__cat">{{ catLabel(category) }}<text v-if="reporter"> · {{ reporter }}</text></text>
				<text v-if="body" class="it__body">{{ body }}</text>
			</view>

			<!-- 会话消息 -->
			<view v-for="m in messages" :id="'m' + m.id" :key="m.id" class="it__msg" :class="{ 'it__msg--mine': isMine(m), 'it__msg--admin': m.is_admin }">
				<text class="it__msg-author">{{ m.author_name }}<text v-if="m.is_admin" class="it__msg-badge">管理员</text> · {{ m.created_at }}</text>
				<view class="it__bubble" :class="{ 'it__bubble--mine': isMine(m), 'it__bubble--admin': m.is_admin }">
					<text class="it__bubble-t">{{ m.body }}</text>
				</view>
			</view>

			<view v-if="!loading && messages.length === 0" class="it__empty">暂无回复</view>
			<view id="bottom" class="it__bottom-anchor" />
			<view class="ry-safe-bottom" />
		</scroll-view>

		<!-- 管理员：关闭 / 重开 -->
		<view v-if="canManage" class="it__admin">
			<button v-if="status !== 'closed'" class="it__admin-btn it__admin-btn--close" :loading="acting" @tap="setStatus('closed')">关闭该反馈</button>
			<button v-else class="it__admin-btn it__admin-btn--reopen" :loading="acting" @tap="setStatus('open')">重新打开</button>
		</view>

		<!-- 回复输入（管理员随时可回；报障人未关闭时可回）-->
		<view v-if="canReply" class="it__reply ry-safe-bottom">
			<input v-model="draft" class="it__reply-input" :placeholder="canManage ? '回复报障人…' : '补充说明…'" placeholder-class="it__ph" confirm-type="send" @confirm="send" />
			<button class="it__reply-btn" :loading="sending" :disabled="sending || !draft.trim()" @tap="send">发送</button>
		</view>
		<view v-else-if="status === 'closed'" class="it__closed ry-safe-bottom">该反馈已关闭，如需继续请联系管理员重开</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { useAuthStore } from '@/shared/stores/auth'
import { issueApi } from '@/shared/api/issue.api'
import type { IssueMessage, IssueStatus } from '@/shared/types/issue'
import { issueCategoryLabel, issueStatusLabel } from '@/shared/types/issue'

const auth = useAuthStore()
const catLabel = issueCategoryLabel
const statusLabel = issueStatusLabel

let issueId = 0
const title = ref('')
const category = ref('other')
const body = ref('')
const reporter = ref('')
const status = ref<IssueStatus>('open')

const messages = ref<IssueMessage[]>([])
const canManage = ref(false)
const loading = ref(false)
const acting = ref(false)
const sending = ref(false)
const draft = ref('')
const anchor = ref('')

// 报障人（本人）在未关闭时可回；管理员随时可回。
const canReply = computed(() => canManage.value || status.value !== 'closed')

function isMine(m: IssueMessage) {
	const myId = auth.user?.employee_id
	return myId != null && m.author_id === myId
}

async function load() {
	loading.value = true
	try {
		const resp = await issueApi.thread(issueId)
		messages.value = resp.messages || []
		canManage.value = !!resp.can_manage
		// 先清空再置，确保发送新回复后 scroll-into-view 值发生变化、重新触发滚动到底部。
		anchor.value = ''
		await nextTick()
		anchor.value = 'bottom'
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	issueId = Number(q?.id) || 0
	title.value = decodeURIComponent(q?.title || '')
	category.value = q?.category || 'other'
	body.value = decodeURIComponent(q?.body || '')
	reporter.value = decodeURIComponent(q?.reporter || '')
	status.value = (q?.status as IssueStatus) || 'open'
	if (issueId) load()
})

async function send() {
	const text = draft.value.trim()
	if (!text || sending.value) return
	sending.value = true
	try {
		await issueApi.reply(issueId, text)
		draft.value = ''
		await load()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '发送失败', icon: 'none' })
	} finally {
		sending.value = false
	}
}

async function setStatus(next: IssueStatus) {
	acting.value = true
	try {
		await issueApi.setStatus(issueId, next)
		status.value = next
		uni.showToast({ title: next === 'closed' ? '已关闭' : '已重开', icon: 'success' })
	} catch (e: any) {
		uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
	} finally {
		acting.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.it { height: 100vh; display: flex; flex-direction: column; background: $ry-bg-base; }
.it__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.it__head { background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-md; margin-bottom: $ry-space-md; }
.it__head-row { display: flex; justify-content: space-between; align-items: center; }
.it__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; flex: 1; margin-right: $ry-space-sm; }
.it__cat { display: block; color: $ry-color-primary; font-size: $ry-font-sm; margin-top: 4rpx; }
.it__body { display: block; color: $ry-text-primary; font-size: $ry-font-base; margin-top: $ry-space-sm; line-height: 1.6; }

.it__msg { margin-bottom: $ry-space-md; display: flex; flex-direction: column; align-items: flex-start; }
.it__msg--mine { align-items: flex-end; }
.it__msg-author { color: $ry-text-placeholder; font-size: $ry-font-sm; margin-bottom: 4rpx; }
.it__msg-badge { color: $ry-color-primary; font-size: $ry-font-sm; margin-left: 8rpx; }
.it__bubble { max-width: 78%; padding: $ry-space-sm $ry-space-md; border-radius: $ry-radius-md; background: $ry-bg-elevated; }
.it__bubble--admin { background: rgba(232,113,58,0.14); }
.it__bubble--mine { background: $ry-color-primary; }
.it__bubble-t { font-size: $ry-font-base; color: $ry-text-primary; line-height: 1.6; word-break: break-word; }
.it__bubble--mine .it__bubble-t { color: #fff; }
.it__empty { text-align: center; color: $ry-text-placeholder; font-size: $ry-font-base; padding: $ry-space-lg 0; }
.it__bottom-anchor { height: 2rpx; }

.it__admin { padding: $ry-space-sm $ry-space-md; }
.it__admin-btn { height: 80rpx; line-height: 80rpx; border-radius: 999rpx; font-size: $ry-font-base; &::after { border: none; } }
.it__admin-btn--close { background: $ry-bg-elevated; color: $ry-color-error; }
.it__admin-btn--reopen { background: $ry-bg-elevated; color: $ry-color-primary; }

.it__reply { display: flex; gap: $ry-space-sm; padding: $ry-space-sm $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; align-items: center; }
.it__reply-input { flex: 1; height: 80rpx; background: $ry-bg-elevated; border-radius: 999rpx; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.it__reply-btn { flex: 0 0 auto; height: 80rpx; line-height: 80rpx; padding: 0 $ry-space-lg; background: $ry-color-primary; color: #fff; border-radius: 999rpx; font-size: $ry-font-base; &::after { border: none; } }
.it__ph { color: $ry-text-placeholder; }
.it__closed { text-align: center; color: $ry-text-placeholder; font-size: $ry-font-sm; padding: $ry-space-md; border-top: 2rpx solid $ry-border-color; }
</style>
