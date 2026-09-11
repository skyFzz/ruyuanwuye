<template>
	<view class="pay ry-page">
		<view v-if="ready" class="pay__amount-card">
			<text class="pay__amount-label">支付金额</text>
			<text class="pay__amount">¥{{ money(payable) }}</text>
			<text class="pay__desc">{{ title }}</text>
			<text v-if="intent" class="pay__desc">{{ intent.check_in }} 至 {{ intent.check_out }} · {{ intent.nights }}晚</text>
			<!-- 占位有效期由后端下发（BOOK_HOLD_MINUTES，默认 30 分钟）——**不要**在文案里写死
				 「30 分钟」：改了后端配置就成了假承诺。 -->
			<text v-if="holdLeft" class="pay__hold">房间已锁定，请在 {{ holdLeft }} 内完成支付</text>
		</view>

		<block v-if="ready">
			<!-- 入住人（仅民宿预订需要；可与本人不同，默认预填本人）-->
			<template v-if="needContact">
				<view class="pay__hint">入住人可与本人不同，如为他人预订请修改以下信息</view>
				<view class="pay__row">
					<text class="pay__row-label">姓名</text>
					<input v-model="username" class="pay__row-input" placeholder="入住人姓名" placeholder-class="pay__ph" />
				</view>
				<view class="pay__row">
					<text class="pay__row-label">手机号</text>
					<input v-model="phone" class="pay__row-input" type="number" maxlength="11" placeholder="联系手机" placeholder-class="pay__ph" />
				</view>
			</template>

			<!-- 支付方式 -->
			<RySectionTitle title="支付方式" />
			<view class="pay__method" :class="{ 'pay__method--on': method === 'wechat' }" @tap="method = 'wechat'">
				<view class="pay__method-tile pay__method-tile--wx"><RyIcon name="message" :size="40" color="#FFFFFF" /></view>
				<text class="pay__method-name">微信支付</text>
				<RyIcon :name="method === 'wechat' ? 'check-circle' : 'circle'" :size="40" :color="method === 'wechat' ? '#E8713A' : '#48484A'" :fill="false" />
			</view>
			<!-- #ifndef MP-WEIXIN -->
			<view class="pay__method" :class="{ 'pay__method--on': method === 'link' }" @tap="method = 'link'">
				<view class="pay__method-tile pay__method-tile--link"><RyIcon name="link" :size="40" color="#FFFFFF" /></view>
				<text class="pay__method-name">支付链接 / 二维码</text>
				<RyIcon :name="method === 'link' ? 'check-circle' : 'circle'" :size="40" :color="method === 'link' ? '#E8713A' : '#48484A'" />
			</view>
			<!-- #endif -->
		</block>

		<RyEmpty v-else text="加载中…" icon="clock" />

		<!-- 小程序模拟器无法弹出微信收银台（uni.requestPayment 仅真机可用），此处仅演示流程 -->
		<!-- #ifdef MP-WEIXIN -->
		<view v-if="ready" class="pay__sim-note">真机上将唤起微信支付；模拟器不弹出收银台。</view>
		<!-- #endif -->

		<view class="pay__bar ry-safe-bottom">
			<button class="pay__cta" :loading="paying" :disabled="paying || !ready" @tap="onPay">
				确认支付 ¥{{ money(payable) }}
			</button>
		</view>

		<!-- linkpay 收款二维码（后端渲染 PNG）。展示期间后台轮询到账，成功自动关闭。 -->
		<view v-if="qrURL" class="pay__qr-mask">
			<view class="pay__qr">
				<text class="pay__qr-title">请扫码支付 ¥{{ money(payable) }}</text>
				<image :src="qrURL" mode="aspectFit" class="pay__qr-img" />
				<text class="pay__qr-hint">支付完成后本页将自动跳转</text>
			</view>
		</view>

	</view>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { billApi, paymentApi } from '@/shared/api/bill.api'
import { bookingApi, myReservationApi } from '@/shared/api/booking.api'
import { identityApi } from '@/shared/api/customer.api'
import { usePayment, requestSubscribe } from '@/shared/composables/usePayment'
import { isMock, WX_TMPL } from '@/shared/api/config'
import { useAuthStore } from '@/shared/stores/auth'
import { isValidPhone, formatMoney } from '@/shared/utils/format'
import { daysBetween } from '@/shared/utils/date'
import type { BillDetail } from '@/shared/types/bill'

