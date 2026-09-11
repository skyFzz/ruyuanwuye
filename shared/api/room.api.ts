import { http } from './client'
import { EP } from './endpoints'
import { isMock } from './config'
import { mockRooms, mockFavorites } from '../mock/handlers'
import { bookingApi } from './booking.api'
import type {
	AreaNode,
	Banner,
	HomeCategory,
	MetroLine,
	RoomDetail,
	RoomListItem,
	RoomListResp,
	RoomQuery,
} from '../types/room'
import type { AvailabilityResp } from '../types/booking'

export const roomApi = {
	banner: () => (isMock('rooms') ? mockRooms.banner() : http.get<Banner[]>(EP.homeBanner)),
	categories: () =>
		isMock('rooms') ? mockRooms.categories() : http.get<HomeCategory[]>(EP.homeCategories),
	areas: () => (isMock('rooms') ? mockRooms.areas() : http.get<AreaNode[]>(EP.areas)),
	metros: () => (isMock('rooms') ? mockRooms.metros() : http.get<MetroLine[]>(EP.metros)),

	list: (q: RoomQuery = {}) =>
		isMock('rooms') ? mockRooms.list(q) : http.get<RoomListResp>(EP.rooms, q as any),

	detail: (id: number) =>
		isMock('rooms') ? mockRooms.detail(id) : http.get<RoomDetail>(EP.room(id)),

	// 按月可订日历（legacy pages/room/* 用）。**仍按 rooms 域判定**，不是笔误：这条链上的
	// room id 来自 mockRooms.list（无 /api/rooms 真实列表端点），拿 mock id 去打真实
	// /api/book/availability 只会得到空日历。真实业务线页面（pages/{minsu,hotel}/detail）
	// 走的是 /api/browse/* 的真实 room_id/room_type_id + bookingApi.monthAvailability。
	availability: async (id: number, month?: string): Promise<AvailabilityResp> => {
		const m = month || new Date().toISOString().slice(0, 7)
		if (isMock('rooms')) return mockRooms.availability(id, m)
		return bookingApi.monthAvailability(id, m)
	},
}

// 房源相册（新照片）一条记录。owner 形如 'room=<id>' / 'room_type=<id>'。
export interface ListingMediaItem {
	id: number
	media_id: number
	url: string // /media/<key>；展示用 mediaUrl() 拼绝对地址
	mime: string
	kind: string // photo | video
	sort: number
	is_cover: boolean
}

// 房源相册管理（员工 property.manage）：列表/设封面/删除；上传走 useListingUpload（multipart）。
export const listingMediaApi = {
	// owner = 'room=<id>' 或 'room_type=<id>'
	list: (owner: string) => {
		const [k, v] = owner.split('=')
		return http.get<ListingMediaItem[]>(EP.listingMedia, { [k]: v })
	},
	setCover: (id: number) => http.post<{ message: string }>(EP.listingMediaCover(id)),
	remove: (id: number) => http.del<{ message: string }>(EP.listingMediaItem(id)),
}

export const favoriteApi = {
	list: () =>
		isMock('favorites') ? mockFavorites.list() : http.get<RoomListItem[]>(EP.favorites),
	add: (roomId: number) =>
		isMock('favorites')
			? mockFavorites.add(roomId)
			: http.post<{ favorited: boolean }>(EP.favorites, { room_id: roomId }),
	remove: (roomId: number) =>
		isMock('favorites')
			? mockFavorites.remove(roomId)
			: http.del<{ favorited: boolean }>(EP.favorite(roomId)),
}
