import { describe, expect, it } from 'vitest'
import { deriveWorkflowStep } from './workflow'
import type { ApiKey, TopupRecord, User } from '../types'

const user = { id: 1 } as User
const topup = { status: 'success' } as TopupRecord
const key = { id: 1 } as ApiKey

describe('deriveWorkflowStep', () => {
  it('starts with authentication', () => {
    expect(deriveWorkflowStep(null, [], [])).toBe('auth')
  })

  it('requires a topup before key creation', () => {
    expect(deriveWorkflowStep(user, [], [])).toBe('topup')
    expect(deriveWorkflowStep(user, [topup], [])).toBe('key')
  })

  it('finishes when a key exists', () => {
    expect(deriveWorkflowStep(user, [], [key])).toBe('ready')
  })

  it('allows explicit secondary navigation', () => {
    expect(deriveWorkflowStep(user, [topup], [key], 'topup')).toBe('topup')
  })
})