// 收银台支持三种进入：
//  A) source=reservation&room=|room_type=…（民宿/酒店详情页）：带预订意向，本页 hold→支付；
//  B) source=reservation&res_no=…（我的订单「去支付」）：已有 held 预订，直接付，**不再 hold**
//     —— 重新 hold 会为同一住期再占一间（或直接被排他约束拒掉）。
//  C) bill_id（长租账单 / mock 订单）：按账单 id 加载后支付。
type Mode = 'reservation' | 'lease_bill' | 'mock_bill'

const bill = ref<BillDetail | null>(null)
const billId = ref(0)
const mode = ref<Mode>('lease_bill')
const reservationNo = ref('') // 真实短租：hold 后得到，或 res_no 带入
// 预订意向（source=reservation 时从 query 带入）。
// room / room_type 二选一：酒店传 room_type，派房在服务端。
const intent = ref<{
	room?: number
	room_type?: number
	title: string
	check_in: string
	check_out: string
	nights: number
	amount: number
} | null>(null)
const holdExpiresAt = ref('') // RFC3339，后端下发的占位到期
const holdLeft = ref('') // 「12分34秒」，由 holdExpiresAt 每秒推算
let holdTimer: ReturnType<typeof setInterval> | null = null

const username = ref('')
const phone = ref('')
const method = ref<'wechat' | 'link'>('wechat')
const paying = ref(false)
const qrURL = ref('') // linkpay：后端渲染的收款二维码，展示后轮询到账
const money = formatMoney
const { pay, poll } = usePayment()
const auth = useAuthStore()

// 预订意向（民宿短租，真实 reservation 或 mock_bill）需填入住人（可与本人不同）；
// 长租账单(lease_bill)的承租方已在签约时绑定并实名，无需在收银台再录联系人。
// res_no 续付（B）也无需：入住人在首次 hold 时已写进订单，改也改不了。
const needContact = computed(() => !!intent.value && !reservationNo.value)

// 应付：账单模式取账单；预订意向模式取意向金额（后端支付时以服务端 amount 为准）。
const payable = computed(() => (intent.value ? intent.value.amount : bill.value?.payable_amount ?? 0))
const title = computed(() => (intent.value ? intent.value.title : bill.value?.desc || ''))
const ready = computed(() => !!intent.value || !!bill.value)
const isRes = computed(() => mode.value === 'reservation')

onLoad(async (opts) => {
	// 预填入住人：姓名取账号实名/昵称；手机号账号无则回退到实名预留手机号。
	username.value = auth.user?.real_name || ''
	phone.value = auth.user?.phone || ''

	// B) 续付已有 held 预订：金额/住期一律从服务端订单读，不信 query。
	if (opts?.res_no) {
		mode.value = 'reservation'
		reservationNo.value = String(opts.res_no)
		try {
			const r = await myReservationApi.detail(reservationNo.value)
			intent.value = {
				title: [r.property, r.room_no].filter(Boolean).join(' · ') || '预订',
				check_in: r.check_in,
				check_out: r.check_out,
				nights: daysBetween(r.check_in, r.check_out),
				// 已付部分要扣掉（部分收款的订单，剩余才是这次要付的）。
				amount: Math.max(0, r.amount - (r.paid_amount || 0)),
			}
			username.value = r.guest_name || username.value
			phone.value = r.guest_phone || phone.value
		} catch (e: any) {
			uni.showToast({ title: e?.message || '预订加载失败', icon: 'none' })
		}
		return
	}

	if (opts?.source === 'reservation') {
		// 短租：真实走 hold→pay；mock 走 create→bill。
		mode.value = isMock('booking') ? 'mock_bill' : 'reservation'
		const rt = Number(opts.room_type || 0)
		intent.value = {
			// room_type 优先：酒店按房型下单，服务端派房。room_id 是旧键名，仍兼容。
			room_type: rt || undefined,
			room: rt ? undefined : Number(opts.room || opts.room_id || 0),
			title: decodeURIComponent(opts.title || '预订'),
			check_in: opts.check_in || '',
			check_out: opts.check_out || '',
			nights: Number(opts.nights || 0),
			amount: Number(opts.amount || 0),
		}
		// 手机号未预填时，用实名预留手机号补齐（入住人默认=本人，可改）。
		if (!phone.value) {
			try {
				const idn = await identityApi.my()
				if (idn.identity?.phone) phone.value = idn.identity.phone
				if (!username.value && idn.identity?.real_name) username.value = idn.identity.real_name
			} catch { /* ignore — 手动填写 */ }
		}
		return
	}
	// 账单模式（长租账单 / mock 订单账单）——承租方已在签约时绑定+实名，无需录联系人。
	mode.value = 'lease_bill'
	billId.value = Number(opts?.bill_id || 0)
	try {
		bill.value = await billApi.detail(billId.value)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '账单加载失败', icon: 'none' })
	}
})

