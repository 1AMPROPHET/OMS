import alova from '../request'

export function login(username, password) {
  return alova.Post('/api/auth/login', { username, password })
}
