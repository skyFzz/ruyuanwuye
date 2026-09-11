<template>
	<view class="ry-page an">
		<scroll-view scroll-y class="an__scroll">
			<RyEmpty v-if="!loading && list.length === 0" text="暂无公告，点击右下角发布" />

			<RyCard v-for="a in list" :key="a.id">
				<view class="an__row1">
					<view class="an__tags">
						<text class="an__level" :class="'an__level--' + a.level">{{ levelLabel(a.level) }}</text>
						<text class="an__aud">{{ audLabel(a.audience) }}</text>
						<text class="an__state" :class="isLive(a) ? 'an__state--on' : 'an__state--off'">{{ stateText(a) }}</text>
					</view>
				</view>
				<text class="an__title">{{ a.title }}</text>
				<text v-if="a.body" class="an__body">{{ a.body }}</text>
				<view class="an__meta">
					<text class="an__when">{{ windowText(a) }}</text>
					<text v-if="a.created_by" class="an__by">{{ a.created_by }}</text>
				</view>
				<view class="an__ops">
					<text class="an__op" @tap="openEdit(a)">编辑</text>
					<text class="an__op" @tap="toggleActive(a)">{{ a.is_active ? '停用' : '启用' }}</text>
					<text class="an__op an__op--del" @tap="onDelete(a)">删除</text>
				</view>
			</RyCard>
			<view class="ry-safe-bottom" />
		</scroll-view>

		<view class="an__fab" @tap="openCreate">
			<text class="an__fab-plus">＋</text>
		</view>

		<!-- 新建 / 编辑 浮层 -->
		<view v-if="formOpen" class="an__mask" @tap="closeForm" @touchmove.stop.prevent>
			<view class="an__sheet" @tap.stop>
				<view class="an__sheet-head">
					<text class="an__sheet-title">{{ editing ? '编辑公告' : '发布公告' }}</text>
					<text class="an__sheet-close" @tap="closeForm">✕</text>
				</view>
				<scroll-view scroll-y class="an__form">
					<view class="an__field">
						<text class="an__label">标题 <text class="an__req">*</text></text>
						<input v-model="form.title" class="an__input" placeholder="如：系统将于今晚维护升级" placeholder-class="an__ph" maxlength="60" />
					</view>
					<view class="an__field">
						<text class="an__label">内容</text>
						<textarea v-model="form.body" class="an__textarea" placeholder="详细说明（可留空）" placeholder-class="an__ph" maxlength="1000" />
					</view>
					<view class="an__field">
						<text class="an__label">级别</text>
						<view class="an__seg">
							<text
								v-for="l in levels"
								:key="l.value"
								class="an__seg-item"
								:class="{ 'an__seg-item--on': form.level === l.value }"
								@tap="form.level = l.value"
							>{{ l.label }}</text>
						</view>
					</view>
					<view class="an__field">
						<text class="an__label">受众</text>
						<view class="an__seg">
							<text
								v-for="au in audiences"
								:key="au.value"
								class="an__seg-item"
								:class="{ 'an__seg-item--on': form.audience === au.value }"
								@tap="form.audience = au.value"
							>{{ au.label }}</text>
						</view>
					</view>
					<view class="an__field an__field--row">
						<text class="an__label">立即启用</text>
						<switch :checked="form.is_active" color="#E8713A" @change="(e:any)=>form.is_active = e.detail.value" />
					</view>
					<view class="an__field">
						<text class="an__label">生效开始（留空 = 立即）</text>
						<RyDatePicker v-model="form.starts_at" placeholder="选择开始日期" title="生效开始" :z-index="10000" :root-portal="true" />
						<text v-if="form.starts_at" class="an__clear" @tap="form.starts_at = ''">清除</text>
					</view>
					<view class="an__field">
						<text class="an__label">生效结束（留空 = 长期）</text>
						<RyDatePicker v-model="form.ends_at" placeholder="选择结束日期" title="生效结束" :z-index="10000" :root-portal="true" />
						<text v-if="form.ends_at" class="an__clear" @tap="form.ends_at = ''">清除</text>
					</view>
				</scroll-view>
				<button class="an__save" :loading="saving" :disabled="saving" @tap="onSave">{{ editing ? '保存' : '发布' }}</button>
			</view>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { announceApi } from '@/shared/api/announce.api'
