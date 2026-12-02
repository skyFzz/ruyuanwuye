<template>
	<view class="pay ry-page">
		<view v-if="bill" class="pay__amount-card">
			<text class="pay__amount-label">支付金额</text>
			<text class="pay__amount">¥{{ money(bill.payable_amount) }}</text>
			<text class="pay__desc">{{ bill.desc }}</text>
		</view>

		<!-- 承租方已在签约时绑定并实名，房租账单不在收银台录联系人（后端以合同承租方为准）。 -->
		<RyCashier v-if="bill" v-model:method="method" :amount="bill.payable_amount" :qr-url="qrURL" :pay-url="payURL" @copy="copyPayURL" />
		<RyEmpty v-else text="加载中…" icon="clock" />

		<view class="pay__bar ry-safe-bottom">
			<button class="pay__cta" :loading="paying" :disabled="paying || !bill" @tap="onPay">
				确认支付 ¥{{ money(bill ? bill.payable_amount : 0) }}
			</button>
		</view>
	</view>
</template>

<script setup lang="ts">
// 房租收银台（长租账单）：按 bill_id 加载账单 → 支付 → 我的账单。
//
// 只属于租房这条线。订房（民宿 / 酒店）的收银台是 pages/order/pay —— 两页各管各的业务、
// 互不 import，共用的只有支付网关那一层（useCashier + RyCashier）。本页路由保持不变：
// 我的账单、合同详情、账单到期推送里的链接都指向这里。
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { billApi } from '@/shared/api/bill.api'
import { useCashier } from '@/shared/composables/useCashier'
import { requestSubscribe } from '@/shared/composables/usePayment'
import { WX_TMPL } from '@/shared/api/config'
import { formatMoney } from '@/shared/utils/format'
import type { BillDetail } from '@/shared/types/bill'

const bill = ref<BillDetail | null>(null)
const billId = ref(0)
const paying = ref(false)
const money = formatMoney
// 房租账单默认「扫码 / 支付链接」：旧系统给这类账单也只有这一条通道（旧 applet.Pay：
// contract_id>0 && perf_type==1 → linkPay），金额大，且现网丰付的小程序 JSAPI 只在民宿门店
// 开通过，长租账单走 JSAPI 会被渠道拒单（01 failure）。微信支付仍可手动选，等丰付开通后复测。
const { method, qrURL, payURL, charge, copyPayURL, offerScan } = useCashier('link')

onLoad(async (opts) => {
	// 旧链接兼容：订房收银曾经也在这一页（?source=reservation… / ?res_no=…）。原样转到订房
	// 收银台，参数不变。
	if (opts?.source === 'reservation' || opts?.res_no) {
		const q = Object.keys(opts)
			.filter((k) => k !== 'source')
			.map((k) => `${k}=${encodeURIComponent(decodeURIComponent(String(opts[k])))}`)
			.join('&')
		uni.redirectTo({ url: `/pages/order/pay?${q}` })
		return
	}
	billId.value = Number(opts?.bill_id || 0)
	try {
		bill.value = await billApi.detail(billId.value)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '账单加载失败', icon: 'none' })
	}
})

async function onPay() {
	if (!bill.value || paying.value) return
	paying.value = true
	try {
		// 不传付款人：后端以合同承租方为准，避免用登录账号信息覆盖 pay_.payment 的 payer。
		const ok = await charge({ sourceType: 'lease_bill', leaseBillId: billId.value })
		if (ok) {
			await requestSubscribe([WX_TMPL.BILL_DUE])
			uni.showToast({ title: '支付成功', icon: 'success' })
			setTimeout(() => uni.redirectTo({ url: '/pages/me/bills' }), 800)
		} else {
			uni.showModal({
				title: '请完成支付',
				content: '如已支付，请稍后在「我的账单」查看状态',
				showCancel: false,
			})
		}
	} catch (e: any) {
		offerScan(e?.message || '支付失败', onPay)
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
</style>
