import type { ApiResponse } from '../types'

const PUBLIC_API_ORIGIN = (
  import.meta.env.VITE_API_BASE_URL || 'https://omnirouters.com'
).replace(/\/$/, '')

const API_BASE_URL = import.meta.env.DEV && !import.meta.env.VITE_API_BASE_URL
  ? window.location.origin
  : PUBLIC_API_ORIGIN

export const OPENAI_API_BASE_URL = `${PUBLIC_API_ORIGIN}/v1`
export const CLAUDE_API_BASE_URL = PUBLIC_API_ORIGIN
export const GEMINI_API_BASE_URL = `${PUBLIC_API_ORIGIN}/v1beta`

const UID_STORAGE_KEY = 'tokenplan.uid'

export class ApiError extends Error {
  status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function getStoredUserId(): string | null {
  return localStorage.getItem(UID_STORAGE_KEY)
}

export function storeUserId(id: number): void {
  localStorage.setItem(UID_STORAGE_KEY, String(id))
}

export function clearStoredUserId(): void {
  localStorage.removeItem(UID_STORAGE_KEY)
}

interface RequestOptions extends RequestInit {
  query?: Record<string, string | number | undefined>
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { query, headers: customHeaders, ...init } = options
  const url = new URL(API_BASE_URL + path)

  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value))
    }
  }

  const uid = getStoredUserId()
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(uid ? { 'New-Api-User': uid } : {}),
      ...customHeaders,
    },
  })

  let payload: unknown = null
  const responseText = await response.text()
  try {
    payload = responseText ? JSON.parse(responseText) : null
  } catch {
    if (!response.ok) {
      throw new ApiError(`服务器拒绝了请求（${response.status}）。`, response.status)
    }
    throw new ApiError('服务暂时没有返回有效数据。', response.status)
  }

  if (!response.ok) {
    const message = (payload as ApiResponse<unknown>)?.message
    throw new ApiError(message || `请求失败（${response.status}）`, response.status)
  }

  if (payload === null) throw new ApiError('服务暂时没有返回有效数据。', response.status)

  return payload as T
}

export function requireSuccess<T>(response: ApiResponse<T>): T {
  const success = response.success === true || response.message === 'success'
  if (!success) {
    throw new ApiError(response.message || '操作未完成，请稍后重试。')
  }
  return response.data as T
}