function validContact(): boolean {
	// 仅预订模式需要入住人信息；长租账单不校验（后端以合同承租方为准）。
	if (!needContact.value) return true
	if (!username.value.trim()) {
		uni.showToast({ title: '请填写入住人姓名', icon: 'none' })
		return false
	}
	if (!isValidPhone(phone.value)) {
		uni.showToast({ title: '请填写正确的手机号', icon: 'none' })
		return false
	}
	return true
}

async function onPay() {
	if (!ready.value || paying.value) return
	if (!validContact()) return
	paying.value = true
	try {
		const payMethod = method.value === 'wechat' ? 'jsapi' : 'linkpay'

		// 预订意向（真实短租）：先占位下单拿到 reservation_no。
		// reservationNo 已有（B 续付 / 本页上次 hold 成功但支付未完成）就跳过——**不重复 hold**。
		if (mode.value === 'reservation' && intent.value && !reservationNo.value) {
			const held = await bookingApi.hold({
				room: intent.value.room,
				room_type: intent.value.room_type,
				guest_name: username.value,
				guest_phone: phone.value,
				check_in: intent.value.check_in,
				check_out: intent.value.check_out,
				channel: 'wechat_mini',
			})
			reservationNo.value = held.reservation_no
			const quoted = intent.value.amount
			intent.value.amount = held.amount // 服务端报价为准
			startHoldCountdown(held.hold_expires_at)
			// 报价与实际锁定金额不一致（价格日历刚被改过）：必须让客人看到再点一次，
			// 不能悄悄按新价扣款。
			if (quoted > 0 && Math.abs(quoted - held.amount) >= 0.01) {
				uni.showModal({
					title: '金额已更新',
					content: `本次实际金额为 ¥${money(held.amount)}（原 ¥${money(quoted)}），请确认后重新点击支付`,
					showCancel: false,
				})
				return
			}
		}

		// mock 订单：走旧 create → bill_id 流程（离线演示）。
		if (mode.value === 'mock_bill' && intent.value && !billId.value) {
			const resp = await bookingApi.create({
				room_id: intent.value.room || intent.value.room_type || 0,
				start_date: intent.value.check_in,
				nights: intent.value.nights,
				day_price: intent.value.nights ? intent.value.amount / intent.value.nights : 0,
				total_amount: intent.value.amount,
			})
			billId.value = resp.bill_id
		}

		const { paid, orderSN, qrURL: qr } = await pay({
			sourceType: mode.value === 'reservation' ? 'reservation' : 'lease_bill',
			reservationNo: mode.value === 'reservation' ? reservationNo.value : undefined,
			leaseBillId: mode.value !== 'reservation' ? billId.value : undefined,
			method: payMethod,
			// 仅预订(民宿)传付款人，允许入住人≠本人；长租账单留空，由后端以合同承租方为准，
			// 避免用登录账号信息覆盖 pay_.payment 的 payer（后端 payerName!="" 才覆盖）。
			payerName: needContact.value ? username.value : undefined,
			payerPhone: needContact.value ? phone.value : undefined,
		})
		if (paid) {
			await onPaid()
			return
		}
		// linkpay：异步到账。有二维码则展示让用户扫码（不遮屏），无则用 loading 占位；
		// 两种情况都在后台轮询状态兜底确认。二维码路由需鉴权，取二进制转 data URI 再显示。
		if (qr) {
			try {
				qrURL.value = await paymentApi.qrDataUrl(qr)
			} catch {
				uni.showLoading({ title: '等待支付结果…' })
			}
		} else {
			uni.showLoading({ title: '等待支付结果…' })
		}
		// 若在展示二维码则不遮屏（无 loading）；否则已弹 loading，轮询结束后关闭。
		const showingQr = !!qrURL.value
		const ok = await poll(orderSN, mode.value === 'reservation' ? 'reservation' : 'lease_bill')
		if (!showingQr) uni.hideLoading()
		qrURL.value = ''
		if (ok) {
			await onPaid()
		} else {
			uni.showModal({
				title: '请完成支付',
				content: isRes.value
					? '如已支付，请稍后在「我的订单」查看状态；未支付的预订将在占位到期后自动释放'
					: '如已支付，请稍后在「我的账单」查看状态',
				showCancel: false,
			})
		}
	} catch (e: any) {
		uni.showToast({ title: e?.message || '支付失败', icon: 'none' })
	} finally {
		paying.value = false
	}
}

