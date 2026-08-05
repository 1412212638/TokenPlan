import { describe, expect, it } from 'vitest'
import {
  CHANNEL_GROUPS,
  getChannel,
  getChannelRatio,
  getTokenPlanKeyRoute,
  isChannelGroup,
  isTokenPlanApiKey,
  isTokenPlanKeyGroup,
} from './channels'

describe('channels', () => {
  it('keeps the two supported backend group names stable', () => {
    expect(CHANNEL_GROUPS).toEqual(['TokenPlan', 'TokenPlan-Official'])
    expect(isChannelGroup('TokenPlan')).toBe(true)
    expect(isChannelGroup('default')).toBe(false)
  })

  it('uses live ratios and falls back to the channel defaults', () => {
    expect(getChannelRatio(null, 'TokenPlan')).toBe(0.15)
    expect(getChannelRatio(null, 'TokenPlan-Official')).toBe(0.8)
    expect(getChannelRatio({
      success: true,
      data: [],
      group_ratio: { TokenPlan: 0.12, 'TokenPlan-Official': 0.75 },
    }, 'TokenPlan-Official')).toBe(0.75)
  })

  it('maps backend groups to customer-facing names', () => {
    expect(getChannel('TokenPlan').name).toBe('经济版')
    expect(getChannel('TokenPlan-Official').name).toBe('官方版')
  })

  it('recognizes auto as a TokenPlan smart route without adding it to pricing groups', () => {
    expect(isChannelGroup('auto')).toBe(false)
    expect(isTokenPlanKeyGroup('auto')).toBe(true)
    expect(isTokenPlanKeyGroup('default')).toBe(false)
    expect(getTokenPlanKeyRoute('auto').name).toBe('智能路由')
  })

  it('only keeps auto keys that route exclusively through both TokenPlan groups', () => {
    expect(isTokenPlanApiKey({ group: 'TokenPlan' })).toBe(true)
    expect(isTokenPlanApiKey({
      group: 'auto',
      auto_groups: ['TokenPlan', 'TokenPlan-Official'],
    })).toBe(true)
    expect(isTokenPlanApiKey({
      group: 'auto',
      auto_groups: ['TokenPlan-Official', 'TokenPlan'],
    })).toBe(true)
    expect(isTokenPlanApiKey({ group: 'auto', auto_groups: null })).toBe(false)
    expect(isTokenPlanApiKey({ group: 'auto', auto_groups: ['default', 'TokenPlan'] })).toBe(false)
    expect(isTokenPlanApiKey({ group: 'default' })).toBe(false)
  })
})
