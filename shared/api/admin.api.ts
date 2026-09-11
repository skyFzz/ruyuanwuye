import { http } from './client'
import { EP } from './endpoints'

export interface EmployeeRow {
	id: number
	employee_no: string | null
	real_name: string
	employment_status: 'active' | 'on_leave' | 'terminated'
	department_id: number | null
	department_name: string | null
}

export interface AuditRow {
	id: number
	actor: string | null // 操作人姓名（后端返回姓名，非 id）
	action: string
	ref_type: string
	ref_id: number | null
	before: unknown
	after: unknown
	at: string
}

export const adminApi = {
	employees: async () => (await http.get<EmployeeRow[]>(EP.employees)) ?? [],
	terminate: (id: number, reason: string) =>
		http.post<{ message: string }>(EP.terminate(id), { reason }),
	audit: async () => (await http.get<AuditRow[]>(EP.audit)) ?? [],
}

