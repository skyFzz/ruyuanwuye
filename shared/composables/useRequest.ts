import { ref } from 'vue'
import { ApiError } from '../types/api'

// 通用异步包装：loading / error 态 + 错误 toast。
export function useRequest<T>(fn: (...args: any[]) => Promise<T>, opts?: { toastError?: boolean }) {
	const loading = ref(false)
	const error = ref<string>('')
	const data = ref<T | null>(null)

	async function run(...args: any[]): Promise<T | null> {
		loading.value = true
		error.value = ''
		try {
			const res = await fn(...args)
			data.value = res as any
			return res
		} catch (e: any) {
			const msg = e instanceof ApiError ? e.message : e?.message || '请求失败'
			error.value = msg
			if (opts?.toastError !== false) {
				uni.showToast({ title: msg, icon: 'none' })
			}
			return null
		} finally {
			loading.value = false
		}
	}

	return { loading, error, data, run }
}
