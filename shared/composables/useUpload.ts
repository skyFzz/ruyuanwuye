import { MEDIA_UPLOAD_URL, MY_MEDIA_UPLOAD_URL } from '../api/config'
import { getToken, getActiveRole } from '../api/session'
import type { Envelope } from '../types/api'
import type { MediaResp } from '../types/media'

// 选图（拍照/相册）→ 压缩 → 上传后端（本地存储，无 OSS）→ 返回 media。
// 端点按当前活跃身份自动选择：员工→/api/media（需 expense.submit）；客户→/api/my/media
// （任意登录账号，用于实名/入住人证件照）。opts.scope 可显式指定（少数跨身份场景）。
export function useUpload(opts?: { scope?: 'employee' | 'customer' }) {
	const scope = opts?.scope ?? (getActiveRole() === 'employee' ? 'employee' : 'customer')
	const uploadUrl = scope === 'employee' ? MEDIA_UPLOAD_URL : MY_MEDIA_UPLOAD_URL

	async function chooseAndUpload(count = 1): Promise<MediaResp[]> {
		const choose = await uni.chooseImage({
			count,
			sizeType: ['compressed'],
			sourceType: ['album', 'camera'],
		})
		const paths = (choose.tempFilePaths as string[]) || []
		const results: MediaResp[] = []
		for (const p of paths) {
			const compressed = await compress(p)
			const media = await uploadOne(compressed)
			results.push(media)
		}
		return results
	}

	async function compress(filePath: string): Promise<string> {
		// H5 / 小程序部分平台不支持 compressImage，失败则原图上传
		try {
			const res = await uni.compressImage({ src: filePath, quality: 80 })
			return res.tempFilePath
		} catch (e) {
			return filePath
		}
	}

	function uploadOne(filePath: string): Promise<MediaResp> {
		return new Promise<MediaResp>((resolve, reject) => {
			uni.uploadFile({
				url: uploadUrl,
				filePath,
				name: 'file', // 后端 multipart 字段名
				header: { Authorization: `Bearer ${getToken()}` },
				success: (res) => {
					try {
						const body = JSON.parse(res.data) as Envelope<MediaResp>
						if ((body as any).code === 0) resolve((body as any).data as MediaResp)
						else reject(new Error((body as any).message || '上传失败'))
					} catch (e) {
						reject(new Error('上传响应解析失败'))
					}
				},
				fail: () => reject(new Error('上传失败，请重试')),
			})
		})
	}

	return { chooseAndUpload }
}
