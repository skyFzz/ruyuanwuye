<template>
	<view class="sp ry-page">
		<view v-if="intent" class="sp__amount-card">
			<text class="sp__amount-label">支付金额</text>
			<text class="sp__amount">¥{{ money(intent.amount) }}</text>
			<text class="sp__desc">{{ intent.title }}</text>
			<text class="sp__desc">{{ intent.check_in }} 至 {{ intent.check_out }} · {{ intent.nights }}晚</text>
			<!-- 占位有效期由后端下发（BOOK_HOLD_MINUTES，默认 30 分钟）——**不要**在文案里写死
				 「30 分钟」：改了后端配置就成了假承诺。 -->
			<text v-if="holdLeft" class="sp__hold">房间已锁定，请在 {{ holdLeft }} 内完成支付</text>
		</view>

		<block v-if="intent">
			<!-- 入住人（可与本人不同，默认预填本人）。续付已有订单时不显示：入住人在首次占位时
				 已写进订单。 -->
			<template v-if="needContact">
				<view class="sp__hint">入住人可与本人不同，如为他人预订请修改以下信息</view>
				<view class="sp__row">
					<text class="sp__row-label">姓名</text>
					<input v-model="username" class="sp__row-input" placeholder="入住人姓名" placeholder-class="sp__ph" />
				</view>
				<view class="sp__row">
					<text class="sp__row-label">手机号</text>
					<input v-model="phone" class="sp__row-input" type="number" maxlength="11" placeholder="联系手机" placeholder-class="sp__ph" />
				</view>
			</template>

			<RyCashier v-model:method="method" :amount="intent.amount" :qr-url="qrURL" :pay-url="payURL" @copy="copyPayURL" />
		</block>

		<RyEmpty v-else text="加载中…" icon="clock" />

		<view class="sp__bar ry-safe-bottom">
			<button class="sp__cta" :loading="paying" :disabled="paying || !intent" @tap="onPay">
				确认支付 ¥{{ money(intent ? intent.amount : 0) }}
			</button>
		</view>
	</view>
</template>

