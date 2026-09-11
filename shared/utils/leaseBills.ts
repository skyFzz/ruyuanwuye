// 前端账单预览 —— 镜像后端 lease 账单生成算法（ruyuancloud lease generateBills）。
// 仅用于签约前给业务员/客户看一眼分期计划；后端为最终生成方。
//
// 分期规则（2026-07 CEO 确认）：
//  · 整月部分按「每期付几月(rent_num)」分组，每组一期，最后一组不足 rent_num 仍为整月期。
//  · 租期尾部不足一个月的「零头天数」单独成一期，金额 = 月租/30 × 天数（合同价，不含保洁/物业）。
//    例：租两个月零 8 天、付1 → 三期：月租、月租、月租/30×8。
//  · 保洁费/物业费按整月期各计一次；零头天数期不计。
//  · 一次付清(99)：整月租 + 零头天数 + 保洁 + 物业，合并为一期。
import type { SignLeaseReq, BillRow } from '../types/lease'

// 租期采用「含首含尾」INCLUSIVE 语义：end 是租客占用的最后一天。
// 内部统一转成半开区间 [start, end+1) 计算（与后端一致），保持整月+零头天数的算法不变。
// 例：起租 4 号、租 2 天 → end 填 5 号（含 4、5 两天）；exclusiveEnd=6 号 → 2 天。
function exclusiveEnd(end: string): string {
	return addDays(end, 1)
}

// 将租期拆成「整月数 + 零头天数」（INCLUSIVE end）。逐月推进直到再加一个月会超过 exclusiveEnd。
export function splitTerm(start: string, end: string): { months: number; extraDays: number } {
	if (!start || !end) return { months: 1, extraDays: 0 }
	const ex = exclusiveEnd(end) // 含尾 → 半开右界
	let months = 0
	while (addMonths(start, months + 1) <= ex) months++
	const wholeEnd = addMonths(start, months)
	const extraDays = Math.max(0, dayDiff(wholeEnd, ex))
	// 退化输入（start===end 即租 1 天）兜底为 1 天零头
	if (months === 0 && extraDays === 0) return { months: 0, extraDays: 1 }
	return { months, extraDays }
}

// 租期文案「共 X个月[Y天]」（含首含尾）——用于确认页/合同展示，取代 round(days/30) 的粗略月数。
export function termText(start: string, end: string): string {
	if (!start || !end) return ''
	const { months, extraDays } = splitTerm(start, end)
	if (months > 0 && extraDays > 0) return `共 ${months} 个月 ${extraDays} 天`
	if (months > 0) return `共 ${months} 个月`
	return `共 ${extraDays} 天`
}

// 统一按「本地零点」解析 YYYY-MM-DD，避免 new Date('2026-01-01') 被当成 UTC 零点
// 而在东八区/西五区偏移一天，导致整月推算与天数补足错位。
function parseLocal(date: string): Date {
	const [y, m, d] = date.split('-').map(Number)
	return new Date(y, (m || 1) - 1, d || 1)
}
function dayDiff(from: string, to: string): number {
	return Math.round((parseLocal(to).getTime() - parseLocal(from).getTime()) / 864e5)
}
// 按日历月推进，钳制到目标月最后一天（不做 JS setMonth 的溢出翻转）。
// 例：addMonths('2026-01-31',1) -> '2026-02-28'，而非溢出成 '2026-03-03'。
// 与后端 lease AddDate/monthsBetween 的日历月语义保持一致。
function addMonths(date: string, n: number): string {
	const [y, m, d] = date.split('-').map(Number)
	const startDay = d || 1
	const target = new Date(y, (m || 1) - 1 + n, 1) // 目标月 1 号
	const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
	target.setDate(Math.min(startDay, lastDay))
	return fmt(target)
}
function addDays(date: string, n: number): string {
	const d = parseLocal(date)
	d.setDate(d.getDate() + n)
	return fmt(d)
}
function fmt(d: Date): string {
	const y = d.getFullYear()
	const m = String(d.getMonth() + 1).padStart(2, '0')
	const day = String(d.getDate()).padStart(2, '0')
	return `${y}-${m}-${day}`
}
function round2(n: number): number {
	return Math.round(n * 100) / 100
}

// 预览分期账单（与后端尽量一致，金额以后端为准）
export function previewBills(req: SignLeaseReq): BillRow[] {
	const out: BillRow[] = []
	const rent = Number(req.monthly_rent || 0)
	if (rent <= 0) return out

	const { months, extraDays } = splitTerm(req.start, req.end)
	const rentNum = Number(req.rent_num || 1)
	const deposit = Number(req.deposit || 0)
	const dailyRate = rent / 30
	const partialAmt = extraDays > 0 ? round2(dailyRate * extraDays) : 0

	// 押金账单（期数 0）
	if (deposit > 0) {
		out.push({ period_no: 0, kind: 'deposit', period: '', due_date: req.start, amount: deposit, status: 'scheduled' })
	}

	// 一次付清：整月 + 零头天数，合并一期（含首含尾，展示到 req.end 当天）
	if (rentNum === 99) {
		out.push({
			period_no: 1,
			kind: 'rent',
			period: `${req.start} → ${req.end}`,
			due_date: req.start,
			amount: round2(rent * months + partialAmt),
			status: 'scheduled',
		})
		return out
	}

	// 整月分期：ceil(整月数 / rentNum) 期，每期 = 月租 × 本期月数。
	// 期区间内部按半开 [periodStart, periodEnd) 推进；展示为含尾（→ periodEnd 前一天）。
	const periods = Math.ceil(months / rentNum)
	let cursor = req.start
	let pno = 0
	for (let i = 0; i < periods; i++) {
		const remaining = months - i * rentNum
		const span = Math.min(rentNum, remaining)
		const periodStart = cursor
		const periodEnd = addMonths(periodStart, span) // 半开右界
		pno++
		out.push({
			period_no: pno,
			kind: 'rent',
			period: `${periodStart} → ${addDays(periodEnd, -1)}`, // 含尾展示
			due_date: pno === 1 ? periodStart : addDays(periodStart, -7),
			amount: round2(rent * span),
			status: 'scheduled',
		})
		cursor = periodEnd
	}

	// 零头天数：单独成一期，月租/30 × 天数（合同价）。展示到 req.end 当天（含尾）。
	if (extraDays > 0) {
		pno++
		out.push({
			period_no: pno,
			kind: 'rent',
			period: `${cursor} → ${req.end}（${extraDays}天）`,
			due_date: pno === 1 ? cursor : addDays(cursor, -7),
			amount: partialAmt,
			status: 'scheduled',
		})
	}

	return out
}

export function billsTotal(bills: BillRow[]): number {
	return round2(bills.reduce((s, b) => s + Number(b.amount || 0), 0))
}
