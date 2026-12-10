import alova from '../request'

export function fetchUsers({ current, size, keyword, filters, sortBy, sortDirection }) {
  const params = { current, size }
  if (keyword) params.keyword = keyword
  if (sortBy) params.sortBy = sortBy
  if (sortDirection) params.sortDirection = sortDirection
  // 表头列筛选：filter.<列名>=关键字，filterOp.<列名>=匹配方式（包含/等于/开头/结尾）
  Object.entries(filters ?? {}).forEach(([column, filter]) => {
    const value = typeof filter === 'string' ? filter : filter?.value
    if (!value) return
    const operator = typeof filter === 'string' ? 'contains' : filter.operator ?? 'contains'
    params[`filter.${column}`] = value
    if (operator !== 'contains') params[`filterOp.${column}`] = operator
  })
  return alova.Get('/api/users', { params })
}

export function updateUserRole(id, role) {
  return alova.Put(`/api/users/${id}/role`, { role })
}
