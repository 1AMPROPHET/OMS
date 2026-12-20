import alova from '../request'

export function fetchRoles() {
  return alova.Get('/api/roles')
}

export function createRole({ name, description, menus }) {
  return alova.Post('/api/roles', { name, description, menus })
}

export function updateRoleMenus(id, menus) {
  return alova.Put(`/api/roles/${id}`, { menus })
}

export function deleteRole(id) {
  return alova.Delete(`/api/roles/${id}`)
}
