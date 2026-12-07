import alova from '../request'

export function fetchRoles() {
  return alova.Get('/api/roles')
}

export function createRole({ name, description, menus }) {
  return alova.Post('/api/roles', { name, description, menus })
}

export function updateRoleMenus(code, menus) {
  return alova.Put(`/api/roles/${code}`, { menus })
}

export function deleteRole(code) {
  return alova.Delete(`/api/roles/${code}`)
}
