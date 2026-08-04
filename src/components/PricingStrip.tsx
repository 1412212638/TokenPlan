import { BadgePercent } from 'lucide-preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import {
  dynamicModelTiers,
  featuredModels,
  formatDiscount,
  formatUsd,
  modelPrice,
} from '../lib/format'
import type { DynamicPriceTier, ModelPriceBreakdown } from '../lib/format'
import type { PricingData, PricingModel } from '../types'
import { CHANNELS, getChannel, getChannelRatio } from '../lib/channels'
import type { ChannelGroup } from '../lib/channels'

type TierPriceField = keyof Omit<DynamicPriceTier, 'label'>
type PriceField = TierPriceField | 'request'

interface PriceColumn {
  field: PriceField
  label: string
  unit: '1M' | '次'
}

interface PricingRow {
  model: PricingModel
  billing: string
  tiers: DynamicPriceTier[]
  originalTiers: DynamicPriceTier[]
  request?: number
  originalRequest?: number
}

type VendorId = 'all' | 'openai' | 'anthropic' | 'google' | 'deepseek' | 'other'

const vendors: Array<{ id: VendorId; name: string }> = [
  { id: 'all', name: '全部' },
  { id: 'openai', name: 'OpenAI' },
  { id: 'anthropic', name: 'Anthropic' },
  { id: 'google', name: 'Google' },
  { id: 'deepseek', name: 'DeepSeek' },
  { id: 'other', name: '其他' },
]

const priceColumns: PriceColumn[] = [
  { field: 'input', label: '输入', unit: '1M' },
  { field: 'output', label: '输出', unit: '1M' },
  { field: 'cacheRead', label: '缓存读取', unit: '1M' },
  { field: 'cacheCreate', label: '缓存创建', unit: '1M' },
  { field: 'cacheCreate1h', label: '1h 缓存创建', unit: '1M' },
  { field: 'imageInput', label: '图片输入', unit: '1M' },
  { field: 'imageOutput', label: '图片输出', unit: '1M' },
  { field: 'audioInput', label: '音频输入', unit: '1M' },
  { field: 'audioOutput', label: '音频输出', unit: '1M' },
  { field: 'request', label: '每次调用', unit: '次' },
]

