import { http } from './client'
import { EP } from './endpoints'
import type { UsageMode } from '../types/property'
import type {
	BusinessModel,
	ProjectRow,
	EntityLookup,
	GroupLookup,
	ProjectInput,
	ProjectDeps,
} from '../types/project'

interface ProjectDetail {
	project: ProjectRow
	properties: unknown[]
	allowed_usage: UsageMode[]
}

export const projectApi = {
	businessModels: async () => (await http.get<BusinessModel[]>(EP.refBusinessModels)) ?? [],
	entities: async () => (await http.get<EntityLookup[]>(EP.refEntities)) ?? [],
	groups: async () => (await http.get<GroupLookup[]>(EP.refProjectGroups)) ?? [],

	// 全部项目（含 business_model + 汇总计数）；可按 business_model 过滤
	list: async (businessModel?: string) =>
		(await http.get<ProjectRow[]>(EP.projects, businessModel ? { business_model: businessModel } : undefined)) ?? [],

	detail: (id: number) => http.get<ProjectDetail>(EP.project(id)),

	create: (body: ProjectInput) => http.post<{ id: number; message: string }>(EP.projects, body as any),
	update: (id: number, body: ProjectInput) => http.patch<{ message: string }>(EP.project(id), body as any),
	// 删除前依赖预检 → 无依赖才可永久删除；有依赖后端 409（应改为「终止」）。
	deps: (id: number) => http.get<ProjectDeps>(EP.projectDeps(id)),
	hardDelete: (id: number) => http.del<{ message: string }>(EP.projectHardDelete(id)),
}
