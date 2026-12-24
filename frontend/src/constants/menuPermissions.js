// 菜单标识，顺序与侧边栏一致
export const MENU_KEYS = [
  'overview',
  'order',
  'material',
  'upload',
  'modeling',
  'account',
  'role',
  'setting',
]

// 后端不可用时的兜底权限，与后端默认值保持一致
export const DEFAULT_ROLE_MENUS = {
  ADMIN: MENU_KEYS,
  USER: ['overview', 'order', 'material', 'upload', 'modeling', 'account', 'setting'],
  GUEST: ['overview', 'setting'],
}

// 兼容历史角色值（如 OPERATOR），未知角色按普通用户处理
export function normalizeRole(role) {
  const value = String(role ?? '').toUpperCase()
  if (value === 'ADMIN') return 'ADMIN'
  if (value === 'GUEST') return 'GUEST'
  return 'USER'
}
