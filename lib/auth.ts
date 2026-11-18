const TOKEN_KEY = "ed-elektriks.accessToken"

export type AuthUser = {
  id: string
  email: string
  emailVerified: boolean
  roles: string[]
  staffCode: string
  name: string
  status: string
  role: string
  permissions: string[]
}

export function getToken() {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(TOKEN_KEY)
}
