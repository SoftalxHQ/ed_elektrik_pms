import { clearToken, getToken } from "./auth"

const API_TIMEOUT_MS = 8000

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

function isLanHost(hostname: string) {
  if (/^10\.\d+\.\d+\.\d+$/.test(hostname)) return true
  if (/^192\.168\.\d+\.\d+$/.test(hostname)) return true
  const match = hostname.match(/^172\.(\d+)\.\d+\.\d+$/)
  if (!match) return false
  const second = Number(match[1])
  return second >= 16 && second <= 31
}

export function getApiUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api"
  if (typeof window === "undefined") return configured
  const host = window.location.hostname
  if (isLanHost(host)) {
    const port = process.env.NEXT_PUBLIC_API_PORT ?? "3001"
    return `${window.location.protocol}//${host}:${port}/api`
  }
  return configured
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }
  const token = getToken()
  if (token) headers.set("Authorization", `Bearer ${token}`)
  headers.set("Cache-Control", "no-store")

  let response: Response
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      ...options,
      cache: "no-store",
      headers,
      signal: options.signal ?? AbortSignal.timeout(API_TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new ApiError(
        isLanHost(window.location.hostname)
          ? "Could not reach the API. Check that it is running and that you are using this computer's Wi-Fi address, not localhost."
          : "Could not reach the API. Check NEXT_PUBLIC_API_URL and that the API is running.",
        0,
      )
    }
    throw new ApiError("Could not reach the API.", 0)
  }

  if (response.status === 401 && !path.startsWith("/auth/token") && !path.startsWith("/auth/otp") && !path.startsWith("/auth/password")) {
    clearToken()
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.assign("/login")
    }
    throw new ApiError("Please sign in again.", 401)
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null
    const message = Array.isArray(body?.message)
      ? body.message.join(" ")
      : body?.message || response.statusText
    throw new ApiError(message, response.status)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export async function tryGet<T>(path: string, fallback: T): Promise<T> {
  try {
    return await api<T>(path)
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
      return fallback
    }
    throw error
  }
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong."
}
