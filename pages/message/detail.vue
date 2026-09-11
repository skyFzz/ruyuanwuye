<template>
	<view class="md ry-page">
		<scroll-view scroll-y class="md__scroll" :scroll-into-view="anchor" :scroll-with-animation="true">
			<block v-for="m in messages" :key="m.id">
				<!-- 系统消息（居中提示） -->
				<view v-if="m.kind === 'system'" :id="'msg' + m.id" class="md__system">
					<text class="md__system-txt">{{ m.body }}</text>
				</view>
				<!-- 普通气泡 -->
				<view v-else :id="'msg' + m.id" class="md__msg" :class="{ 'md__msg--me': m.mine }">
					<view class="md__bubble" :class="{ 'md__bubble--me': m.mine }">
						<!-- 文本 -->
						<text v-if="m.kind === 'text'" class="md__text">{{ m.body }}</text>
						<!-- 图片 -->
						<image v-else-if="m.kind === 'image'" :src="m.body" class="md__image" mode="widthFix" @tap="previewImg(m.body)" />
						<!-- 房源卡片 -->
						<view v-else-if="m.kind === 'room'" class="md__room" @tap="goRoom(m.room_id)">
							<image :src="m.room_cover" class="md__room-cover" mode="aspectFill" />
							<view class="md__room-info">
								<text class="md__room-title">{{ m.body }}</text>
								<text class="md__room-link">查看房源 ›</text>
							</view>
						</view>
					</view>
				</view>
			</block>

			<!-- 对端正在输入 -->
			<view v-if="typing" id="typing" class="md__msg">
				<view class="md__bubble md__typing">
					<view class="md__dot" />
					<view class="md__dot md__dot--2" />
					<view class="md__dot md__dot--3" />
				</view>
			</view>
		</scroll-view>

		<view class="md__input ry-safe-bottom">
			<input
				v-model="draft"
				class="md__field"
				placeholder="输入消息…"
				placeholder-class="md__ph"
				confirm-type="send"
				@confirm="send"
			/>
			<!-- 图片消息后端未持久化（message.kind 仅 text/system）→ 真实后端下隐藏此按钮，
			     避免出现「暂不支持发送图片」的不可体验入口（微信过审要求）。放开需后端支持图片消息。 -->
			<view v-if="showImgBtn" class="md__img-btn" @tap="sendImage"><RyIcon name="image" :size="44" color="#AEAEB2" /></view>
			<button class="md__send" @tap="send">发送</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { onLoad, onShow, onHide, onUnload } from '@dcloudio/uni-app'
import { messageApi } from '@/shared/api/message.api'
import type { ChatMessage } from '@/shared/types/message'

// 图片发送入口仅在 mock 模式渲染（真实后端不持久化图片消息）；见模板处说明。
const showImgBtn = messageApi.isMockMode()
const messages = ref<ChatMessage[]>([])
const draft = ref('')
const anchor = ref('')
const cid = ref(0)
const typing = ref(false) // 对端正在输入

const sending = ref(false)
let cursor = 0 // 已收到的最新消息 id
let polling = false // 长轮询循环是否在跑
let alive = false // 页面是否可见（控制循环生命周期）
let initialized = false // 初始历史已加载（避免 onShow 早于 onLoad 的竞态）

onLoad(async (opts) => {
	cid.value = Number(opts?.conversation_id || 1)
	try {
		messages.value = await messageApi.messages(cid.value, 0)
		cursor = lastId()
		scrollToBottom()
		if (cursor) messageApi.markRead(cid.value, cursor) // 清未读，不阻塞
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		initialized = true
		if (alive) startPollLoop() // onShow 若已先触发，这里补启动
	}
})

function lastId(): number {
	return messages.value.length ? messages.value[messages.value.length - 1].id : 0
}

// 按 id 去重追加，防止竞态/重连导致的重复消息
function appendMessages(list: ChatMessage[]) {
	const seen = new Set(messages.value.map((m) => m.id))
	for (const m of list) {
		if (!seen.has(m.id)) {
			messages.value.push(m)
			seen.add(m.id)
		}
	}
}

// 页面可见时跑长轮询循环，隐藏/退出时停止
onShow(() => {
	alive = true
	startPollLoop()
})
onHide(() => {
	alive = false
})
onUnload(() => {
	alive = false
})

// while(alive){ pull } —— mock 与真实长轮询同构，切后端零改动
async function startPollLoop() {
	if (polling || !initialized) return // 等历史加载完再启动，避免 cursor=0 重复拉取
	polling = true
	while (alive) {
		try {
			const r = await messageApi.poll(cid.value, cursor)
			if (!alive) break
			typing.value = r.typing
			if (r.messages.length) {
				appendMessages(r.messages)
				cursor = Math.max(cursor, r.cursor)
				typing.value = false
				scrollToBottom()
				messageApi.markRead(cid.value, cursor) // 页面开着，收到即已读
			}
		} catch (e) {
			if (!alive) break
			await sleep(1500) // 出错退避，避免忙循环
		}
	}
	polling = false
}

