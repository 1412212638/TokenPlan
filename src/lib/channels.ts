import type { PricingData } from '../types'

export const CHANNELS = [
  {
    id: 'economy',
    group: 'TokenPlan',
    name: '经济版',
    fallbackRatio: 0.15,
    summary: '多源算力整合，品质不变，价格更优',
    features: ['多源算力', '品质不变', '价格更优'],
  },
  {
    id: 'official',
    group: 'TokenPlan-Official',
    name: '官方版',
    fallbackRatio: 0.8,
    summary: '官方渠道，SLA 保障，高速低延',
    features: ['官方渠道', 'SLA 保障', '高速低延'],
  },
] as const

export type Channel = (typeof CHANNELS)[number]
export type ChannelGroup = Channel['group']
export type TokenPlanKeyGroup = ChannelGroup | 'auto'

export const SMART_ROUTE = {
  id: 'smart',
  group: 'auto',
  name: '智能路由',
  summary: '自定义分组优先级，失败时自动切换',
} as const

export const CHANNEL_GROUPS = CHANNELS.map((channel) => channel.group)

export function isChannelGroup(group: string): group is ChannelGroup {
  return CHANNEL_GROUPS.some((channelGroup) => channelGroup === group)
}

export function isTokenPlanKeyGroup(group: string): group is TokenPlanKeyGroup {
  return group === SMART_ROUTE.group || isChannelGroup(group)
}

export function isTokenPlanApiKey(key: {
  group?: string | null
  auto_groups?: readonly string[] | null
}): boolean {
  if (isChannelGroup(key.group || '')) return true
  if (key.group !== SMART_ROUTE.group) return false

  const groups = key.auto_groups || []
  return groups.length === CHANNEL_GROUPS.length
    && new Set(groups).size === CHANNEL_GROUPS.length
    && groups.every(isChannelGroup)
}

export function getTokenPlanKeyRoute(group: string) {
  return group === SMART_ROUTE.group ? SMART_ROUTE : getChannel(group)
}

export function getChannel(group: string): Channel {
  return CHANNELS.find((channel) => channel.group === group) || CHANNELS[0]
}

export function getChannelRatio(
  pricing: PricingData | null | undefined,
  group: ChannelGroup,
): number {
  const ratio = pricing?.group_ratio?.[group]
  if (typeof ratio === 'number' && Number.isFinite(ratio)) return ratio
  return getChannel(group).fallbackRatio
}
