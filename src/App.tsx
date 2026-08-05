import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  Check,
  Code2,
  Copy,
  CreditCard,
  Infinity,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Radio,
  RefreshCw,
  Terminal,
  WalletCards,
} from 'lucide-preact'
import {
  getApiKeys,
  getPricing,
  getSelf,
  getStatus,
  getTopupHistory,
  getTopupInfo,
  getUsageLogs,
  logoutUser,
} from './api'
import { clearStoredUserId, getStoredUserId } from './api/client'
import { AuthPanel } from './components/AuthPanel'
import { BrandLogo } from './components/BrandLogo'
import { FeaturesPage } from './components/FeaturesPage'
import { GuidePage } from './components/GuidePage'
import { KeyPanel } from './components/KeyPanel'
import { PricingStrip } from './components/PricingStrip'
import { PublicHeader } from './components/PublicHeader'
import { TopupHistory } from './components/TopupHistory'
import { TopupPanel } from './components/TopupPanel'
import { UsageLogPanel } from './components/UsageLogPanel'
import { formatUsd, getTokenPlanRatio, quotaToUsd } from './lib/format'
import { CHANNELS, getChannelRatio, isTokenPlanApiKey } from './lib/channels'
import type {
  ApiKey,
  PricingData,
  SystemStatus,
  TopupInfo,
  TopupRecord,
  UsageLog,
  User,
} from './types'

type AppRoute = 'home' | 'guides' | 'features' | 'auth' | 'overview' | 'topup' | 'keys' | 'usage' | 'pricing'

interface Notice {
  message: string
  tone: 'neutral' | 'success' | 'error'
}

const routeHashes: Record<AppRoute, string> = {
  home: '#/',
  guides: '#/guides',
  features: '#/features',
  auth: '#/auth',
  overview: '#/console/overview',
  topup: '#/console/topup',
  keys: '#/console/keys',
  usage: '#/console/usage',
  pricing: '#/console/pricing',
}

const consoleRoutes: AppRoute[] = ['overview', 'topup', 'keys', 'usage', 'pricing']

