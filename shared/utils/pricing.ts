// 民宿下单计价 —— 复刻旧 homestay_list.vue confirm()：逐日累加 + 按晚数套折扣乘数。
import type { DayAvailability, DiscountPolicy } from '../types/booking'
import { nightsRange } from './date'

export interface PriceResult {
	nights: number
	subtotal: number // 折前逐日累加
	multiplier: number // 命中的折扣乘数
	total: number // 折后总价（两位小数）
	perNightAvg: number // 折后日均
	bookedHit: boolean // 区间内是否包含已订日期（命中=不可下单）
}

// dayMap: date → DayAvailability（来自 availability 接口的 days）
export function computePrice(
	startDate: string,
	endDate: string, // 退房日（不含）
	dayMap: Record<string, DayAvailability>,
	discount: DiscountPolicy
): PriceResult {
	const nights = nightsRange(startDate, endDate)
	let subtotal = 0
	let bookedHit = false
	for (const d of nights) {
		const info = dayMap[d]
		if (!info) continue
		if (info.booked) bookedHit = true
		subtotal += Number(info.price) || 0
	}
	const n = nights.length
	const multiplier = pickMultiplier(n, discount)
	const total = round2(subtotal * multiplier)
	const perNightAvg = n > 0 ? round2(total / n) : 0
	return { nights: n, subtotal: round2(subtotal), multiplier, total, perNightAvg, bookedHit }
}

// 晚数 → 折扣乘数（月 > 周 > 日，取最高门槛命中）
export function pickMultiplier(nights: number, d: DiscountPolicy): number {
	if (nights >= d.month.min_nights) return d.month.multiplier
	if (nights >= d.week.min_nights) return d.week.multiplier
	return d.day.multiplier
}

export function round2(n: number): number {
	return Math.round((n + Number.EPSILON) * 100) / 100
}
