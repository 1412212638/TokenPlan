import type { ComponentChildren } from 'preact'
import {
  ArrowRight,
  BarChart3,
  Check,
  Gauge,
  GitBranch,
  KeyRound,
  Layers3,
  Route,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-preact'
import { PublicHeader } from './PublicHeader'

interface FeatureItem {
  index: string
  title: string
  description: string
  detail: string
  icon: ComponentChildren
}

const FEATURES: FeatureItem[] = [
  {
    index: '01',
    title: '一个 Key，连接主流模型',
    description: '在同一套账户和余额体系下调用 OpenAI、Claude、Gemini 等模型。',
    detail: '减少重复注册、充值和维护多套凭据的成本。',
    icon: <Layers3 size={20} />,
  },
  {
    index: '02',
    title: '兼容常用 API 协议',
    description: '提供 OpenAI、Anthropic 与 Gemini 兼容入口，接入现有客户端和开发工具。',
    detail: '保留熟悉的请求格式，只需要替换 Base URL 与 API Key。',
    icon: <TerminalSquare size={20} />,
  },
  {
    index: '03',
    title: '按场景选择调用路线',
    description: '经济版、官方版与智能路由分别覆盖成本、稳定性和自动容错需求。',
    detail: '每个 Key 独立选择路线，不必为整个账户固定一种策略。',
    icon: <Route size={20} />,
  },
  {
    index: '04',
    title: '细粒度管理 API Key',
    description: '可设置名称、有效期、配额、模型范围和 IP 白名单。',
    detail: '为不同项目或环境分配独立 Key，权限边界更清晰。',
    icon: <KeyRound size={20} />,
  },
  {
    index: '05',
    title: '实时查看调用记录',
    description: '使用日志集中展示模型、Token、消费金额、响应时间和请求结果。',
    detail: '定位异常调用，掌握每一笔 API 消耗。',
    icon: <BarChart3 size={20} />,
  },
  {
    index: '06',
    title: '价格随模型配置同步',
    description: '模型价格按供应商分类展示，并根据当前渠道计算实际调用价格。',
    detail: '在调用前看清输入、输出、缓存与创建缓存价格。',
    icon: <Gauge size={20} />,
  },
]

export function FeaturesPage({
  authenticated,
  onHome,
  onGuides,
  onConsole,
  onWorkflow,
}: {
  authenticated: boolean
  onHome: () => void
  onGuides: () => void
  onConsole: () => void
  onWorkflow: () => void
}) {
  return (
    <div className="site-shell features-page">
      <PublicHeader
        active="features"
        authenticated={authenticated}
        onHome={onHome}
        onGuides={onGuides}
        onFeatures={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onWorkflow={onWorkflow}
        onConsole={onConsole}
      />

      <main>
        <section className="features-hero" aria-labelledby="features-title">
          <div>
            <span className="eyebrow">PRODUCT CAPABILITIES</span>
            <h1 id="features-title">少一点接入成本，<br /><span>多一点调用选择。</span></h1>
          </div>
          <div className="features-hero-copy">
            <p>OmniRouters-TokenPlan 把模型、协议、路由与用量管理放进一个轻量控制台。你只需要创建 Key，然后选择更适合当前项目的调用方式。</p>
            <button className="hero-link" type="button" onClick={onConsole}>
              {authenticated ? '进入控制台' : '开始使用'} <ArrowRight size={18} />
            </button>
          </div>
        </section>

        <section className="features-index" aria-label="产品能力概览">
          <span>UNIFIED ACCESS</span><span>THREE ROUTES</span><span>MULTI-PROTOCOL</span><span>VISIBLE USAGE</span>
        </section>

        <section className="features-list" aria-labelledby="capability-title">
          <header>
            <span className="eyebrow">WHAT YOU GET</span>
            <h2 id="capability-title">为持续调用而设计</h2>
            <p>从第一次配置到日常排查，每一项能力都围绕更少的操作和更清楚的信息展开。</p>
          </header>
          <div>
            {FEATURES.map((feature) => (
              <article key={feature.index}>
                <span className="features-item-index">{feature.index}</span>
                <span className="features-item-icon" aria-hidden="true">{feature.icon}</span>
                <div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <small>{feature.detail}</small>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="routing-section" aria-labelledby="routing-title">
          <header>
            <span className="eyebrow">ROUTING OPTIONS</span>
            <h2 id="routing-title">一项服务，三种调用方式</h2>
            <p>你可以为不同项目分别选择路线，也可以让系统在指定路线之间自动重试。</p>
          </header>
          <div className="routing-table">
            <article>
              <div><Gauge size={19} /><span>01</span></div>
              <h3>经济版</h3>
              <p>依托多源算力整合，在保持可用性的同时优先控制调用成本。</p>
              <ul><li><Check size={14} />价格优先</li><li><Check size={14} />适合高频与批量任务</li></ul>
            </article>
            <article>
              <div><ShieldCheck size={19} /><span>02</span></div>
              <h3>官方版</h3>
              <p>面向对响应稳定性和速度更敏感的生产场景，提供 SLA 保障。</p>
              <ul><li><Check size={14} />高速低延</li><li><Check size={14} />官方渠道</li></ul>
            </article>
            <article>
              <div><GitBranch size={19} /><span>03</span></div>
              <h3>智能路由</h3>
              <p>自定义经济版与官方版的优先顺序，并在需要时开启跨路线重试。</p>
              <ul><li><Check size={14} />顺序可配置</li><li><Check size={14} />失败自动切换</li></ul>
            </article>
          </div>
        </section>

        <section className="features-cta">
          <div><span>READY WHEN YOU ARE</span><h2>选好路线，开始第一次调用。</h2></div>
          <div>
            <button className="secondary-button" type="button" onClick={onGuides}>查看接入教程</button>
            <button className="primary-button" type="button" onClick={onConsole}>{authenticated ? '管理 API Keys' : '登录并创建 Key'} <ArrowRight size={16} /></button>
          </div>
        </section>
      </main>

      <footer className="site-footer features-footer">
        <span>OmniRouters-TokenPlan Features</span>
        <span>ONE KEY · MULTIPLE ROUTES · VISIBLE USAGE</span>
        <button type="button" onClick={onHome}>返回首页</button>
      </footer>
    </div>
  )
}
