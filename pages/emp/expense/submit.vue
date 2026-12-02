<template>
	<RyStepper
		v-model="step"
		:steps="steps"
		:submitting="submitting"
		submit-label="提交"
		:validate-step="validateStep"
		@submit="onSubmit"
	>
		<!-- ① 业务线 + 类目（业务线决定会计/出纳路由；类目=账单大类，决定所需资料）-->
		<view v-show="step === 0" class="sb__pane">
			<text class="sb__h">业务线</text>
			<text class="sb__desc">选择该笔费用归属的业务线，决定由长租/民宿会计审核。</text>
			<view class="sb__cards">
				<view
					v-for="b in bizLines"
					:key="b.value"
					class="sb__card"
					:class="{ 'sb__card--on': form.business_line === b.value }"
					hover-class="sb__card--hover"
					@tap="form.business_line = b.value"
				>
					<text class="sb__card-name">{{ b.label }}</text>
					<text v-if="form.business_line === b.value" class="sb__card-check">✓</text>
				</view>
			</view>

			<text class="sb__h sb__h--sub">类目</text>
			<text class="sb__desc">选择账单大类，下一步再选具体科目；不同类目所需资料不同。</text>
			<view v-if="categoriesLoading" class="sb__loading">类目加载中…</view>
			<view v-else class="sb__cards">
				<view
					v-for="c in categories"
					:key="c.value"
					class="sb__card sb__card--subj"
					:class="{ 'sb__card--on': form.type === c.value }"
					hover-class="sb__card--hover"
					@tap="pickCategory(c)"
				>
					<view class="sb__card-body">
						<text class="sb__card-name">{{ c.label }}</text>
						<text v-if="c.desc" class="sb__card-sub">{{ c.desc }}</text>
					</view>
					<text v-if="form.type === c.value" class="sb__card-check">✓</text>
				</view>
			</view>
		</view>

		<!-- ② 归属：科目（按类目过滤）+ 项目 → 楼栋 → 房间 -->
		<view v-show="step === 1" class="sb__pane">
			<text class="sb__h">归属</text>
			<text class="sb__desc">选择本类目下的具体科目，再按 项目 → 楼栋 → 房间 逐级选择费用归属。</text>
			<view class="sb__field">
				<text class="sb__label">科目 <text class="sb__req">*</text></text>
				<picker :range="subjectNames" :disabled="subjectOptions.length === 0" @change="(e:any)=>pickSubject(+e.detail.value)">
					<view class="sb__input sb__input--picker" :class="{ 'sb__input--ph': !line.subject_code }">
						{{ line.subject_code || (subjectOptions.length ? '请选择科目' : '该类目暂无可选科目') }}
					</view>
				</picker>
			</view>
			<view class="sb__field">
				<text class="sb__label">项目 <text class="sb__req">*</text></text>
				<picker :range="projectNames" @change="(e:any)=>pickProject(+e.detail.value)">
					<view class="sb__input sb__input--picker" :class="{ 'sb__input--ph': projectIdx < 0 }">
						{{ projectIdx >= 0 ? projects[projectIdx].name : '请选择项目' }}
					</view>
				</picker>
			</view>
			<view class="sb__field">
				<text class="sb__label">楼栋 / 地址</text>
				<picker :range="buildingNames" :disabled="projectIdx < 0 || buildings.length === 0" @change="(e:any)=>pickBuilding(+e.detail.value)">
					<view class="sb__input sb__input--picker" :class="{ 'sb__input--ph': buildingIdx < 0 }">
						{{ buildingIdx >= 0 ? buildings[buildingIdx].name : (projectIdx < 0 ? '请先选择项目' : (buildings.length ? '请选择楼栋' : '该项目暂无可选房间')) }}
					</view>
				</picker>
			</view>
			<view class="sb__field">
				<text class="sb__label">房间 / 单元</text>
				<picker :range="roomNames" :disabled="buildingIdx < 0 || rooms.length === 0" @change="(e:any)=>pickRoom(+e.detail.value)">
					<view class="sb__input sb__input--picker" :class="{ 'sb__input--ph': roomIdx < 0 }">
						{{ roomIdx >= 0 ? rooms[roomIdx].room_no : (buildingIdx < 0 ? '请先选择楼栋' : '请选择房间') }}
					</view>
				</picker>
			</view>
		</view>

		<!-- ③ 金额明细：金额 · 收款人 · 备注（房租付款另填月租/周期）-->
		<view v-show="step === 2" class="sb__pane">
			<text class="sb__h">金额明细</text>
			<view class="sb__field">
				<text class="sb__label">金额（元）<text class="sb__req">*</text></text>
				<input v-model="line.amount" class="sb__input" type="digit" placeholder="例如 6000.00" placeholder-class="sb__ph" />
			</view>
			<view class="sb__field">
				<text class="sb__label">收款人<text v-if="need('payee_name')" class="sb__req">*</text></text>
				<input v-model="line.payee_name" class="sb__input" placeholder="收款人姓名（付款类必填）" placeholder-class="sb__ph" />
			</view>
			<view v-if="showField('monthly_rent')" class="sb__field">
				<text class="sb__label">月租金（元）<text class="sb__opt">房租付款时填写</text></text>
				<input v-model="line.monthly_rent" class="sb__input" type="digit" placeholder="0.00" placeholder-class="sb__ph" />
			</view>
			<view v-if="showField('period')" class="sb__period">
				<view class="sb__field sb__field--half">
					<text class="sb__label">起</text>
					<RyDatePicker v-model="line.period_start" placeholder="开始日期" title="起始日期" />
				</view>
				<view class="sb__field sb__field--half">
					<text class="sb__label">止</text>
					<RyDatePicker v-model="line.period_end" placeholder="结束日期" title="结束日期" />
				</view>
			</view>
			<view class="sb__field">
				<text class="sb__label">备注</text>
				<input v-model="form.summary" class="sb__input" placeholder="例如 黄河路127号6月房租" placeholder-class="sb__ph" />
			</view>
		</view>

		<!-- ④ 附件凭证：按用途分别上传（发票 / 付款凭证 / 付款码 / 授权依据）-->
		<view v-show="step === 3" class="sb__pane">
			<view class="sb__h-row">
				<text class="sb__h">附件凭证</text>
				<text class="sb__attn">{{ attachmentHint }}</text>
			</view>
			<text class="sb__desc">每张凭证都需填写「说明」（该凭证的用途），否则无法提交。</text>
			<view v-for="p in attachmentPurposes" :key="p.value" class="sb__att">
				<text class="sb__att-label">{{ p.label }}<text v-if="attachRequired(p.value)" class="sb__req">*</text></text>
				<RyMediaPicker v-model="mediaByPurpose[p.value]" :max="3" />
				<!-- 逐张说明：每张已上传凭证一条说明输入（后端强制非空）-->
				<view v-for="(m, i) in mediaByPurpose[p.value]" :key="m.media_id" class="sb__att-note">
					<text class="sb__att-note-idx">第{{ i + 1 }}张</text>
					<input
						v-model="m.note"
						class="sb__att-note-input"
						placeholder="说明：该凭证的用途（如 6月房租发票）"
						placeholder-class="sb__ph"
					/>
				</view>
			</view>
		</view>

		<!-- ⑤ 确认提交 -->
		<view v-show="step === 4" class="sb__pane">
			<text class="sb__h">确认信息</text>
			<view class="sb__review">
				<view class="sb__rrow"><text class="sb__rk">业务线</text><text class="sb__rv">{{ blLabel(form.business_line) }}</text></view>
				<view class="sb__rrow"><text class="sb__rk">类目</text><text class="sb__rv">{{ categoryLabel(form.type) }}</text></view>
				<view class="sb__rrow"><text class="sb__rk">项目</text><text class="sb__rv">{{ projectIdx >= 0 ? projects[projectIdx].name : '未选' }}</text></view>
				<view v-if="roomIdx >= 0" class="sb__rrow"><text class="sb__rk">房间</text><text class="sb__rv">{{ buildings[buildingIdx].name }} · {{ rooms[roomIdx].room_no }}</text></view>
				<view v-if="line.subject_code" class="sb__rrow"><text class="sb__rk">科目</text><text class="sb__rv">{{ line.subject_code }}</text></view>
				<view class="sb__rrow sb__rrow--total"><text class="sb__rk">金额</text><text class="sb__rv sb__rv--amt">¥{{ money(line.amount || 0) }}</text></view>
				<view v-if="line.payee_name" class="sb__rrow"><text class="sb__rk">收款人</text><text class="sb__rv">{{ line.payee_name }}</text></view>
				<view v-if="line.period_start" class="sb__rrow"><text class="sb__rk">周期</text><text class="sb__rv">{{ dateCN(line.period_start) }} → {{ dateCN(line.period_end || '') }}</text></view>
				<view class="sb__rrow"><text class="sb__rk">备注</text><text class="sb__rv">{{ form.summary || '—' }}</text></view>
				<view class="sb__rrow sb__rrow--plain"><text class="sb__rk">附件</text><text class="sb__rv">{{ attachmentCount }} 张</text></view>
			</view>
			<text v-if="missingHint" class="sb__missing">还需：{{ missingHint }}</text>
		</view>

		<!-- 存草稿（任一步可用；只需业务线 + 类目）：发票没到先存，之后在 我的报销 → 草稿箱 补上传再提交 -->
		<view v-if="form.type && form.business_line" class="sb__draft">
			<button class="sb__draft-btn" :loading="savingDraft" :disabled="savingDraft || submitting" @tap="onSaveDraft">存草稿</button>
			<text class="sb__draft-hint">发票还没到？先存草稿，到了在「我的报销 → 草稿箱」补上传后提交。草稿只有你自己能看到。</text>
		</view>
	</RyStepper>
