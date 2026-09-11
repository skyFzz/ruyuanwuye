// 日期工具 —— 民宿可订日历需要纯 JS 日期运算（不依赖第三方库）。

// 'YYYY-MM-DD'
export function ymd(d: Date): string {
	const y = d.getFullYear()
	const m = String(d.getMonth() + 1).padStart(2, '0')
	const day = String(d.getDate()).padStart(2, '0')
	return `${y}-${m}-${day}`
}

// 'YYYY-MM'
export function ym(d: Date): string {
	const y = d.getFullYear()
	const m = String(d.getMonth() + 1).padStart(2, '0')
	return `${y}-${m}`
}

export function parseYmd(s: string): Date {
	const [y, m, d] = s.split('-').map(Number)
	return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(s: string, n: number): string {
	const d = parseYmd(s)
	d.setDate(d.getDate() + n)
	return ymd(d)
}

// 两个 'YYYY-MM-DD' 之间的天数（end - start）
export function daysBetween(start: string, end: string): number {
	const a = parseYmd(start).getTime()
	const b = parseYmd(end).getTime()
	return Math.round((b - a) / 86400000)
}

// 生成 [start, end) 之间的日期数组（含 start，不含 end）—— 入住到退房，按晚算
export function nightsRange(start: string, end: string): string[] {
	const out: string[] = []
	let cur = start
	while (daysBetween(cur, end) > 0) {
		out.push(cur)
		cur = addDays(cur, 1)
	}
	return out
}

// 该月所有日期 'YYYY-MM-DD'（用于日历渲染）
export function monthDates(month: string): string[] {
	const [y, m] = month.split('-').map(Number)
	const out: string[] = []
	const d = new Date(y, m - 1, 1)
	while (d.getMonth() === m - 1) {
		out.push(ymd(d))
		d.setDate(d.getDate() + 1)
	}
	return out
}

// 月份第一天是星期几（0=周日）—— 日历首行留白
export function firstWeekday(month: string): number {
	const [y, m] = month.split('-').map(Number)
	return new Date(y, m - 1, 1).getDay()
}

// 下/上一月 'YYYY-MM'
export function shiftMonth(month: string, delta: number): string {
	const [y, m] = month.split('-').map(Number)
	const d = new Date(y, m - 1 + delta, 1)
	return ym(d)
}
