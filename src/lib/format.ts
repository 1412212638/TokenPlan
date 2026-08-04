import type { PricingData, PricingModel } from '../types'
import { getChannelRatio } from './channels'
import type { ChannelGroup } from './channels'

export function formatUsd(value: number, digits = 2): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: Math.max(digits, 6),
  }).format(value)
}

export function quotaToUsd(quota: number, quotaPerUnit: number): number {
  if (!Number.isFinite(quotaPerUnit) || quotaPerUnit <= 0) return 0
  return quota / quotaPerUnit
}

export function getTokenPlanRatio(pricing?: PricingData | null): number {
  return getChannelRatio(pricing, 'TokenPlan')
}

export function formatDiscount(ratio: number): string {
  const discount = Number.isFinite(ratio) ? ratio * 10 : 10
  return `${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 }).format(discount)} 折`
}

export function modelPrice(
  model: PricingModel,
  ratio: number,
): ModelPriceBreakdown {
  if (model.billing_mode === 'tiered_expr' && model.billing_expr) {
    return { dynamic: true }
  }
  if (model.quota_type === 1) {
    return { request: (model.model_price || 0) * ratio, dynamic: false }
  }
  const input = model.model_ratio * 2 * ratio
  return {
    input,
    output: input * model.completion_ratio,
    cacheRead: multiplyPrice(input, model.cache_ratio),
    cacheCreate: multiplyPrice(input, model.create_cache_ratio),
    imageInput: multiplyPrice(input, model.image_ratio),
    audioInput: multiplyPrice(input, model.audio_ratio),
    audioOutput: model.audio_ratio === undefined
      ? undefined
      : multiplyPrice(input * model.audio_ratio, model.audio_completion_ratio),
    dynamic: false,
  }
}

export interface ModelPriceBreakdown {
  input?: number
  output?: number
  cacheRead?: number
  cacheCreate?: number
  cacheCreate1h?: number
  imageInput?: number
  imageOutput?: number
  audioInput?: number
  audioOutput?: number
  request?: number
  dynamic: boolean
}

export interface DynamicPriceTier {
  label: string
  input?: number
  output?: number
  cacheRead?: number
  cacheCreate?: number
  cacheCreate1h?: number
  imageInput?: number
  imageOutput?: number
  audioInput?: number
  audioOutput?: number
}

export function dynamicModelTiers(
  billingExpr: string | undefined,
  ratio: number,
): DynamicPriceTier[] {
  if (!billingExpr) return []
  const expression = billingExpr
    .replace(/^v\d+:/, '')
    .split('|||', 1)[0]
  const tiers: DynamicPriceTier[] = []
  const tierPattern = /tier\("([^"]*)",\s*([^)]+)\)/g
  let match: RegExpExecArray | null

  while ((match = tierPattern.exec(expression)) !== null) {
    const coefficients = extractTokenCoefficients(match[2])
    if (!hasPriceValue(coefficients)) continue
    tiers.push({
      label: formatTierLabel(match[1]),
      ...multiplyTierPrices(coefficients, ratio),
    })
  }

  if (tiers.length) return tiers
  const coefficients = extractTokenCoefficients(expression)
  if (!hasPriceValue(coefficients)) return []
  return [{
    label: '规则价格',
    ...multiplyTierPrices(coefficients, ratio),
  }]
}

function extractTokenCoefficients(expression: string): Omit<DynamicPriceTier, 'label'> {
  const coefficients: Omit<DynamicPriceTier, 'label'> = {}
  const fields: Record<string, keyof Omit<DynamicPriceTier, 'label'>> = {
    p: 'input',
    c: 'output',
    cr: 'cacheRead',
    cc: 'cacheCreate',
    cc1h: 'cacheCreate1h',
    img: 'imageInput',
    img_o: 'imageOutput',
    ai: 'audioInput',
    ao: 'audioOutput',
  }
  const coefficientPattern = /\b(cc1h|img_o|cr|cc|img|ai|ao|p|c)\s*\*\s*([\d.eE+-]+)/g
  let match: RegExpExecArray | null
  while ((match = coefficientPattern.exec(expression)) !== null) {
    const value = Number(match[2])
    if (!Number.isFinite(value)) continue
    const field = fields[match[1]]
    if (coefficients[field] === undefined) coefficients[field] = value
  }
  return coefficients
}

function multiplyTierPrices(
  prices: Omit<DynamicPriceTier, 'label'>,
  ratio: number,
): Omit<DynamicPriceTier, 'label'> {
  return Object.fromEntries(
    Object.entries(prices).map(([field, value]) => [
      field,
      multiplyPrice(value, ratio),
    ]),
  )
}

function hasPriceValue(prices: Omit<DynamicPriceTier, 'label'>): boolean {
  return Object.values(prices).some((value) => value !== undefined)
}

function multiplyPrice(
  value: number | undefined,
  ratio: number | undefined,
): number | undefined {
  return value === undefined || ratio === undefined
    ? undefined
    : Number((value * ratio).toFixed(12))
}

function formatTierLabel(label: string): string {
  const labels: Record<string, string> = {
    base: '基础档',
    standard: '标准档',
    long_context: '长上下文',
  }
  return labels[label] || label || '默认档'
}

export function featuredModels(
  pricing?: PricingData | null,
  group: ChannelGroup = 'TokenPlan',
): PricingModel[] {
  const models = (pricing?.data || []).filter((model) => {
    const groups = model.enable_groups || []
    return groups.includes(group) || groups.includes('all')
  })
  const score = (name: string) => {
    const normalized = name.toLowerCase()
    if (normalized.includes('claude')) return 4
    if (normalized.includes('gpt') || normalized.includes('codex')) return 3
    if (normalized.includes('gemini')) return 2
    return 1
  }
  return [...models]
    .sort((a, b) => score(b.model_name) - score(a.model_name))
}
