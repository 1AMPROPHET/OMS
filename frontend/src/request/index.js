import { createAlova } from 'alova'
import adapterFetch from 'alova/fetch'
import ReactHook from 'alova/react'

export const alova = createAlova({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '',
  statesHook: ReactHook,
  timeout: 15000,
  // alova 默认缓存 GET 请求 5 分钟，业务数据需要每次实时获取
  cacheFor: { GET: 0 },
  requestAdapter: adapterFetch(),
  responded: async (response) => {
    const payload = await response.json().catch(() => null)
    if (!response.ok || payload?.code !== 200) {
      const error = new Error(payload?.message || 'REQUEST_FAILED')
      error.status = response.status
      throw error
    }
    return payload.data
  },
})

export default alova
