import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  RefreshCw,
} from 'lucide-preact'
import { quotaToUsd } from '../lib/format'
import { CHANNELS, getChannel, isChannelGroup } from '../lib/channels'
import {
  buildUsageBuckets,
  filterUsageLogs,
  groupUsageByModel,
  summarizeUsage,
} from '../lib/usage'
import type { UsageRangeHours } from '../lib/usage'
import type { UsageLog } from '../types'

interface UsageLogPanelProps {
  logs: UsageLog[]
  quotaPerUnit: number
  limit?: number
  standalone?: boolean
  loading?: boolean
  onRefresh?: () => Promise<void>
}

const RANGE_OPTIONS: Array<{ value: UsageRangeHours; label: string }> = [
  { value: 24, label: '24 时' },
  { value: 168, label: '7 天' },
  { value: 720, label: '30 天' },
  { value: 2160, label: '90 天' },
]

const CHANNEL_OPTIONS = [
  { value: '', label: '全部渠道' },
  ...CHANNELS.map((channel) => ({ value: channel.group, label: channel.name })),
]

export function UsageLogPanel(props: UsageLogPanelProps) {
  if (props.standalone) return <UsageDashboard {...props} />
  return <CompactUsageLog {...props} />
}

function UsageDashboard({
  logs,
  quotaPerUnit,
  loading = false,
  onRefresh,
}: UsageLogPanelProps) {
  const [rangeHours, setRangeHours] = useState<UsageRangeHours>(720)
  const [group, setGroup] = useState('')
  const [tokenName, setTokenName] = useState('')
  const [modelName, setModelName] = useState('')

  const tokenNames = useMemo(
    () => uniqueValues(logs.map((log) => log.token_name)),
    [logs],
  )
  const modelNames = useMemo(
    () => uniqueValues(logs.map((log) => log.model_name)),
    [logs],
  )
  const tokenOptions = useMemo(
    () => [{ value: '', label: '全部 Key' }, ...tokenNames.map((name) => ({ value: name, label: name }))],
    [tokenNames],
  )
  const modelOptions = useMemo(
    () => [{ value: '', label: '全部模型' }, ...modelNames.map((name) => ({ value: name, label: name }))],
    [modelNames],
  )
  const filteredLogs = useMemo(
    () => filterUsageLogs(logs, rangeHours, { group, tokenName, modelName }),
    [group, logs, modelName, rangeHours, tokenName],
  )
  const summary = useMemo(
    () => summarizeUsage(filteredLogs, quotaPerUnit),
    [filteredLogs, quotaPerUnit],
  )
  const buckets = useMemo(
    () => buildUsageBuckets(filteredLogs, rangeHours, quotaPerUnit),
    [filteredLogs, quotaPerUnit, rangeHours],
  )
  const models = useMemo(
    () => groupUsageByModel(filteredLogs, quotaPerUnit),
    [filteredLogs, quotaPerUnit],
  )

  const maxTokens = Math.max(1, ...buckets.map((bucket) => bucket.totalTokens))
  const maxRequests = Math.max(1, ...buckets.map((bucket) => bucket.requests))
  const maxErrors = Math.max(1, ...buckets.map((bucket) => bucket.errors))
  const displayedLogs = filteredLogs.slice(0, 50)

  return (
    <section className="usage-dashboard" aria-label="API 使用分析">
      <div className="usage-filter-bar">
        <div className="usage-range-control" aria-label="统计时间范围">
          {RANGE_OPTIONS.map((option) => (
            <button
              type="button"
              className={rangeHours === option.value ? 'is-active' : ''}
              onClick={() => setRangeHours(option.value)}
              aria-pressed={rangeHours === option.value}
              key={option.value}
            >
              {option.label}
            </button>
          ))}
        </div>
        <UsageSelect label="渠道" value={group} options={CHANNEL_OPTIONS} onChange={setGroup} />
        <UsageSelect label="API Key" value={tokenName} options={tokenOptions} onChange={setTokenName} />
        <UsageSelect label="模型" value={modelName} options={modelOptions} onChange={setModelName} />
        {onRefresh && (
          <button
            type="button"
            className="icon-button usage-refresh-button"
            onClick={() => void onRefresh()}
            disabled={loading}
            aria-label="刷新使用日志"
            title="刷新使用日志"
          >
            <RefreshCw className={loading ? 'spin' : ''} size={16} />
          </button>
        )}
      </div>

      <section className="usage-chart-card usage-token-chart" aria-labelledby="token-chart-title">
        <div className="usage-card-heading">
          <div><span>TOKEN 消耗</span><strong id="token-chart-title">{formatCompactNumber(summary.totalTokens)}</strong></div>
          <div className="usage-chart-legend"><span><i className="is-prompt" />输入</span><span><i className="is-completion" />输出</span></div>
        </div>
        <div className="usage-bars" aria-label="Token 用量趋势">
          {buckets.map((bucket, index) => {
            const totalHeight = bucket.totalTokens / maxTokens * 100
            const completionShare = bucket.totalTokens
              ? bucket.completionTokens / bucket.totalTokens * 100
              : 0
            return (
              <div className="usage-bar-slot" key={bucket.start} title={bucketTitle(bucket)}>
                <span className="usage-token-bar" style={{ height: `${totalHeight}%` }}>
                  <i style={{ height: `${completionShare}%` }} />
                </span>
                {shouldShowBarLabel(index, buckets.length) && <small>{formatBucketLabel(bucket.start, rangeHours)}</small>}
              </div>
            )
          })}
        </div>
      </section>

      <div className="usage-insight-grid">
        <section className="usage-chart-card usage-mini-chart" aria-labelledby="success-chart-title">
          <div className="usage-card-heading">
            <div><span>请求与成功率</span><strong id="success-chart-title">{formatPercent(summary.successRate)}</strong></div>
            <small>{formatNumber(summary.requests)} 次请求</small>
          </div>
          <div className="usage-mini-bars" aria-label="请求趋势">
            {buckets.map((bucket) => (
              <span className="usage-request-slot" key={bucket.start} title={bucketTitle(bucket)}>
                <i style={{ height: `${bucket.requests / maxRequests * 100}%` }}>
                  <b style={{ height: `${bucket.requests ? bucket.errors / bucket.requests * 100 : 0}%` }} />
                </i>
              </span>
            ))}
          </div>
          <div className="usage-mini-footer"><span><CheckCircle2 size={14} />{summary.successes} 成功</span><span><AlertCircle size={14} />{summary.errors} 失败</span></div>
        </section>

        <section className="usage-chart-card usage-mini-chart" aria-labelledby="error-chart-title">
          <div className="usage-card-heading">
            <div><span>错误请求</span><strong id="error-chart-title">{formatNumber(summary.errors)}</strong></div>
            <small>{summary.errors ? '请查看下方明细' : '当前筛选范围内无错误'}</small>
          </div>
          <div className={`usage-mini-bars is-errors ${summary.errors ? '' : 'is-empty'}`} aria-label="错误趋势">
            {buckets.map((bucket) => (
              <span className="usage-request-slot" key={bucket.start} title={bucketTitle(bucket)}>
                <i style={{ height: `${bucket.errors / maxErrors * 100}%` }} />
              </span>
            ))}
            {!summary.errors && <div className="usage-chart-empty"><CheckCircle2 size={18} /><span>调用状态正常</span></div>}
          </div>
        </section>
      </div>

      <section className="usage-summary-card" aria-labelledby="model-summary-title">
        <div className="usage-section-heading">
          <div><h2 id="model-summary-title">按模型用量</h2><p>当前筛选范围内的 Token、请求和费用汇总。</p></div>
          <span>{models.length} 个模型</span>
        </div>
        {models.length ? (
          <div className="usage-model-summary">
            <div className="usage-model-summary-header" aria-hidden="true"><span>模型</span><span>Tokens</span><span>请求</span><span>费用</span></div>
            {models.map((model, index) => (
              <div className="usage-model-summary-row" key={model.modelName}>
                <div><i className={`usage-model-dot is-${index % 5}`} /><strong>{model.modelName}</strong><span><b style={{ width: `${model.share * 100}%` }} /></span></div>
                <span>{formatCompactNumber(model.totalTokens)}</span>
                <span>{formatNumber(model.requests)}</span>
                <span>{formatUsdPrecise(model.cost)}</span>
              </div>
            ))}
          </div>
        ) : <UsageEmpty loading={loading} />}
      </section>

      <section className="usage-detail-card" aria-labelledby="usage-detail-title">
        <div className="usage-section-heading">
          <div><h2 id="usage-detail-title">请求日志</h2><p>逐次查看调用状态、Token 消耗与费用。</p></div>
          <div className="usage-detail-actions">
            <span>显示 {displayedLogs.length} / {filteredLogs.length} 条</span>
            <button
              type="button"
              className="secondary-button usage-export-button"
              onClick={() => exportUsageCsv(filteredLogs, quotaPerUnit)}
              disabled={!filteredLogs.length}
            >
              <Download size={15} />导出 CSV
            </button>
          </div>
        </div>
        {filteredLogs.length ? (
          <div className="usage-detail-wrap">
            <div className="usage-detail-table">
              <div className="usage-detail-header" aria-hidden="true"><span>时间</span><span>模型</span><span>渠道 / Key</span><span>状态</span><span>输入 / 输出</span><span>耗时</span><span>费用</span></div>
              {displayedLogs.map((log) => (
                <article className={`usage-detail-row ${log.type === 5 ? 'is-error' : ''}`} key={usageLogKey(log)}>
                  <time>{formatDate(log.created_at, true)}</time>
                  <div className="usage-detail-model"><strong>{log.model_name || '未知模型'}</strong><small>{log.type === 5 ? log.content || '请求失败' : log.request_id || '—'}</small></div>
                  <div className="usage-detail-channel"><strong>{isChannelGroup(log.group) ? getChannel(log.group).name : log.group || '—'}</strong><small>{log.token_name || '—'}</small></div>
                  <span className={`usage-status ${log.type === 5 ? 'is-error' : 'is-success'}`}>{log.type === 5 ? '失败' : '成功'}</span>
                  <span className="usage-detail-tokens">{formatNumber(log.prompt_tokens)} / {formatNumber(log.completion_tokens)}</span>
                  <span>{formatDuration(log.use_time)}</span>
                  <strong className="usage-detail-cost">{formatUsdPrecise(quotaToUsd(log.quota, quotaPerUnit))}</strong>
                </article>
              ))}
            </div>
          </div>
        ) : <UsageEmpty loading={loading} />}
      </section>
    </section>
  )
}