<script setup lang="ts">
// 短租收银台（民宿 / 酒店预订）：入住人 → 占位(hold) → 支付 → 我的订单。
//
// 只属于订房这条线。房租账单的收银台是 pages/pay/index —— 两页各管各的业务、互不 import，
// 共用的只有支付网关那一层（useCashier + RyCashier）。此前两者挤在同一页里靠 mode 切换，
// 「占位被拒」曾经落进房租那条的支付报错分支，弹出「微信支付暂不可用」。
//
// 两种进入：
//  A) room=|room_type=…（民宿/酒店详情页）：带预订意向，本页 hold→支付；
//  B) res_no=…（我的订单「去支付」）：已有 held 预订，直接付，**不再 hold** —— 重新 hold 会为
//     同一住期再占一间（或直接被排他约束拒掉）。
import { ref, computed, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { bookingApi, myReservationApi } from '@/shared/api/booking.api'
import { identityApi } from '@/shared/api/customer.api'
import { useCashier } from '@/shared/composables/useCashier'
import { requestSubscribe } from '@/shared/composables/usePayment'
import { isMock, WX_TMPL } from '@/shared/api/config'
import { useAuthStore } from '@/shared/stores/auth'
import { isValidPhone, formatMoney } from '@/shared/utils/format'
import { daysBetween } from '@/shared/utils/date'
import { ApiError, SessionInvalidError } from '@/shared/types/api'

// 预订意向。room / room_type 二选一：酒店传 room_type，派房在服务端。
const intent = ref<{
	room?: number
	room_type?: number
	title: string
	check_in: string
	check_out: string
	nights: number
	amount: number
} | null>(null)
const reservationNo = ref('') // hold 后得到，或 res_no 带入
// 离线演示（REAL_BACKEND=false / booking 域 mock）：没有真实 hold，走 mock 下单 → mock 账单。
const mock = ref(false)
const mockBillId = ref(0)

const holdExpiresAt = ref('') // RFC3339，后端下发的占位到期
const holdLeft = ref('') // 「12分34秒」，由 holdExpiresAt 每秒推算
let holdTimer: ReturnType<typeof setInterval> | null = null

const username = ref('')
const phone = ref('')
const paying = ref(false)
const money = formatMoney
const auth = useAuthStore()
const { method, qrURL, payURL, charge, copyPayURL, offerScan } = useCashier('wechat')

// 续付（B）无需再录入住人：首次 hold 时已写进订单，改也改不了。
const needContact = computed(() => !!intent.value && !reservationNo.value)

onLoad(async (opts) => {
	// 预填入住人：姓名取账号实名；手机号账号无则回退到实名预留手机号。
	username.value = auth.user?.real_name || ''
	phone.value = auth.user?.phone || ''

	// B) 续付已有 held 预订：金额/住期一律从服务端订单读，不信 query。
	if (opts?.res_no) {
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

	// A) 详情页带来的预订意向。
	mock.value = isMock('booking')
	const rt = Number(opts?.room_type || 0)
	intent.value = {
		// room_type 优先：酒店按房型下单，服务端派房。room_id 是旧键名，仍兼容。
		room_type: rt || undefined,
		room: rt ? undefined : Number(opts?.room || opts?.room_id || 0),
		title: decodeURIComponent(opts?.title || '预订'),
		check_in: opts?.check_in || '',
		check_out: opts?.check_out || '',
		nights: Number(opts?.nights || 0),
		amount: Number(opts?.amount || 0),
	}
	// 手机号未预填时，用实名预留手机号补齐（入住人默认=本人，可改）。
	if (!phone.value) {
		try {
			const idn = await identityApi.my()
			if (idn.identity?.phone) phone.value = idn.identity.phone
			if (!username.value && idn.identity?.real_name) username.value = idn.identity.real_name
		} catch { /* ignore — 手动填写 */ }
	}
})

function validContact(): boolean {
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

// 占位下单。返回 false = 本次点击到此为止（被拒，或金额变了要客人再确认）。
// reservationNo 已有（B 续付 / 本页上次 hold 成功但支付未完成）就跳过——**不重复 hold**。
async function holdIfNeeded(): Promise<boolean> {
	if (!intent.value || reservationNo.value) return true
	let held: Awaited<ReturnType<typeof bookingApi.hold>>
	try {
		held = await bookingApi.hold({
			room: intent.value.room,
			room_type: intent.value.room_type,
			guest_name: username.value,
			guest_phone: phone.value,
			check_in: intent.value.check_in,
			check_out: intent.value.check_out,
			channel: 'wechat_mini',
		})
	} catch (e: any) {
		// 占位被拒**不是支付问题**：房刚在别的渠道卖掉（占位前后端向路客云实时校验）是 409，
		// 房态服务联系不上是 503。会话失效由全局处理（跳登录），不在这里叠弹窗。
		if (e instanceof SessionInvalidError) return false
		const soldOut = e instanceof ApiError && e.httpStatus === 409
		uni.showModal({
			title: soldOut ? '该住期已不可订' : '暂时无法预订',
			content: e?.message || '占位失败，请稍后重试',
			confirmText: soldOut ? '重新选择' : '知道了',
			showCancel: false,
			// 409：回详情页重选（详情页 onShow 会重拉日历，刚被订走的晚会显示出来）。
			success: () => { if (soldOut) uni.navigateBack() },
		})
		return false
	}
	reservationNo.value = held.reservation_no
	const quoted = intent.value.amount
	intent.value.amount = held.amount // 服务端报价为准
	startHoldCountdown(held.hold_expires_at)
	// 报价与实际锁定金额不一致（价格刚变过）：必须让客人看到再点一次，不能悄悄按新价扣款。
	if (quoted > 0 && Math.abs(quoted - held.amount) >= 0.01) {
		uni.showModal({
			title: '金额已更新',
			content: `本次实际金额为 ¥${money(held.amount)}（原 ¥${money(quoted)}），请确认后重新点击支付`,
			showCancel: false,
		})
		return false
	}
	return true
}

async function onPay() {
	if (!intent.value || paying.value) return
	if (!validContact()) return
	paying.value = true
	try {
		let ok: boolean
		if (mock.value && !reservationNo.value) {
			// 离线演示：mock 下单得到一张 mock 账单，再走模拟支付。
			if (!mockBillId.value) {
				const resp = await bookingApi.create({
					room_id: intent.value.room || intent.value.room_type || 0,
					start_date: intent.value.check_in,
					nights: intent.value.nights,
					day_price: intent.value.nights ? intent.value.amount / intent.value.nights : 0,
					total_amount: intent.value.amount,
				})
				mockBillId.value = resp.bill_id
			}
			ok = await charge({ sourceType: 'lease_bill', leaseBillId: mockBillId.value })
		} else {
			if (!(await holdIfNeeded())) return
			ok = await charge({
				sourceType: 'reservation',
				reservationNo: reservationNo.value,
				// 入住人可与登录人不同 → 作为付款人传给后端；续付时不传（订单上已有）。
				payerName: needContact.value ? username.value : undefined,
				payerPhone: needContact.value ? phone.value : undefined,
			})
		}
		if (ok) {
			await onPaid()
		} else {
			uni.showModal({
				title: '请完成支付',
				content: '如已支付，请稍后在「我的订单」查看状态；未支付的预订将在占位到期后自动释放',
				showCancel: false,
			})
		}
	} catch (e: any) {
		offerScan(e?.message || '支付失败', onPay)
	} finally {
		paying.value = false
	}
}

// 付完回「我的订单」（那里能看到订单状态 / 入住人 / 取消）。
async function onPaid() {
	stopHoldCountdown()
	await requestSubscribe([WX_TMPL.BOOKING_STATUS])
	uni.showToast({ title: '支付成功', icon: 'success' })
	setTimeout(() => uni.redirectTo({ url: '/pages/order/list' }), 800)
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
.sp { padding: $ry-space-md; padding-bottom: 180rpx; }
.sp__amount-card {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-lg;
	padding: $ry-space-lg;
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-bottom: $ry-space-md;
}
.sp__amount-label { color: $ry-text-secondary; font-size: $ry-font-sm; }
.sp__amount { color: $ry-color-primary; font-size: 72rpx; font-weight: 700; margin: $ry-space-xs 0; }
.sp__desc { color: $ry-text-secondary; font-size: $ry-font-base; }
.sp__hold { color: $ry-color-warning; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.sp__row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	margin-bottom: $ry-space-sm;
}
.sp__row-label { color: $ry-text-secondary; font-size: $ry-font-base; }
.sp__row-input { text-align: right; color: $ry-text-primary; font-size: $ry-font-base; flex: 1; }
.sp__ph { color: $ry-text-placeholder; }
.sp__hint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; }
.sp__bar {
	position: fixed;
	left: 0; right: 0; bottom: 0;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.sp__cta {
	background: $ry-color-primary;
	color: #fff;
	height: 96rpx;
	line-height: 96rpx;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
	&[disabled] { opacity: 0.5; }
}
</style>