export function App() {
  const [route, setRoute] = useState<AppRoute>(readRoute)
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const [pricing, setPricing] = useState<PricingData | null>(null)
  const [pricingLoading, setPricingLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [records, setRecords] = useState<TopupRecord[]>([])
  const [usageLogs, setUsageLogs] = useState<UsageLog[]>([])
  const [usageLoading, setUsageLoading] = useState(false)
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [topupInfo, setTopupInfo] = useState<TopupInfo | null>(null)
  const [accountLoading, setAccountLoading] = useState(Boolean(getStoredUserId()))
  const [paymentPending, setPaymentPending] = useState(false)
  const [paymentBaseline, setPaymentBaseline] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const noticeTimer = useRef<number>()

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (location.hash === routeHashes[nextRoute]) setRoute(nextRoute)
    else location.hash = routeHashes[nextRoute]
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const showNotice = useCallback(
    (message: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
      window.clearTimeout(noticeTimer.current)
      setNotice({ message, tone })
      noticeTimer.current = window.setTimeout(() => setNotice(null), 6000)
    },
    [],
  )

  const loadAccount = useCallback(async () => {
    setAccountLoading(true)
    try {
      const [self, history, keyPage, paymentInfo, accountPricing, logs] = await Promise.all([
        getSelf(),
        getTopupHistory(),
        getApiKeys(),
        getTopupInfo(),
        getPricing().catch(() => null),
        getUsageLogs().catch(() => ({ items: [], total: 0 })),
      ])
      setUser(self)
      setRecords(history.items || [])
      setKeys((keyPage.items || []).filter(isTokenPlanApiKey))
      setUsageLogs(logs.items || [])
      setTopupInfo(paymentInfo)
      if (accountPricing) setPricing(accountPricing)
      return { self, history }
    } catch (error) {
      const message = error instanceof Error ? error.message : '登录状态已失效。'
      if (message.includes('登录') || message.includes('401')) {
        clearStoredUserId()
        setUser(null)
      }
      throw error
    } finally {
      setAccountLoading(false)
    }
  }, [])

  useEffect(() => {
    const handleHashChange = () => setRoute(readRoute())
    window.addEventListener('hashchange', handleHashChange)

    const payment = new URLSearchParams(location.search).get('payment')
    if (payment && window.opener) {
      window.opener.postMessage(
        { type: 'tokenplan-payment-return', status: payment },
        location.origin,
      )
      window.setTimeout(() => window.close(), 400)
    } else if (payment) {
      history.replaceState({}, '', `${location.pathname}${location.hash}`)
      setPaymentPending(payment === 'success')
      showNotice(
        payment === 'success' ? '支付已返回，正在确认到账。' : '支付已取消。',
        payment === 'success' ? 'success' : 'error',
      )
    }

    const initialize = async () => {
      const [statusResult, pricingResult] = await Promise.allSettled([
        getStatus(),
        getPricing(),
      ])
      if (statusResult.status === 'fulfilled') setStatus(statusResult.value)
      setStatusLoading(false)
      if (pricingResult.status === 'fulfilled') setPricing(pricingResult.value)
      setPricingLoading(false)

      if (getStoredUserId()) {
        try {
          await loadAccount()
        } catch {
          showNotice('登录状态已失效，请重新登录。', 'error')
        }
      }
    }

    void initialize()
    return () => {
      window.removeEventListener('hashchange', handleHashChange)
      window.clearTimeout(noticeTimer.current)
    }
  }, [loadAccount, showNotice])

  useEffect(() => {
    if (accountLoading || statusLoading) return
    if (consoleRoutes.includes(route) && !user) navigate('auth')
    if (route === 'auth' && user) navigate('overview')
  }, [accountLoading, navigate, route, statusLoading, user])

  useEffect(() => {
    const handlePaymentReturn = (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.data?.type !== 'tokenplan-payment-return'
      ) {
        return
      }
      if (event.data.status === 'success') {
        setPaymentPending(true)
        showNotice('支付已完成，正在确认到账。', 'success')
      } else {
        showNotice('支付已取消。', 'error')
      }
    }
    window.addEventListener('message', handlePaymentReturn)
    return () => window.removeEventListener('message', handlePaymentReturn)
  }, [showNotice])

  useEffect(() => {
    if (!paymentPending || !user) return
    let attempts = 0
    const timer = window.setInterval(() => {
      attempts += 1
      void Promise.all([getSelf(), getTopupHistory()])
        .then(([self, history]) => {
          setUser(self)
          setRecords(history.items || [])
          const successCount = (history.items || []).filter(
            (record) => record.status === 'success',
          ).length
          if (successCount > paymentBaseline) {
            setPaymentPending(false)
            showNotice('充值已到账，现在可以创建 API Key。', 'success')
          }
        })
        .catch(() => undefined)
      if (attempts >= 24) {
        window.clearInterval(timer)
        setPaymentPending(false)
        showNotice('到账确认较慢，可稍后手动检查。')
      }
    }, 5000)
    return () => window.clearInterval(timer)
  }, [paymentBaseline, paymentPending, showNotice, user])

  const ratio = getTokenPlanRatio(pricing)
  const officialRatio = getChannelRatio(pricing, 'TokenPlan-Official')
  const quotaPerUnit = status?.quota_per_unit || 500000
  const balance = user ? quotaToUsd(user.quota, quotaPerUnit) : 0
  const usedBalance = user ? quotaToUsd(user.used_quota, quotaPerUnit) : 0

  const handleAuthenticated = async () => {
    await loadAccount()
    navigate('overview')
  }

  const handleLogout = async () => {
    try {
      await logoutUser()
    } finally {
      setUser(null)
      setKeys([])
      setRecords([])
      setUsageLogs([])
      clearStoredUserId()
      navigate('home')
      showNotice('已退出登录。', 'success')
    }
  }

  const handlePaymentStarted = () => {
    setPaymentBaseline(records.filter((record) => record.status === 'success').length)
    setPaymentPending(true)
  }

  const handleRefreshPayment = async () => {
    try {
      const result = await loadAccount()
      const successCount = result.history.items.filter(
        (record) => record.status === 'success',
      ).length
      if (successCount > paymentBaseline) {
        setPaymentPending(false)
        showNotice('充值已到账，现在可以创建 API Key。', 'success')
      } else {
        showNotice('订单仍在处理中。')
      }
    } catch (error) {
      showNotice(getErrorMessage(error), 'error')
    }
  }

  const handleRefreshUsage = async () => {
    setUsageLoading(true)
    try {
      const logs = await getUsageLogs()
      setUsageLogs(logs.items || [])
      showNotice('使用日志已更新。', 'success')
    } catch (error) {
      showNotice(getErrorMessage(error), 'error')
    } finally {
      setUsageLoading(false)
    }
  }

  if (route === 'home') {
    return (
      <LandingPage
        user={user}
        status={status}
        statusLoading={statusLoading}
        navigate={navigate}
        showNotice={showNotice}
      />
    )
  }

  if (route === 'guides') {
    return (
      <GuidePage
        authenticated={Boolean(user)}
        onHome={() => navigate('home')}
        onConsole={() => navigate(user ? 'overview' : 'auth')}
        onFeatures={() => navigate('features')}
        onHomeSection={(id) => {
          navigate('home')
          window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 80)
        }}
        onNotice={showNotice}
      />
    )
  }

  if (route === 'features') {
    return (
      <FeaturesPage
        authenticated={Boolean(user)}
        onHome={() => navigate('home')}
        onGuides={() => navigate('guides')}
        onConsole={() => navigate(user ? 'overview' : 'auth')}
        onWorkflow={() => {
          navigate('home')
          window.setTimeout(() => document.getElementById('how-it-works')?.scrollIntoView(), 80)
        }}
      />
    )
  }

  if (route === 'auth' || (!user && !accountLoading)) {
    return (
      <AuthPage
        status={status}
        statusLoading={statusLoading}
        notice={notice}
        navigate={navigate}
        onAuthenticated={handleAuthenticated}
        onNotice={showNotice}
      />
    )
  }

  if (accountLoading || !user) {
    return <FullPageLoading label="正在同步账户状态" />
  }

  return (
    <ConsoleShell
      route={route}
      user={user}
      balance={balance}
      usedBalance={usedBalance}
      keys={keys}
      records={records}
      usageLogs={usageLogs}
      quotaPerUnit={quotaPerUnit}
      pricing={pricing}
      pricingLoading={pricingLoading}
      topupInfo={topupInfo}
      paymentPending={paymentPending}
      notice={notice}
      navigate={navigate}
      onLogout={handleLogout}
      onPaymentStarted={handlePaymentStarted}
      onRefreshPayment={handleRefreshPayment}
      onRefreshUsage={handleRefreshUsage}
      usageLoading={usageLoading}
      onKeysChange={setKeys}
      onNotice={showNotice}
    />
  )
}

