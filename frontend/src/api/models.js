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

// 上传 Excel 表格批量更新指定建模的数据（后端按建模编码解析并写入）
export function importModelExcel(code, file) {
  const formData = new FormData()
  formData.append('file', file)
  return alova.Post(`/api/models/${code}/import`, formData)
}
