import {
  ApiError,
  clearStoredUserId,
  request,
  requireSuccess,
  storeUserId,
} from './client'
import type {
  ApiKey,
  ApiKeyCreateInput,
  ApiResponse,
  LoginData,
  PageData,
  PricingData,
  SystemStatus,
  TopupInfo,
  TopupRecord,
  UsageLog,
  User,
} from '../types'
import { CHANNEL_GROUPS } from '../lib/channels'
import type { TokenPlanKeyGroup } from '../lib/channels'

export async function getStatus(): Promise<SystemStatus> {
  const response = await request<ApiResponse<SystemStatus>>('/api/status')
  return requireSuccess(response)
}

export function getPricing(): Promise<PricingData | null> {
  return request<PricingData>('/api/pricing').catch((error) => {
    // Production currently requires authentication for pricing; defer it until login.
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      return null
    }
    throw error
  })
}

export async function registerUser(input: {
  username: string
  password: string
  email?: string
  verification_code?: string
  turnstile?: string
}): Promise<void> {
  const response = await request<ApiResponse<never>>('/api/user/register', {
    method: 'POST',
    query: { turnstile: input.turnstile },
    body: JSON.stringify(input),
  })
  requireSuccess(response)
}

export async function sendEmailCode(
  email: string,
  turnstile?: string,
): Promise<void> {
  const response = await request<ApiResponse<never>>('/api/verification', {
    query: { email, turnstile },
  })
  requireSuccess(response)
}

export async function loginUser(input: {
  username: string
  password: string
  turnstile?: string
}): Promise<LoginData> {
  const response = await request<ApiResponse<LoginData>>('/api/user/login', {
    method: 'POST',
    query: { turnstile: input.turnstile },
    body: JSON.stringify({
      username: input.username,
      password: input.password,
    }),
  })
  const data = requireSuccess(response)
  if (data.id) storeUserId(data.id)
  return data
}

export async function beginPasskeyLogin(): Promise<unknown> {
  const response = await request<ApiResponse<unknown>>(
    '/api/user/passkey/login/begin',
    { method: 'POST' },
  )
  return requireSuccess(response)
}

export async function finishPasskeyLogin(
  payload: Record<string, unknown>,
): Promise<User> {
  const response = await request<ApiResponse<User>>(
    '/api/user/passkey/login/finish',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
  const user = requireSuccess(response)
  storeUserId(user.id)
  return user
}

export async function verifyTwoFactor(code: string): Promise<User> {
  const response = await request<ApiResponse<User>>('/api/user/login/2fa', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
  const user = requireSuccess(response)
  storeUserId(user.id)
  return user
}

export async function logoutUser(): Promise<void> {
  try {
    const response = await request<ApiResponse<never>>('/api/user/logout')
    requireSuccess(response)
  } finally {
    clearStoredUserId()
  }
}

export async function getSelf(): Promise<User> {
  const response = await request<ApiResponse<User>>('/api/user/self')
  return requireSuccess(response)
}

export async function getTopupInfo(): Promise<TopupInfo> {
  const response = await request<ApiResponse<TopupInfo>>(
    '/api/user/topup/info',
  )
  return requireSuccess(response)
}

export async function getTopupHistory(): Promise<PageData<TopupRecord>> {
  const response = await request<ApiResponse<PageData<TopupRecord>>>(
    '/api/user/topup/self',
    { query: { p: 1, page_size: 10 } },
  )
  return requireSuccess(response)
}

export async function getUsageLogs(): Promise<PageData<UsageLog>> {
  const endTimestamp = Math.floor(Date.now() / 1000)
  const startTimestamp = endTimestamp - 90 * 24 * 60 * 60
  const results = await Promise.allSettled(
    CHANNEL_GROUPS.flatMap((group) => [2, 5].map(async (type) => {
      const response = await request<ApiResponse<PageData<UsageLog>>>(
        '/api/log/self',
        {
          query: {
            p: 1,
            page_size: 100,
            type,
            group,
            start_timestamp: startTimestamp,
            end_timestamp: endTimestamp,
          },
        },
      )
      return requireSuccess(response)
    })),
  )
  const pages = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  )
  if (!pages.length) {
    const rejected = results.find((result) => result.status === 'rejected')
    throw rejected && rejected.status === 'rejected'
      ? rejected.reason
      : new Error('使用日志获取失败。')
  }
  const items = pages
    .flatMap((page) => page.items || [])
    .sort((a, b) => b.created_at - a.created_at)
    .slice(0, 400)
  return { items, total: pages.reduce((sum, page) => sum + page.total, 0) }
}

export async function createEpayPayment(
  amount: number,
  paymentMethod: string,
): Promise<{ url: string; params: Record<string, unknown> }> {
  const response = await request<
    ApiResponse<Record<string, unknown>> & { url?: string }
  >('/api/user/pay', {
    method: 'POST',
    body: JSON.stringify({ amount, payment_method: paymentMethod }),
  })
  const params = requireSuccess(response)
  if (!response.url) throw new Error('支付渠道没有返回收银台地址。')
  return { url: response.url, params }
}

export async function createStripePayment(
  amount: number,
): Promise<string> {
  const returnBase = `${location.origin}${location.pathname}`
  const response = await request<ApiResponse<{ pay_link: string }>>(
    '/api/user/stripe/pay',
    {
      method: 'POST',
      body: JSON.stringify({
        amount,
        payment_method: 'stripe',
        success_url: `${returnBase}?payment=success`,
        cancel_url: `${returnBase}?payment=cancelled`,
      }),
    },
  )
  return requireSuccess(response).pay_link
}

export async function getApiKeys(): Promise<PageData<ApiKey>> {
  const response = await request<ApiResponse<PageData<ApiKey>>>(
    '/api/token/',
    { query: { p: 1, size: 20 } },
  )
  return requireSuccess(response)
}

export async function createApiKey(input: ApiKeyCreateInput): Promise<void> {
  const response = await request<ApiResponse<never>>('/api/token/', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  requireSuccess(response)
}

export async function deleteApiKey(id: number): Promise<void> {
  const response = await request<ApiResponse<never>>(`/api/token/${id}`, {
    method: 'DELETE',
  })
  requireSuccess(response)
}

export async function getUserModels(group: TokenPlanKeyGroup): Promise<string[]> {
  const response = await request<ApiResponse<string[]>>('/api/user/models', {
    query: { group },
  })
  return requireSuccess(response)
}

export async function revealApiKey(id: number): Promise<string> {
  const response = await request<ApiResponse<{ key: string }>>(
    `/api/token/${id}/key`,
    { method: 'POST' },
  )
  return requireSuccess(response).key
}
