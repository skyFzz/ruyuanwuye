import { http } from './client'
import { EP } from './endpoints'
import type { Announcement, AnnouncementInput } from '../types/announcement'

interface ActiveResp {
	announcements: Announcement[]
}

export const announceApi = {
	// 员工端生效横幅（受众 staff|all；需登录员工会话）。
	active: async (): Promise<Announcement[]> =>
		(await http.get<ActiveResp>(EP.announcementsActive))?.announcements ?? [],
	// 客户端生效横幅（受众 customer|all；PUBLIC 无鉴权 → auth=false）。
	publicActive: async (): Promise<Announcement[]> =>
		(await http.get<ActiveResp>(EP.publicAnnouncements, undefined, false))?.announcements ?? [],
	// —— 系统管理员 CRUD（announcement.manage）——
	list: async (): Promise<Announcement[]> =>
		(await http.get<ActiveResp>(EP.announcements))?.announcements ?? [],
	create: (body: AnnouncementInput) => http.post<{ id: number; message: string }>(EP.announcements, body as any),
	update: (id: number, body: AnnouncementInput) => http.patch<{ message: string }>(EP.announcement(id), body as any),
	remove: (id: number) => http.del<{ message: string }>(EP.announcement(id)),
}
