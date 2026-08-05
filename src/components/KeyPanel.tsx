import { useEffect, useMemo, useState } from 'preact/hooks'
import {
  ArrowRightLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  KeyRound,
  LoaderCircle,
  Plus,
  Route,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  WalletCards,
  X,
} from 'lucide-preact'
import {
  createApiKey,
  deleteApiKey,
  getApiKeys,
  getUserModels,
  revealApiKey,
} from '../api'
import { CLAUDE_API_BASE_URL, GEMINI_API_BASE_URL, OPENAI_API_BASE_URL } from '../api/client'
import { formatUsd, quotaToUsd } from '../lib/format'
import {
  CHANNELS,
  CHANNEL_GROUPS,
  SMART_ROUTE,
  getChannel,
  getTokenPlanKeyRoute,
  isTokenPlanApiKey,
} from '../lib/channels'
import type { ChannelGroup, TokenPlanKeyGroup } from '../lib/channels'
import type { ApiKey, ApiKeyCreateInput } from '../types'

interface KeyPanelProps {
  keys: ApiKey[]
  ready: boolean
  quotaPerUnit: number
  onKeysChange: (keys: ApiKey[]) => void
  onTopup: () => void
  onNotice: (message: string, tone?: 'success' | 'error') => void
}

type ExpiryPreset = 'permanent' | '7' | '30' | '90' | 'custom'

const API_ENDPOINTS = [
  { protocol: '通用', method: 'GET', path: '/v1/models', description: '模型列表' },
  { protocol: 'OpenAI', method: 'POST', path: '/v1/chat/completions', description: '对话补全' },
  { protocol: 'OpenAI', method: 'POST', path: '/v1/responses', description: 'Responses API' },
  { protocol: 'Claude', method: 'POST', path: '/v1/messages', description: 'Messages API' },
  { protocol: 'Gemini', method: 'POST', path: '/v1beta/models/{model}:generateContent', description: '内容生成' },
] as const

