// 合并后的认证类型：员工（手机+密码）与客户（微信/手机）两套请求 + 统一 Me。

// 员工手机+密码登录
export interface LoginReq {
	phone: string
	password: string
}

// 客户手机+密码登录
export interface PhoneLoginReq {
	phone: string
	password: string
}

// 客户微信一键登录
export interface WechatLoginReq {
	code: string // uni.login 返回的 code，后端换 openid
	invite_uid?: number | string // 分享归因：邀请人
	channel?: string // 渠道
	scene?: string // 场景值
}

export interface LoginResp {
	token: string
	real_name: string // 客户为 nickname（可能为空，前端回落"微信用户"）
	is_employee: boolean
	is_new?: boolean // 微信登录：true=本次静默建号（可引导完善昵称）
}

// 当前用户（/api/me）。后端实际返回：account_id/real_name/is_employee/employee_id/permissions。
// 客户的 real_name 目前可能为空，且 avatar/phone/is_authed 客户端端点待建——均为可选，前端回落，勿假设存在。
export interface Me {
	account_id: number
	real_name: string
	is_employee: boolean
	employee_id?: number
	permissions: string[]
	// 以下客户端后端暂不返回（客户档案端点待建，见 07 规格）——可选，前端回落。
	avatar?: string
	phone?: string
	is_authed?: boolean // 是否已实名（无来源时 undefined→按未实名处理）
}

// 权限码（与后端 seed 对齐）
export const PERM = {
	expenseSubmit: 'expense.submit',
	expenseView: 'expense.view',
	expenseViewAll: 'expense.view_all',
	// 审批动作（会计核验/经理审批/出纳打款）——持此权即为审批链上的一环，
	// 员工端「待我审批」收件箱 + 通过/驳回按此门禁。
	expenseAct: 'expense.act',
	employeeView: 'employee.view',
	employeeTerminate: 'employee.terminate',
	auditView: 'audit.view',
	// 项目 / 房源 / 订单 / 合同
	projectView: 'project.view',
	projectManage: 'project.manage',
	propertyView: 'property.view',
	propertyManage: 'property.manage',
	bookingView: 'booking.view',
	bookingManage: 'booking.manage',
	leaseView: 'lease.view',
	leaseManage: 'lease.manage',
	// 合同重签（0097，与「解约」同一批人：总经理/财务经理）。
	leaseAmend: 'lease.amend',
	// 问题反馈：全员可提交/查看本人；issue.manage（系统管理员/总经理）看全部、回复、关闭。
	issueManage: 'issue.manage',
	// 系统公告：announcement.manage（系统管理员/总经理）发布/编辑/删除全员横幅广播。
	announcementManage: 'announcement.manage',
} as const
