import { http } from './client'
import { EP } from './endpoints'
import type {
	Property,
	AvailDay,
	ProjectLookup,
	RoomType,
	RoomTypeInput,
	RoomDetail,
	ReassignReq,
	CreateRoomReq,
	PropertyInput,
	UpdateRoomReq,
	RoomStatus,
	AreaNode,
	DepsResp,
} from '../types/property'

export const propertyApi = {
	// 参考数据：全部在营项目（轻量下拉，无 business_model —— 需 model 用 projectApi.list）
	projects: async () => (await http.get<ProjectLookup[]>(EP.refProjects)) ?? [],

	// 全部房源（含 entity_id/project_id，跨公司）；可按项目过滤
	list: async (projectId?: number) =>
		(await http.get<Property[]>(EP.properties, projectId ? { project: projectId } : undefined)) ?? [],

	// 单个物业详情（含 rooms + 行政区划 + 运营/对客形态，用于编辑表单回填）
	detail: (id: number) => http.get<Property>(EP.property(id)),

	// 行政区划级联：GET /api/ref/areas?level=&parent=。顶层用 level=2（省/直辖市），
	// 之后按 parent 取子级（区县 level4 / 街道镇 level5）。
	areas: async (params: { level?: number; parent?: number }) =>
		(await http.get<AreaNode[]>(EP.areas, params as any)) ?? [],

	availability: async (room: number, from: string, to: string) =>
		(await http.get<AvailDay[]>(EP.availability, { room, from, to })) ?? [],

	// 房型（客户端房源详情的承载体）
	roomTypes: async (propertyId: number) =>
		(await http.get<RoomType[]>(EP.roomTypes(propertyId))) ?? [],
	createRoomType: (propertyId: number, body: RoomTypeInput) =>
		http.post<{ id: number }>(EP.roomTypesCreate, { ...body, property_id: propertyId }),
	updateRoomType: (id: number, body: RoomTypeInput) =>
		http.patch<{ message: string }>(EP.roomType(id), body as any),

	// 物业（楼房）：新建 / 编辑 / 归档（软删）/ 依赖预检 / 永久删除
	createProperty: (body: PropertyInput) => http.post<{ id: number }>(EP.properties, body as any),
	updateProperty: (id: number, body: PropertyInput) => http.patch<{ message: string }>(EP.property(id), body as any),
	archiveProperty: (id: number) => http.del<{ message: string }>(EP.property(id)),
	propertyDeps: (id: number) => http.get<DepsResp>(EP.propertyDeps(id)),
	hardDeleteProperty: (id: number) => http.del<{ message: string }>(EP.propertyHardDelete(id)),

	// 房间
	roomDetail: (id: number) => http.get<RoomDetail>(EP.room(id)),
	createRoom: (body: CreateRoomReq) => http.post<{ id: number }>(EP.rooms, body),
	updateRoom: (id: number, body: UpdateRoomReq) => http.patch<{ message: string }>(EP.room(id), body as any),
	archiveRoom: (id: number) => http.del<{ message: string }>(EP.room(id)),
	roomDeps: (id: number) => http.get<DepsResp>(EP.roomDeps(id)),
	hardDeleteRoom: (id: number) => http.del<{ message: string }>(EP.roomHardDelete(id)),
	setStatus: (roomId: number, status: RoomStatus, note = '') =>
		http.post<{ message: string }>(EP.roomStatus(roomId), { status, note }),
	reassignRooms: (body: ReassignReq) => http.post<{ message: string }>(EP.roomsReassign, body as any),
}