function sleep(ms: number) {
	return new Promise((r) => setTimeout(r, ms))
}

function scrollToBottom() {
	nextTick(() => {
		const last = messages.value[messages.value.length - 1]
		if (!last) return
		// 先清空再设，确保连续 append 到同底部也能触发 scroll-into-view
		anchor.value = ''
		setTimeout(() => {
			anchor.value = typing.value ? 'typing' : 'msg' + last.id
		}, 50)
	})
}

async function send() {
	const text = draft.value.trim()
	if (!text || sending.value) return
	sending.value = true
	draft.value = ''
	try {
		// 后端返回 {id}；本地据此乐观插入自己的消息
		const { id } = await messageApi.send({ conversation_id: cid.value, body: text, kind: 'text' })
		appendMessages([localMessage(id, 'text', text)])
		cursor = Math.max(cursor, id)
		scrollToBottom()
		// 对端回复由长轮询循环交付（typing → 消息），send 不再等待
	} catch (e: any) {
		uni.showToast({ title: e?.message || '发送失败', icon: 'none' })
	} finally {
		sending.value = false
	}
}

// 构造本账号发出的本地消息（乐观插入）
function localMessage(id: number, kind: ChatMessage['kind'], body: string, extra?: Partial<ChatMessage>): ChatMessage {
	return {
		id, sender_account_id: -1, sender_name: '我', kind, body,
		mine: true, created_at: '刚刚', ...extra,
	}
}

async function sendImage() {
	// 后端 message.kind 仅 text/system，不持久化图片消息；仅 mock 模式提供图片体验。
	if (!messageApi.isMockMode()) {
		uni.showToast({ title: '暂不支持发送图片', icon: 'none' })
		return
	}
	try {
		const res = await uni.chooseImage({ count: 1, sizeType: ['compressed'] })
		const paths = (res.tempFilePaths as string[]) || []
		if (!paths.length) return
		const url = paths[0]
		const { id } = await messageApi.send({ conversation_id: cid.value, body: url, kind: 'image' })
		appendMessages([localMessage(id, 'image', url)])
		cursor = Math.max(cursor, id)
		scrollToBottom()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '发送失败', icon: 'none' })
	}
}

function previewImg(url?: string) {
	if (url) uni.previewImage({ urls: [url] })
}
function goRoom(id?: number) {
	if (id) uni.navigateTo({ url: `/pages/room/homestay?id=${id}` })
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.md { display: flex; flex-direction: column; height: 100vh; }
.md__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.md__msg { display: flex; margin-bottom: $ry-space-md; }
.md__msg--me { justify-content: flex-end; }
.md__system { display: flex; justify-content: center; margin-bottom: $ry-space-md; }
.md__system-txt {
	font-size: $ry-font-sm;
	color: $ry-text-secondary;
	background: $ry-bg-elevated;
	padding: 6rpx 20rpx;
	border-radius: $ry-radius-sm;
}
.md__bubble {
	max-width: 70%;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
	&--me { background: $ry-color-primary; }
}
.md__text { font-size: $ry-font-base; color: $ry-text-primary; word-break: break-all; }
.md__bubble--me .md__text { color: #fff; }
.md__image { width: 320rpx; border-radius: $ry-radius-sm; }
.md__typing {
	display: flex;
	align-items: center;
	gap: 10rpx;
	padding: 22rpx $ry-space-md;
}
.md__dot {
	width: 14rpx;
	height: 14rpx;
	border-radius: 50%;
	background: $ry-text-secondary;
	animation: md-typing 1.2s infinite ease-in-out;
	&--2 { animation-delay: 0.2s; }
	&--3 { animation-delay: 0.4s; }
}
@keyframes md-typing {
	0%, 60%, 100% { opacity: 0.3; transform: translateY(0); }
	30% { opacity: 1; transform: translateY(-6rpx); }
}
.md__room { width: 360rpx; }
.md__room-cover { width: 100%; height: 200rpx; border-radius: $ry-radius-sm; }
.md__room-title { font-size: $ry-font-sm; color: $ry-text-primary; display: block; margin-top: 6rpx; }
.md__room-link { font-size: $ry-font-sm; color: $ry-color-primary; }
.md__input {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.md__field {
	flex: 1;
	height: 72rpx;
	background: $ry-bg-base;
	border-radius: 999rpx;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.md__ph { color: $ry-text-placeholder; }
.md__img-btn { padding: 0 $ry-space-sm; display: flex; align-items: center; }
.md__send {
	background: $ry-color-primary;
	color: #fff;
	height: 72rpx;
	line-height: 72rpx;
	padding: 0 $ry-space-md;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	margin: 0;
	&::after { border: none; }
}
</style>
