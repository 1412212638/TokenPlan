import { quotaToUsd } from './format'
import type { UsageLog } from '../types'

export type UsageRangeHours = 24 | 168 | 720 | 2160

export interface UsageFilters {
  group: string
  tokenName: string
  modelName: string
}

export interface UsageSummary {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  requests: number
  successes: number
  errors: number
  successRate: number
  cost: number
}

export interface UsageBucket extends UsageSummary {
  start: number
  end: number
}

export interface ModelUsageRow extends UsageSummary {
  modelName: string
  share: number
}

export function toTimestampSeconds(timestamp: number): number {
  return timestamp >= 10_000_000_000 ? Math.floor(timestamp / 1000) : timestamp
}

export function filterUsageLogs(
  logs: UsageLog[],
  rangeHours: UsageRangeHours,
  filters: UsageFilters,
  nowSeconds = Math.floor(Date.now() / 1000),
): UsageLog[] {
  const start = nowSeconds - rangeHours * 60 * 60
  return logs.filter((log) => {
    const timestamp = toTimestampSeconds(log.created_at)
    return timestamp >= start && timestamp <= nowSeconds
      && (!filters.group || log.group === filters.group)
      && (!filters.tokenName || log.token_name === filters.tokenName)
      && (!filters.modelName || log.model_name === filters.modelName)
  })
}

export function summarizeUsage(logs: UsageLog[], quotaPerUnit: number): UsageSummary {
  const summary = logs.reduce((result, log) => {
    result.promptTokens += Number(log.prompt_tokens || 0)
    result.completionTokens += Number(log.completion_tokens || 0)
    result.requests += 1
    if (log.type === 5) result.errors += 1
    else result.successes += 1
    result.cost += quotaToUsd(Number(log.quota || 0), quotaPerUnit)
    return result
  }, {
    promptTokens: 0,
    completionTokens: 0,
    requests: 0,
    successes: 0,
    errors: 0,
    cost: 0,
  })

  const totalTokens = summary.promptTokens + summary.completionTokens
  return {
    ...summary,
    totalTokens,
    successRate: summary.requests ? summary.successes / summary.requests : 0,
  }
}

export function buildUsageBuckets(
  logs: UsageLog[],
  rangeHours: UsageRangeHours,
  quotaPerUnit: number,
  nowSeconds = Math.floor(Date.now() / 1000),
  bucketCount = rangeHours === 24 ? 12 : rangeHours === 168 ? 7 : 12,
): UsageBucket[] {
  const duration = rangeHours * 60 * 60
  const start = nowSeconds - duration
  const bucketSize = duration / bucketCount
  const buckets = Array.from({ length: bucketCount }, (_, index) => ({
    start: start + index * bucketSize,
    end: start + (index + 1) * bucketSize,
    logs: [] as UsageLog[],
  }))

  for (const log of logs) {
    const timestamp = toTimestampSeconds(log.created_at)
    const index = Math.min(
      bucketCount - 1,
      Math.max(0, Math.floor((timestamp - start) / bucketSize)),
    )
    buckets[index].logs.push(log)
  }

  return buckets.map((bucket) => ({
    start: bucket.start,
    end: bucket.end,
    ...summarizeUsage(bucket.logs, quotaPerUnit),
  }))
}

export function groupUsageByModel(
  logs: UsageLog[],
  quotaPerUnit: number,
): ModelUsageRow[] {
  const grouped = new Map<string, UsageLog[]>()
  for (const log of logs) {
    const modelName = log.model_name || '未知模型'
    grouped.set(modelName, [...(grouped.get(modelName) || []), log])
  }

  const totalTokens = logs.reduce(
    (sum, log) => sum + Number(log.prompt_tokens || 0) + Number(log.completion_tokens || 0),
    0,
  )

  return [...grouped.entries()]
    .map(([modelName, modelLogs]) => {
      const summary = summarizeUsage(modelLogs, quotaPerUnit)
      return {
        modelName,
        ...summary,
        share: totalTokens ? summary.totalTokens / totalTokens : 0,
      }
    })
    .sort((a, b) => b.totalTokens - a.totalTokens || b.requests - a.requests)
}
