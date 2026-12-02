<template>
	<view class="ry-page edit">
		<scroll-view scroll-y class="edit__scroll">
			<template v-if="loaded">
				<view class="edit__title">{{ isDraft ? '编辑草稿' : '修改报销单' }} {{ expenseNo }}</view>
				<view v-if="isDraft" class="edit__draft-tip">草稿只有你自己能看到。发票到了在下方「新增附件 · 发票」上传，再点「提交审批」。</view>

				<!-- 业务线 -->
				<view class="edit__field">
					<text class="edit__label">业务线 <text class="edit__req">*</text></text>
					<picker :range="blNames" :value="blIdx" @change="(e:any)=>form.business_line = bizLines[+e.detail.value].value">
						<view class="edit__input edit__input--picker" :class="{ 'edit__input--ph': !form.business_line }">
							{{ form.business_line ? blLabel(form.business_line) : '请选择业务线' }}
						</view>
					</picker>
				</view>

				<!-- 类目（单一事实源，与填单第①步一致）-->
				<view class="edit__field">
					<text class="edit__label">类目 <text class="edit__req">*</text></text>
					<picker :range="categoryNames" @change="(e:any)=>pickCategory(+e.detail.value)">
						<view class="edit__input edit__input--picker" :class="{ 'edit__input--ph': !form.type }">
							{{ form.type ? categoryLabel(form.type) : '请选择类目' }}
						</view>
					</picker>
				</view>

				<!-- 科目（按所选类目过滤）-->
				<view class="edit__field">
					<text class="edit__label">科目 <text class="edit__req">*</text></text>
					<picker :range="subjectNames" :disabled="subjectOptions.length === 0" @change="(e:any)=>pickSubject(+e.detail.value)">
						<view class="edit__input edit__input--picker" :class="{ 'edit__input--ph': !line.subject_code }">
							{{ subjectDisplay || (subjectOptions.length ? '请选择科目' : '请先选择类目') }}
						</view>
					</picker>
				</view>

				<!-- 金额 -->
				<view class="edit__field">
					<text class="edit__label">金额（元）<text class="edit__req">*</text></text>
					<input v-model="line.amount" class="edit__input" type="digit" placeholder="例如 300.00" placeholder-class="edit__ph" />
				</view>

				<!-- 收款人 -->
				<view class="edit__field">
					<text class="edit__label">收款人<text v-if="need('payee_name')" class="edit__req">*</text></text>
					<input v-model="line.payee_name" class="edit__input" placeholder="收款人姓名" placeholder-class="edit__ph" />
				</view>

				<!-- 房租付款：月租金 / 周期 -->
				<view v-if="showField('monthly_rent')" class="edit__field">
					<text class="edit__label">月租金（元）</text>
					<input v-model="line.monthly_rent" class="edit__input" type="digit" placeholder="0.00" placeholder-class="edit__ph" />
				</view>
				<view v-if="showField('period')" class="edit__period">
					<view class="edit__field edit__field--half">
						<text class="edit__label">起</text>
						<RyDatePicker v-model="line.period_start" placeholder="开始日期" title="起始日期" />
					</view>
					<view class="edit__field edit__field--half">
						<text class="edit__label">止</text>
						<RyDatePicker v-model="line.period_end" placeholder="结束日期" title="结束日期" />
					</view>
				</view>

				<!-- 备注 -->
				<view class="edit__field">
					<text class="edit__label">备注</text>
					<input v-model="form.summary" class="edit__input" placeholder="费用说明" placeholder-class="edit__ph" />
				</view>

				<!-- 归属（只读，保留原单选择；如需改归属请新建单）-->
				<view v-if="attrText" class="edit__attr">归属：{{ attrText }}</view>

				<!-- 现有附件（可改说明 / 删除）-->
				<view class="edit__sec">现有附件（可改说明 / 删除）</view>
				<text v-if="existingAtts.length === 0" class="edit__empty">无现有附件</text>
				<view v-for="(a, i) in existingAtts" :key="'ex' + i" class="edit__att" :class="{ 'edit__att--del': a.deleted }">
					<view class="edit__att-head">
						<text class="edit__att-purpose">{{ a.purpose_label || '凭证' }}</text>
						<text class="edit__att-view" @tap="previewExisting(i)">查看</text>
						<view class="edit__att-del" @tap="a.deleted = !a.deleted">
							<text class="edit__att-del-box" :class="{ 'edit__att-del-box--on': a.deleted }">{{ a.deleted ? '✓' : '' }}</text>
							<text class="edit__att-del-t">删除</text>
						</view>
					</view>
					<input
						v-if="!a.deleted"
						v-model="a.note"
						class="edit__att-note"
						placeholder="说明（必填）"
						placeholder-class="edit__ph"
					/>
				</view>

				<!-- 新增附件（可选，需填说明）-->
				<view class="edit__sec">新增附件（可选，需填说明）</view>
				<view v-for="p in addPurposes" :key="p.value" class="edit__add">
					<text class="edit__att-purpose">{{ p.label }}</text>
					<RyMediaPicker v-model="newByPurpose[p.value]" :max="3" />
					<view v-for="(m, i) in newByPurpose[p.value]" :key="m.media_id" class="edit__add-note">
						<text class="edit__add-idx">第{{ i + 1 }}张</text>
						<input v-model="m.note" class="edit__att-note edit__att-note--flex" placeholder="说明（必填）" placeholder-class="edit__ph" />
					</view>
				</view>

				<view class="ry-safe-bottom" />
			</template>
			<RyEmpty v-else-if="!loading" text="无法加载报销单" />
		</scroll-view>

		<!-- 底部：取消 / 保存并重新提交；草稿：删除 / 保存草稿 / 提交审批 -->
		<view v-if="loaded && !isDraft" class="edit__footer ry-safe-bottom">
			<button class="edit__btn edit__btn--cancel" @tap="cancel">取消</button>
			<button class="edit__btn edit__btn--save" :loading="submitting" :disabled="submitting" @tap="onSubmit">保存并重新提交</button>
		</view>
		<view v-if="loaded && isDraft" class="edit__footer ry-safe-bottom">
			<button class="edit__btn edit__btn--cancel" :disabled="submitting" @tap="onDeleteDraft">删除</button>
			<button class="edit__btn edit__btn--cancel" :loading="savingDraft" :disabled="submitting || savingDraft" @tap="onSaveDraft">保存草稿</button>
			<button class="edit__btn edit__btn--save" :loading="submitting" :disabled="submitting || savingDraft" @tap="onSubmit">提交审批</button>
		</view>
	</view>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { ensureAuth } from '@/shared/composables/useAuthGuard'