</template>

<script setup lang="ts">
import { reactive, ref, computed, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { expenseApi } from '@/shared/api/expense.api'
import { useStaffNotify } from '@/shared/composables/useStaffNotify'
import { propertyApi } from '@/shared/api/property.api'
import {
	SUBMITTABLE_BUSINESS_LINES,
	ATTACHMENT_PURPOSES,
	EXPENSE_SUBJECTS_FALLBACK,
	subjectsForCategory,
	expenseTypeLabel,
	businessLineLabel,
	purposeLabel,
	type SubmitExpenseReq,
	type ExpenseLineInput,
	type ExpenseType,
	type ExpenseCategory,
	type ExpenseSubject,
	type AttachmentPurpose,
} from '@/shared/types/expense'
import { orderProjectsByType } from '@/shared/types/property'
import type { ProjectLookup, Property } from '@/shared/types/property'
import { requiredLineFields, shownLineFields, requiredAttachmentPurposes, validateExpense } from '@/shared/api/fieldRules'
import type { MediaItem } from '@/uni_modules/ry-ui/components/RyMediaPicker/RyMediaPicker.vue'
import { ApiError } from '@/shared/types/api'
import { formatMoney, formatDateCN } from '@/shared/utils/format'

const steps = ['类目', '归属', '金额明细', '附件凭证', '确认提交']
const step = ref(0)
const { ensureApprovalNotify } = useStaffNotify()

const bizLines = SUBMITTABLE_BUSINESS_LINES
const money = formatMoney
const dateCN = formatDateCN
const blLabel = businessLineLabel

// 类目卡片（第①步）+ 科目全表（第②步按类目过滤）——均从后端拉取（单一事实源），未就绪回落本地表。
const categories = ref<ExpenseCategory[]>([])
const categoriesLoading = ref(true)
// 类目中文名：优先用后端返回的 label（不硬编码文案）；找不到才回落本地枚举名。
const categoryLabel = (v: string) => categories.value.find((c) => c.value === v)?.label ?? expenseTypeLabel(v)
// 科目全表用本地兜底同步初始化，避免后端异步返回前第②步下拉为空（后端返回后覆盖）。
const allSubjects = ref<ExpenseSubject[]>([...EXPENSE_SUBJECTS_FALLBACK])
// 当前类目下的科目（第②步下拉）。
const subjectOptions = computed<ExpenseSubject[]>(() =>
	form.type ? subjectsForCategory(allSubjects.value, form.type) : []
)
const subjectNames = computed(() => subjectOptions.value.map((s) => s.name))

// 单行报销（对齐后端管理台：一张报销单一条明细）。
const line = reactive<ExpenseLineInput>({
	subject_code: '', amount: undefined, payee_name: '', room_id: undefined, room_no: '',
	monthly_rent: undefined, period_start: '', period_end: '', note: '',
})
// business_line / type 均无默认值：报销人必须在第①步显式选择业务线 + 类目，否则第一步校验拦截。
const form = reactive<Omit<SubmitExpenseReq, 'lines'>>({
	type: '' as unknown as ExpenseType,
	business_line: '' as unknown as SubmitExpenseReq['business_line'],
	entity_id: undefined,
	project_id: undefined,
	total_amount: undefined as unknown as number,
	summary: '',
	attachments: [],
})

const submitting = ref(false)
const savingDraft = ref(false)

// 归属级联：项目 → 楼栋 → 房间。
const projects = ref<ProjectLookup[]>([])
const projectIdx = ref(-1)
const projectNames = computed(() => projects.value.map((p) => p.name))
const buildings = ref<Property[]>([])
const buildingIdx = ref(-1)
const buildingNames = computed(() => buildings.value.map((b) => b.name + (b.address && b.address !== b.name ? ' · ' + b.address : '')))
const rooms = computed(() => (buildingIdx.value >= 0 ? buildings.value[buildingIdx.value].rooms || [] : []))
const roomIdx = ref(-1)
const roomNames = computed(() => rooms.value.map((r) => r.room_no))

// 附件：按用途分别上传（每个用途一个 picker）。
const attachmentPurposes = ATTACHMENT_PURPOSES.filter((p) => p.value !== 'contract' && p.value !== 'other')
const mediaByPurpose = reactive<Record<string, MediaItem[]>>({
	invoice: [], payment_proof: [], payment_qr: [], authorization: [],
})
const attachmentCount = computed(() => Object.values(mediaByPurpose).reduce((n, arr) => n + arr.length, 0))

onLoad(async () => {
	if (!(await ensureAuth())) return
	// 类目卡片（第①步）+ 科目全表（第②步过滤用）：后端单一事实源，失败回落本地表（api 内部已兜底）。
	try {
		categories.value = await expenseApi.categories()
	} finally {
		categoriesLoading.value = false
	}
	expenseApi.subjects().then((rows) => (allSubjects.value = rows)).catch(() => {})
	try {
		// 按业务类别固定顺序重排（分组含义对用户隐藏，仅体现为顺序）。
		projects.value = orderProjectsByType(await propertyApi.projects())
	} catch {
		projects.value = []
	}
})

// 选类目（第①步卡片）：设 form.type（后端按 type 校验/路由）；换类目则清空已选科目。
function pickCategory(c: ExpenseCategory) {
	if (form.type === c.value) return
	form.type = c.value
	line.subject_code = '' // 类目变了，之前选的科目可能不属于新类目 → 清空，第②步重选
}

// 选科目（第②步下拉，按当前类目过滤）：回填 subject_code。
function pickSubject(idx: number) {
	const s = subjectOptions.value[idx]
	if (s) line.subject_code = s.code
}

async function pickProject(idx: number) {
	projectIdx.value = idx
	form.project_id = projects.value[idx]?.id
	buildingIdx.value = -1
	roomIdx.value = -1
	setRoom(0, '')
	try {
		const list = await propertyApi.list(projects.value[idx]?.id)
		buildings.value = list.filter((b) => (b.rooms || []).length > 0)
	} catch {
		buildings.value = []
	}
}
function pickBuilding(idx: number) {
	buildingIdx.value = idx
	roomIdx.value = -1
	setRoom(0, '')
}
function pickRoom(idx: number) {
	roomIdx.value = idx
	const r = rooms.value[idx]
	setRoom(r?.id || 0, r?.room_no || '')
}
function setRoom(id: number, no: string) {
	line.room_id = id || undefined
	line.room_no = no || undefined
}

// 必填/展示字段（按 type；业务线未知，rent 的月租/周期为选填展示，后端裁定）。
const requiredFields = computed(() => requiredLineFields(form.type))
const shownFields = computed(() => shownLineFields(form.type))
function need(field: string) {
	return requiredFields.value.includes(field as any)
}
function showField(field: string) {
	return need(field) || shownFields.value.includes(field as any)
}

const attachmentHint = computed(() => {
	const ps = requiredAttachmentPurposes(form.type)
	if (ps.length === 0) return '选填'
	return '必传：' + ps.map((p) => ATTACHMENT_PURPOSES.find((x) => x.value === p)?.label || p).join('、')
})
function attachRequired(p: AttachmentPurpose) {
	return requiredAttachmentPurposes(form.type).includes(p)
}

// 组装提交载荷：单行 + 总额=金额；附件展开为 {media_id, purpose}[]。
function buildForm(): SubmitExpenseReq {
	const attachments: { media_id: number; purpose: AttachmentPurpose; note: string }[] = []
	for (const p of Object.keys(mediaByPurpose)) {
		for (const m of mediaByPurpose[p]) attachments.push({ media_id: m.media_id, purpose: p as AttachmentPurpose, note: (m.note || '').trim() })
	}
	// 金额/月租输入期为字符串，提交时归一为数字（空/非法→undefined，避免 NaN）。
	const num = (v: unknown): number | undefined => {
		const n = Number(v)
		return v === '' || v == null || isNaN(n) ? undefined : n
	}
	return {
		type: form.type,
		business_line: form.business_line,
		entity_id: form.entity_id,
		project_id: form.project_id,
		total_amount: num(line.amount) ?? 0,
		summary: form.summary,
		lines: [{ ...line, amount: num(line.amount), monthly_rent: num(line.monthly_rent) }],
		attachments,
	}
}

const missingHint = computed(() => validateExpense(buildForm()).join('、'))

function validateStep(s: number): string {
	if (s === 0) {
		if (!form.business_line) return '请选择业务线（长租 / 民宿）'
		if (!form.type) return '请选择类目'
	}
	if (s === 1) {
		if (!line.subject_code) return '请选择科目'
		if (!form.project_id) return '请选择项目'
	}
	if (s === 2) {
		if (!line.amount || Number(line.amount) <= 0) return '请填写金额'
		if (need('payee_name') && !(line.payee_name || '').trim()) return '请填写收款人'
	}
	if (s === 3) {
		// 每张已上传凭证都需填说明（后端强制），否则不能进入确认页。
		for (const key of Object.keys(mediaByPurpose)) {
			const arr = mediaByPurpose[key]
			for (let i = 0; i < arr.length; i++) {
				if (!(arr[i].note || '').trim()) return `请填写${purposeLabel(key)}第${i + 1}张的说明`
			}
		}
	}
	return ''
}

// 存草稿：不做提交校验（后端只要求类目 + 业务线），不进审批。
async function onSaveDraft() {
	savingDraft.value = true
	try {
		const resp = await expenseApi.saveDraft(buildForm())
		uni.showToast({ title: `已存草稿 ${resp.expense_no}`, icon: 'success' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '保存失败，请重试'
		uni.showModal({ title: '保存失败', content: msg, showCancel: false })
	} finally {
		savingDraft.value = false
	}
}

async function onSubmit() {
	const payload = buildForm()
	const missing = validateExpense(payload)
	if (missing.length) {
		uni.showModal({ title: '请补全后再提交', content: missing.join('、'), showCancel: false })
		return
	}
	submitting.value = true
	try {
		const resp = await expenseApi.submit(payload)
		// 请求「审批通知」订阅授权 —— 让申请人能收到本单的审批进度推送。
		await ensureApprovalNotify().catch(() => {})
		uni.showToast({ title: resp.message || '提交成功', icon: 'success' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '提交失败，请重试'
		uni.showModal({ title: '提交失败', content: msg, showCancel: false })
	} finally {
		submitting.value = false
	}
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.sb__draft { margin-top: $ry-space-lg; padding-top: $ry-space-md; border-top: 2rpx dashed $ry-border-color; }
.sb__draft-btn { background: $ry-bg-elevated; color: $ry-color-primary; border: 2rpx solid $ry-color-primary; height: 76rpx; line-height: 72rpx; border-radius: 999rpx; font-size: $ry-font-base; &::after { border: none; } }
.sb__draft-hint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; text-align: center; }
.sb__pane { }
.sb__h { display: block; font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-bottom: $ry-space-sm; }
.sb__h--sub { margin-top: $ry-space-lg; }
.sb__h-row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: $ry-space-sm; }
.sb__desc { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-sm; }
.sb__attn { color: $ry-color-warning; font-size: $ry-font-sm; }

/* ① 卡片选择 */
.sb__cards { display: flex; flex-wrap: wrap; gap: $ry-space-sm; }
.sb__card {
	width: calc(50% - #{$ry-space-sm} / 2);
	box-sizing: border-box;
	background: $ry-bg-elevated;
	border: 2rpx solid transparent;
	border-radius: $ry-radius-md;
	padding: $ry-space-md;
	display: flex; justify-content: space-between; align-items: center;
	&--hover { background: $ry-bg-hover; }
	&--on { border-color: $ry-color-primary; background: rgba(232,113,58,0.12); }
}
.sb__card-name { color: $ry-text-primary; font-size: $ry-font-base; font-weight: 600; }
.sb__card-check { color: $ry-color-primary; font-size: $ry-font-base; }
/* 科目卡：允许两行（名称 + 提示），左对齐 */
.sb__card--subj { align-items: flex-start; }
.sb__card-body { display: flex; flex-direction: column; flex: 1; }
.sb__card-sub { color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: 2rpx; }
.sb__loading { color: $ry-text-secondary; font-size: $ry-font-base; padding: $ry-space-lg 0; text-align: center; }

.sb__field { margin-top: $ry-space-md; }
.sb__field--half { flex: 1; }
.sb__period { display: flex; gap: $ry-space-sm; }
.sb__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.sb__req { color: $ry-color-error; margin-left: 4rpx; }
.sb__opt { margin-left: 8rpx; color: $ry-text-placeholder; font-size: $ry-font-sm; }
.sb__input {
	height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base;
}
.sb__input--picker { line-height: 88rpx; }
.sb__input--ph { color: $ry-text-placeholder; }
.sb__input--disabled { opacity: 0.6; }
.sb__ph { color: $ry-text-placeholder; }

/* ④ 附件（按用途） */
.sb__att { margin-top: $ry-space-md; }
.sb__att-label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.sb__att-note { display: flex; align-items: center; gap: $ry-space-sm; margin-top: $ry-space-xs; }
.sb__att-note-idx { color: $ry-text-placeholder; font-size: $ry-font-sm; white-space: nowrap; }
.sb__att-note-input { flex: 1; height: 72rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-sm; }

/* ⑤ review */
.sb__review { background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-md; }
.sb__rrow { display: flex; justify-content: space-between; padding: 8rpx 0; }
.sb__rrow--total { border-top: 2rpx solid $ry-border-color; margin-top: 4rpx; padding-top: $ry-space-sm; }
.sb__rrow--plain { padding: $ry-space-sm 0; }
.sb__rk { color: $ry-text-secondary; font-size: $ry-font-base; }
.sb__rv { color: $ry-text-primary; font-size: $ry-font-base; max-width: 60%; text-align: right; }
.sb__rv--amt { color: $ry-color-primary; font-weight: 600; }
.sb__missing { display: block; color: $ry-color-warning; font-size: $ry-font-sm; margin-top: $ry-space-md; }
</style>
