<template>
	<view class="ry-page od">
		<scroll-view scroll-y class="od__scroll">
			<template v-if="d">
				<RyCard>
					<view class="od__head">
						<text class="od__guest">{{ d.guest_name }}</text>
						<RyStatusTag :label="statusLabel(d.status)" :type="statusType(d.status)" />
					</view>
					<text class="od__amount">¥{{ money(d.amount) }}</text>
					<view class="od__kv"><text class="od__k">单号</text><text class="od__v">{{ d.reservation_no }}</text></view>
					<view class="od__kv"><text class="od__k">房源</text><text class="od__v">{{ d.property }} · {{ d.room_no }}</text></view>
					<view class="od__kv"><text class="od__k">入住</text><text class="od__v">{{ d.check_in }} → {{ d.check_out }}</text></view>
					<view class="od__kv"><text class="od__k">电话</text><text class="od__v">{{ d.guest_phone }}</text></view>
					<view class="od__kv"><text class="od__k">渠道</text><text class="od__v">{{ d.channel }}</text></view>
					<view class="od__kv"><text class="od__k">创建</text><text class="od__v">{{ d.created_at }}</text></view>
				</RyCard>

				<view class="od__sec-title">收款 / 开票</view>
				<RyCard>
					<view class="od__kv"><text class="od__k">实收</text><text class="od__v">{{ d.paid_amount != null ? '¥' + money(d.paid_amount) : '未收款' }}</text></view>
					<view class="od__kv"><text class="od__k">方式</text><text class="od__v">{{ payLabel(d.pay_method) }}</text></view>
					<view class="od__kv"><text class="od__k">开票对象</text><text class="od__v">{{ d.invoice_party || '—' }}</text></view>
					<view class="od__kv"><text class="od__k">开票金额</text><text class="od__v">{{ d.invoice_amount != null ? '¥' + money(d.invoice_amount) : '—' }}</text></view>
				</RyCard>

				<view v-if="d.note" class="od__sec-title">备注</view>
				<RyCard v-if="d.note"><text class="od__note">{{ d.note }}</text></RyCard>

				<!-- 入住人实名（合规）：入住前须至少一位核验 -->
				<view class="od__sec-row">
					<text class="od__sec-title">入住人（实名核验）</text>
					<text class="od__sec-add" @tap="showVerify = true">＋ 核验证件</text>
				</view>
				<RyEmpty v-if="occupants.length === 0" text="尚无入住人，办理入住前需核验证件" />
				<RyCard v-for="o in occupants" :key="o.id">
					<view class="od__occ">
						<view class="od__occ-main">
							<text class="od__occ-name">{{ o.real_name }}</text>
							<text class="od__occ-id">{{ o.id_no }}{{ o.phone ? ' · ' + o.phone : '' }}</text>
						</view>
						<text :class="['od__occ-badge', o.verified ? 'od__occ-badge--ok' : '']">{{ o.verified ? '已核验' : '待核验' }}</text>
					</view>
				</RyCard>

				<!-- 办理入住（受后端 gate：无已核验入住人 → 409）-->
				<view v-if="canCheckIn && !hasVerified" class="od__gate-hint">办理入住前需至少核验一位入住人证件</view>
				<button v-if="canCheckIn" class="od__checkin" :loading="checkingIn" :disabled="checkingIn" @tap="doCheckIn">办理入住</button>
			</template>
			<RyEmpty v-else-if="!loading" text="未找到该订单" />
		</scroll-view>

		<RyOccupantForm v-if="showVerify" mode="staff" :reservation-no="no" @close="showVerify = false" @saved="onVerified" />
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { reservationApi } from '@/shared/api/booking.api'
import { RES_STATUS_LABEL, resStatusType, PAY_METHODS, type ReservationDetail, type Occupant } from '@/shared/types/booking'
import { formatMoney } from '@/shared/utils/format'
import { ApiError } from '@/shared/types/api'

const d = ref<ReservationDetail | null>(null)
const occupants = ref<Occupant[]>([])
const loading = ref(false)
const no = ref('')
const showVerify = ref(false)
const checkingIn = ref(false)
const money = formatMoney
const statusLabel = (s: any) => RES_STATUS_LABEL[s] ?? s
const statusType = resStatusType
const payLabel = (m: any) => PAY_METHODS.find((x) => x.value === m)?.label ?? '—'

// 仅未入住的活动预订可办理入住（已入住/退房/取消不显示）。
const canCheckIn = computed(() => !!d.value && (d.value.status === 'confirmed' || d.value.status === 'held'))
const hasVerified = computed(() => occupants.value.some((o) => o.verified))

async function loadOccupants() {
	try {
		occupants.value = await reservationApi.occupants(no.value)
	} catch {
		occupants.value = []
	}
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	no.value = q?.no || ''
	if (!no.value) return
	loading.value = true
	try {
		d.value = await reservationApi.detail(no.value)
		await loadOccupants()
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
})

async function onVerified() {
	showVerify.value = false
	await loadOccupants()
}

async function doCheckIn() {
	checkingIn.value = true
	try {
		const res = await reservationApi.checkIn(no.value)
		if (d.value) d.value.status = res.status as any
		uni.showToast({ title: '已办理入住', icon: 'success' })
	} catch (e: any) {
		// 后端 gate：无已核验入住人 → 409 ErrNoVerifiedOccupant，提示先核验。
		const msg = e instanceof ApiError ? e.message : '办理失败，请重试'
		uni.showModal({ title: '无法办理入住', content: msg, confirmText: '去核验', showCancel: true,
			success: (r) => { if (r.confirm) showVerify.value = true } })
	} finally {
		checkingIn.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.od { height: 100vh; }
.od__scroll { height: 100vh; padding: $ry-space-md; box-sizing: border-box; }
.od__head { display: flex; justify-content: space-between; align-items: center; }
.od__guest { font-size: $ry-font-lg; font-weight: 600; }
.od__amount { display: block; color: $ry-color-primary; font-size: 56rpx; font-weight: 700; margin: $ry-space-sm 0; }
.od__kv { display: flex; justify-content: space-between; padding: 8rpx 0; }
.od__k { color: $ry-text-secondary; font-size: $ry-font-base; }
.od__v { color: $ry-text-primary; font-size: $ry-font-base; }
.od__sec-title { color: $ry-text-secondary; font-size: $ry-font-base; margin: $ry-space-md 0 $ry-space-sm; }
.od__note { color: $ry-text-primary; font-size: $ry-font-base; }
.od__sec-row { display: flex; justify-content: space-between; align-items: baseline; margin: $ry-space-md 0 $ry-space-sm; }
.od__sec-row .od__sec-title { margin: 0; }
.od__sec-add { color: $ry-color-primary; font-size: $ry-font-sm; }
.od__occ { display: flex; justify-content: space-between; align-items: center; }
.od__occ-name { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.od__occ-id { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 4rpx; }
.od__occ-badge { font-size: $ry-font-sm; color: $ry-color-warning; background: rgba(255,159,10,0.12); padding: 2rpx 16rpx; border-radius: $ry-radius-sm; }
.od__occ-badge--ok { color: $ry-color-success; background: rgba(52,199,89,0.16); }
.od__gate-hint { display: block; color: $ry-color-warning; font-size: $ry-font-sm; margin-top: $ry-space-md; text-align: center; }
.od__checkin { margin-top: $ry-space-sm; background: $ry-color-primary; color: #fff; height: 92rpx; line-height: 92rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } &[disabled] { opacity: 0.5; } }
</style>
