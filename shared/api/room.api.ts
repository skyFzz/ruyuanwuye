import { http } from './client'
import { EP } from './endpoints'
import { isMock } from './config'
import { mockRooms, mockFavorites } from '../mock/handlers'
import { monthDates, shiftMonth } from '../utils/date'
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
import type { AvailabilityResp, AvailNight } from '../types/booking'

// 无折扣阶梯（真实后端逐晚定价，不含 discount）；日历组件需要该结构。
const NO_DISCOUNT = {
	day: { min_nights: 1, multiplier: 1 },
	week: { min_nights: 7, multiplier: 1 },
	month: { min_nights: 30, multiplier: 1 },
}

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

	// 按月可订日历。mock → 合成结构；真实 → 调 book_ 逐晚可订区间并适配为月结构。
	// 注：可订按 ROOM id 查，而房源列表/详情目前仍是 mock（无 /api/rooms），mock room id
	//   无法喂给真实 /api/book/availability，故可订随 rooms 域（保持与所看房源一致），
	//   待真实房源列表端点就绪后，rooms 与 availability 一起转真实。
	availability: async (id: number, month?: string): Promise<AvailabilityResp> => {
		const m = month || new Date().toISOString().slice(0, 7)
		if (isMock('rooms')) return mockRooms.availability(id, m)
		// 真实：GET /api/book/availability?room=&from=&to=（to 为下月一号，右开区间）
		const days = monthDates(m)
		const from = days[0]
		const to = shiftMonth(m, 1) + '-01'
		const nights = (await http.get<AvailNight[]>(EP.bookAvailability, { room: id, from, to })) || []
		const base = nights.length ? nights[0].price : 0
		return {
			room_id: id,
			title: '',
			base_day_price: base,
			month: m,
			days: nights.map((n) => ({ date: n.date, price: n.price, booked: !n.available })),
			discount: NO_DISCOUNT,
		}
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
