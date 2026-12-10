import alova from '../request'

export function login(username, password) {
  return alova.Post('/api/auth/login', { username, password })
}

export function register(username, password, confirmPassword) {
  return alova.Post('/api/auth/register', { username, password, confirmPassword })
}
