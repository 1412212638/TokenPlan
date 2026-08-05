import { useMemo, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import {
  ArrowRight,
  Bot,
  Check,
  ChevronRight,
  Command,
  Copy,
  FileCode2,
  KeyRound,
  MonitorCog,
  Sparkles,
  Terminal,
} from 'lucide-preact'
import { CLAUDE_API_BASE_URL, GEMINI_API_BASE_URL, OPENAI_API_BASE_URL } from '../api/client'
import { PublicHeader } from './PublicHeader'

type GuideId = 'codex-cli' | 'claude-code' | 'codex-app' | 'gemini-cli' | 'openclaw'

interface GuideStep {
  title: string
  description: string
  code?: string
  filename?: string
  note?: string
}

interface Guide {
  id: GuideId
  name: string
  shortName: string
  category: string
  status: 'verified' | 'compatible'
  description: string
  baseUrl: string
  icon: ComponentChildren
  steps: GuideStep[]
}

const CODEX_CONFIG = `model_provider = "tokenplan"
model = "gpt-5.6-sol"

[model_providers.tokenplan]
name = "OmniRouters-TokenPlan"
base_url = "${OPENAI_API_BASE_URL}"
env_key = "TOKENPLAN_API_KEY"
wire_api = "responses"`

const GUIDES: Guide[] = [
  {
    id: 'codex-cli',
    name: 'OpenAI Codex CLI',
    shortName: 'Codex CLI',
    category: '编程智能体',
    status: 'verified',
    description: '通过自定义模型提供商连接 Responses API，适合终端中的代码编写、重构与审查。',
    baseUrl: OPENAI_API_BASE_URL,
    icon: <Terminal size={19} />,
    steps: [
      {
        title: '安装 Codex CLI',
        description: '需要 Node.js 18 或更高版本。已经安装时可跳过这一步。',
        code: 'npm install -g @openai/codex',
      },
      {
        title: '设置 OmniRouters-TokenPlan Key',
        description: '将 Key 放入环境变量，避免直接写入配置文件。',
        code: `# macOS / Linux
export TOKENPLAN_API_KEY="sk-your-tokenplan-key"

# Windows PowerShell
$env:TOKENPLAN_API_KEY="sk-your-tokenplan-key"`,
      },
      {
        title: '添加模型提供商',
        description: '这是用户级配置，请写入 Codex Home 下的 config.toml。',
        filename: '~/.codex/config.toml',
        code: CODEX_CONFIG,
        note: 'model_providers 属于用户级配置，不要放进项目内的 .codex/config.toml。',
      },
      {
        title: '验证连接',
        description: '在任意项目目录运行一次非交互请求，收到模型响应即表示配置完成。',
        code: 'codex exec "只回复 READY"',
      },
    ],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    shortName: 'Claude Code',
    category: '编程智能体',
    status: 'verified',
    description: '使用 Anthropic 兼容入口连接 Claude Code，保留原生终端工作流。',
    baseUrl: CLAUDE_API_BASE_URL,
    icon: <Bot size={19} />,
    steps: [
      {
        title: '安装 Claude Code',
        description: '使用 npm 安装官方命令行工具。',
        code: 'npm install -g @anthropic-ai/claude-code',
      },
      {
        title: '配置兼容地址与 Key',
        description: '环境变量只对当前终端会话生效；长期使用时可写入 Shell 配置。',
        code: `# macOS / Linux
export ANTHROPIC_BASE_URL="${CLAUDE_API_BASE_URL}"
export ANTHROPIC_AUTH_TOKEN="sk-your-tokenplan-key"

# Windows PowerShell
$env:ANTHROPIC_BASE_URL="${CLAUDE_API_BASE_URL}"
$env:ANTHROPIC_AUTH_TOKEN="sk-your-tokenplan-key"`,
      },
      {
        title: '进入项目',
        description: '切换到代码目录后启动 Claude Code。',
        code: `cd your-project
claude`,
      },
      {
        title: '确认模型可用',
        description: '发送一个只读问题，确认客户端能够读取项目并返回响应。',
        code: '请概括这个项目的技术栈，不要修改文件。',
      },
    ],
  },
  {
    id: 'codex-app',
    name: 'Codex 桌面端',
    shortName: 'Codex App',
    category: '桌面工具',
    status: 'compatible',
    description: '桌面端与 Codex CLI 使用同一套用户级模型提供商配置，适合可视化任务管理。',
    baseUrl: OPENAI_API_BASE_URL,
    icon: <MonitorCog size={19} />,
    steps: [
      {
        title: '关闭正在运行的 Codex',
        description: '配置文件会在应用启动时读取，修改前先退出桌面端。',
      },
      {
        title: '写入用户级配置',
        description: '将 OmniRouters-TokenPlan 配置添加到 Codex Home 的 config.toml。',
        filename: '~/.codex/config.toml',
        code: CODEX_CONFIG,
      },
      {
        title: '配置系统环境变量',
        description: '桌面应用需要从系统环境读取 TOKENPLAN_API_KEY，设置后重新登录系统或重启应用。',
        code: `TOKENPLAN_API_KEY=sk-your-tokenplan-key`,
        note: '桌面应用从哪里读取环境变量会随操作系统变化；不要把真实 Key 写进截图或提交到 Git。',
      },
      {
        title: '重新打开 Codex',
        description: '选择一个本地项目并发起只读任务，确认模型响应正常。',
      },
    ],
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    shortName: 'Gemini CLI',
    category: '编程智能体',
    status: 'compatible',
    description: '面向支持自定义 Gemini Base URL 的版本，通过 Google Gemini 兼容入口调用模型。',
    baseUrl: GEMINI_API_BASE_URL,
    icon: <Sparkles size={19} />,
    steps: [
      {
        title: '安装 Gemini CLI',
        description: '使用 npm 安装官方命令行工具。',
        code: 'npm install -g @google/gemini-cli',
      },
      {
        title: '准备兼容配置',
        description: 'OmniRouters-TokenPlan 提供 Gemini v1beta 兼容入口和统一 API Key。',
        code: `Base URL  ${GEMINI_API_BASE_URL}
API Key   sk-your-tokenplan-key`,
        note: 'Gemini CLI 对自定义网关的配置项可能随版本变化，请先确认当前版本允许覆盖 Gemini Base URL。',
      },
      {
        title: '选择可用模型',
        description: '在 OmniRouters-TokenPlan 控制台的模型价格页面确认模型名称，再填入客户端。',
      },
      {
        title: '发送测试请求',
        description: '先使用普通文本请求验证认证和模型名称，再开启工具调用。',
      },
    ],
  },
  {
    id: 'openclaw',
    name: 'OpenClaw',
    shortName: 'OpenClaw',
    category: '开源工具',
    status: 'compatible',
    description: '使用 OpenAI Compatible 提供商连接 OmniRouters-TokenPlan，适合支持自定义模型网关的版本。',
    baseUrl: OPENAI_API_BASE_URL,
    icon: <Command size={19} />,
    steps: [
      {
        title: '打开提供商设置',
        description: '在 OpenClaw 中新增 OpenAI Compatible 或 Custom OpenAI 提供商。',
      },
      {
        title: '填写连接信息',
        description: '使用 OpenAI 兼容地址，不要填写 OmniRouters 控制台页面地址。',
        code: `Provider  OpenAI Compatible
Base URL  ${OPENAI_API_BASE_URL}
API Key   sk-your-tokenplan-key`,
      },
      {
        title: '填写模型名称',
        description: '模型名称必须与 OmniRouters-TokenPlan 模型列表完全一致。',
      },
      {
        title: '验证对话',
        description: '保存后新建空白会话，发送简短文本确认连接成功。',
        note: 'OpenClaw 不同发行版本的设置入口和字段名称可能不同，但 Base URL、API Key、模型名称三项保持一致。',
      },
    ],
  },
]

export function GuidePage({
  authenticated,
  onHome,
  onConsole,
  onFeatures,
  onHomeSection,
  onNotice,
}: {
  authenticated: boolean
  onHome: () => void
  onConsole: () => void
  onFeatures: () => void
  onHomeSection: (id: string) => void
  onNotice: (message: string, tone?: 'success' | 'error') => void
}) {
  const [activeId, setActiveId] = useState<GuideId>('codex-cli')
  const [copiedValue, setCopiedValue] = useState('')
  const guide = useMemo(
    () => GUIDES.find((item) => item.id === activeId) || GUIDES[0],
    [activeId],
  )

  const copyText = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedValue(value)
      window.setTimeout(() => setCopiedValue(''), 1600)
      onNotice(message, 'success')
    } catch {
      onNotice('复制失败，请手动选择内容。', 'error')
    }
  }

  return (
    <div className="site-shell guide-page">
      <PublicHeader
        active="guides"
        authenticated={authenticated}
        onHome={onHome}
        onGuides={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onFeatures={onFeatures}
        onWorkflow={() => onHomeSection('how-it-works')}
        onConsole={onConsole}
      />

      <main>
        <section className="guide-hero" aria-labelledby="guide-page-title">
          <div className="guide-hero-copy">
            <span className="eyebrow">INTEGRATION GUIDES</span>
            <h1 id="guide-page-title">从你正在用的工具开始</h1>
            <p>选择客户端，按照步骤填入 OmniRouters-TokenPlan API Key 与兼容地址。每篇教程只保留真正需要修改的配置。</p>
            <div className="guide-hero-actions">
              <button className="primary-button" onClick={() => document.getElementById('guide-library')?.scrollIntoView()}>
                选择工具 <ArrowRight size={17} />
              </button>
              <button className="secondary-button" onClick={onConsole}>
                <KeyRound size={17} /> 获取 API Key
              </button>
            </div>
          </div>
          <div className="guide-hero-visual" aria-label="OmniRouters-TokenPlan 工具接入预览">
            <div className="guide-visual-bar"><span /><span /><span /><strong>tokenplan.config</strong></div>
            <div className="guide-visual-code">
              <span><i>01</i><code>provider</code><b>=</b><em>"tokenplan"</em></span>
              <span><i>02</i><code>base_url</code><b>=</b><em>"{OPENAI_API_BASE_URL}"</em></span>
              <span><i>03</i><code>api_key</code><b>=</b><em>"••••••••••••"</em></span>
            </div>
            <div className="guide-tool-ribbon" aria-label="支持工具">
              {GUIDES.map((item) => <span key={item.id}>{item.icon}<small>{item.id === 'claude-code' ? 'Claude' : item.shortName}</small></span>)}
            </div>
          </div>
        </section>

        <section id="guide-library" className="guide-library" aria-label="工具接入教程">
          <aside className="guide-sidebar">
            <div className="guide-sidebar-heading">
              <span>TOOLS</span>
              <strong>选择接入工具</strong>
            </div>
            <nav aria-label="教程工具目录">
              {GUIDES.map((item, index) => (
                <button
                  type="button"
                  className={activeId === item.id ? 'is-active' : ''}
                  onClick={() => setActiveId(item.id)}
                  key={item.id}
                >
                  <span className={`guide-tool-icon is-${item.id}`}>{item.icon}</span>
                  <span><strong>{item.shortName}</strong><small>{item.category}</small></span>
                  <i>{String(index + 1).padStart(2, '0')}</i>
                </button>
              ))}
            </nav>
            <div className="guide-sidebar-help">
              <FileCode2 size={18} />
              <span><strong>通用兼容方式</strong><small>OpenAI · Claude · Gemini</small></span>
            </div>
          </aside>

          <article className="guide-article" key={guide.id}>
            <header className="guide-article-header">
              <div className={`guide-article-mark is-${guide.id}`}>{guide.icon}</div>
              <div>
                <span>{guide.category}</span>
                <h2>{guide.name}</h2>
                <p>{guide.description}</p>
              </div>
              <span className={`guide-status is-${guide.status}`}>
                <i /> {guide.status === 'verified' ? '配置已核对' : '兼容方式'}
              </span>
            </header>

            <div className="guide-base-url">
              <span><small>BASE URL</small><code>{guide.baseUrl}</code></span>
              <button
                type="button"
                className="icon-button"
                onClick={() => void copyText(guide.baseUrl, 'Base URL 已复制。')}
                aria-label="复制 Base URL"
                title="复制 Base URL"
              >
                {copiedValue === guide.baseUrl ? <Check size={17} /> : <Copy size={17} />}
              </button>
            </div>

            <ol className="guide-steps">
              {guide.steps.map((step, index) => (
                <li key={`${guide.id}-${step.title}`}>
                  <div className="guide-step-index"><span>{String(index + 1).padStart(2, '0')}</span><i /></div>
                  <div className="guide-step-content">
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                    {step.code && (
                      <div className="guide-code-block">
                        <div className="guide-code-header">
                          <span>{step.filename || 'TERMINAL'}</span>
                          <button
                            type="button"
                            onClick={() => void copyText(step.code || '', '配置内容已复制。')}
                          >
                            {copiedValue === step.code ? <Check size={14} /> : <Copy size={14} />}
                            {copiedValue === step.code ? '已复制' : '复制'}
                          </button>
                        </div>
                        <pre><code>{step.code}</code></pre>
                      </div>
                    )}
                    {step.note && <div className="guide-note"><ChevronRight size={15} /><span>{step.note}</span></div>}
                  </div>
                </li>
              ))}
            </ol>

            <footer className="guide-article-footer">
              <span><Check size={17} />完成配置后，Key 可同时用于控制台中列出的兼容端点。</span>
              <button type="button" className="primary-button" onClick={onConsole}>
                {authenticated ? '管理 API Keys' : '登录并创建 Key'} <ArrowRight size={16} />
              </button>
            </footer>
          </article>
        </section>
      </main>

      <footer className="site-footer guide-footer">
        <span>OmniRouters-TokenPlan Guides</span>
        <span>OPENAI · ANTHROPIC · GEMINI COMPATIBLE</span>
        <button type="button" onClick={onHome}>返回首页</button>
      </footer>
    </div>
  )
}
