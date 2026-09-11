// 金额 / 手机号 / 日期 / 状态 格式化与校验 —— 员工端 + 客户端通用（合并后）。
import type { StatusMeta } from '../types/status'
// 兼容旧引用：历史上 format.ts 曾内联导出 StatusMeta，这里从 types/status 统一并重导出。
export type { StatusMeta }

export function formatMoney(n: number | string | undefined | null): string {
	const v = Number(n ?? 0)
	if (isNaN(v)) return '0.00'
	return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// 出售价以「万」展示（旧 sale_price 单位万；本项目内部统一存元，展示换算）
export function formatWan(yuan: number | undefined | null): string {
	const v = Number(yuan ?? 0)
	if (!v) return '0'
	return (v / 10000).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

export function isValidPhone(phone: string): boolean {
	return /^1[3-9]\d{9}$/.test(phone)
}

// 身份证号（18 位，末位可为 X）
export function isValidIdNumber(id: string): boolean {
	return /^\d{17}[\dXx]$/.test(id)
}

// 身份证号脱敏：3101**********1234
export function maskIdNumber(id: string): string {
	if (!id || id.length < 8) return id
	return id.slice(0, 4) + '*'.repeat(id.length - 8) + id.slice(-4)
}

// 手机号脱敏：138****0000
export function maskPhone(phone: string): string {
	if (!isValidPhone(phone)) return phone
	return phone.slice(0, 3) + '****' + phone.slice(-4)
}

// YYYY-MM-DD → 2026年9月1日（仅用于展示；存储/接口仍用 YYYY-MM-DD）
export function formatDateCN(ymd?: string): string {
	if (!ymd) return ''
	const m = ymd.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
	if (!m) return ymd
	return `${m[1]}年${Number(m[2])}月${Number(m[3])}日`
}

// 预期审批人显示名 —— 只要人名，不要职位。
// 后端 pending_approver 形如 "财务经理（刘经理）"（职位+括号内姓名）或被钉时直接 "张三"。
// 取括号内姓名；无括号则原样返回（已是姓名或仅有职位时的兜底）。
export function approverName(pending?: string): string {
	if (!pending) return ''
	const m = pending.match(/[（(]\s*(.+?)\s*[）)]\s*$/)
	return m ? m[1] : pending
}

// ── 状态 → 中文 + 颜色语义（StatusMeta） ─────────────────────────────

// 报销审批状态（员工端）
export function approvalStatusMeta(status: string): StatusMeta {
	switch (status) {
		case 'in_review':
			return { label: '审批中', type: 'warning' }
		case 'approved':
			return { label: '已通过', type: 'success' }
		case 'rejected':
			return { label: '已驳回', type: 'danger' }
		case 'auto_rejected':
			return { label: '已退回', type: 'danger' }
		case 'draft':
			return { label: '草稿', type: 'default' }
		case 'submitted':
			return { label: '已提交', type: 'primary' }
		default:
			return { label: status || '未知', type: 'default' }
	}
}

// 账单状态（客户端）
export function billStatusMeta(status: string): StatusMeta {
	switch (status) {
		case 'pending':
			return { label: '待支付', type: 'warning' }
		case 'paid':
			return { label: '已支付', type: 'success' }
		case 'closed':
			return { label: '已关闭', type: 'default' }
		case 'failed':
			return { label: '支付失败', type: 'danger' }
		default:
			return { label: status || '未知', type: 'default' }
	}
}

// 订单状态（客户端）
export function bookingStatusMeta(status: string): StatusMeta {
	switch (status) {
		case 'pending_pay':
			return { label: '待支付', type: 'warning' }
		case 'paid':
			return { label: '已支付', type: 'success' }
		case 'checked_in':
			return { label: '已入住', type: 'primary' }
		case 'completed':
			return { label: '已完成', type: 'default' }
		case 'cancelled':
			return { label: '已取消', type: 'default' }
		case 'refunding':
			return { label: '退款中', type: 'warning' }
		case 'refunded':
			return { label: '已退款', type: 'default' }
		default:
			return { label: status || '未知', type: 'default' }
	}
}

// 合同状态（客户端）
export function contractStatusMeta(status: string): StatusMeta {
	switch (status) {
		case 'active':
			return { label: '生效中', type: 'success' }
		case 'draft':
			return { label: '待签约', type: 'warning' }
		case 'closed':
			return { label: '已结束', type: 'default' }
		default:
			return { label: status || '未知', type: 'default' }
	}
}

// ── 审计日志（员工端） ───────────────────────────────────────────────

// 审计日志：动作码 → 中文（老板看中文）
const AUDIT_ACTION_LABEL: Record<string, string> = {
	'expense.submit': '申请报销',
	'expense.approve_step': '审批通过',
	'expense.reject': '驳回报销',
	'expense.auto_reject': '自动退回',
	'employee.terminate': '员工离职',
	'role.grant': '授予角色',
	'auth.login': '登录',
}
export function auditActionLabel(action: string): string {
	return AUDIT_ACTION_LABEL[action] ?? action
}

// 审计日志：对象类型 → 中文
const AUDIT_REF_LABEL: Record<string, string> = {
	expense: '报销单',
	employee: '员工',
	lease: '合同',
	reservation: '订单',
	role: '角色',
	session: '会话',
}
export function auditRefLabel(refType: string): string {
	return AUDIT_REF_LABEL[refType] ?? refType
}

// 审计 after/before 里的常见键 → 中文摘要（宽松解析，失败则空）
export function auditDetail(raw: unknown): string {
	if (!raw) return ''
	let obj: any = raw
	if (typeof raw === 'string') {
		try {
			obj = JSON.parse(raw)
		} catch {
			return raw // 非 JSON 就原样展示
		}
	}
	if (typeof obj !== 'object' || obj === null) return ''
	const parts: string[] = []
	if (obj.reason) parts.push(`原因：${obj.reason}`)
	if (obj.instance_status) parts.push(`状态：${approvalStatusMeta(obj.instance_status).label}`)
	if (obj.amount != null) parts.push(`金额：¥${formatMoney(obj.amount)}`)
	return parts.join(' · ')
}