function CompactUsageLog({
  logs,
  quotaPerUnit,
  limit = 10,
  loading = false,
}: UsageLogPanelProps) {
  const recentLogs = logs.filter((log) => log.type !== 5).slice(0, limit)
  return (
    <section className="usage-log-card" aria-labelledby="usage-log-title">
      <div className="section-card-heading">
        <div><span className="eyebrow">USAGE LOGS</span><h2 id="usage-log-title">最近调用</h2></div>
        <span className="section-count">最近 {recentLogs.length} 次调用</span>
      </div>
      {recentLogs.length ? (
        <div className="usage-log-table">
          <div className="usage-log-header" aria-hidden="true"><span>模型 / 时间</span><span>令牌</span><span>输入 / 输出</span><span>耗时</span><span>费用</span></div>
          {recentLogs.map((log) => (
            <article className="usage-log-row" key={usageLogKey(log)}>
              <div className="usage-model"><span className="usage-model-icon" aria-hidden="true"><Activity size={15} /></span><span><strong>{log.model_name || '未知模型'}</strong><small>{formatDate(log.created_at)}{isChannelGroup(log.group) ? ` · ${getChannel(log.group).name}` : ''}</small></span></div>
              <code>{log.token_name || '—'}</code>
              <span className="usage-tokens">{formatNumber(log.prompt_tokens)} / {formatNumber(log.completion_tokens)}</span>
              <span className="usage-duration">{formatDuration(log.use_time)}</span>
              <strong className="usage-cost">{formatUsdPrecise(quotaToUsd(log.quota, quotaPerUnit))}</strong>
            </article>
          ))}
        </div>
      ) : <UsageEmpty loading={loading} />}
    </section>
  )
}

