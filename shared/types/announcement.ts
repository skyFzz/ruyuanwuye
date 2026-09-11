// 系统公告（横幅广播）领域类型 —— 与后端 announce_ schema 对齐（migration 0076）。
// 系统管理员（announcement.manage = sys_admin/ceo）发布全员横幅；员工端 + 客户端展示生效公告。

export type AnnounceLevel = 'info' | 'warning' | 'critical' // 蓝/黄/红
export type AnnounceAudience = 'staff' | 'customer' | 'all' // 后台员工 / 客户端 / 全部

export interface Announcement {
	id: number
	title: string
	body: string
	level: AnnounceLevel
	audience: AnnounceAudience
	is_active: boolean
	starts_at: string // "" = 立即生效
	ends_at: string // "" = 长期有效
	created_by: string // 冗余发布人名（后端 created_by_name）
	created_at: string
	updated_at: string
}

// 新建/更新载荷（starts_at/ends_at 传 "" 表示无；后端 NULLIF 处理）。
export interface AnnouncementInput {
	title: string
	body: string
	level: AnnounceLevel
	audience: AnnounceAudience
	is_active: boolean
	starts_at: string
	ends_at: string
}

export const ANNOUNCE_LEVELS: { value: AnnounceLevel; label: string }[] = [
	{ value: 'info', label: '普通通知' },
	{ value: 'warning', label: '重要提醒' },
	{ value: 'critical', label: '紧急/停机' },
]

export const ANNOUNCE_AUDIENCES: { value: AnnounceAudience; label: string }[] = [
	{ value: 'staff', label: '仅员工' },
	{ value: 'customer', label: '仅客户' },
	{ value: 'all', label: '全部' },
]

export function announceLevelLabel(l: string): string {
	return ANNOUNCE_LEVELS.find((x) => x.value === l)?.label ?? '普通通知'
}
export function announceAudienceLabel(a: string): string {
	return ANNOUNCE_AUDIENCES.find((x) => x.value === a)?.label ?? '仅员工'
}
