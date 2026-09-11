import { LISTING_MEDIA_UPLOAD_URL } from '../api/config'
import { getToken } from '../api/session'
import type { Envelope } from '../types/api'

// 房源相册上传：选图（拍照/相册）→ 压缩 → 直传 /api/listing-media/upload?<owner>（既存图又关联到
// 房型/房间相册，一步完成）。owner 形如 'room_type=<id>' 或 'room=<id>'。仅员工（property.manage）。
// 与 useUpload 的区别：那条走通用 /api/media 只拿 media_id；这条直接落入房源相册。
export function useListingUpload() {
	// 选图并逐张上传到指定相册；返回成功上传的张数（失败抛错，附已成功数）。
	async function chooseAndUpload(owner: string, count = 9): Promise<number> {
		const choose = await uni.chooseImage({ count, sizeType: ['compressed'], sourceType: ['album', 'camera'] })
		const paths = (choose.tempFilePaths as string[]) || []
		return uploadPaths(paths, owner)
	}

	// 上传一组本地临时路径（如已在别处 chooseImage）。返回成功张数。
	async function uploadPaths(paths: string[], owner: string): Promise<number> {
		let ok = 0
		for (const p of paths) {
			const compressed = await compress(p)
			await uploadOne(compressed, owner)
			ok++
		}
		return ok
	}

	async function compress(filePath: string): Promise<string> {
		try {
			const res = await uni.compressImage({ src: filePath, quality: 80 })
			return res.tempFilePath
		} catch (e) {
			return filePath
		}
	}

	function uploadOne(filePath: string, owner: string): Promise<void> {
		return new Promise<void>((resolve, reject) => {
			uni.uploadFile({
				url: LISTING_MEDIA_UPLOAD_URL + '?' + owner,
				filePath,
				name: 'file',
				header: { Authorization: `Bearer ${getToken()}` },
				success: (res) => {
					try {
						const body = JSON.parse(res.data) as Envelope<unknown>
						if ((body as any).code === 0) resolve()
						else reject(new Error((body as any).message || '上传失败'))
					} catch (e) {
						reject(new Error('上传响应解析失败'))
					}
				},
				fail: () => reject(new Error('上传失败，请重试')),
			})
		})
	}

	return { chooseAndUpload, uploadPaths }
}
