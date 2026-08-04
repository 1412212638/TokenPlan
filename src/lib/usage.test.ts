import { describe, expect, it } from 'vitest'
import {
  buildUsageBuckets,
  filterUsageLogs,
  groupUsageByModel,
  summarizeUsage,
} from './usage'
import type { UsageLog } from '../types'

const NOW = 2_000_000_000

function log(overrides: Partial<UsageLog> = {}): UsageLog {
  return {
    id: 1,
    created_at: NOW - 60,
    type: 2,
    token_name: 'primary',
    model_name: 'gpt-5',
    quota: 500_000,
    prompt_tokens: 100,
    completion_tokens: 50,
    use_time: 2,
    is_stream: false,
    group: 'TokenPlan',
    ...overrides,
  }
}

describe('usage analytics', () => {
  it('filters by range and selected fields', () => {
    const logs = [
      log(),
      log({ id: 2, created_at: NOW - 25 * 60 * 60 }),
      log({ id: 3, group: 'TokenPlan-Official' }),
    ]

    expect(filterUsageLogs(logs, 24, {
      group: 'TokenPlan',
      tokenName: 'primary',
      modelName: 'gpt-5',
    }, NOW)).toHaveLength(1)
  })

  it('summarizes tokens, cost, errors, and success rate', () => {
    const summary = summarizeUsage([
      log(),
      log({ id: 2, type: 5, quota: 0, prompt_tokens: 0, completion_tokens: 0 }),
    ], 500_000)

    expect(summary.totalTokens).toBe(150)
    expect(summary.cost).toBe(1)
    expect(summary.errors).toBe(1)
    expect(summary.successRate).toBe(0.5)
  })

  it('places logs into chronological buckets', () => {
    const buckets = buildUsageBuckets([
      log({ created_at: NOW - 23 * 60 * 60 }),
      log({ id: 2, created_at: NOW - 30 * 60 }),
    ], 24, 500_000, NOW, 4)

    expect(buckets).toHaveLength(4)
    expect(buckets[0].requests).toBe(1)
    expect(buckets[3].requests).toBe(1)
  })

  it('groups models and calculates token share', () => {
    const models = groupUsageByModel([
      log(),
      log({ id: 2, model_name: 'gpt-5', prompt_tokens: 50, completion_tokens: 25 }),
      log({ id: 3, model_name: 'claude', prompt_tokens: 25, completion_tokens: 0 }),
    ], 500_000)

    expect(models[0].modelName).toBe('gpt-5')
    expect(models[0].requests).toBe(2)
    expect(models[0].share).toBe(0.9)
  })
})
