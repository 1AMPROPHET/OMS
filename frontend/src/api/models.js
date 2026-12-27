import alova from '../request'

export function fetchModels() {
  return alova.Get('/api/models')
}

export function createModel(payload) {
  return alova.Post('/api/models', payload)
}

export function updateModel(id, payload) {
  return alova.Put(`/api/models/${id}`, payload)
}

// 针对已分片上传并合并完成的文件发起导入（fileId 来自分片合并接口）
export function importModelExcel(code, fileId) {
  return alova.Post(`/api/models/${code}/import`, { fileId })
}