import {
	ANNOUNCE_LEVELS,
	ANNOUNCE_AUDIENCES,
	announceLevelLabel,
	announceAudienceLabel,
	type Announcement,
	type AnnouncementInput,
	type AnnounceLevel,
	type AnnounceAudience,
} from '@/shared/types/announcement'
import { ApiError } from '@/shared/types/api'

const levels = ANNOUNCE_LEVELS
const audiences = ANNOUNCE_AUDIENCES
const levelLabel = announceLevelLabel
const audLabel = announceAudienceLabel

const list = ref<Announcement[]>([])
const loading = ref(false)
const formOpen = ref(false)
const editing = ref<Announcement | null>(null)
const saving = ref(false)

const form = reactive<AnnouncementInput>({
	title: '',
	body: '',
	level: 'info' as AnnounceLevel,
	audience: 'staff' as AnnounceAudience,
	is_active: true,
	starts_at: '',
	ends_at: '',
})

async function load() {
	loading.value = true
	try {
		list.value = await announceApi.list()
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

// 是否当前生效（active + 在时间窗内）——与后端 Active 判定一致（日期粒度）。
function isLive(a: Announcement) {
	if (!a.is_active) return false
	const now = Date.now()
	if (a.starts_at && new Date(a.starts_at.replace(/-/g, '/')).getTime() > now) return false
	if (a.ends_at && new Date(a.ends_at.replace(/-/g, '/')).getTime() <= now) return false
	return true
}
function stateText(a: Announcement) {
	if (!a.is_active) return '已停用'
	return isLive(a) ? '生效中' : '未到期/已过期'
}
function windowText(a: Announcement) {
	const s = a.starts_at || '立即'
	const e = a.ends_at || '长期'
	return `${s} → ${e}`
}

function resetForm() {
	form.title = ''
	form.body = ''
	form.level = 'info'
	form.audience = 'staff'
	form.is_active = true
	form.starts_at = ''
	form.ends_at = ''
}
function openCreate() {
	editing.value = null
	resetForm()
	formOpen.value = true
}
function openEdit(a: Announcement) {
	editing.value = a
	form.title = a.title
	form.body = a.body
	form.level = a.level
	form.audience = a.audience
	form.is_active = a.is_active
	// 后端返回 "YYYY-MM-DD HH:MM"，日期选择器只用日期部分。
	form.starts_at = (a.starts_at || '').slice(0, 10)
	form.ends_at = (a.ends_at || '').slice(0, 10)
	formOpen.value = true
}
function closeForm() {
	formOpen.value = false
}

async function onSave() {
	if (!form.title.trim()) {
		uni.showToast({ title: '请填写标题', icon: 'none' })
		return
	}
	saving.value = true
	try {
		const payload: AnnouncementInput = { ...form, title: form.title.trim(), body: form.body.trim() }
		if (editing.value) {
			await announceApi.update(editing.value.id, payload)
			uni.showToast({ title: '已更新', icon: 'success' })
		} else {
			await announceApi.create(payload)
			uni.showToast({ title: '已发布', icon: 'success' })
		}
		formOpen.value = false
		load()
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '保存失败，请重试'
		uni.showModal({ title: '保存失败', content: msg, showCancel: false })
	} finally {
		saving.value = false
	}
}

// 快速启用/停用（复用 update，仅翻转 is_active，其余字段原样回传）。
// ⚠️ 时间窗须原样回传后端返回的完整 "YYYY-MM-DD HH:MM"（后端 ::timestamptz 接受该格式），
//    不能 slice(0,10)——否则纯启停操作会把 starts_at/ends_at 的时分抹成 00:00，
//    可能改变 isLive 判定、把横幅可见性挪动最多一天。
async function toggleActive(a: Announcement) {
	try {
		await announceApi.update(a.id, {
			title: a.title, body: a.body, level: a.level, audience: a.audience,
			is_active: !a.is_active,
			starts_at: a.starts_at || '', ends_at: a.ends_at || '',
		})
		load()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '操作失败', icon: 'none' })
	}
}

