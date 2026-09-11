<template>
	<view class="od ry-page">
		<scroll-view scroll-y class="od__scroll">
			<template v-if="d">
				<RyCard>
					<view class="od__head">
						<text class="od__title">{{ d.property }}{{ d.room_no ? ' · ' + d.room_no : '' }}</text>
						<RyStatusTag :label="statusLabel(d.status)" :type="statusType(d.status)" />
					</view>
					<view class="od__kv"><text class="od__k">单号</text><text class="od__v">{{ d.reservation_no }}</text></view>
					<view class="od__kv"><text class="od__k">入住</text><text class="od__v">{{ d.check_in }} → {{ d.check_out }}</text></view>
					<view class="od__kv"><text class="od__k">金额</text><text class="od__v od__v--amt">¥{{ money(d.amount) }}</text></view>
					<view class="od__kv"><text class="od__k">联系人</text><text class="od__v">{{ d.guest_name }}{{ d.guest_phone ? ' · ' + d.guest_phone : '' }}</text></view>
					<view v-if="d.paid_amount" class="od__kv"><text class="od__k">已付</text><text class="od__v">¥{{ money(d.paid_amount) }}</text></view>
				</RyCard>

				<!-- 待支付：held 是**占位**状态，逾期会自动释放房间，所以必须给一个显眼的付款入口 -->
				<view v-if="payable" class="od__acts">
					<button class="od__cta" @tap="goPay">去支付 ¥{{ money(due) }}</button>
				</view>
				<view v-if="canCancel" class="od__acts">
					<button class="od__cancel" :loading="cancelling" :disabled="cancelling" @tap="onCancel">取消预订</button>
				</view>

				<!-- 入住人实名登记 -->
				<view class="od__sec">
					<text class="od__sec-title">入住人</text>
					<text class="od__sec-add" @tap="showForm = true">＋ 添加入住人</text>
				</view>
				<view class="od__tip">按规定，入住前需完成入住人实名登记；到店后前台核验证件。</view>
				<RyEmpty v-if="occupants.length === 0" text="还没有添加入住人" />
				<RyCard v-for="o in occupants" :key="o.id">
					<view class="od__occ">
						<view class="od__occ-main">
							<text class="od__occ-name">{{ o.real_name }}</text>
							<text class="od__occ-id">{{ o.id_no }}{{ o.phone ? ' · ' + o.phone : '' }}</text>
						</view>
						<text :class="['od__occ-badge', o.verified ? 'od__occ-badge--ok' : '']">{{ o.verified ? '已核验' : '待核验' }}</text>
					</view>
				</RyCard>
			</template>
			<RyEmpty v-else-if="!loading" text="未找到该预订" />
		</scroll-view>

		<RyOccupantForm v-if="showForm" mode="self" :reservation-no="no" @close="showForm = false" @saved="onSaved" />
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { bookingApi, myReservationApi } from '@/shared/api/booking.api'
import { RES_STATUS_LABEL, resStatusType, type ReservationDetail, type Occupant } from '@/shared/types/booking'
import { formatMoney } from '@/shared/utils/format'

const d = ref<ReservationDetail | null>(null)
const occupants = ref<Occupant[]>([])
const loading = ref(false)
const showForm = ref(false)
const no = ref('')
const cancelling = ref(false)
const money = formatMoney
const statusLabel = (s: any) => RES_STATUS_LABEL[s] ?? s
const statusType = resStatusType

// 还需支付的金额（部分收款的订单只补差额）。
const due = computed(() => Math.max(0, (d.value?.amount ?? 0) - (d.value?.paid_amount || 0)))
// held = 占位待付。confirmed 已收款（在线支付回调会把 held→confirmed），不再给付款入口。
const payable = computed(() => d.value?.status === 'held' && due.value > 0)
// 已入住/已退房/已取消都不可取消：房间已经交付或已释放。
const canCancel = computed(() => d.value?.status === 'held' || d.value?.status === 'confirmed')

async function loadOccupants() {
	try {
		occupants.value = await myReservationApi.occupants(no.value)
	} catch {
		occupants.value = []
	}
}

async function load() {
	if (!no.value) return
	loading.value = true
	try {
		d.value = await myReservationApi.detail(no.value)
		await loadOccupants()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	no.value = q?.no || ''
	await load()
})
// 从收银台返回时状态可能已变（held→confirmed）：回到本页要重取，否则「去支付」还挂着。
onShow(() => {
	if (no.value && d.value) load()
})

async function onSaved() {
	showForm.value = false
	await loadOccupants()
}

function goPay() {
	// 只带单号：金额/住期由收银台从服务端订单读，且**不再重复 hold**。
	uni.navigateTo({ url: `/pages/pay/index?source=reservation&res_no=${encodeURIComponent(no.value)}` })
}

async function onCancel() {
	const ok = await new Promise<boolean>((resolve) =>
		uni.showModal({
			title: '取消预订',
			content: '取消后房间将立即释放，如已支付将按退款政策处理。确认取消？',
			confirmText: '确认取消',
			success: (r) => resolve(!!r.confirm),
			fail: () => resolve(false),
		}),
	)
	if (!ok) return
	cancelling.value = true
	try {
		await bookingApi.cancel(no.value)
		uni.showToast({ title: '已取消', icon: 'success' })
		await load()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '取消失败', icon: 'none' })
	} finally {
		cancelling.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.od { height: 100vh; }
.od__scroll { height: 100vh; padding: $ry-space-md; box-sizing: border-box; }
.od__head { display: flex; justify-content: space-between; align-items: center; }
.od__title { font-size: $ry-font-lg; font-weight: 600; }
.od__kv { display: flex; justify-content: space-between; padding: 8rpx 0; }
.od__k { color: $ry-text-secondary; font-size: $ry-font-base; }
.od__v { color: $ry-text-primary; font-size: $ry-font-base; }
.od__v--amt { color: $ry-color-primary; font-weight: 700; }
.od__acts { margin-top: $ry-space-sm; }
.od__cta {
	background: $ry-color-primary;
	color: #fff;
	height: 88rpx;
	line-height: 88rpx;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
}
.od__cancel {
	background: transparent;
	color: $ry-text-secondary;
	height: 80rpx;
	line-height: 80rpx;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	&::after { border: 2rpx solid $ry-border-color; border-radius: 999rpx; }
	&[disabled] { opacity: 0.5; }
}
.od__sec { display: flex; justify-content: space-between; align-items: baseline; margin: $ry-space-lg 0 $ry-space-xs; }
.od__sec-title { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.od__sec-add { color: $ry-color-primary; font-size: $ry-font-sm; }
.od__tip { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; }
.od__occ { display: flex; justify-content: space-between; align-items: center; }
.od__occ-name { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.od__occ-id { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.od__occ-badge { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-hover; padding: 2rpx 16rpx; border-radius: $ry-radius-sm; }
.od__occ-badge--ok { color: $ry-color-success; background: rgba(52,199,89,0.16); }
</style>
