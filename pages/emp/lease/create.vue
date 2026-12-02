<template>
	<RyStepper
		v-model="step"
		:steps="steps"
		:submitting="submitting"
		submit-label="生成待签约合同"
		:validate-step="validateStep"
		@submit="onSubmit"
	>
		<!-- ① 房源：项目 → 楼栋 → 房间 三级级联 -->
		<view v-show="step === 0">
			<text class="lc__h">选择房源</text>
			<text class="lc__sub">按 项目 → 楼栋 → 房间 逐级选择</text>
			<RyRoomPicker v-if="mode !== 'amend'" v-model="picked" usage="lease" />
			<view v-else-if="picked" class="lc__tenant">
				<view class="lc__tenant-main">
					<text class="lc__tenant-name">{{ picked.property }}{{ picked.room.room_no ? ' · ' + picked.room.room_no : '' }}</text>
					<text class="lc__tenant-meta">重签不能更换房源；换房请解约后重新签约</text>
				</view>
			</view>
		</view>

		<!-- ② 租客：只能选「已实名认证」的注册客户（签约身份校验 + 仅本人可签）-->
		<view v-show="step === 1">
			<text class="lc__h">选择租客</text>
			<text class="lc__sub">仅可选择已完成实名认证的注册客户</text>

			<!-- 已选租客 -->
			<view v-if="tenant" class="lc__tenant">
				<view class="lc__tenant-main">
					<text class="lc__tenant-name">{{ tenant.name }}</text>
					<text class="lc__tenant-meta">{{ tenant.phone }} · {{ maskId(tenant.id_no) }}</text>
				</view>
				<text v-if="mode !== 'amend'" class="lc__tenant-change" @tap="clearTenant">重选</text>
			</view>

			<block v-else>
				<view class="lc__field">
					<text class="lc__label">搜索客户 <text class="lc__req">*</text></text>
					<input v-model="tenantKw" class="lc__input" placeholder="姓名 / 手机号 / 身份证号" placeholder-class="lc__ph" confirm-type="search" @input="onTenantSearch" @confirm="doTenantSearch" />
				</view>
				<view v-if="tenantLoading" class="lc__hint">搜索中…</view>
				<view v-else-if="tenantKw && matches.length === 0" class="lc__empty">
					<text class="lc__empty-t">未找到已实名客户</text>
					<text class="lc__empty-s">客户需先在小程序完成实名认证后方可签约</text>
				</view>
				<view v-for="m in matches" :key="m.customer_id" class="lc__match" hover-class="lc__match--hover" @tap="pickTenant(m)">
					<view class="lc__match-main">
						<text class="lc__match-name">{{ m.name }}</text>
						<text class="lc__match-meta">{{ m.phone }} · {{ maskId(m.id_no) }}</text>
					</view>
					<text class="lc__match-pick">选择 ›</text>
				</view>
			</block>
		</view>

		<!-- ③ 租期与租金：起止 + 业务线 + 月租 + 押金方式 + 付款方式 -->
		<view v-show="step === 2">
			<text class="lc__h">租期与租金</text>
			<view class="lc__dates">
				<view class="lc__date-col">
					<text class="lc__label">起租</text>
					<RyDatePicker v-model="form.start" placeholder="请选择" title="起租日期" />
				</view>
				<view class="lc__date-col">
					<text class="lc__label">到期（含当天）</text>
					<RyDatePicker v-model="form.end" :min-date="minEnd" placeholder="请选择" title="到期日期（含当天）" />
				</view>
			</view>
			<view v-if="form.start && form.end" class="lc__hint">租期 {{ term }}（含首含尾）</view>

			<!-- 业务线 + 开票主体：后端按租期自动判定业务线、按项目派生开票主体（甲方），员工不手选。
			     文案与后端一致：业务线：X（按租期 N 个月自动判定） · 开票主体：<全称>。 -->
			<view v-if="preview" class="lc__hint lc__hint--entity">
				业务线：{{ lineLabel }}（按租期 {{ preview.months }} 个月自动判定） · 开票主体：{{ entityHint }}
			</view>
			<view v-else-if="form.start && form.end && picked" class="lc__hint">开票主体判定中…</view>
			<view v-else class="lc__hint">选择房源与租期后，按租期与项目自动判定业务线与开票主体</view>

			<view class="lc__field">
				<text class="lc__label">月租金 <text class="lc__req">*</text></text>
				<input v-model="form.monthly_rent" class="lc__input" type="digit" placeholder="元" placeholder-class="lc__ph" />
			</view>

			<!-- 押金方式：下拉（押1/押2/押3/自定），对齐后端管理台 -->
			<view class="lc__field">
				<text class="lc__label">押金方式</text>
				<picker :range="depositLabels" :value="depositIdx" @change="(e:any)=>onDepositSel(+e.detail.value)">
					<view class="lc__input lc__input--picker">{{ depositLabels[depositIdx] }}</view>
				</picker>
			</view>
			<view class="lc__field">
				<text class="lc__label">押金金额<text v-if="depositCustom" class="lc__req"> *</text><text v-else class="lc__opt"> 按押N自动，可在自定时手填</text></text>
				<input
					v-model="form.deposit"
					class="lc__input"
					:class="{ 'lc__input--ro': !depositCustom }"
					type="digit"
					:disabled="!depositCustom"
					placeholder="0.00"
					placeholder-class="lc__ph"
				/>
			</view>

			<!-- 付款方式：付 N 个月一次 -->
			<view class="lc__field">
				<text class="lc__label">付款方式</text>
				<view class="lc__payline">
					<text class="lc__payline-pre">付</text>
					<picker class="lc__payline-picker" :range="rentLabels" :value="rentIdx" @change="(e:any)=>form.rent_num = rentOpts[+e.detail.value].value">
						<view class="lc__input lc__input--picker">{{ rentLabels[rentIdx] }}</view>
					</picker>
					<text class="lc__payline-post">个月一次</text>
				</view>
			</view>
		</view>

		<!-- ④ 交割与费用：物品交割清单 + 生活费用底数 + 水电煤单价 + 补充条款 -->
		<view v-show="step === 3">
			<text class="lc__h">交割与费用</text>

			<text class="lc__label lc__label--rate">物品交割清单设置</text>
			<view class="lc__chips">
				<text v-for="name in invPresets" :key="name" class="lc__chip" :class="{ 'lc__chip--on': invChecked[name] }" @tap="toggleInv(name)">{{ name }}</text>
			</view>
			<view class="lc__invadd">
				<input v-model="invOther" class="lc__input lc__invadd-input" placeholder="其他物品（不在上面时手填）" placeholder-class="lc__ph" @confirm="addInvOther" />
				<text class="lc__invadd-btn" @tap="addInvOther">＋ 添加</text>
			</view>
			<view v-for="(n, i) in invExtra" :key="'x' + i" class="lc__invextra">
				<text class="lc__invextra-name">{{ n }}</text>
				<text class="lc__invextra-del" @tap="invExtra.splice(i, 1)">删</text>
			</view>

			<text class="lc__label lc__label--rate">生活费用底数</text>
			<view v-for="(u, i) in utilities" :key="'u' + i" class="lc__util">
				<input v-model="u.item" class="lc__input lc__util-item" placeholder="项目 如 冷水/电/煤" placeholder-class="lc__ph" />
				<input v-model="u.location" class="lc__input lc__util-loc" placeholder="位置" placeholder-class="lc__ph" />
				<picker class="lc__util-mode" :range="payModeLabels" :value="u.pay_mode === 'prepaid' ? 1 : 0" @change="(e:any)=>u.pay_mode = (+e.detail.value === 1 ? 'prepaid' : 'postpaid')">
					<view class="lc__input lc__input--picker lc__util-mode-in">{{ u.pay_mode === 'prepaid' ? '预付费' : '后付费' }}</view>
				</picker>
				<input v-model="u.base_reading" class="lc__input lc__util-base" type="digit" placeholder="底数" placeholder-class="lc__ph" />
				<text class="lc__util-del" @tap="utilities.splice(i, 1)">删</text>
			</view>
			<text class="lc__addrow" @tap="addUtil">＋ 添加费用项</text>

			<text class="lc__label lc__label--rate">水电煤单价（写入合同文本，据实结算，不计入账单）</text>
			<view class="lc__field3">
				<view class="lc__field3-col">
					<text class="lc__label">水费（元/吨）</text>
					<input v-model="form.water_rate" class="lc__input" type="digit" placeholder="元/吨" placeholder-class="lc__ph" />
				</view>
				<view class="lc__field3-col">
					<text class="lc__label">电费（元/度）</text>
					<input v-model="form.electric_rate" class="lc__input" type="digit" placeholder="元/度" placeholder-class="lc__ph" />
				</view>
				<view class="lc__field3-col">
					<text class="lc__label">煤气（元/方）</text>
					<input v-model="form.gas_rate" class="lc__input" type="digit" placeholder="元/方" placeholder-class="lc__ph" />
				</view>
			</view>

			<text class="lc__label lc__label--rate">补充条款</text>
			<textarea
				v-model="form.supplement"
				class="lc__textarea"
				placeholder="补充约定，如：房屋内家具家电以交割单为准……（可空）"
				placeholder-class="lc__ph"
				:maxlength="1000"
			/>
		</view>

		<!-- ⑤ 确认 -->
		<view v-show="step === 4">
			<text class="lc__h">确认信息</text>
			<view class="lc__review">
				<view class="lc__rrow"><text class="lc__rk">房源</text><text class="lc__rv">{{ picked ? picked.property + ' · ' + picked.room.room_no : '未选' }}</text></view>
				<view class="lc__rrow"><text class="lc__rk">租客</text><text class="lc__rv">{{ tenant ? tenant.name + ' · ' + tenant.phone : '未选' }}</text></view>
				<view class="lc__rrow"><text class="lc__rk">租期</text><text class="lc__rv">{{ dateCN(form.start) }} → {{ dateCN(form.end) }}（{{ term }}）</text></view>
				<view class="lc__rrow"><text class="lc__rk">业务线</text><text class="lc__rv">{{ lineLabel }}</text></view>
				<view class="lc__rrow"><text class="lc__rk">开票主体</text><text class="lc__rv">{{ entityHint }}</text></view>
				<view class="lc__rrow"><text class="lc__rk">月租金</text><text class="lc__rv lc__rv--amt">¥{{ money(form.monthly_rent || 0) }}</text></view>
				<view class="lc__rrow"><text class="lc__rk">押金</text><text class="lc__rv">¥{{ money(form.deposit || 0) }} · {{ payPlan }}</text></view>
				<view v-if="invNames.length" class="lc__rrow"><text class="lc__rk">交割物品</text><text class="lc__rv">{{ invSummary }}</text></view>
				<view v-if="utilSummary" class="lc__rrow"><text class="lc__rk">生活费用底数</text><text class="lc__rv">{{ utilSummary }}</text></view>
				<view v-if="hasUtilRates" class="lc__rrow"><text class="lc__rk">水电煤单价</text><text class="lc__rv">{{ utilRatesText }}</text></view>
				<view v-if="form.supplement" class="lc__rrow"><text class="lc__rk">补充条款</text><text class="lc__rv">{{ form.supplement }}</text></view>
			</view>

			<!-- 重签：原合同已收的期次在客户签署后转入新合同，不重复收取 -->
			<view v-if="mode === 'amend'" class="lc__review">
				<view class="lc__rrow"><text class="lc__rk">重签原合同</text><text class="lc__rv">{{ amendOrigNo }}</text></view>
				<view class="lc__rrow"><text class="lc__rk">已收款项</text><text class="lc__rv">{{ amendSettledText || '无' }}</text></view>
				<text class="lc__sub">客户签署前原合同照常有效；签署后原合同变为「已重签替代」，已收期次转入新合同，新合同只生成尚未覆盖的期次。下方预览按新条款完整计算。</text>
			</view>

			<view v-if="bills.length" class="lc__review lc__review--bills">
				<view class="lc__title-row">
					<text class="lc__rk">账单预览</text>
					<text class="lc__total">合计 ¥{{ money(total) }}</text>
				</view>
				<!-- 押金：单列，副标题区分「租金」以下的分期 -->
				<view v-for="b in depositBills" :key="'d' + b.period_no" class="lc__bill">
					<view class="lc__bill-l">
						<text class="lc__bill-kind">押金</text>
						<text class="lc__bill-sub">首期随第1期收取</text>
					</view>
					<text class="lc__bill-amt">¥{{ money(b.amount) }}</text>
				</view>
				<!-- 租金分期：第1期、第2期… -->
				<view v-if="rentBills.length" class="lc__bill-group">
					<text class="lc__bill-grouptitle">租金</text>
				</view>
				<view v-for="b in rentBills" :key="'r' + b.period_no" class="lc__bill">
					<view class="lc__bill-l">
						<text class="lc__bill-kind">第{{ b.period_no }}期</text>
						<text class="lc__bill-sub">{{ b.period }}</text>
					</view>
					<text class="lc__bill-amt">¥{{ money(b.amount) }}</text>
				</view>
				<text class="lc__bill-note">* 账单将在客户签约后生成</text>
			</view>

			<text class="lc__footer-hint">提交后生成「待签约」合同，由客户在其账号确认签约</text>
		</view>
	</RyStepper>