import { expenseApi } from '@/shared/api/expense.api'
import { mediaUrl } from '@/shared/api/config'
import {
	SUBMITTABLE_BUSINESS_LINES,
	ATTACHMENT_PURPOSES,
	EXPENSE_CATEGORIES_FALLBACK,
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
import { requiredLineFields, shownLineFields, validateExpense } from '@/shared/api/fieldRules'
import type { MediaItem } from '@/uni_modules/ry-ui/components/RyMediaPicker/RyMediaPicker.vue'
import { ApiError } from '@/shared/types/api'
import { useStaffNotify } from '@/shared/composables/useStaffNotify'

const bizLines = SUBMITTABLE_BUSINESS_LINES
const blNames = SUBMITTABLE_BUSINESS_LINES.map((b) => b.label)
const blLabel = businessLineLabel

// 两级（单一事实源，与填单一致）：类目 → 科目。本地兜底同步初始化，后端返回后覆盖。
const categories = ref<ExpenseCategory[]>([...EXPENSE_CATEGORIES_FALLBACK])
const categoryNames = computed(() => categories.value.map((c) => c.label))
// 类目中文名：优先用后端返回的 label（不硬编码文案），找不到才回落本地枚举名。
const categoryLabel = (v: string) => categories.value.find((c) => c.value === v)?.label ?? expenseTypeLabel(v)
const allSubjects = ref<ExpenseSubject[]>([...EXPENSE_SUBJECTS_FALLBACK])
// 当前类目下的科目。
const subjectOptions = computed<ExpenseSubject[]>(() =>
	form.type ? subjectsForCategory(allSubjects.value, form.type) : []
)
const subjectNames = computed(() => subjectOptions.value.map((s) => s.name))
// 展示名：按已选 code 找到 name（后端 code≠name 时不露原始 code）；找不到则回落 code 本身。
const subjectDisplay = computed(() => {
	if (!line.subject_code) return ''
	return allSubjects.value.find((s) => s.code === line.subject_code)?.name || line.subject_code
})

let expenseId = 0
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const savingDraft = ref(false)
const isDraft = ref(false) // 草稿（0096）：底部按钮换成 删除 / 保存草稿 / 提交审批
const { ensureApprovalNotify } = useStaffNotify()
const expenseNo = ref('')
const attrText = ref('') // 归属只读展示（项目 · 楼房 · 房号）

// 编辑单行（对齐后端：一单一明细）。project/entity/room 保留原单值（隐藏，随载荷回传）。
const line = reactive<ExpenseLineInput>({
	subject_code: '', amount: '', payee_name: '', room_id: undefined, room_no: '',
	monthly_rent: '', period_start: '', period_end: '', note: '',
})
const form = reactive<Omit<SubmitExpenseReq, 'lines' | 'attachments'>>({
	type: 'reimbursement' as ExpenseType,
	business_line: '' as unknown as SubmitExpenseReq['business_line'],
	entity_id: undefined,
	project_id: undefined,
	total_amount: undefined as unknown as number,
	summary: '',
})

// 现有附件（保留 media_id + purpose；说明可改；勾选删除后不回传）。
interface EditAtt { media_id: number; purpose: string; purpose_label: string; url: string; mime: string; note: string; deleted: boolean }
const existingAtts = ref<EditAtt[]>([])
// 新增附件：按用途分别上传。
const addPurposes = ATTACHMENT_PURPOSES.filter((p) => p.value !== 'contract' && p.value !== 'other')
const newByPurpose = reactive<Record<string, MediaItem[]>>({
	invoice: [], payment_proof: [], payment_qr: [], authorization: [],
})

const blIdx = computed(() => Math.max(0, bizLines.findIndex((b) => b.value === form.business_line)))

const requiredFields = computed(() => requiredLineFields(form.type))
const shownFields = computed(() => shownLineFields(form.type))
function need(field: string) {
	return requiredFields.value.includes(field as any)
}
function showField(field: string) {
	return need(field) || shownFields.value.includes(field as any)
}

// 选类目 → 设 form.type；换类目则清空已选科目（可能不属于新类目）。
function pickCategory(idx: number) {
	const c = categories.value[idx]
	if (!c || form.type === c.value) return
	form.type = c.value
	line.subject_code = ''
}
// 选科目（按当前类目过滤）→ 回填 subject_code。
function pickSubject(idx: number) {
	const s = subjectOptions.value[idx]
	if (s) line.subject_code = s.code
}

onLoad(async (q) => {
	if (!(await ensureAuth())) return
	expenseId = Number(q?.id) || 0
	if (!expenseId) return
	// 类目 + 科目全表（单一事实源，api 内部已兜底本地表；返回后覆盖本地初值）。
	expenseApi.categories().then((rows) => (categories.value = rows)).catch(() => {})
	expenseApi.subjects().then((rows) => (allSubjects.value = rows)).catch(() => {})
	loading.value = true
	try {
		const d = await expenseApi.detail(expenseId)
		// 二次确认可编辑（后端 detail 附带 editable；不可编辑则退回详情）
		if (!d.editable) {
			uni.showModal({ title: '无法修改', content: '该报销单当前不可修改（仅未开始审批或已驳回的单子可修改后重新提交）', showCancel: false })
			setTimeout(() => uni.navigateBack(), 300)
			return
		}
		const e = d.expense
		expenseNo.value = e.expense_no
		isDraft.value = e.approval_status === 'draft'
		form.type = (e.type as ExpenseType) || 'reimbursement'
		form.business_line = (['long_rent', 'homestay'].includes(e.business_line) ? e.business_line : '') as SubmitExpenseReq['business_line']
		form.entity_id = e.entity_id || undefined
		form.project_id = e.project_id || undefined
		form.summary = e.summary || ''
		attrText.value = [e.project, e.building, e.unit].filter(Boolean).join(' · ')
		// 首行明细回填（编辑单行）
		const l = d.lines?.[0]
		if (l) {
			line.subject_code = l.subject || ''
			line.amount = l.amount != null ? String(l.amount) : ''
			line.payee_name = l.payee_name || ''
			line.room_id = l.room_id || undefined
			line.room_no = l.room_no || ''
			line.monthly_rent = l.monthly_rent != null ? String(l.monthly_rent) : ''
			// period 形如 "YYYY-MM-DD → YYYY-MM-DD"，拆回起止
			if (l.period) {
				const parts = l.period.split('→').map((s) => s.trim())
				line.period_start = parts[0] || ''
				line.period_end = parts[1] || ''
			}
			line.note = l.note || ''
		}
		existingAtts.value = (d.attachments || []).map((a) => ({
			media_id: a.media_id || 0,
			purpose: a.purpose,
			purpose_label: a.purpose_label,
			url: mediaUrl(a.url), // 相对 /media/<key> → 绝对地址（否则「查看」预览取 devtools 主机 500）
			mime: a.mime,
			note: a.note || '',
			deleted: false,
		}))
		loaded.value = true
	} catch (e: any) {
		uni.showToast({ title: e?.message || '加载失败', icon: 'none' })
	} finally {
		loading.value = false
	}
})

function previewExisting(idx: number) {
	const imgs = existingAtts.value.filter((a) => (a.mime ? a.mime.startsWith('image/') : /\.(png|jpe?g|gif|webp|bmp)$/i.test(a.url)))
	const target = existingAtts.value[idx]
	const isImg = target.mime ? target.mime.startsWith('image/') : /\.(png|jpe?g|gif|webp|bmp)$/i.test(target.url)
	if (!isImg) return
	const urls = imgs.map((a) => a.url)
	uni.previewImage({ current: urls.indexOf(target.url), urls })
}

// 金额/月租输入期为字符串，提交时归一（空/非法→undefined，避免 NaN）
function num(v: unknown): number | undefined {
	const n = Number(v)
	return v === '' || v == null || isNaN(n) ? undefined : n
}

function buildPayload(): SubmitExpenseReq {
	const attachments: { media_id: number; purpose: AttachmentPurpose; note: string }[] = []
	// 保留的现有附件（未勾删）
	for (const a of existingAtts.value) {
		if (a.deleted || !a.media_id) continue
		attachments.push({ media_id: a.media_id, purpose: a.purpose as AttachmentPurpose, note: (a.note || '').trim() })
	}
	// 新增附件
	for (const p of Object.keys(newByPurpose)) {
		for (const m of newByPurpose[p]) attachments.push({ media_id: m.media_id, purpose: p as AttachmentPurpose, note: (m.note || '').trim() })
	}
	return {
		type: form.type,
		business_line: form.business_line,
		entity_id: form.entity_id,
		project_id: form.project_id,
		total_amount: num(line.amount) ?? 0,
		summary: form.summary,
		lines: [{
			subject_code: line.subject_code,
			amount: num(line.amount),
			payee_name: line.payee_name,
			room_id: line.room_id,
			room_no: line.room_no,
			monthly_rent: num(line.monthly_rent),
			period_start: line.period_start,
			period_end: line.period_end,
			note: line.note,
		}],
		attachments,
	}
}

async function onSubmit() {
	// 新增附件逐张需填说明（历史附件说明可留空，避免重提被误挡）。
	for (const key of Object.keys(newByPurpose)) {
		const arr = newByPurpose[key]
		for (let i = 0; i < arr.length; i++) {
			if (!(arr[i].note || '').trim()) {
				uni.showToast({ title: `请填写新增${purposeLabel(key)}第${i + 1}张的说明`, icon: 'none' })
				return
			}
		}
	}
	const payload = buildPayload()
	const missing = validateExpense(payload)
	if (missing.length) {
		uni.showModal({ title: '请补全后再提交', content: missing.join('、'), showCancel: false })
		return
	}
	submitting.value = true
	try {
		const resp = await expenseApi.editResubmit(expenseId, payload)
		if (isDraft.value) await ensureApprovalNotify().catch(() => {})
		uni.showToast({ title: isDraft.value ? '已提交审批' : resp.message || '已重新提交', icon: 'success' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '提交失败，请重试'
		uni.showModal({ title: '提交失败', content: msg, showCancel: false })
	} finally {
		submitting.value = false
	}
}

function cancel() {
	uni.navigateBack()
}

// 草稿：保存（不校验，仍是草稿）/ 删除（不可恢复）。
async function onSaveDraft() {
	savingDraft.value = true
	try {
		await expenseApi.saveDraft(buildPayload(), expenseId)
		uni.showToast({ title: '草稿已保存', icon: 'success' })
		setTimeout(() => uni.navigateBack(), 800)
	} catch (e: any) {
		const msg = e instanceof ApiError ? e.message : '保存失败，请重试'
		uni.showModal({ title: '保存失败', content: msg, showCancel: false })
	} finally {
		savingDraft.value = false
	}
}
function onDeleteDraft() {
	uni.showModal({
		title: '删除草稿',
		content: `删除草稿 ${expenseNo.value}？删除后无法恢复。`,
		success: async (r) => {
			if (!r.confirm) return
			try {
				await expenseApi.deleteDraft(expenseId)
				uni.showToast({ title: '草稿已删除', icon: 'success' })
				setTimeout(() => uni.navigateBack(), 800)
			} catch (e: any) {
				uni.showToast({ title: e?.message || '删除失败', icon: 'none' })
			}
		},
	})
}
</script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.edit { height: 100vh; display: flex; flex-direction: column; }
.edit__scroll { flex: 1; padding: $ry-space-md; box-sizing: border-box; }
.edit__title { font-size: $ry-font-lg; font-weight: 600; color: $ry-text-primary; margin-bottom: $ry-space-md; }
.edit__draft-tip { font-size: $ry-font-sm; color: $ry-text-secondary; background: $ry-bg-elevated; border-radius: $ry-radius-md; padding: $ry-space-sm $ry-space-md; margin-bottom: $ry-space-md; }
.edit__field { margin-top: $ry-space-md; }
.edit__field--half { flex: 1; }
.edit__period { display: flex; gap: $ry-space-sm; }
.edit__label { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-bottom: $ry-space-xs; }
.edit__req { color: $ry-color-error; margin-left: 4rpx; }
.edit__hint { display: block; color: $ry-text-secondary; font-size: $ry-font-sm; margin-top: $ry-space-xs; }
.edit__input {
	height: 88rpx; background: $ry-bg-elevated; border-radius: $ry-radius-sm;
	padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-base;
}
.edit__input--picker { line-height: 88rpx; }
.edit__input--ph { color: $ry-text-placeholder; }
.edit__ph { color: $ry-text-placeholder; }
.edit__attr { margin-top: $ry-space-md; color: $ry-text-secondary; font-size: $ry-font-sm; }

.edit__sec { margin-top: $ry-space-lg; font-size: $ry-font-base; font-weight: 600; color: $ry-text-primary; }
.edit__empty { display: block; margin-top: $ry-space-sm; color: $ry-text-placeholder; font-size: $ry-font-sm; }

.edit__att { margin-top: $ry-space-sm; padding: $ry-space-sm; background: $ry-bg-elevated; border-radius: $ry-radius-sm; &--del { opacity: 0.5; } }
.edit__att-head { display: flex; align-items: center; gap: $ry-space-md; }
.edit__att-purpose { color: $ry-text-primary; font-size: $ry-font-sm; }
.edit__att-view { color: $ry-color-primary; font-size: $ry-font-sm; }
.edit__att-del { margin-left: auto; display: flex; align-items: center; gap: 8rpx; }
.edit__att-del-box { width: 32rpx; height: 32rpx; border: 2rpx solid $ry-color-error; border-radius: 4rpx; text-align: center; line-height: 32rpx; color: #fff; font-size: $ry-font-sm; &--on { background: $ry-color-error; } }
.edit__att-del-t { color: $ry-color-error; font-size: $ry-font-sm; }
.edit__att-note { margin-top: $ry-space-xs; height: 72rpx; background: $ry-bg-base; border-radius: $ry-radius-sm; padding: 0 $ry-space-md; color: $ry-text-primary; font-size: $ry-font-sm; }
.edit__att-note--flex { flex: 1; margin-top: 0; }

.edit__add { margin-top: $ry-space-md; }
.edit__add-note { display: flex; align-items: center; gap: $ry-space-sm; margin-top: $ry-space-xs; }
.edit__add-idx { color: $ry-text-placeholder; font-size: $ry-font-sm; white-space: nowrap; }

.edit__footer { display: flex; gap: $ry-space-sm; padding: $ry-space-md; background: $ry-bg-base; border-top: 2rpx solid $ry-border-color; }
.edit__btn { flex: 1; height: 88rpx; line-height: 88rpx; border-radius: 999rpx; font-size: $ry-font-lg; &::after { border: none; } }
.edit__btn--cancel { flex: 0 0 30%; background: $ry-bg-hover; color: $ry-text-secondary; }
.edit__btn--save { background: $ry-color-primary; color: #fff; }
</style>