function onDelete(a: Announcement) {
	uni.showModal({
		title: '删除公告',
		content: `确定删除「${a.title}」？`,
		success: async (r) => {
			if (!r.confirm) return
			try {
				await announceApi.remove(a.id)
				uni.showToast({ title: '已删除', icon: 'success' })
				load()
			} catch (e: any) {
				uni.showToast({ title: e?.message || '删除失败', icon: 'none' })
			}
		},
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.an { height: 100vh; display: flex; flex-direction: column; }
.an__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.an__row1 { display: flex; justify-content: space-between; align-items: center; }
.an__tags { display: flex; gap: $ry-space-xs; align-items: center; flex-wrap: wrap; }
.an__level { font-size: $ry-font-sm; padding: 2rpx 14rpx; border-radius: $ry-radius-sm; color: #fff;
	&--info { background: #0a84ff; }
	&--warning { background: #ff9f0a; }
	&--critical { background: #e64a4a; }
}
.an__aud { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 2rpx 14rpx; border-radius: $ry-radius-sm; }
.an__state { font-size: $ry-font-sm; padding: 2rpx 14rpx; border-radius: $ry-radius-sm;
	&--on { color: $ry-color-success; background: rgba(52,199,89,0.16); }
	&--off { color: $ry-text-secondary; background: $ry-bg-hover; }
}
.an__title { display: block; font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-top: $ry-space-sm; }
.an__body { display: block; color: $ry-text-secondary; font-size: $ry-font-base; margin-top: $ry-space-xs; line-height: 1.5; }
.an__meta { display: flex; justify-content: space-between; margin-top: $ry-space-sm; }
.an__when { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.an__by { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.an__ops { display: flex; gap: $ry-space-lg; margin-top: $ry-space-sm; padding-top: $ry-space-sm; border-top: 2rpx solid $ry-border-color; }
.an__op { color: $ry-color-primary; font-size: $ry-font-base; }
.an__op--del { color: $ry-color-error; }

.an__fab {
	position: fixed; right: $ry-space-lg; bottom: calc(env(safe-area-inset-bottom) + 60rpx);
	width: 104rpx; height: 104rpx; border-radius: 50%; background: $ry-color-primary;
	display: flex; align-items: center; justify-content: center; box-shadow: 0 8rpx 24rpx rgba(232, 113, 58, 0.4);
}
.an__fab-plus { color: #fff; font-size: 60rpx; line-height: 1; }

/* 表单浮层 */
.an__mask { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 120; display: flex; align-items: flex-end; }
.an__sheet { width: 100%; max-height: 86vh; background: $ry-bg-base; border-radius: $ry-radius-lg $ry-radius-lg 0 0; display: flex; flex-direction: column; }
.an__sheet-head { display: flex; justify-content: space-between; align-items: center; padding: $ry-space-md; border-bottom: 2rpx solid $ry-border-color; }
.an__sheet-title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; }
.an__sheet-close { font-size: 36rpx; color: $ry-text-secondary; padding: 0 $ry-space-sm; }
.an__form { flex: 1; padding: $ry-space-md; }
.an__field { margin-bottom: $ry-space-md; position: relative; }
.an__field--row { display: flex; justify-content: space-between; align-items: center; }
.an__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.an__req { color: $ry-color-error; margin-left: 4rpx; }
.an__input { height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; }
.an__textarea { width: 100%; min-height: 200rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base; box-sizing: border-box; }
.an__ph { color: $ry-text-placeholder; }
.an__seg { display: flex; gap: $ry-space-sm; }
.an__seg-item { flex: 1; text-align: center; padding: $ry-space-sm 0; background: $ry-bg-elevated; border: 2rpx solid transparent; border-radius: $ry-radius-sm; color: $ry-text-secondary; font-size: $ry-font-sm;
	&--on { border-color: $ry-color-primary; background: rgba(232,113,58,0.12); color: $ry-color-primary; }
}
.an__clear { position: absolute; right: 0; top: 0; color: $ry-color-primary; font-size: $ry-font-sm; }
.an__save { margin: $ry-space-md; background: $ry-color-primary; color: #fff; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
</style>
