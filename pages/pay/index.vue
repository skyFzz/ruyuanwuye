<template>
	<view class="pay ry-page">
		<view v-if="ready" class="pay__amount-card">
			<text class="pay__amount-label">支付金额</text>
			<text class="pay__amount">¥{{ money(payable) }}</text>
			<text class="pay__desc">{{ title }}</text>
			<text v-if="intent" class="pay__desc">{{ intent.check_in }} 至 {{ intent.check_out }} · {{ intent.nights }}晚</text>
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
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { billApi, paymentApi } from '@/shared/api/bill.api'
import { bookingApi } from '@/shared/api/booking.api'
import { identityApi } from '@/shared/api/customer.api'
import { usePayment, requestSubscribe } from '@/shared/composables/usePayment'
import { isMock, WX_TMPL } from '@/shared/api/config'
import { useAuthStore } from '@/shared/stores/auth'
import { isValidPhone, formatMoney } from '@/shared/utils/format'
import type { BillDetail } from '@/shared/types/bill'

// 收银台支持两种进入：
//  A) source=reservation（民宿短租，来自 homestay）：带预订意向参数，本页 hold→支付；
//  B) bill_id（长租账单 / mock 订单）：按账单 id 加载后支付。
type Mode = 'reservation' | 'lease_bill' | 'mock_bill'

const bill = ref<BillDetail | null>(null)
const billId = ref(0)
const mode = ref<Mode>('lease_bill')
const reservationNo = ref('') // 真实短租：hold 后得到
// 预订意向（source=reservation 时从 query 带入）
const intent = ref<{
	room_id: number
	title: string
	check_in: string
	check_out: string
	nights: number
	amount: number
} | null>(null)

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
// 以「是否存在预订意向」判定，避免漏掉 mock_bill 分支。
const needContact = computed(() => !!intent.value)

// 应付：账单模式取账单；预订意向模式取意向金额（后端支付时以服务端 amount 为准）。
const payable = computed(() => (intent.value ? intent.value.amount : bill.value?.payable_amount ?? 0))
const title = computed(() => (intent.value ? intent.value.title : bill.value?.desc || ''))
const ready = computed(() => !!intent.value || !!bill.value)

onLoad(async (opts) => {
	// 预填入住人：姓名取账号实名/昵称；手机号账号无则回退到实名预留手机号。
	username.value = auth.user?.real_name || ''
	phone.value = auth.user?.phone || ''

	if (opts?.source === 'reservation') {
		// 民宿短租：真实走 hold→pay；mock 走 create→bill。
		mode.value = isMock('booking') ? 'mock_bill' : 'reservation'
		intent.value = {
			room_id: Number(opts.room_id || 0),
			title: decodeURIComponent(opts.title || '民宿预订'),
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
		if (mode.value === 'reservation' && intent.value) {
			if (!reservationNo.value) {
				const held = await bookingApi.hold({
					room: intent.value.room_id,
					guest_name: username.value,
					guest_phone: phone.value,
					check_in: intent.value.check_in,
					check_out: intent.value.check_out,
					channel: 'wechat_mini',
				})
				reservationNo.value = held.reservation_no
				intent.value.amount = held.amount // 以服务端报价为准
			}
		}

		// mock 订单：走旧 create → bill_id 流程（离线演示）。
		if (mode.value === 'mock_bill' && intent.value && !billId.value) {
			const resp = await bookingApi.create({
				room_id: intent.value.room_id,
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
			await requestSubscribe([WX_TMPL.BOOKING_STATUS, WX_TMPL.BILL_DUE])
			uni.showToast({ title: '支付成功', icon: 'success' })
			setTimeout(() => uni.redirectTo({ url: '/pages/me/bills' }), 800)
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
			await requestSubscribe([WX_TMPL.BOOKING_STATUS, WX_TMPL.BILL_DUE])
			uni.showToast({ title: '支付成功', icon: 'success' })
			setTimeout(() => uni.redirectTo({ url: '/pages/me/bills' }), 800)
		} else {
			uni.showModal({ title: '请完成支付', content: '如已支付，请稍后在「我的账单」查看状态', showCancel: false })
		}
	} catch (e: any) {
		uni.showToast({ title: e?.message || '支付失败', icon: 'none' })
	} finally {
		paying.value = false
	}
}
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
