import alova from '../request'

export function fetchUsers({ current, size, keyword, sortBy, sortDirection }) {
  const params = { current, size }
  if (keyword) params.keyword = keyword
  if (sortBy) params.sortBy = sortBy
  if (sortDirection) params.sortDirection = sortDirection
  return alova.Get('/api/users', { params })
}

export function updateUserRole(id, role) {
  return alova.Put(`/api/users/${id}/role`, { role })
}
