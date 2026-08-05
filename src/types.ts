export interface ApiResponse<T> {
  success?: boolean
  message?: string
  data?: T
  url?: string
}

export interface SystemStatus {
  email_verification?: boolean
  turnstile_check?: boolean
  turnstile_site_key?: string
  register_enabled?: boolean
  password_login_enabled?: boolean
  password_register_enabled?: boolean
  passkey_login?: boolean
  passkey_display_name?: string
  passkey_rp_id?: string
  quota_per_unit?: number
  quota_display_type?: string
}

export interface User {
  id: number
  username: string
  display_name?: string
  group: string
  quota: number
  used_quota: number
  request_count: number
}

export interface LoginData {
  id?: number
  username?: string
  group?: string
  require_2fa?: boolean
}

export interface PaymentMethod {
  name: string
  type: string
  min_topup?: number | string
}

export interface TopupInfo {
  enable_online_topup: boolean
  enable_stripe_topup: boolean
  pay_methods: PaymentMethod[]
  min_topup: number
  stripe_min_topup: number
  amount_options?: number[]
}

export interface TopupRecord {
  id: number
  amount: number
  money: number
  trade_no: string
  payment_method: string
  create_time: number
  complete_time?: number
  status: 'pending' | 'success' | 'failed' | 'expired'
}

export interface UsageLog {
  id: number
  created_at: number
  type: number
  content?: string
  token_name: string
  token_id?: number
  model_name: string
  quota: number
  prompt_tokens: number
  completion_tokens: number
  use_time: number
  is_stream: boolean
  group: string
  request_id?: string
  other?: string
}

export interface PageData<T> {
  items: T[]
  total: number
  page?: number
  page_size?: number
}

export interface ApiKey {
  id: number
  name: string
  key: string
  status: number
  group: string
  created_time: number
  accessed_time: number
  unlimited_quota: boolean
  expired_time: number
  remain_quota: number
  used_quota?: number
  model_limits_enabled: boolean
  model_limits: string
  allow_ips?: string | null
  auto_groups?: string[] | null
  cross_group_retry?: boolean
}

export interface ApiKeyCreateInput {
  group: 'TokenPlan' | 'TokenPlan-Official' | 'auto'
  name: string
  expired_time: number
  remain_quota: number
  unlimited_quota: boolean
  model_limits_enabled: boolean
  model_limits: string
  allow_ips: string
  auto_groups?: Array<'TokenPlan' | 'TokenPlan-Official'>
  cross_group_retry?: boolean
}

export interface PricingModel {
  id: number
  model_name: string
  quota_type: number
  model_ratio: number
  completion_ratio: number
  cache_ratio?: number
  create_cache_ratio?: number
  image_ratio?: number
  audio_ratio?: number
  audio_completion_ratio?: number
  model_price?: number
  enable_groups: string[]
  group_ratio?: Record<string, number>
  billing_mode?: string
  billing_expr?: string
}

export interface PricingData {
  success: boolean
  data: PricingModel[]
  group_ratio: Record<string, number>
}

export type AuthMode = 'register' | 'login' | 'two-factor'
export type WorkspaceMode = 'auto' | 'topup' | 'keys'
