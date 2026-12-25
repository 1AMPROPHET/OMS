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