export function PricingStrip({
  pricing,
  loading,
}: {
  pricing: PricingData | null
  loading: boolean
}) {
  const [group, setGroup] = useState<ChannelGroup>('TokenPlan')
  const [vendor, setVendor] = useState<VendorId>('all')
  const channel = getChannel(group)
  const ratio = getChannelRatio(pricing, group)
  const allRows = useMemo(
    () => featuredModels(pricing, group).map((model) => buildPricingRow(model, ratio)),
    [group, pricing, ratio],
  )
  const vendorTabs = useMemo(() => vendors.map((item) => ({
    ...item,
    count: item.id === 'all'
      ? allRows.length
      : allRows.filter((row) => modelVendor(row.model.model_name) === item.id).length,
  })).filter((item) => item.id === 'all' || item.count > 0), [allRows])
  const rows = vendor === 'all'
    ? allRows
    : allRows.filter((row) => modelVendor(row.model.model_name) === vendor)
  const visibleColumns = priceColumns.filter((column) =>
    rows.some((row) => rowHasPrice(row, column.field)),
  )
  const tableMinWidth = 290 + visibleColumns.length * 148

  useEffect(() => {
    if (!vendorTabs.some((item) => item.id === vendor)) setVendor('all')
  }, [vendor, vendorTabs])

  return (
    <section id="pricing" className="pricing-band" aria-labelledby="pricing-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">LIVE MODEL RATE</span>
          <h2 id="pricing-title">实际模型价格</h2>
          <p className="pricing-caption">选择渠道，查看 OmniRouters 当前配置计算后的实际价格。</p>
        </div>
        <div className="discount-legend">
          <BadgePercent size={18} aria-hidden="true" />
          <span>{channel.name}</span>
          <strong>{formatDiscount(ratio)}</strong>
        </div>
      </div>

      <div className="pricing-channel-tabs" role="tablist" aria-label="价格渠道">
        {CHANNELS.map((item) => {
          const itemRatio = getChannelRatio(pricing, item.group)
          return (
            <button
              type="button"
              role="tab"
              aria-selected={group === item.group}
              className={group === item.group ? `is-active is-${item.id}` : `is-${item.id}`}
              onClick={() => setGroup(item.group)}
              key={item.group}
            >
              <span><strong>{item.name}</strong><small>{item.summary}</small></span>
              <span>{formatDiscount(itemRatio)}</span>
            </button>
          )
        })}
      </div>

      {!loading && allRows.length > 0 && (
        <div className="pricing-vendor-tabs" role="tablist" aria-label="模型供应商">
          {vendorTabs.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={vendor === item.id}
              className={vendor === item.id ? 'is-active' : ''}
              onClick={() => setVendor(item.id)}
              key={item.id}
            >
              <span>{item.name}</span><small>{item.count}</small>
            </button>
          ))}
        </div>
      )}

      <div className="pricing-table-wrap" aria-busy={loading}>
        {loading && (
          <div className="pricing-table-state">
            <div className="pricing-loading-bar" />
            <span>正在同步 OmniRouters 的实时模型价格…</span>
          </div>
        )}
        {!loading && rows.length === 0 && (
          <div className="pricing-table-state">暂时没有可用的{channel.name}模型价格。</div>
        )}
        {!loading && rows.length > 0 && (
          <table className="pricing-table" style={{ minWidth: `${tableMinWidth}px` }}>
            <thead>
              <tr>
                <th scope="col">模型</th>
                <th scope="col">计费方式</th>
                {visibleColumns.map((column) => (
                  <th scope="col" key={column.field}>
                    {column.label}<small>/ {column.unit}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.model.id || row.model.model_name}>
                  <th scope="row">
                    <span className="pricing-model-name">{row.model.model_name}</span>
                    <span className="pricing-model-caption">{channel.name}</span>
                  </th>
                  <td><span className="pricing-billing-badge">{row.billing}</span></td>
                  {visibleColumns.map((column) => (
                    <td className="pricing-number" key={column.field}>
                      <PriceColumnCell row={row} field={column.field} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}

function modelVendor(modelName: string): Exclude<VendorId, 'all'> {
  const name = modelName.toLowerCase()
  if (/^(gpt-|o[1345](?:-|$)|codex|chatgpt-|text-embedding-|text-moderation-|dall-e|sora)/.test(name)) return 'openai'
  if (name.includes('claude')) return 'anthropic'
  if (/^(gemini|gemma)/.test(name)) return 'google'
  if (name.includes('deepseek')) return 'deepseek'
  return 'other'
}

function buildPricingRow(model: PricingModel, ratio: number): PricingRow {
  const price = modelPrice(model, ratio)
  const originalPrice = modelPrice(model, 1)
  const tiers = price.dynamic
    ? dynamicModelTiers(model.billing_expr, ratio)
    : [breakdownToTier(price)]
  const originalTiers = price.dynamic
    ? dynamicModelTiers(model.billing_expr, 1)
    : [breakdownToTier(originalPrice)]
  const isRequest = price.request !== undefined

  return {
    model,
    billing: price.dynamic
      ? tiers.length > 1 ? `${tiers.length} 档` : '按 Token'
      : isRequest ? '按次' : '按 Token',
    tiers,
    originalTiers,
    request: price.request,
    originalRequest: originalPrice.request,
  }
}

function rowHasPrice(row: PricingRow, field: PriceField): boolean {
  if (field === 'request') return row.request !== undefined
  return row.tiers.some((tier) => tier[field] !== undefined)
}

function PriceColumnCell({ row, field }: { row: PricingRow; field: PriceField }) {
  if (field === 'request') {
    if (row.request === undefined) return <span className="pricing-rule-only">—</span>
    return <PricePair original={row.originalRequest || 0} actual={row.request} />
  }

  const pricedTiers = row.tiers.filter((tier) => tier[field] !== undefined)
  if (!pricedTiers.length) return <span className="pricing-rule-only">—</span>

  return (
    <span className="pricing-column-tiers">
      {pricedTiers.map((tier) => (
        <span key={`${tier.label}-${field}`}>
          {row.tiers.length > 1 && <small>{tier.label}</small>}
          <PricePair
            original={row.originalTiers.find((originalTier) => originalTier.label === tier.label)?.[field] || 0}
            actual={tier[field] || 0}
          />
        </span>
      ))}
    </span>
  )
}

function breakdownToTier(price: ModelPriceBreakdown): DynamicPriceTier {
  return {
    label: '默认档',
    input: price.input,
    output: price.output,
    cacheRead: price.cacheRead,
    cacheCreate: price.cacheCreate,
    cacheCreate1h: price.cacheCreate1h,
    imageInput: price.imageInput,
    imageOutput: price.imageOutput,
    audioInput: price.audioInput,
    audioOutput: price.audioOutput,
  }
}

function PricePair({ original, actual }: { original: number; actual: number }) {
  return (
    <span className="pricing-price-pair">
      <del>{formatUsd(original, 6)}</del>
      <strong>{formatUsd(actual, 6)}</strong>
    </span>
  )
}