export function KeyPanel({
  keys,
  ready,
  quotaPerUnit,
  onKeysChange,
  onTopup,
  onNotice,
}: KeyPanelProps) {
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ApiKey | null>(null)
  const [busy, setBusy] = useState<'create' | 'delete' | null>(null)
  const [revealed, setRevealed] = useState<Record<number, string>>({})
  const [copiedId, setCopiedId] = useState<number | null>(null)
  const [copiedBaseUrl, setCopiedBaseUrl] = useState<string | null>(null)
  const channelKeys = keys.filter(isTokenPlanApiKey)

  useEffect(() => {
    if (!createOpen && !deleteTarget) return
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || busy) return
      if (deleteTarget) setDeleteTarget(null)
      else setCreateOpen(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [createOpen, deleteTarget, busy])

  const openCreate = () => {
    setCreateOpen(true)
  }

  const handleCreate = async (input: ApiKeyCreateInput) => {
    setBusy('create')
    try {
      const previousIds = new Set(channelKeys.map((key) => key.id))
      await createApiKey(input)
      setCreateOpen(false)
      try {
        const page = await getApiKeys()
        const nextKeys = (page.items || []).filter(isTokenPlanApiKey)
        onKeysChange(nextKeys)
        const created = nextKeys.find((key) => !previousIds.has(key.id))
        if (created) {
          try {
            const fullKey = await revealApiKey(created.id)
            setRevealed((current) => ({ ...current, [created.id]: fullKey }))
          } catch {
            // Creation succeeded; the masked key remains available in the list.
          }
        }
      } catch {
        onNotice('API Key 已创建，请刷新页面查看。', 'success')
        return
      }
      onNotice('API Key 已创建。', 'success')
    } finally {
      setBusy(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setBusy('delete')
    try {
      await deleteApiKey(deleteTarget.id)
      onKeysChange(keys.filter((key) => key.id !== deleteTarget.id))
      setRevealed((current) => {
        const next = { ...current }
        delete next[deleteTarget.id]
        return next
      })
      setDeleteTarget(null)
      onNotice('API Key 已删除。', 'success')
    } catch (error) {
      onNotice(getErrorMessage(error), 'error')
    } finally {
      setBusy(null)
    }
  }

  const handleReveal = async (key: ApiKey) => {
    if (revealed[key.id]) {
      setRevealed((current) => {
        const next = { ...current }
        delete next[key.id]
        return next
      })
      return
    }
    try {
      const fullKey = await revealApiKey(key.id)
      setRevealed((current) => ({ ...current, [key.id]: fullKey }))
    } catch (error) {
      onNotice(getErrorMessage(error), 'error')
    }
  }

  const handleCopy = async (key: ApiKey) => {
    try {
      const fullKey = revealed[key.id] || (await revealApiKey(key.id))
      await navigator.clipboard.writeText(withKeyPrefix(fullKey))
      setRevealed((current) => ({ ...current, [key.id]: fullKey }))
      setCopiedId(key.id)
      window.setTimeout(() => setCopiedId(null), 1800)
      onNotice('Key 已复制到剪贴板。', 'success')
    } catch (error) {
      onNotice(getErrorMessage(error), 'error')
    }
  }

  const handleBaseUrlCopy = async (baseUrl: string) => {
    try {
      await navigator.clipboard.writeText(baseUrl)
      setCopiedBaseUrl(baseUrl)
      window.setTimeout(() => setCopiedBaseUrl(null), 1800)
      onNotice('Base URL 已复制到剪贴板。', 'success')
    } catch {
      onNotice('复制失败，请手动复制 Base URL。', 'error')
    }
  }

  return (
    <div className="key-workspace">
      <section className="api-base-panel" aria-labelledby="base-url-title">
        <header className="key-section-heading">
          <div>
            <h2 id="base-url-title">可访问的 Base URL</h2>
            <p>根据客户端协议选择对应地址，API Key 可以通用。</p>
          </div>
        </header>
        <div className="base-url-list">
          {[
            { label: 'OpenAI 兼容', note: 'Chat Completions / Responses', url: OPENAI_API_BASE_URL },
            { label: 'Claude 兼容', note: 'Anthropic SDK · /v1/messages', url: CLAUDE_API_BASE_URL },
            { label: 'Gemini 兼容', note: 'Google GenAI · /models/{model}:generateContent', url: GEMINI_API_BASE_URL },
          ].map((item) => (
            <div className="base-url-row" key={item.label}>
              <span className="base-url-icon" aria-hidden="true"><Server size={17} /></span>
              <span className="base-url-meta"><strong>{item.label}</strong><small>{item.note}</small></span>
              <code>{item.url}</code>
              <button
                type="button"
                className="secondary-button base-url-copy"
                onClick={() => void handleBaseUrlCopy(item.url)}
                title={`复制${item.label} Base URL`}
              >
                {copiedBaseUrl === item.url ? <Check size={16} /> : <Copy size={16} />}
                <span>{copiedBaseUrl === item.url ? '已复制' : '复制'}</span>
              </button>
            </div>
          ))}
        </div>

        <div className="endpoint-catalog" aria-labelledby="endpoint-catalog-title">
          <div className="endpoint-catalog-heading">
            <strong id="endpoint-catalog-title">可使用端点</strong>
            <span>使用同一 API Key，根据客户端能力选择端点。</span>
          </div>
          <div className="endpoint-list">
            <div className="endpoint-list-header" aria-hidden="true">
              <span>协议</span>
              <span>方法</span>
              <span>路径</span>
              <span>用途</span>
            </div>
            {API_ENDPOINTS.map((endpoint) => (
              <div className="endpoint-row" key={`${endpoint.method}-${endpoint.path}`}>
                <span className={`endpoint-protocol is-${endpoint.protocol.toLowerCase()}`}>{endpoint.protocol}</span>
                <span className={`endpoint-method is-${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
                <code>{endpoint.path}</code>
                <span className="endpoint-description">{endpoint.description}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="key-panel" aria-labelledby="key-title">
        <div className="key-section-heading">
          <div>
            <h2 id="key-title">API Keys</h2>
            <p>{ready ? `当前共有 ${channelKeys.length} 个调用令牌。` : '选择经济版、官方版或智能路由创建调用凭证。'}</p>
          </div>
          <button
            type="button"
            className="primary-button key-create-button"
            onClick={openCreate}
          >
            <Plus size={18} aria-hidden="true" />
            创建令牌
          </button>
        </div>

        {channelKeys.length === 0 ? (
          <div className="key-empty">
            <div className="key-empty-mark">
              <KeyRound size={30} aria-hidden="true" />
            </div>
            <div>
              <strong>尚未创建 Key</strong>
              <span>创建后即可配置到兼容 OpenAI API 的客户端。</span>
            </div>
            <button type="button" className="secondary-button" onClick={openCreate}>
              <Plus size={17} aria-hidden="true" />
              创建第一个 Key
            </button>
          </div>
        ) : (
          <div className="key-list">
            <div className="key-list-header" aria-hidden="true">
              <span>名称与权限</span>
              <span>API Key</span>
              <span>操作</span>
            </div>
            {channelKeys.map((key) => {
              const fullKey = revealed[key.id]
              const displayKey = withKeyPrefix(fullKey || key.key)
              const channel = getTokenPlanKeyRoute(key.group)
              return (
                <article className="key-row" key={key.id}>
                  <div className="key-meta">
                    <span
                      className={`key-status ${key.status === 1 ? '' : 'is-disabled'}`}
                      aria-label={key.status === 1 ? '可用' : '不可用'}
                    />
                    <div>
                      <strong>{key.name}</strong>
                      <span className="key-facts">
                        <small className={`channel-badge is-${channel.id}`}>{channel.name}</small>
                        <small>{formatExpiry(key.expired_time)}</small>
                        <small>{formatQuota(key, quotaPerUnit)}</small>
                        {key.model_limits_enabled && (
                          <small>{countModels(key.model_limits)} 个模型</small>
                        )}
                        {key.allow_ips?.trim() && <small>IP 已限制</small>}
                      </span>
                    </div>
                  </div>
                  <code>{displayKey}</code>
                  <div className="icon-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => void handleReveal(key)}
                      aria-label={fullKey ? '隐藏完整 Key' : '显示完整 Key'}
                      title={fullKey ? '隐藏完整 Key' : '显示完整 Key'}
                    >
                      {fullKey ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                    <button
                      type="button"
                      className="icon-button primary-icon"
                      onClick={() => void handleCopy(key)}
                      aria-label="复制 Key"
                      title="复制 Key"
                    >
                      {copiedId === key.id ? <Check size={18} /> : <Copy size={18} />}
                    </button>
                    <button
                      type="button"
                      className="icon-button danger-icon"
                      onClick={() => setDeleteTarget(key)}
                      aria-label={`删除 ${key.name}`}
                      title="删除 Key"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </article>
              )
            })}
            <div className="key-list-footer">
              <span>完整 Key 仅在主动查看时从 OmniRouters 获取。</span>
              <button type="button" className="text-button" onClick={onTopup}>
                <WalletCards size={16} aria-hidden="true" />
                充值余额
              </button>
            </div>
          </div>
        )}
      </section>

      {createOpen && (
        <CreateKeyDialog
          busy={busy === 'create'}
          quotaPerUnit={quotaPerUnit}
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreate}
        />
      )}

      {deleteTarget && (
        <DeleteKeyDialog
          apiKey={deleteTarget}
          busy={busy === 'delete'}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  )
}

function CreateKeyDialog({
  busy,
  quotaPerUnit,
  onClose,
  onCreate,
}: {
  busy: boolean
  quotaPerUnit: number
  onClose: () => void
  onCreate: (input: ApiKeyCreateInput) => Promise<void>
}) {
  const [group, setGroup] = useState<TokenPlanKeyGroup>('TokenPlan')
  const [name, setName] = useState('经济版 Key')
  const [expiry, setExpiry] = useState<ExpiryPreset>('permanent')
  const [customExpiry, setCustomExpiry] = useState('')
  const [unlimitedQuota, setUnlimitedQuota] = useState(true)
  const [quota, setQuota] = useState('10')
  const [limitModels, setLimitModels] = useState(false)
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [modelSearch, setModelSearch] = useState('')
  const [allowIps, setAllowIps] = useState('')
  const [crossGroupRetry, setCrossGroupRetry] = useState(true)
  const [autoGroups, setAutoGroups] = useState<ChannelGroup[]>(() => [...CHANNEL_GROUPS])
  const [formError, setFormError] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [modelsLoading, setModelsLoading] = useState(true)
  const [modelsError, setModelsError] = useState('')

  useEffect(() => {
    let active = true
    setModelsLoading(true)
    setModelsError('')
    setModels([])
    setSelectedModels([])
    void getUserModels(group)
      .then((items) => {
        if (active) setModels([...new Set(items)].sort((a, b) => a.localeCompare(b)))
      })
      .catch((error) => {
        if (active) setModelsError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setModelsLoading(false)
      })
    return () => {
      active = false
    }
  }, [group])
  const filteredModels = useMemo(() => {
    const query = modelSearch.trim().toLowerCase()
    return query
      ? models.filter((model) => model.toLowerCase().includes(query))
      : models
  }, [modelSearch, models])

  const handleSubmit = async (event: Event) => {
    event.preventDefault()
    setFormError('')
    const trimmedName = name.trim()
    const quotaAmount = Number(quota)
    const expiredTime = getExpiryTimestamp(expiry, customExpiry)

    if (!trimmedName) {
      setFormError('请输入 Key 名称。')
      return
    }
    if (trimmedName.length > 50) {
      setFormError('Key 名称不能超过 50 个字符。')
      return
    }
    if (expiry === 'custom' && expiredTime <= Math.floor(Date.now() / 1000)) {
      setFormError('请选择未来的过期日期。')
      return
    }
    if (!unlimitedQuota && (!Number.isFinite(quotaAmount) || quotaAmount <= 0)) {
      setFormError('请输入大于 $0 的可用额度。')
      return
    }
    if (limitModels && selectedModels.length === 0) {
      setFormError('请至少选择一个可用模型。')
      return
    }

    try {
      await onCreate({
        group,
        name: trimmedName,
        expired_time: expiredTime,
        remain_quota: unlimitedQuota ? 0 : Math.round(quotaAmount * quotaPerUnit),
        unlimited_quota: unlimitedQuota,
        model_limits_enabled: limitModels,
        model_limits: limitModels ? selectedModels.join(',') : '',
        allow_ips: allowIps.trim(),
        auto_groups: group === 'auto' ? autoGroups : undefined,
        cross_group_retry: group === 'auto' ? crossGroupRetry : false,
      })
    } catch (error) {
      setFormError(getErrorMessage(error))
    }
  }

  const toggleModel = (model: string) => {
    setSelectedModels((current) =>
      current.includes(model)
        ? current.filter((item) => item !== model)
        : [...current, model],
    )
  }

  const selectGroup = (nextGroup: TokenPlanKeyGroup) => {
    const currentDefault = `${getTokenPlanKeyRoute(group).name} Key`
    if (name === currentDefault) setName(`${getTokenPlanKeyRoute(nextGroup).name} Key`)
    setGroup(nextGroup)
  }

  const swapAutoGroups = () => {
    setAutoGroups((current) => [...current].reverse())
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => {
      if (!busy && event.target === event.currentTarget) onClose()
    }}>
      <div className="key-dialog" role="dialog" aria-modal="true" aria-labelledby="create-key-title">
        <header className="dialog-header">
          <div>
            <span className="eyebrow">NEW API KEY</span>
            <h2 id="create-key-title">创建令牌</h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} disabled={busy} aria-label="关闭">
            <X size={19} />
          </button>
        </header>

        <form className="key-create-form" onSubmit={handleSubmit}>
          <section className="key-form-section">
            <div className="key-form-title">
              <span>基本信息</span>
              <small>选择此 Key 使用的渠道</small>
            </div>
            <fieldset className="channel-selector">
              <legend className="sr-only">调用渠道</legend>
              {[...CHANNELS, SMART_ROUTE].map((channel) => (
                <label className={`channel-option is-${channel.id} ${group === channel.group ? 'is-active' : ''}`} key={channel.group}>
                  <input type="radio" name="channel" value={channel.group} checked={group === channel.group} onChange={() => selectGroup(channel.group)} />
                  <span className="channel-option-head"><strong>{channel.name}</strong><small>{'fallbackRatio' in channel ? `${channel.fallbackRatio.toFixed(2)}×` : 'AUTO'}</small></span>
                  <span>{channel.summary}</span>
                </label>
              ))}
            </fieldset>
            {group === 'auto' && (
              <div className="smart-route-config">
                <div className="smart-route-heading">
                  <span className="setting-icon"><Route size={18} /></span>
                  <span className="smart-route-copy"><strong>智能路由顺序</strong><small>优先使用 {getChannel(autoGroups[0]).name}，不可用时尝试 {getChannel(autoGroups[1]).name}</small></span>
                  <button
                    type="button"
                    className="icon-button smart-route-swap"
                    onClick={swapAutoGroups}
                    aria-label="交换智能路由优先级"
                    title="交换优先级"
                  >
                    <ArrowRightLeft size={17} />
                  </button>
                </div>
                <div className="smart-route-path" aria-label="智能路由分组顺序">
                  {autoGroups.map((channelGroup, index) => {
                    const channel = getChannel(channelGroup)
                    return (
                    <span key={channel.group}><i>{index + 1}</i><strong>{channel.name}</strong><small>{channel.group}</small></span>
                    )
                  })}
                </div>
                <div className="setting-row smart-retry-row">
                  <span className="setting-icon"><ShieldCheck size={18} /></span>
                  <span><strong>跨分组重试</strong><small>当前分组路由失败时，自动尝试下一个分组</small></span>
                  <label className="switch-control">
                    <input type="checkbox" checked={crossGroupRetry} onChange={(event) => setCrossGroupRetry(event.currentTarget.checked)} />
                    <span aria-hidden="true" />
                    <span className="sr-only">跨分组重试</span>
                  </label>
                </div>
              </div>
            )}
            <label className="key-field">
              <span>名称</span>
              <input
                autoFocus
                type="text"
                maxLength={50}
                value={name}
                onInput={(event) => setName(event.currentTarget.value)}
                placeholder="例如：开发环境"
                required
              />
              <small>{name.length}/50</small>
            </label>

            <fieldset className="key-fieldset">
              <legend>过期时间</legend>
              <div className="choice-row">
                {(['permanent', '7', '30', '90', 'custom'] as ExpiryPreset[]).map((option) => (
                  <label className={expiry === option ? 'is-active' : ''} key={option}>
                    <input type="radio" name="expiry" value={option} checked={expiry === option} onChange={() => setExpiry(option)} />
                    <span>{expiryLabel(option)}</span>
                  </label>
                ))}
              </div>
              {expiry === 'custom' && (
                <input
                  className="date-input"
                  type="date"
                  min={tomorrowDate()}
                  value={customExpiry}
                  onInput={(event) => setCustomExpiry(event.currentTarget.value)}
                  required
                />
              )}
            </fieldset>
          </section>

          <section className="key-form-section">
            <div className="setting-row">
              <span className="setting-icon"><InfinityIcon size={18} /></span>
              <span><strong>无限额度</strong><small>关闭后可设置此 Key 的独立美元额度</small></span>
              <label className="switch-control">
                <input type="checkbox" checked={unlimitedQuota} onChange={(event) => setUnlimitedQuota(event.currentTarget.checked)} />
                <span aria-hidden="true" />
                <span className="sr-only">无限额度</span>
              </label>
            </div>
            {!unlimitedQuota && (
              <label className="key-field quota-field">
                <span>可用额度 / USD</span>
                <div><span>$</span><input type="number" min="0.01" step="0.01" inputMode="decimal" value={quota} onInput={(event) => setQuota(event.currentTarget.value)} required /></div>
              </label>
            )}
          </section>

          <section className="key-form-section">
            <div className="setting-row">
              <span className="setting-icon"><ShieldCheck size={18} /></span>
              <span><strong>限制可用模型</strong><small>默认允许{getTokenPlanKeyRoute(group).name}内的全部模型</small></span>
              <label className="switch-control">
                <input type="checkbox" checked={limitModels} onChange={(event) => setLimitModels(event.currentTarget.checked)} />
                <span aria-hidden="true" />
                <span className="sr-only">限制可用模型</span>
              </label>
            </div>
            {limitModels && (
              <div className="model-picker">
                <label className="model-search">
                  <Search size={16} aria-hidden="true" />
                  <input type="search" value={modelSearch} onInput={(event) => setModelSearch(event.currentTarget.value)} placeholder="搜索模型" />
                  {selectedModels.length > 0 && <small>已选 {selectedModels.length}</small>}
                </label>
                <div className="model-options">
                  {modelsLoading ? (
                    <span className="model-picker-empty"><LoaderCircle className="spin" size={17} />正在获取模型</span>
                  ) : filteredModels.length === 0 ? (
                    <span className="model-picker-empty">
                      {modelsError || (models.length === 0 ? '暂无可选模型' : '没有匹配的模型')}
                    </span>
                  ) : (
                    filteredModels.map((model) => (
                      <label className="model-option" key={model}>
                        <input type="checkbox" checked={selectedModels.includes(model)} onChange={() => toggleModel(model)} />
                        <span>{model}</span>
                        {selectedModels.includes(model) && <Check size={15} />}
                      </label>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="key-form-section">
            <label className="key-field">
              <span>IP 白名单 <small>可选</small></span>
              <textarea value={allowIps} onInput={(event) => setAllowIps(event.currentTarget.value)} rows={3} placeholder={'每行一个 IP 或 CIDR，例如：\n203.0.113.10\n10.0.0.0/24'} />
              <small>留空则不限制访问来源</small>
            </label>
          </section>

          {formError && <p className="dialog-error" role="alert">{formError}</p>}

          <footer className="dialog-actions">
            <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>取消</button>
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={18} /> : <Plus size={18} />}
              创建令牌
            </button>
          </footer>
        </form>
      </div>
    </div>
  )
}

function DeleteKeyDialog({
  apiKey,
  busy,
  onClose,
  onConfirm,
}: {
  apiKey: ApiKey
  busy: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  return (
    <div className="dialog-backdrop delete-backdrop" onMouseDown={(event) => {
      if (!busy && event.target === event.currentTarget) onClose()
    }}>
      <div className="delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-key-title" aria-describedby="delete-key-description">
        <span className="delete-dialog-icon"><Trash2 size={21} /></span>
        <h2 id="delete-key-title">删除 API Key？</h2>
        <p id="delete-key-description">删除 <strong>{apiKey.name}</strong> 后，使用此 Key 的请求会立即失效。</p>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>取消</button>
          <button type="button" className="danger-button" onClick={() => void onConfirm()} disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={18} /> : <Trash2 size={18} />}
            确认删除
          </button>
        </div>
      </div>
    </div>
  )
}

function getExpiryTimestamp(expiry: ExpiryPreset, customExpiry: string): number {
  if (expiry === 'permanent') return -1
  if (expiry === 'custom') {
    if (!customExpiry) return 0
    return Math.floor(new Date(`${customExpiry}T23:59:59`).getTime() / 1000)
  }
  return Math.floor(Date.now() / 1000) + Number(expiry) * 24 * 60 * 60
}

function expiryLabel(expiry: ExpiryPreset): string {
  const labels: Record<ExpiryPreset, string> = {
    permanent: '永久',
    '7': '7 天',
    '30': '30 天',
    '90': '90 天',
    custom: '自定义',
  }
  return labels[expiry]
}

function tomorrowDate(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatExpiry(expiredTime: number): string {
  if (expiredTime === -1) return '永久有效'
  return `${new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(expiredTime * 1000)} 到期`
}

function formatQuota(key: ApiKey, quotaPerUnit: number): string {
  if (key.unlimited_quota) return '无限额度'
  return `${formatUsd(quotaToUsd(key.remain_quota || 0, quotaPerUnit))} 剩余`
}

function countModels(modelLimits: string): number {
  return modelLimits.split(',').filter(Boolean).length
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Key 操作失败，请稍后重试。'
}

function withKeyPrefix(key: string): string {
  return key.startsWith('sk-') ? key : `sk-${key}`
}