function UsageSelect({ label, value, options, onChange }: {
  label: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const selected = options.find((option) => option.value === value) || options[0]

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const selectOption = (nextValue: string) => {
    onChange(nextValue)
    setOpen(false)
    window.requestAnimationFrame(() => triggerRef.current?.focus())
  }

  return (
    <div className={`usage-select ${open ? 'is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="usage-select-trigger"
        ref={triggerRef}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return
          event.preventDefault()
          setOpen(true)
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}：${selected?.label || '未选择'}`}
      >
        <span>{label}</span>
        <strong>{selected?.label || '未选择'}</strong>
        <ChevronDown className="usage-select-chevron" size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="usage-select-menu" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => selectOption(option.value)}
              key={option.value || 'all'}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={14} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function UsageEmpty({ loading }: { loading: boolean }) {
  return <div className="section-empty">{loading ? <RefreshCw className="spin" size={20} /> : <Activity size={20} />}<span>{loading ? '正在获取使用日志' : '当前筛选范围内没有调用记录。'}</span></div>
}

function uniqueValues(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

function usageLogKey(log: UsageLog): string {
  return `${log.group}-${log.type}-${log.request_id || log.id}-${log.created_at}`
}

function shouldShowBarLabel(index: number, length: number): boolean {
  return index === 0 || index === Math.floor((length - 1) / 2) || index === length - 1
}

function bucketTitle(bucket: ReturnType<typeof buildUsageBuckets>[number]): string {
  return `${formatDate(bucket.start)} · ${formatNumber(bucket.totalTokens)} Tokens · ${bucket.requests} 次请求`
}

function formatBucketLabel(timestamp: number, rangeHours: UsageRangeHours): string {
  const options: Intl.DateTimeFormatOptions = rangeHours === 24
    ? { hour: '2-digit', minute: '2-digit' }
    : { month: '2-digit', day: '2-digit' }
  return new Intl.DateTimeFormat('zh-CN', options).format(timestamp * 1000)
}

function formatDate(timestamp: number, includeSeconds = false): string {
  if (!timestamp) return '—'
  const milliseconds = timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
  }).format(milliseconds)
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Number(value || 0))
}

function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(value || 0))
}

function formatPercent(value: number): string {
  return new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 }).format(value)
}

function formatDuration(value: number): string {
  const seconds = Number(value || 0)
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`
  return `${seconds.toFixed(seconds < 10 ? 2 : 1)} s`
}

function formatUsdPrecise(value: number): string {
  return `$${Number(value || 0).toFixed(6)}`
}

function exportUsageCsv(logs: UsageLog[], quotaPerUnit: number) {
  const rows = [
    ['时间', '模型', '渠道', 'API Key', '状态', '输入 Tokens', '输出 Tokens', '耗时（秒）', '费用（USD）'],
    ...logs.map((log) => [
      formatDate(log.created_at, true),
      log.model_name || '',
      isChannelGroup(log.group) ? getChannel(log.group).name : log.group || '',
      log.token_name || '',
      log.type === 5 ? '失败' : '成功',
      String(log.prompt_tokens || 0),
      String(log.completion_tokens || 0),
      String(log.use_time || 0),
      quotaToUsd(log.quota, quotaPerUnit).toFixed(6),
    ]),
  ]
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\n')}`
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `tokenplan-usage-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`
}