</template>

<script setup lang="ts">
import { reactive, ref, computed, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { leaseApi } from '@/shared/api/lease.api'
import {
	DEPOSIT_NUM_OPTIONS,
	RENT_NUM_OPTIONS,
	INVENTORY_PRESETS,
	UTILITY_PRESETS,
	BUSINESS_LINE_LABEL,
	businessLineFor,
	payPlanText,
	type SignLeaseReq,
	type BusinessLine,
	type TenantMatch,
	type UtilityBaselineInput,
	type EntityPreview,
} from '@/shared/types/lease'
import { previewBills, billsTotal, termText } from '@/shared/utils/leaseBills'
import { formatMoney, formatDateCN } from '@/shared/utils/format'
import { ApiError } from '@/shared/types/api'
import type { PickedRoom } from '@/uni_modules/ry-ui/components/RyRoomPicker/RyRoomPicker.vue'

// 对齐后端管理台 5 步：房源 / 租客 / 租期与租金 / 交割与费用 / 确认。
const steps = ['房源', '租客', '租期与租金', '交割与费用', '确认']
const step = ref(0)
const depositOpts = DEPOSIT_NUM_OPTIONS
const rentOpts = RENT_NUM_OPTIONS
const depositLabels = DEPOSIT_NUM_OPTIONS.map((o) => o.label)
const rentLabels = RENT_NUM_OPTIONS.map((o) => o.label)
const money = formatMoney
const dateCN = formatDateCN
// 押金是否手动输入（deposit_num=-1「自定」时可编辑，否则按 押金月数×月租 派生只读）
const depositCustom = computed(() => form.deposit_num === -1)
const depositIdx = computed(() => Math.max(0, DEPOSIT_NUM_OPTIONS.findIndex((o) => o.value === form.deposit_num)))
const rentIdx = computed(() => Math.max(0, RENT_NUM_OPTIONS.findIndex((o) => o.value === form.rent_num)))
function onDepositSel(idx: number) {
	form.deposit_num = DEPOSIT_NUM_OPTIONS[idx].value
}

// 物品交割清单：预置词表勾选 + 手填其他。
const invPresets = INVENTORY_PRESETS
const invChecked = reactive<Record<string, boolean>>({})
const invExtra = ref<string[]>([])
const invOther = ref('')
const payModeLabels = ['后付费', '预付费']
function toggleInv(name: string) {
	invChecked[name] = !invChecked[name]
}
function addInvOther() {
	const n = invOther.value.trim()
	if (!n) return
	if (!invExtra.value.includes(n)) invExtra.value.push(n)
	invOther.value = ''
}
// 勾选的预置 + 手填的其他，合并为清单名。
const invNames = computed(() => [...invPresets.filter((n) => invChecked[n]), ...invExtra.value])
const invSummary = computed(() => (invNames.value.length ? invNames.value.join('、') : ''))

// 生活费用底数：动态行（水/电/煤预置，可增删改）。
const utilities = ref<UtilityBaselineInput[]>(UTILITY_PRESETS.map((u) => ({ ...u })))
function addUtil() {
	utilities.value.push({ item: '', location: '房间', pay_mode: 'postpaid', base_reading: 0 })
}
const utilSummary = computed(() => {
	const rows = utilities.value.filter((u) => (u.item || '').trim())
	if (!rows.length) return ''
	return rows.map((u) => `${u.item}${u.pay_mode === 'prepaid' ? '(预付)' : '(后付)'} ${u.base_reading || 0}`).join('、')
})

const picked = ref<PickedRoom | null>(null)

// mode: 'create' | 'edit'(改待签约,PUT) | 'renew'(续签,预填后 POST 新合同) | 'amend'(重签已签约合同)。
const mode = ref<'create' | 'edit' | 'renew' | 'amend'>('create')
const editId = ref(0)
// 重签（0097）：原合同 id/号 + 已收期次（客户签署后转入新合同）。
const amendId = ref(0)
const amendOrigNo = ref('')
const amendSettledText = ref('')
const submitting = ref(false)

// 租客：只能选已实名客户（v1.66）。搜索 + 选择，绑定 tenant_customer_id。
const tenant = ref<TenantMatch | null>(null)
const tenantKw = ref('')
const matches = ref<TenantMatch[]>([])
const tenantLoading = ref(false)
let tenantTimer: any = null

const form = reactive<SignLeaseReq>({
	room_id: 0,
	tenant_customer_id: 0,
	start: '',
	end: '',
	monthly_rent: undefined as unknown as number,
	deposit: undefined,
	deposit_num: 1,
	rent_num: 3,
	water_rate: undefined,
	electric_rate: undefined,
	gas_rate: undefined,
	supplement: '',
	note: '',
})

const today = computed(() => fmt(new Date()))
// 到期日含当天：最早可选=起租日（同日=租 1 天），不再强制 ≥1 个月。
const minEnd = computed(() => (form.start ? form.start : today.value))

// 租期文案（含首含尾，「共 X个月[Y天]」）——取代 round(days/30) 的粗略月数。
const term = computed(() => (form.start && form.end ? termText(form.start, form.end) : ''))

// 业务线 + 开票主体：**以后端 entity-preview 为准**（与实际起草同一 ResolveBillingEntity 规则，
// 绝不硬编码，也不受手动 lineChoice 影响——后端起草时按租期自动判定业务线并据项目派生甲方）。
// 拉取失败时回落到本地粗判（businessLineFor + 未知主体占位），仅为断网兜底。
const preview = ref<EntityPreview | null>(null)
let previewSeq = 0 // 请求序号：仅采用最新一次的结果，防止乱序返回覆盖（快速改日期时）。
async function refreshPreview() {
	preview.value = null
	if (!picked.value || !form.start || !form.end) return
	const my = ++previewSeq
	const res = await leaseApi.entityPreview(
		picked.value.room.id,
		picked.value.project_id,
		form.start,
		form.end
	)
	if (my === previewSeq) preview.value = res // 过期响应丢弃
}
// 房源/起止变化即刷新（防抖非必需，选择类操作频率低）。
watch(() => [picked.value?.room.id, picked.value?.project_id, form.start, form.end], refreshPreview)

// 展示用业务线：优先后端 preview；否则本地按租期粗判。
const effectiveLine = computed<BusinessLine>(() => {
	if (preview.value) return preview.value.business_line
	if (form.start && form.end) return businessLineFor(form.start, form.end).line
	return 'long_rent'
})
const lineLabel = computed(() => BUSINESS_LINE_LABEL[effectiveLine.value])
// 开票主体：后端返回的全称直接展示；未取到（未选房源/起止 或 拉取失败）给占位。
const entityHint = computed(() => preview.value?.entity_name || '选择房源与租期后按项目自动判定')

const bills = computed(() => {
	if (!form.start || !form.end || !form.monthly_rent) return []
	return previewBills(form)
})
const total = computed(() => billsTotal(bills.value))
const depositBills = computed(() => bills.value.filter((b) => b.kind === 'deposit'))
const rentBills = computed(() => bills.value.filter((b) => b.kind === 'rent'))

// 付款方式文案（押N付M / 自定 / 无押金）
const payPlan = computed(() => payPlanText(form.deposit_num ?? 0, form.rent_num ?? 1))

// 水电煤单价展示（仅展示已填项）
const hasUtilRates = computed(() => !!(form.water_rate || form.electric_rate || form.gas_rate))
const utilRatesText = computed(() => {
	const parts: string[] = []
	if (form.water_rate) parts.push(`水 ${form.water_rate}元/吨`)
	if (form.electric_rate) parts.push(`电 ${form.electric_rate}元/度`)
	if (form.gas_rate) parts.push(`气 ${form.gas_rate}元/方`)
	return parts.join(' · ')
})

onLoad(async (q: any) => {
	await ensureAuth()
	// 编辑待签约：?edit=<id> → 拉详情预填，提交走 PUT，保持同一合同。
	if (q && q.edit) {
		mode.value = 'edit'
		editId.value = Number(q.edit)
		uni.setNavigationBarTitle({ title: '编辑待签约合同' })
		try {
			const d = await leaseApi.detail(editId.value)
			applyPrefill({
				room_id: d.room_id, project_id: d.project_id,
				room_label: (d.contract.property || '') + (d.contract.room_no ? ' · ' + d.contract.room_no : ''),
				tenant_customer_id: d.tenant_customer_id, tenant_name: d.contract.tenant_name, tenant_phone: d.contract.tenant_phone,
				start: d.start_date, end: d.end_date,
				monthly_rent: d.contract.monthly_rent, deposit_num: d.deposit_num, rent_num: d.rent_num,
				water_rate: d.water_rate, electric_rate: d.electric_rate, gas_rate: d.gas_rate, supplement: d.supplement,
				items: d.items || [], utilities: d.utilities || [], // detail 现返回清单/费用明细，编辑时预填
			})
		} catch (e: any) {
			uni.showModal({ title: '加载失败', content: e?.message || '无法加载合同', showCancel: false })
		}
		return
	}
	// 重签：?amend=<id> → 拉重签模板预填（含原租期），房源/租客锁定，提交走 POST …/amend。
	if (q && q.amend) {
		mode.value = 'amend'
		amendId.value = Number(q.amend)
		uni.setNavigationBarTitle({ title: '重签合同' })
		try {
			const t = await leaseApi.amendTemplate(amendId.value)
			amendOrigNo.value = t.contract_no
			amendSettledText.value = (t.settled_bills || [])
				.map((b) => `${b.kind === 'deposit' ? '押金' : '第' + b.period_no + '期'} ¥${money(b.amount)}`)
				.join('、')
			applyPrefill({
				room_id: t.room_id, project_id: t.project_id, room_label: t.room_label,
				tenant_customer_id: t.tenant_customer_id, tenant_name: t.tenant_name, tenant_phone: t.tenant_phone,
				start: t.start, end: t.end,
				monthly_rent: t.monthly_rent, deposit_num: t.deposit_num, rent_num: t.rent_num,
				water_rate: t.water_rate ?? undefined, electric_rate: t.electric_rate ?? undefined, gas_rate: t.gas_rate ?? undefined,
				supplement: t.supplement,
				items: t.items || [], utilities: t.utilities || [],
			})
			if (t.deposit_num === -1) form.deposit = t.deposit
		} catch (e: any) {
			uni.showModal({ title: '加载失败', content: e?.message || '无法加载重签模板', showCancel: false })
		}
		return
	}
	// 续签：?renew=<id> → 拉续签模板预填（新租期留空），提交走 POST 创建新合同。
	if (q && q.renew) {
		mode.value = 'renew'
		uni.setNavigationBarTitle({ title: '续签合同' })
		try {
			const t = await leaseApi.renewTemplate(Number(q.renew))
			applyPrefill({
				room_id: t.room_id, project_id: t.project_id, room_label: t.room_label,
				tenant_customer_id: t.tenant_customer_id, tenant_name: t.tenant_name, tenant_phone: t.tenant_phone,
				start: '', end: '', // 新租期由员工设定
				monthly_rent: t.monthly_rent, deposit_num: t.deposit_num, rent_num: t.rent_num,
				water_rate: t.water_rate ?? undefined, electric_rate: t.electric_rate ?? undefined, gas_rate: t.gas_rate ?? undefined,
				supplement: t.supplement,
				items: t.items || [], utilities: t.utilities || [],
			})
		} catch (e: any) {
			uni.showModal({ title: '加载失败', content: e?.message || '无法加载续签模板', showCancel: false })
		}
	}
})

// applyPrefill seeds the form for 编辑/续签. Room is set as a minimal PickedRoom (display +
// submit only need property/project_id/room.id/room_no); staff may re-pick via the picker.
function applyPrefill(p: {
	room_id?: number; project_id?: number; room_label?: string
	tenant_customer_id?: number; tenant_name?: string; tenant_phone?: string
	start?: string; end?: string; monthly_rent?: number; deposit_num?: number; rent_num?: number
	water_rate?: number; electric_rate?: number; gas_rate?: number; supplement?: string
	items?: { name: string; qty?: number }[]; utilities?: UtilityBaselineInput[]
}) {
	if (p.room_id) {
		const label = p.room_label || ''
		const [prop, roomNo] = label.includes(' · ') ? label.split(' · ') : [label, '']
		picked.value = {
			property: prop, property_id: 0, entity_id: 0, project_id: p.project_id || 0,
			room: { id: p.room_id, room_no: roomNo } as any,
		}
	}
	if (p.tenant_customer_id) {
		form.tenant_customer_id = p.tenant_customer_id
		tenant.value = { customer_id: p.tenant_customer_id, name: p.tenant_name || '', phone: p.tenant_phone || '', id_no: '' } as any
	}
	if (p.start) form.start = p.start
	if (p.end) form.end = p.end
	if (p.monthly_rent) form.monthly_rent = p.monthly_rent
	if (p.deposit_num != null) form.deposit_num = p.deposit_num
	if (p.rent_num != null) form.rent_num = p.rent_num
	if (p.water_rate != null) form.water_rate = p.water_rate
	if (p.electric_rate != null) form.electric_rate = p.electric_rate
	if (p.gas_rate != null) form.gas_rate = p.gas_rate
	if (p.supplement) form.supplement = p.supplement
	// 清单：预置词表勾选命中项；其余进 invExtra。
	if (p.items && p.items.length) {
		invExtra.value = []
		Object.keys(invChecked).forEach((k) => { invChecked[k] = false })
		for (const it of p.items) {
			if (!it.name) continue
			if (invPresets.includes(it.name)) invChecked[it.name] = true
			else if (!invExtra.value.includes(it.name)) invExtra.value.push(it.name)
		}
	}
	// 生活费用底数：有模板则用模板，否则保留默认预置。
	if (p.utilities && p.utilities.length) {
		utilities.value = p.utilities.map((u) => ({
			item: u.item, location: u.location || '房间', pay_mode: u.pay_mode || 'postpaid', base_reading: Number(u.base_reading || 0),
		}))
	}
	refreshPreview()
}

// 租客搜索（防抖）——只返回已实名客户。
function onTenantSearch() {
	clearTimeout(tenantTimer)
	tenantTimer = setTimeout(doTenantSearch, 350)
}
async function doTenantSearch() {
	const q = tenantKw.value.trim()
	if (!q) { matches.value = []; return }
	tenantLoading.value = true
	try {
		matches.value = await leaseApi.searchTenants(q)
	} catch (e: any) {
		uni.showToast({ title: e?.message || '搜索失败', icon: 'none' })
	} finally {
		tenantLoading.value = false
	}
}
function pickTenant(m: TenantMatch) {
	tenant.value = m
	form.tenant_customer_id = m.customer_id
	matches.value = []
	tenantKw.value = ''
}
function clearTenant() {
	tenant.value = null
	form.tenant_customer_id = 0
}
function maskId(id: string): string {
	if (!id || id.length < 8) return id || ''
	return id.slice(0, 4) + '**********' + id.slice(-4)
}

// 押金月数 → 派生押金（自定 -1 不派生，保留手动值；0 清零）。
watch(
	() => form.deposit_num,
	(n) => {
		if (n === -1) return // 自定：保留用户手动输入
		if (n && form.monthly_rent) form.deposit = Number(form.monthly_rent) * n
		else if (n === 0) form.deposit = 0
	}
)
// 月租变化时，若按月数派生，则同步押金（自定不动）。
watch(
	() => form.monthly_rent,
	(rent) => {
		const n = form.deposit_num
		if (n && n > 0 && rent) form.deposit = Number(rent) * n
	}
)
watch(
	() => form.start,
	(v) => {
		// 到期含当天：end 早于 start 才纠正（end===start 合法=租 1 天）。
		if (v && form.end && form.end < v) form.end = v
	}
)

function validateStep(s: number): string {
	if (s === 0 && !picked.value) return '请选择房源'
	if (s === 1 && !form.tenant_customer_id) return '请从已实名客户中选择租客'
	if (s === 2) {
		if (!form.start || !form.end) return '请选择租期'
		if (!form.monthly_rent || Number(form.monthly_rent) <= 0) return '请填写月租金'
		if (depositCustom.value && (form.deposit == null || form.deposit === '' || Number(form.deposit) < 0)) return '请填写自定押金金额'
	}
	// s === 3 交割与费用：全部选填，无校验
	return ''
}

// 组装物品清单（勾选预置 + 手填其他）与生活费用底数（过滤空项）。
function buildItems() {
	return invNames.value.map((name) => ({ name, qty: 1, status: 'good' as const }))
}
function buildUtilities(): UtilityBaselineInput[] {
	return utilities.value
		.filter((u) => (u.item || '').trim())
		.map((u) => ({
			item: u.item.trim(),
			location: (u.location || '').trim() || undefined,
			pay_mode: u.pay_mode || 'postpaid',
			base_reading: Number(u.base_reading || 0),
		}))
}

async function onSubmit() {
	if (!picked.value) { step.value = 0; return uni.showToast({ title: '请选择房源', icon: 'none' }) }
	if (!form.tenant_customer_id) { step.value = 1; return uni.showToast({ title: '请选择已实名租客', icon: 'none' }) }
	if (!form.start || !form.end) { step.value = 2; return uni.showToast({ title: '请选择租期', icon: 'none' }) }
	if (!form.monthly_rent || Number(form.monthly_rent) <= 0) { step.value = 2; return uni.showToast({ title: '请填写月租金', icon: 'none' }) }

	// entity_id 不由前端传（后端按 业务线+房源所属公司 派生）；
	// 租客身份以 tenant_customer_id 对应的实名信息为准，姓名/证号由后端回填。
	// 金额字段输入期为字符串（type=digit，不用 v-model.number 以免吞小数点）→ 提交归一为数字。
	const num = (v: unknown): number | undefined => {
		const n = Number(v)
		return v === '' || v == null || isNaN(n) ? undefined : n
	}
	const body: SignLeaseReq = {
		...form,
		room_id: picked.value.room.id,
		project_id: picked.value.project_id,
		tenant_customer_id: form.tenant_customer_id,
		monthly_rent: num(form.monthly_rent) ?? 0,
		deposit: num(form.deposit),
		water_rate: num(form.water_rate),
		electric_rate: num(form.electric_rate),
		gas_rate: num(form.gas_rate),
		business_line: '', // 后端强制按租期自动判定（忽略客户端值），此处显式留空
		items: buildItems(),
		utilities: buildUtilities(),
	}

	submitting.value = true
	try {
		// 编辑待签约 → PUT 就地改（保持同一合同号）；重签 → POST …/amend；创建/续签 → POST 新合同。
		if (mode.value === 'amend') {
			const r = await leaseApi.amend(amendId.value, body)
			const go = () => uni.redirectTo({ url: `/pages/emp/lease/list?contract_no=${r.contract_no}` })
			if (r.warnings && r.warnings.length) {
				uni.showModal({
					title: '已发起重签，待客户签署',
					content: '以下已收款项与新条款不一致，客户签署后需财务另行处理：\n' + r.warnings.join('\n'),
					showCancel: false,
					success: go,
				})
			} else {
				uni.showToast({ title: '已发起重签，待客户签署', icon: 'success' })
				setTimeout(go, 700)
			}
			return
		}
		const resp = mode.value === 'edit'
			? await leaseApi.editDraft(editId.value, body)
			: await leaseApi.draft(body)
		uni.showToast({ title: mode.value === 'edit' ? '已保存修改' : '已生成待签约合同', icon: 'success' })
		setTimeout(() => uni.redirectTo({ url: `/pages/emp/lease/list?contract_no=${resp.contract_no}` }), 700)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '生成失败，请重试'
		uni.showModal({ title: '保存失败', content: msg, showCancel: false })
	} finally {
		submitting.value = false
	}
}

function fmt(d: Date): string {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.lc__h { display: block; font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-bottom: $ry-space-sm; }
.lc__h--sub { margin-top: $ry-space-lg; }
.lc__sub { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin: -4rpx 0 $ry-space-sm; }
.lc__title-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: $ry-space-sm; }
.lc__total { color: $ry-color-primary; font-size: $ry-font-base; font-weight: 600; }
.lc__dates { display: flex; gap: $ry-space-sm; }
.lc__date-col { flex: 1; }
.lc__field { margin-top: $ry-space-md; }
.lc__field2 { display: flex; gap: $ry-space-sm; margin-top: $ry-space-md; }
.lc__field2-col { flex: 1; }
.lc__field3 { display: flex; gap: $ry-space-sm; }
.lc__field3-col { flex: 1; }
.lc__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.lc__label--rate { margin-top: $ry-space-md; color: $ry-text-secondary; }
.lc__req { color: $ry-color-error; }
.lc__opt { color: $ry-text-placeholder; font-size: $ry-font-sm; }
.lc__input--ro { color: $ry-text-secondary; opacity: 0.7; }
.lc__textarea {
	width: 100%;
	box-sizing: border-box;
	min-height: 280rpx;
	margin-top: $ry-space-sm;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-sm;
	padding: $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
	line-height: 1.6;
}
.lc__count { display: block; text-align: right; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.lc__input {
	height: 88rpx;
	background: $ry-bg-elevated;
	border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md;
	color: $ry-text-primary;
	font-size: $ry-font-base;
}
.lc__ph { color: $ry-text-placeholder; }
.lc__input--picker { line-height: 88rpx; }
/* 付款方式：付 [N] 个月一次 */
.lc__payline { display: flex; align-items: center; gap: $ry-space-sm; }
.lc__payline-pre, .lc__payline-post { color: $ry-text-secondary; font-size: $ry-font-base; }
.lc__payline-picker { flex: 1; }
/* 物品交割：手填其他 */
.lc__invadd { display: flex; align-items: center; gap: $ry-space-sm; margin-top: $ry-space-sm; }
.lc__invadd-input { flex: 1; }
.lc__invadd-btn { color: $ry-color-primary; font-size: $ry-font-base; white-space: nowrap; }
.lc__invextra { display: flex; align-items: center; justify-content: space-between; padding: $ry-space-xs $ry-space-md; margin-top: $ry-space-xs; background: $ry-bg-elevated; border-radius: $ry-radius-sm; }
.lc__invextra-name { color: $ry-text-primary; font-size: $ry-font-base; }
.lc__invextra-del { color: $ry-color-error; font-size: $ry-font-sm; }
/* 生活费用底数行 */
.lc__util { display: flex; align-items: center; gap: 8rpx; margin-top: $ry-space-sm; }
.lc__util-item { flex: 2; padding: 0 12rpx; }
.lc__util-loc { flex: 1.4; padding: 0 12rpx; }
.lc__util-mode { flex: 1.4; }
.lc__util-mode-in { padding: 0 12rpx; font-size: $ry-font-sm; }
.lc__util-base { flex: 1.2; padding: 0 12rpx; }
.lc__util-del { color: $ry-color-error; font-size: $ry-font-sm; padding-left: 4rpx; }
.lc__addrow { display: inline-block; margin-top: $ry-space-sm; color: $ry-color-primary; font-size: $ry-font-sm; }
.lc__chips { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.lc__chip {
	padding: 12rpx 28rpx;
	border-radius: $ry-radius-md;
	background: $ry-bg-elevated;
	color: $ry-text-secondary;
	font-size: $ry-font-base;
	&--on { background: $ry-color-primary; color: #fff; }
}
.lc__hint { display: block; font-size: $ry-font-sm; margin-top: $ry-space-sm; color: $ry-text-secondary; }
.lc__hint--entity { color: $ry-color-primary; }
/* 租客选择 */
.lc__tenant {
	display: flex; align-items: center; justify-content: space-between;
	background: $ry-bg-elevated; border-radius: $ry-radius-md;
	padding: $ry-space-md; border: 2rpx solid $ry-color-primary;
}
.lc__tenant-name { font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.lc__tenant-meta { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 4rpx; }
.lc__tenant-change { color: $ry-color-primary; font-size: $ry-font-sm; }
.lc__match {
	display: flex; align-items: center; justify-content: space-between;
	background: $ry-bg-elevated; border-radius: $ry-radius-md;
	padding: $ry-space-sm $ry-space-md; margin-top: $ry-space-xs;
	&--hover { background: $ry-bg-hover; }
}
.lc__match-name { font-size: $ry-font-base; color: $ry-text-primary; }
.lc__match-meta { display: block; font-size: $ry-font-sm; color: $ry-text-secondary; margin-top: 4rpx; }
.lc__match-pick { color: $ry-color-primary; font-size: $ry-font-sm; }
.lc__empty { padding: $ry-space-lg 0; text-align: center; }
.lc__empty-t { display: block; color: $ry-text-secondary; font-size: $ry-font-base; }
.lc__empty-s { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.lc__review { background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-md; }
.lc__review--bills { margin-top: $ry-space-sm; }
.lc__rrow { display: flex; justify-content: space-between; padding: 8rpx 0; }
.lc__rk { color: $ry-text-secondary; font-size: $ry-font-base; }
.lc__rv { color: $ry-text-primary; font-size: $ry-font-base; max-width: 60%; text-align: right; }
.lc__rv--amt { color: $ry-color-primary; font-weight: 600; }
.lc__bill { display: flex; justify-content: space-between; align-items: center; padding: $ry-space-sm 0; border-top: 2rpx solid $ry-border-color; }
.lc__bill-l { flex: 1; }
.lc__bill-kind { color: $ry-text-primary; font-size: $ry-font-base; }
.lc__bill-sub { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 2rpx; }
.lc__bill-amt { color: $ry-color-primary; font-size: $ry-font-base; font-weight: 600; }
.lc__bill-group { padding: $ry-space-xs 0 0; border-top: 2rpx solid $ry-border-color; }
.lc__bill-grouptitle { color: $ry-text-secondary; font-size: $ry-font-sm; font-weight: 600; }
.lc__bill-note { display: block; color: $ry-text-placeholder; font-size: $ry-font-sm; margin-top: $ry-space-sm; }
.lc__footer-hint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-md; }
</style>
