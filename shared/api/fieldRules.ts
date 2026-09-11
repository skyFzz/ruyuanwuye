// 报销 type-first 必填规则（前端预校验，减少往返；后端 HTTP 400 为最终裁判）。
//
// ⚠️ 业务线(business_line)由报销人在第①步选择（长租/民宿），后端强制二选一并据此路由审批。
//    但下列字段必填规则仍只按 type 判定（不按业务线细分），与后端 0055 对齐：
//  - 收款人(payee_name)：除报销(reimbursement，申请人即收款人)外，所有付款类均必填。
//  - 月租金/周期(monthly_rent/period)：后端仅对【长租 rent_payment】要求；前端对 rent_payment
//    类型「展示为选填」，是否强制由后端按业务线裁定，避免前端重复长租/民宿分支。
import type { ExpenseType, AttachmentPurpose, SubmitExpenseReq } from '../types/expense'

type LineField = 'payee_name' | 'monthly_rent' | 'period'

// 付款类（需收款人）——排除 reimbursement（申请人即收款人）。对齐后端 0055 的 payee 类型集。
const PAYEE_REQUIRED_TYPES: ExpenseType[] = [
	'rent_payment', 'agency_fee', 'purchase_payment', 'deposit_refund',
	'overpayment_refund', 'utility_payment', 'other_payment',
	'commission', 'refund', 'brokerage_fee', 'internal_transfer',
]

// rent_payment 额外展示（选填，不阻断；后端对长租强制）的字段。
const RENT_SHOWN_FIELDS: LineField[] = ['monthly_rent', 'period']

// 必传附件：按 type → purpose（至少 1 张）
const ATTACHMENT_RULES: { type: ExpenseType; purpose: AttachmentPurpose }[] = [
	{ type: 'reimbursement', purpose: 'invoice' },
	{ type: 'purchase_payment', purpose: 'invoice' },
	{ type: 'rent_payment', purpose: 'payment_proof' },
	{ type: 'agency_fee', purpose: 'payment_proof' },
	{ type: 'deposit_refund', purpose: 'payment_proof' },
]

const FIELD_LABEL: Record<LineField, string> = {
	payee_name: '收款人',
	monthly_rent: '月租金',
	period: '起止日期',
}
const PURPOSE_LABEL: Record<string, string> = {
	invoice: '发票',
	payment_proof: '付款凭证',
}

// 客户端硬性必填（阻断提交）。仅 payee_name（付款类）。
export function requiredLineFields(type: ExpenseType): LineField[] {
	return PAYEE_REQUIRED_TYPES.includes(type) ? ['payee_name'] : []
}
// 展示但不强制的字段（rent_payment 的月租/周期，供长租报销填写）。
export function shownLineFields(type: ExpenseType): LineField[] {
	return type === 'rent_payment' ? RENT_SHOWN_FIELDS : []
}
export function requiredAttachmentPurposes(type: ExpenseType): AttachmentPurpose[] {
	return ATTACHMENT_RULES.filter((r) => r.type === type).map((r) => r.purpose)
}

// 提交前预校验 —— 返回缺失项中文提示（空数组=通过）
export function validateExpense(req: SubmitExpenseReq): string[] {
	const missing: string[] = []

	// 业务线（长租/民宿）后端强制二选一——缺失会被后端 400 拦截，这里前置提示。
	if (req.business_line !== 'long_rent' && req.business_line !== 'homestay') missing.push('业务线')
	if (!req.project_id) missing.push('项目') // 后端强制归属项目
	if (!req.total_amount || req.total_amount <= 0) missing.push('总金额')
	if (!req.summary || !req.summary.trim()) missing.push('摘要')

	const fields = requiredLineFields(req.type)
	for (const f of fields) {
		const ok = req.lines.some((ln) => {
			if (f === 'payee_name') return !!(ln.payee_name && ln.payee_name.trim())
			if (f === 'monthly_rent') return !!(ln.monthly_rent && ln.monthly_rent > 0)
			if (f === 'period') return !!(ln.period_start && ln.period_end)
			return false
		})
		if (!ok) missing.push(FIELD_LABEL[f])
	}

	const purposes = requiredAttachmentPurposes(req.type)
	for (const p of purposes) {
		const ok = req.attachments.some((a) => a.purpose === p)
		if (!ok) missing.push('附件：' + (PURPOSE_LABEL[p] || p))
	}

	// 注：附件「说明」的强制校验放在各上传步骤（新建 submit.vue 的 validateStep(3)、
	// 修改 edit.vue 的新增附件校验）——只对**本次新上传**的附件强制，不追溯历史附件
	// （后端 attachments[].note 强制规则当前为禁用态；见 exp/service.go #7）。这里不再逐张拦截，
	// 否则修改重提「已驳回」单时，历史无说明附件会被误挡、无法重新提交。

	return missing
}
