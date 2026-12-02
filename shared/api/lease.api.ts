import { http } from './client'
import { EP } from './endpoints'
import { BASE_URL } from './config'
import type {
	SignLeaseReq,
	SignLeaseResp,
	ContractRow,
	LeaseDetail,
	SignStatusResp,
	TenantMatch,
	EntityPreview,
	AmendResp,
	LeaseStatus,
	BillKind,
	BillStatus,
} from '../types/lease'

// 客户本人签约确认返回：合同状态 + 生成的账单数
export interface CustomerSignResp {
	contract_no: string
	status: string
	bill_count: number
}

// 续签模板（后端 /renew-template）：源合同的可复用字段，供创建页预填；新租期从空开始（员工自设）。
export interface RenewTemplate {
	source_contract_no: string
	room_id: number
	project_id: number
	room_label: string
	project_name: string
	tenant_customer_id: number
	tenant_name: string
	tenant_phone: string
	monthly_rent: number
	deposit_num: number
	rent_num: number
	cleaning_fee: number
	property_fee: number
	water_rate: number | null
	electric_rate: number | null
	gas_rate: number | null
	supplement: string
	items: { name: string; qty: number; brand: string; unit_price: number; status: string; note: string }[]
	utilities: { item: string; location: string; pay_mode: string; base_reading: number; note: string }[]
}

// 重签模板（GET /api/leases/{id}/amend-template，lease.amend）：续签模板 + 原租期 + 已收款期次。
export interface AmendTemplate extends RenewTemplate {
	contract_no: string
	status: LeaseStatus
	start: string
	end: string // 含当天
	deposit: number
	note: string
	settled_bills: { period_no: number; kind: BillKind; period_start?: string; period_end?: string; amount: number; status: BillStatus }[]
}

export const leaseApi = {
	// 已实名客户搜索（选租客）——只返回完成实名认证者。空 q 返回前 20 条。
	searchTenants: async (q = '') =>
		(await http.get<TenantMatch[]>(EP.leaseTenants, q ? { q } : undefined)) ?? [],
	// 甲方/收款主体预览（后端与起草同一规则算，展示业务线+开票主体，不硬编码）。
	// 需 room+start+end；project 可选（缺省后端按 1）。参数不全或失败时返回 null，页面回落到本地粗判。
	entityPreview: async (room: number, project: number, start: string, end: string): Promise<EntityPreview | null> => {
		if (!room || !start || !end) return null
		try {
			return await http.get<EntityPreview>(EP.leaseEntityPreview, { room, project, start, end })
		} catch {
			return null
		}
	},
	// 起草（创建 pending_sign 草稿，等待客户签约；不生成账单）
	draft: (body: SignLeaseReq) => http.post<SignLeaseResp>(EP.leases, body),
	// 编辑待签约合同（就地改，保持同一合同号）——同 draft 载荷，PUT 到该合同 id。仅 pending_sign 可编辑，
	// 签约后后端返回 409（合同已签约不可改）。
	editDraft: (id: number, body: SignLeaseReq) => http.put<SignLeaseResp>(EP.leaseEdit(id), body as unknown as Record<string, unknown>),
	// 续签模板：取源合同的房源/租客/费率/清单（新租期从空开始，员工可改），供创建页预填。
	renewTemplate: (id: number) => http.get<RenewTemplate>(EP.leaseRenewTemplate(id)),
	// 重签：模板（含原租期 + 已收期次）→ 提交同 draft 载荷；房源/租客不可改（后端强制）。
	amendTemplate: (id: number) => http.get<AmendTemplate>(EP.leaseAmendTemplate(id)),
	amend: (id: number, body: SignLeaseReq) => http.post<AmendResp>(EP.leaseAmend(id), body as unknown as Record<string, unknown>),
	list: async (status?: string) =>
		(await http.get<ContractRow[]>(EP.leases, status ? { status } : undefined)) ?? [],
	detail: (id: number) => http.get<LeaseDetail>(EP.lease(id)),
	// 员工侧跟踪签约状态
	signStatus: (id: number) => http.get<SignStatusResp>(EP.leaseSignStatus(id)),
	// 员工代客拒签/作废（可选）
	decline: (id: number, reason = '') => http.post<{ message: string }>(EP.leaseDecline(id), { reason }),
}

// 客户本人合同（GET /api/my/leases[/{id}]，按会话客户身份鉴权）。
// 列表返回 ContractRow[]，详情返回 LeaseDetail（含待签约合同的分期预览）。
// 签约口令已移除：客户在「我的合同」找到「待签约」合同，本人手写签名后确认签约。
export const myLeaseApi = {
	list: async () => (await http.get<ContractRow[]>(EP.myLeases)) ?? [],
	// 详情：允许 pending_sign（待签约）—— 详情页即签约页
	detail: (id: number) => http.get<LeaseDetail>(EP.myLease(id)),
	// 本人确认签约：走后端已就绪的 /api/leases/{id}/sign（Confirm 校验 signer==绑定租客，
	// 翻 signed + 生成账单）。signature_media_id 一并提交，后端补齐存储/嵌入后即生效。
	sign: (id: number, signatureMediaId: number) =>
		http.post<CustomerSignResp>(EP.leaseSignById(id), { signature_media_id: signatureMediaId }),
	// 拒签/撤销——走 /api/leases/{id}/decline，后端仅限员工（lease.manage，2026-12-02 起）；客户端已不再调用。
	decline: (id: number, reason = '') =>
		http.post<{ message: string }>(EP.leaseDeclineById(id), { reason }),
	// 合同要点 HTML（rich-text 摘要，签约前后都可看；后端按 tenant_customer_id 校验归属）。
	contractHtml: (id: number) => http.get<{ html: string }>(EP.myLeaseContractHtml(id)),
	// 完整合同网页 token（web-view 不带会话 → 先取短期 token，再拼到 contract-page URL）。
	contractPageToken: (id: number) => http.get<{ token: string }>(EP.myLeaseContractPageToken(id)),
	// 完整合同网页绝对地址（带 token），供 <web-view> 打开 / 复制到浏览器。
	contractPageUrl: (id: number, token: string) =>
		BASE_URL + EP.myLeaseContractPage(id) + '?token=' + encodeURIComponent(token),
	// 合同文档（.docx）绝对下载地址（仅已签合同），供 uni.downloadFile。
	contractDocUrl: (id: number) => BASE_URL + EP.myLeaseContractDoc(id),
}
