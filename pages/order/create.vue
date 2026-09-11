<template>
	<view class="oc ry-page">
		<!-- 多间结算 -->
		<block v-if="mode === 'merge'">
			<RySectionTitle title="已选房间" />
			<RyEmpty v-if="cart.items.length === 0" text="还没有选择房间">
				<button class="oc__go" @tap="goHomestayList">去选房</button>
			</RyEmpty>
			<RyCard v-for="(it, i) in cart.items" :key="i">
				<view class="oc__row">
					<view class="oc__row-main">
						<text class="oc__room">{{ it.title }}</text>
						<text class="oc__dates">{{ it.start_date }} 起 · {{ it.nights }}晚</text>
					</view>
					<view class="oc__row-side">
						<text class="oc__amount">¥{{ money(it.total_amount) }}</text>
						<text class="oc__del" @tap="remove(i)">删除</text>
					</view>
				</view>
			</RyCard>
		</block>

		<!-- 中介费下单 -->
		<block v-else-if="mode === 'agency'">
			<RySectionTitle title="中介费" />
			<view class="oc__field">
				<text class="oc__label">收款方</text>
				<input v-model="agency.payee_name" class="oc__input" placeholder="如：如元中介" placeholder-class="oc__ph" />
			</view>
			<view class="oc__field">
				<text class="oc__label">金额（元）</text>
				<input v-model="agencyAmount" class="oc__input" type="digit" placeholder="请输入金额" placeholder-class="oc__ph" />
			</view>
			<view class="oc__field">
				<text class="oc__label">备注</text>
				<input v-model="agency.note" class="oc__input" placeholder="选填" placeholder-class="oc__ph" />
			</view>
		</block>

		<!-- 联系人（共用） -->
		<RySectionTitle title="联系人信息" />
		<view class="oc__field">
			<text class="oc__label">姓名</text>
			<input v-model="contactName" class="oc__input" placeholder="入住人姓名" placeholder-class="oc__ph" />
		</view>
		<view class="oc__field">
			<text class="oc__label">手机号</text>
			<input v-model="contactPhone" class="oc__input" type="number" maxlength="11" placeholder="联系手机号" placeholder-class="oc__ph" />
		</view>

		<view class="oc__bar ry-safe-bottom">
			<view class="oc__bar-info">
				<text class="oc__bar-total">合计 ¥{{ money(totalAmount) }}</text>
			</view>
			<button class="oc__bar-cta" :disabled="!canSubmit" @tap="submit">提交订单</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { bookingApi } from '@/shared/api/booking.api'
import { useMergeCart } from '@/shared/stores/mergeCart'
import { useAuthStore } from '@/shared/stores/auth'
import { requireLogin } from '@/shared/composables/useAuthGuard'
import { isValidPhone, formatMoney } from '@/shared/utils/format'
import type { AgencyBookingReq } from '@/shared/types/booking'

const mode = ref<'merge' | 'agency'>('merge')
const cart = useMergeCart()
const auth = useAuthStore()
const money = formatMoney

const contactName = ref(auth.user?.real_name || '')
const contactPhone = ref(auth.user?.phone || '')
const agency = ref<AgencyBookingReq>({ amount: 0, payee_name: '', note: '' })
const agencyAmount = ref('')

const totalAmount = computed(() => {
	if (mode.value === 'merge') return cart.total
	return Number(agencyAmount.value) || 0
})

const canSubmit = computed(() => {
	if (!contactName.value || !isValidPhone(contactPhone.value)) return false
	if (mode.value === 'merge') return cart.items.length > 0
	return totalAmount.value > 0
})

onLoad((opts) => {
	if (opts?.mode === 'agency') mode.value = 'agency'
	if (opts?.room_id) agency.value.room_id = Number(opts.room_id)
})

function remove(i: number) {
	cart.remove(i)
}
function goHomestayList() {
	uni.navigateTo({ url: '/pages/room/homestay_list' })
}

async function submit() {
	if (!canSubmit.value) {
		uni.showToast({ title: '请完善信息', icon: 'none' })
		return
	}
	// 下单只需登录；姓名/手机在本页已收集，身份证在实名/入住时采集。
	if (!requireLogin()) return
	try {
		uni.showLoading({ title: '提交中…' })
		let billId: number
		if (mode.value === 'merge') {
			const resp = await bookingApi.merge({ items: cart.items })
			billId = resp.bill_id
			cart.clear()
		} else {
			const resp = await bookingApi.agency({
				room_id: agency.value.room_id,
				payee_name: agency.value.payee_name,
				amount: totalAmount.value,
				note: agency.value.note,
			})
			billId = resp.bill_id
		}
		uni.hideLoading()
		uni.redirectTo({ url: `/pages/pay/index?bill_id=${billId}` })
	} catch (e: any) {
		uni.hideLoading()
		uni.showToast({ title: e?.message || '提交失败', icon: 'none' })
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.oc { padding: $ry-space-md; padding-bottom: 160rpx; }
.oc__go {
	margin-top: $ry-space-md;
	background: $ry-color-primary;
	color: #fff;
	border-radius: 999rpx;
	font-size: $ry-font-base;
	&::after { border: none; }
}
.oc__row { display: flex; justify-content: space-between; }
.oc__row-main { flex: 1; }
.oc__room { font-size: $ry-font-base; font-weight: 600; display: block; }
.oc__dates { font-size: $ry-font-sm; color: $ry-text-secondary; }
.oc__row-side { text-align: right; }
.oc__amount { color: $ry-color-primary; font-size: $ry-font-lg; font-weight: 700; display: block; }
.oc__del { color: $ry-color-error; font-size: $ry-font-sm; }
.oc__field {
	background: $ry-bg-elevated;
	border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md;
	margin-bottom: $ry-space-sm;
}
.oc__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: 4rpx; }
.oc__input { height: 72rpx; color: $ry-text-primary; font-size: $ry-font-base; }
.oc__ph { color: $ry-text-placeholder; }
.oc__bar {
	position: fixed;
	left: 0; right: 0; bottom: 0;
	display: flex;
	align-items: center;
	background: $ry-bg-elevated;
	padding: $ry-space-sm $ry-space-md;
	border-top: 2rpx solid $ry-border-color;
}
.oc__bar-info { flex: 1; }
.oc__bar-total { color: $ry-color-primary; font-size: 36rpx; font-weight: 700; }
.oc__bar-cta {
	background: $ry-color-primary;
	color: #fff;
	height: 88rpx;
	line-height: 88rpx;
	padding: 0 $ry-space-lg;
	border-radius: 999rpx;
	font-size: $ry-font-lg;
	&::after { border: none; }
	&[disabled] { opacity: 0.5; }
}
</style>