function LandingPage({
  user,
  status,
  statusLoading,
  navigate,
  showNotice,
}: {
  user: User | null
  status: SystemStatus | null
  statusLoading: boolean
  navigate: (route: AppRoute) => void
  showNotice: (message: string, tone?: 'neutral' | 'success' | 'error') => void
}) {
  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="site-shell">
      <PublicHeader
        authenticated={Boolean(user)}
        onHome={() => scrollTo('top')}
        onGuides={() => navigate('guides')}
        onFeatures={() => navigate('features')}
        onWorkflow={() => scrollTo('how-it-works')}
        onConsole={() => navigate(user ? 'overview' : 'auth')}
      />

      <main id="top">
        <section className="hero-band" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="hero-index">
              <Code2 size={17} aria-hidden="true" />
              <span>AI API FOR BUILDERS · PAY AS YOU GO</span>
            </div>
            <h1 id="hero-title">
              主流模型，
              <br />
              <span>一个 Key 接入</span>
            </h1>
            <p>
              一个 API Key，接入 OpenAI、Claude、Gemini 和更多模型。按实际用量计费，
              不订阅、不锁定套餐。
            </p>
            <div className="hero-actions">
              <button className="hero-link" onClick={() => navigate(user ? 'overview' : 'auth')}>
                {user ? '进入控制台' : '免费注册'}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button className="hero-secondary" onClick={() => navigate('guides')}>
                查看接入教程
              </button>
            </div>
            <div className="hero-facts" aria-label="OmniRouters-TokenPlan 特点">
              <span><Check size={14} />无需订阅</span>
              <span><Check size={14} />余额永久有效</span>
              <span><Check size={14} />多协议兼容</span>
            </div>
          </div>

          <div id="connect" className="connection-demo">
            <div className="connection-copy">
              <span className="eyebrow">QUICK START</span>
              <h2>创建 Key，直接开始调用</h2>
              <p>选择客户端协议，填入对应地址和 Key，无需安装额外程序。</p>
            </div>
            <div className="terminal-card" aria-label="API 接入配置示例">
              <div className="terminal-bar">
                <div aria-hidden="true"><i /><i /><i /></div>
                <span>API CONFIG</span>
                <Terminal size={15} aria-hidden="true" />
              </div>
              <div className="terminal-content">
                <span className="terminal-comment"># OpenAI-compatible client</span>
                <div className="config-line">
                  <span>BASE URL</span>
                  <code>https://omnirouters.com/v1</code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText('https://omnirouters.com/v1')
                      showNotice('API 地址已复制。', 'success')
                    }}
                    aria-label="复制 API 地址"
                  >
                    <Copy size={15} />
                  </button>
                </div>
                <div className="config-line">
                  <span>API KEY</span>
                  <code>sk-tokenplan-••••••••</code>
                  <KeyRound size={15} aria-hidden="true" />
                </div>
                <div className="config-line config-line-endpoint">
                  <span>ENDPOINT</span>
                  <code>/v1/chat/completions</code>
                  <ArrowRight size={15} aria-hidden="true" />
                </div>
                <div className="terminal-ready">
                  <span /> READY TO CONNECT
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="advantages" className="value-band" aria-labelledby="value-title">
          <div className="section-intro">
            <span className="eyebrow">SIMPLE BY DESIGN</span>
            <h2 id="value-title">把调用这件事，做得更简单</h2>
            <p>账户、余额、渠道和 Key 都在一个轻量控制台里完成。</p>
          </div>
          <div className="value-grid">
            <article>
              <CreditCard size={22} aria-hidden="true" /><span>01</span>
              <h3>按实际用量计费</h3><p>没有固定套餐，只为真实产生的模型调用付费。</p>
            </article>
            <article>
              <Infinity size={24} aria-hidden="true" /><span>02</span>
              <h3>余额永久有效</h3><p>不按月清零，不设到期时间，也不会自动续费。</p>
            </article>
            <article>
              <KeyRound size={22} aria-hidden="true" /><span>03</span>
              <h3>两种调用渠道</h3><p>经济版追求更优价格，官方版提供 SLA 保障与高速低延。</p>
            </article>
          </div>
          <div className="channel-showcase" aria-label="渠道对比">
            {CHANNELS.map((channel) => (
              <article className={`is-${channel.id}`} key={channel.group}>
                <div><span>{channel.id === 'economy' ? 'VALUE' : 'ASSURED'}</span><strong>{channel.name}</strong></div>
                <p>{channel.summary}。</p>
                <ul>{channel.features.map((feature) => <li key={feature}><Check size={13} />{feature}</li>)}</ul>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="steps-band" aria-labelledby="steps-title">
          <div className="steps-heading">
            <span className="eyebrow">HOW IT WORKS</span>
            <h2 id="steps-title">从注册到开始调用，只要四步</h2>
          </div>
          <ol className="landing-steps">
            <li><span>01</span><strong>注册账户</strong><p>创建或登录 OmniRouters 账户。</p></li>
            <li><span>02</span><strong>充值美元</strong><p>输入任意整数金额并完成支付。</p></li>
            <li><span>03</span><strong>选择路由</strong><p>创建经济版、官方版或智能路由 Key。</p></li>
            <li><span>04</span><strong>配置客户端</strong><p>填入 Base URL 和 API Key。</p></li>
          </ol>
          <button className="steps-action" onClick={() => navigate(user ? 'overview' : 'auth')}>
            {user ? '进入控制台' : '现在开始'} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </section>
      </main>

      <footer className="site-footer">
        <span>OmniRouters-TokenPlan</span>
        <span className={`footer-status ${!statusLoading && !status ? 'is-offline' : ''}`}>
          <i /> {statusLoading ? '正在连接' : status ? 'OmniRouters 已连接' : '服务暂不可用'}
        </span>
        <span>USD · NO EXPIRY · PAY AS YOU GO</span>
      </footer>
    </div>
  )
}

function AuthPage({
  status,
  statusLoading,
  notice,
  navigate,
  onAuthenticated,
  onNotice,
}: {
  status: SystemStatus | null
  statusLoading: boolean
  notice: Notice | null
  navigate: (route: AppRoute) => void
  onAuthenticated: () => Promise<void>
  onNotice: (message: string, tone?: 'success' | 'error') => void
}) {
  return (
    <div className="auth-page">
      <PublicHeader
        authenticated={false}
        onHome={() => navigate('home')}
        onGuides={() => navigate('guides')}
        onFeatures={() => navigate('features')}
        onWorkflow={() => {
          navigate('home')
          window.setTimeout(() => document.getElementById('how-it-works')?.scrollIntoView(), 80)
        }}
        onConsole={() => document.querySelector('.auth-workspace')?.scrollIntoView({ behavior: 'smooth' })}
      />
      <main className="auth-main">
        <section className="auth-story" aria-labelledby="auth-story-title">
          <div>
            <span className="eyebrow">ONE ACCOUNT · EVERY MODEL</span>
            <h1 id="auth-story-title">连接模型，<br /><span>从一个账户开始。</span></h1>
            <p>统一管理 API Key、调用路线与使用记录，让每个项目都能用更合适的方式访问模型。</p>
          </div>
          <div className="auth-signal" aria-label="OmniRouters-TokenPlan 接入能力">
            <div className="auth-signal-head"><span>ACCESS LAYER</span><i>LIVE</i></div>
            <div className="auth-signal-route">
              <span><BrandLogo /><strong>OmniRouters-TokenPlan Key</strong></span>
              <i />
              <span><code>01</code><strong>OpenAI</strong></span>
              <span><code>02</code><strong>Claude</strong></span>
              <span><code>03</code><strong>Gemini</strong></span>
            </div>
            <div className="auth-signal-meta">
              <span><Check size={13} />多协议兼容</span>
              <span><Check size={13} />路由可配置</span>
              <span><Check size={13} />用量可追踪</span>
            </div>
          </div>
        </section>
        <section className="auth-workspace" aria-label="账户登录与注册">
          <div className="auth-intro">
            <span className="eyebrow">ACCOUNT ACCESS</span>
            <h2>进入 OmniRouters-TokenPlan</h2>
            <p>登录现有账户，或创建一个新账户。</p>
          </div>
          {notice && <NoticeBanner notice={notice} />}
          {statusLoading ? (
            <div className="auth-state"><RefreshCw className="spin" size={20} />正在连接 OmniRouters</div>
          ) : !status ? (
            <ConnectionPanel />
          ) : (
            <AuthPanel status={status} onAuthenticated={onAuthenticated} onNotice={onNotice} />
          )}
        </section>
      </main>
      <span className="auth-footnote">Powered by OmniRouters</span>
    </div>
  )
}

function ConsoleShell({
  route,
  user,
  balance,
  usedBalance,
  keys,
  records,
  usageLogs,
  quotaPerUnit,
  pricing,
  pricingLoading,
  topupInfo,
  paymentPending,
  notice,
  navigate,
  onLogout,
  onPaymentStarted,
  onRefreshPayment,
  onRefreshUsage,
  usageLoading,
  onKeysChange,
  onNotice,
}: {
  route: AppRoute
  user: User
  balance: number
  usedBalance: number
  keys: ApiKey[]
  records: TopupRecord[]
  usageLogs: UsageLog[]
  quotaPerUnit: number
  pricing: PricingData | null
  pricingLoading: boolean
  topupInfo: TopupInfo | null
  paymentPending: boolean
  notice: Notice | null
  navigate: (route: AppRoute) => void
  onLogout: () => Promise<void>
  onPaymentStarted: () => void
  onRefreshPayment: () => Promise<void>
  onRefreshUsage: () => Promise<void>
  usageLoading: boolean
  onKeysChange: (keys: ApiKey[]) => void
  onNotice: (message: string, tone?: 'success' | 'error') => void
}) {
  const currentRoute = consoleRoutes.includes(route) ? route : 'overview'
  const titles: Record<string, { kicker: string; title: string; description: string }> = {
    overview: { kicker: 'OVERVIEW', title: '概览', description: '账户、余额和 API Key 状态。' },
    topup: { kicker: 'BALANCE', title: '充值', description: '输入整数美元金额并查看充值记录。' },
    keys: { kicker: 'ACCESS', title: 'API Keys', description: '创建和管理经济版、官方版与智能路由调用凭证。' },
    usage: { kicker: 'ACTIVITY', title: '使用日志', description: '查看两个渠道的调用、Token 消耗和费用。' },
    pricing: { kicker: 'PRICING', title: '模型价格', description: '查看经济版与官方版当前的实时模型价格。' },
  }
  const title = titles[currentRoute]

  return (
    <div className="console-shell">
      <header className="console-product-header product-header">
        <button className="brand-lockup brand-button" onClick={() => navigate('home')}>
          <BrandLogo />
          <span className="public-brand-copy"><strong>OmniRouters-TokenPlan</strong></span>
        </button>
        <div className="console-product-location" aria-label="当前位置">
          <span>控制台</span><i>/</i><strong>{title.title}</strong>
        </div>
        <div className="console-product-user">
          <span><strong>{user.display_name || user.username}</strong><small>{formatUsd(balance)} 可用</small></span>
          <button onClick={() => void onLogout()} aria-label="退出登录" title="退出登录"><LogOut size={16} /></button>
        </div>
      </header>
      <aside className="console-sidebar">
        <nav className="console-nav" aria-label="控制台导航">
          <ConsoleNavButton route="overview" current={currentRoute} icon={<LayoutDashboard size={17} />} label="概览" navigate={navigate} />
          <ConsoleNavButton route="topup" current={currentRoute} icon={<WalletCards size={17} />} label="充值" navigate={navigate} />
          <ConsoleNavButton route="keys" current={currentRoute} icon={<KeyRound size={17} />} label="API Keys" navigate={navigate} />
          <ConsoleNavButton route="usage" current={currentRoute} icon={<Activity size={17} />} label="使用日志" navigate={navigate} />
          <ConsoleNavButton route="pricing" current={currentRoute} icon={<BadgeDollarSign size={17} />} label="模型价格" navigate={navigate} />
        </nav>
        <div className="console-sidebar-footer">
          <button onClick={() => navigate('guides')}><Terminal size={16} /><span>接入教程</span></button>
          <button onClick={() => navigate('home')}><ArrowRight size={16} /><span>返回站点</span></button>
        </div>
      </aside>

      <main className="console-main">
        <header className="console-header">
          <div><span className="eyebrow">{title.kicker}</span><h1>{title.title}</h1><p>{title.description}</p></div>
        </header>

        {notice && <NoticeBanner notice={notice} />}

        <div className={`console-page console-page-${currentRoute}`}>
          {currentRoute === 'overview' && (
            <OverviewPage
              balance={balance}
              usedBalance={usedBalance}
              user={user}
              keys={keys}
              usageLogs={usageLogs}
              quotaPerUnit={quotaPerUnit}
              navigate={navigate}
            />
          )}
          {currentRoute === 'topup' && (
            <>
              <TopupPanel
                info={topupInfo}
                balance={balance}
                pending={paymentPending}
                onPaymentStarted={onPaymentStarted}
                onRefresh={onRefreshPayment}
                onNotice={onNotice}
              />
              <TopupHistory records={records} />
            </>
          )}
          {currentRoute === 'keys' && (
            <KeyPanel
              keys={keys}
              ready={keys.length > 0}
              quotaPerUnit={quotaPerUnit}
              onKeysChange={onKeysChange}
              onTopup={() => navigate('topup')}
              onNotice={onNotice}
            />
          )}
          {currentRoute === 'usage' && (
            <UsageLogPanel
              logs={usageLogs}
              quotaPerUnit={quotaPerUnit}
              limit={50}
              standalone
              loading={usageLoading}
              onRefresh={onRefreshUsage}
            />
          )}
          {currentRoute === 'pricing' && (
            <PricingStrip pricing={pricing} loading={pricingLoading} />
          )}
        </div>
      </main>
    </div>
  )
}

function OverviewPage({
  balance,
  usedBalance,
  user,
  keys,
  usageLogs,
  quotaPerUnit,
  navigate,
}: {
  balance: number
  usedBalance: number
  user: User
  keys: ApiKey[]
  usageLogs: UsageLog[]
  quotaPerUnit: number
  navigate: (route: AppRoute) => void
}) {
  return (
    <>
      <section className="overview-grid" aria-label="账户数据">
        <article className="overview-card is-primary">
          <span>AVAILABLE BALANCE</span><strong>{formatUsd(balance)}</strong><p>余额永久有效</p>
        </article>
        <article className="overview-card">
          <span>USED BALANCE</span><strong>{formatUsd(usedBalance)}</strong><p>累计 API 消费</p>
        </article>
        <article className="overview-card">
          <span>API REQUESTS</span><strong>{user.request_count || 0}</strong><p>累计请求次数</p>
        </article>
        <article className="overview-card">
          <span>ACCESS CHANNELS</span><strong>2</strong><p>经济版 · 官方版</p>
        </article>
      </section>

      <section className="overview-action-card">
        <div><span className="eyebrow">NEXT ACTION</span><h2>{keys.length ? '继续使用你的 API Key' : balance > 0 ? '创建你的第一个 API Key' : '先为账户充值余额'}</h2><p>{keys.length ? `当前共有 ${keys.length} 个 Key，可以随时查看和复制。` : balance > 0 ? '创建时可选择经济版、官方版或智能路由。' : '充值多少到账多少，仅支持整数美元。'}</p></div>
        <button className="primary-button" onClick={() => navigate(keys.length || balance > 0 ? 'keys' : 'topup')}>
          {keys.length || balance > 0 ? <KeyRound size={17} /> : <WalletCards size={17} />}
          {keys.length ? '管理 Keys' : balance > 0 ? '创建 Key' : '前往充值'}
        </button>
      </section>

      <UsageLogPanel logs={usageLogs} quotaPerUnit={quotaPerUnit} />
    </>
  )
}

function ConsoleNavButton({
  route,
  current,
  icon,
  label,
  navigate,
}: {
  route: AppRoute
  current: AppRoute
  icon: preact.ComponentChildren
  label: string
  navigate: (route: AppRoute) => void
}) {
  return <button className={current === route ? 'is-active' : ''} onClick={() => navigate(route)}>{icon}<span>{label}</span></button>
}

function NoticeBanner({ notice }: { notice: Notice }) {
  return <div className={`notice notice-${notice.tone}`} role="status" aria-live="polite"><span />{notice.message}</div>
}

function ConnectionPanel() {
  return (
    <div className="connection-panel" role="alert">
      <Radio size={28} aria-hidden="true" />
      <h2>暂时无法连接 OmniRouters</h2>
      <p>请检查跨域配置或网络连接，然后重试。</p>
      <button type="button" className="primary-button" onClick={() => location.reload()}><RefreshCw size={17} />重新连接</button>
    </div>
  )
}

function FullPageLoading({ label }: { label: string }) {
  return <div className="full-page-loading"><BrandMark /><RefreshCw className="spin" size={20} /><span>{label}</span></div>
}

function BrandMark() {
  return <BrandLogo />
}

function readRoute(): AppRoute {
  const hash = location.hash || '#/'
  const entry = Object.entries(routeHashes).find(([, value]) => value === hash)
  return (entry?.[0] as AppRoute | undefined) || 'home'
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后重试。'
}
