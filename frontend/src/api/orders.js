import alova from '../request'

export function fetchOrders({
  current,
  size,
  keyword,
  filters,
  sortBy,
  sortDirection,
  pagination = true,
}) {
  const params = { current, size }
  if (pagination === false) params.pagination = false
  if (keyword) params.keyword = keyword
  if (sortBy) params.sortBy = sortBy
  if (sortDirection) params.sortDirection = sortDirection
  // 表头列筛选：filterIn.<列名>=按值多选、filter.<列名>=关键字、filterOp.<列名>=匹配方式、filterType.<列名>=字段类型
  Object.entries(filters ?? {}).forEach(([column, filter]) => {
    if (typeof filter === 'object' && filter?.mode === 'values') {
      if (!filter.values?.length) return
      // alova 不会对 params 做编码，方括号会被 Tomcat 判为非法字符，这里预编码
      params[`filterIn.${column}`] = encodeURIComponent(JSON.stringify(filter.values))
      return
    }
    // 条件筛选：同一列最多两个条件，第二个条件用 *2 后缀，filterLogic 指定 并且/或者
    const conditions = typeof filter === 'object' ? filter.conditions ?? [] : []
    if (conditions.length > 0) {
      conditions.forEach((condition, index) => {
        const suffix = index === 0 ? '' : '2'
        params[`filter${suffix}.${column}`] = condition.value
        if (condition.operator && condition.operator !== 'contains') {
          params[`filterOp${suffix}.${column}`] = condition.operator
        }
        if (condition.type === 'number') {
          params[`filterType${suffix}.${column}`] = 'number'
        }
      })
      if (conditions.length > 1 && filter.logic === 'or') {
        params[`filterLogic.${column}`] = 'or'
      }
      return
    }
    const value = typeof filter === 'string' ? filter : filter?.value
    if (!value) return
    const operator = typeof filter === 'string' ? 'contains' : filter.operator ?? 'contains'
    params[`filter.${column}`] = value
    if (operator !== 'contains') params[`filterOp.${column}`] = operator
    if (typeof filter === 'object' && filter?.type === 'number') {
      params[`filterType.${column}`] = 'number'
    }
  })
  return alova.Get('/api/orders', { params })
}

// 按值筛选的候选值：指定列去重后的值与出现次数
export function fetchOrderColumnValues(column, keyword) {
  const params = { column }
  if (keyword) params.keyword = keyword
  return alova.Get('/api/orders/column-values', { params })
}

// 过去 12 个月按月统计的订单数量
export function fetchOrderMonthlyStats() {
  return alova.Get('/api/orders/monthly-stats')
}

// 指定月份按天统计的订单数量，按 LY / GS / KS / LS 拆分
export function fetchOrderDailyStats(month) {
  return alova.Get('/api/orders/daily-stats', { params: { month } })
}

// 自定义时间范围统计：跨度 ≤ 30 天返回按天数据，超过 30 天返回按月数据
export function fetchOrderRangeStats(start, end) {
  return alova.Get('/api/orders/range-stats', { params: { start, end } })
}

export function createOrder(payload) {
  return alova.Post('/api/orders', payload)
}

export function updateOrder(id, payload) {
  return alova.Put(`/api/orders/${id}`, payload)
}

export function deleteOrder(id) {
  return alova.Delete(`/api/orders/${id}`)
}
