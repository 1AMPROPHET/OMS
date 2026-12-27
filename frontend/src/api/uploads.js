import alova from '../request'

// 分片大小：5MB，前端按此切片逐片上传，后端合并
export const CHUNK_SIZE = 5 * 1024 * 1024

function createUploadId() {
  const random = Math.random().toString(36).slice(2, 12)
  return `${Date.now().toString(36)}${random}`
}

// 上传单个分片
export function uploadChunk({ uploadId, index, total, chunk }) {
  const formData = new FormData()
  formData.append('uploadId', uploadId)
  formData.append('index', String(index))
  formData.append('total', String(total))
  formData.append('file', chunk)
  return alova.Post('/api/uploads/chunks', formData)
}

// 全部分片上传完成后合并为完整文件
export function completeChunkUpload({ uploadId, total, fileName }) {
  return alova.Post('/api/uploads/chunks/complete', { uploadId, total, fileName })
}

// 按顺序逐片上传文件，每片完成后通过 onProgress 回调进度，最后合并返回文件标识
export async function uploadFileInChunks(file, onProgress) {
  const uploadId = createUploadId()
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE))
  for (let index = 0; index < totalChunks; index += 1) {
    const start = index * CHUNK_SIZE
    const chunk = file.slice(start, Math.min(file.size, start + CHUNK_SIZE))
    await uploadChunk({ uploadId, index, total: totalChunks, chunk })
    onProgress?.({
      uploadId,
      uploadedChunks: index + 1,
      totalChunks,
      percent: Math.round(((index + 1) / totalChunks) * 100),
    })
  }
  return completeChunkUpload({ uploadId, total: totalChunks, fileName: file.name })
}