// 短租预订付完要回「我的订单」（那里能看到订单状态/入住人/取消）。
// 原来一律跳「我的账单」——那页只列长租房租账单，客人付完房费看到一个空列表。
async function onPaid() {
	stopHoldCountdown()
	await requestSubscribe([WX_TMPL.BOOKING_STATUS, WX_TMPL.BILL_DUE])
	uni.showToast({ title: '支付成功', icon: 'success' })
	const url = isRes.value ? '/pages/order/list' : '/pages/me/bills'
	setTimeout(() => uni.redirectTo({ url }), 800)
}

// 占位倒计时：到期即释放，客人必须看得见还剩多久。
function startHoldCountdown(expiresAt?: string) {
	if (!expiresAt) return
	holdExpiresAt.value = expiresAt
	stopHoldCountdown()
	tickHold()
	holdTimer = setInterval(tickHold, 1000)
}
function stopHoldCountdown() {
	if (holdTimer) clearInterval(holdTimer)
	holdTimer = null
	holdLeft.value = ''
}
function tickHold() {
	// iOS 不认 '2026-09-11T12:00:00+08:00' 之外的花样格式，统一把空格换成 T 再 parse。
	const end = new Date(holdExpiresAt.value.replace(' ', 'T')).getTime()
	const left = Math.floor((end - Date.now()) / 1000)
	if (!end || Number.isNaN(end) || left <= 0) {
		stopHoldCountdown()
		return
	}
	holdLeft.value = `${Math.floor(left / 60)}分${String(left % 60).padStart(2, '0')}秒`
}
onUnmounted(stopHoldCountdown)
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.pay { padding: $ry-space-md; padding-bottom: 180rpx; }
.pay__amount-card {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-bottom: $ry-space-md;
}
.pay__amount-label { color: $ry-text-secondary; font-size: $ry-font-sm; }
.pay__amount { color: $ry-color-primary; font-size: 72rpx; font-weight: 700; margin: $ry-space-xs 0; }
.pay__desc { color: $ry-text-secondary; font-size: $ry-font-base; }
.pay__hold { color: $ry-color-warning; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.pay__row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
}
.pay__row-label { color: $ry-text-secondary; font-size: $ry-font-base; }
.pay__row-input { text-align: right; color: $ry-text-primary; font-size: $ry-font-base; flex: 1; }
.pay__ph { color: $ry-text-placeholder; }
.pay__hint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; }
.pay__method {
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
	border: 2rpx solid transparent;
	&--on { border-color: $ry-color-primary; }
}
.pay__method-tile {
	width: 64rpx;
	height: 64rpx;
	border-radius: $ry-radius-sm;
	display: flex;
	align-items: center;
	justify-content: center;
	margin-right: $ry-space-sm;
	&--wx { background: #07C160; }
	&--link { background: #5A8DEE; }
}
.pay__method-name { flex: 1; font-size: $ry-font-base; }
.pay__bar {
	position: fixed;
	left: 0; right: 0; bottom: 0;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.pay__cta {
	background: $ry-color-primary;
	color: #fff;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
	&[disabled] { opacity: 0.5; }
}
.pay__qr-mask {
	position: fixed;
	left: 0; right: 0; top: 0; bottom: 0;
	background: $ry-bg-mask;
	z-index: 60;
	display: flex;
	align-items: center;
	justify-content: center;
}
.pay__qr {
	background: #fff;
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 520rpx;
}
.pay__qr-title { color: #1C1C1E; font-size: $ry-font-lg; font-weight: 600; }
.pay__qr-img { width: 400rpx; height: 400rpx; margin: $ry-space-md 0; }
.pay__qr-hint { color: #8E8E93; font-size: $ry-font-sm; }
</style>
