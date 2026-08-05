# OmniRouters-TokenPlan 技术设计文档

> 版本：V0.5
>
> 状态：轻量纯前端技术基线
> 关联需求：[README.md](./README.md)

## 1. 技术目标

OmniRouters-TokenPlan 构建为可部署到 GitHub Pages 的纯静态 SPA。

技术目标：

1. 不运行 TokenPlan 服务端代码。
2. 不创建 TokenPlan 数据库。
3. 不修改或复制 OmniRouters 后端。
4. 浏览器直接调用 OmniRouters 公开 API。
5. 在 TokenPlan 内完成注册、登录、充值和创建 API Key。
6. 保持依赖少、构建快、产物小。
7. 使用自定义域名 `tokenplan.omnirouters.com`。
8. 通过 GitHub Actions 自动发布 GitHub Pages。

## 2. 系统架构

```mermaid
flowchart LR
    B["浏览器"] --> P["GitHub Pages"]
    P --> SPA["TokenPlan 静态 SPA"]
    SPA --> API["https://omnirouters.com API"]
    API --> AUTH["认证与会话"]
    API --> WALLET["余额与充值"]
    API --> TOKEN["API Key"]
    API --> MODEL["模型价格"]
```

TokenPlan 代码只包含：

- HTML。
- CSS。
- 浏览器 JavaScript。
- 静态资源。
- GitHub Pages 发布工作流。

OmniRouters 继续负责：

- 用户和会话。
- 余额账本。
- 充值订单和支付。
- API Key。
- 模型配置和倍率。
- 模型转发和扣费。
- 调用日志继续由 OmniRouters 保存，V1 不单独展示。
- 权限和安全审计。

## 3. 技术选型

| 项目 | 选择 |
| --- | --- |
| 构建工具 | Vite |
| UI | Preact |
| 语言 | TypeScript |
| 样式 | 手写 CSS |
| 部署 | GitHub Pages |
| 自动发布 | GitHub Actions |
| 路由 | 不引入路由库 |
| 状态管理 | Preact Hooks |
| API 请求 | 原生 fetch |
| 表单 | 原生表单能力 |
| 测试 | Vitest + 必要的浏览器验证 |

不引入：

- Next.js。
- Node 服务端。
- React Router。
- Redux。
- Tailwind CSS。
- UI 组件库。
- 图表库。
- 图标库。
- 服务端渲染。
- Serverless Function。

## 4. 目录结构

目标结构：

```text
TokenPlan/
├─ .github/
│  └─ workflows/
│     └─ pages.yml
├─ public/
│  ├─ CNAME
│  ├─ favicon.svg
│  └─ robots.txt
├─ src/
│  ├─ api/
│  │  ├─ client.ts
│  │  ├─ auth.ts
│  │  ├─ wallet.ts
│  │  ├─ keys.ts
│  │  ├─ models.ts
│  ├─ components/
│  │  ├─ auth-dialog.tsx
│  │  ├─ topup-panel.tsx
│  │  ├─ key-panel.tsx
│  │  ├─ model-pricing.tsx
│  ├─ app.tsx
│  ├─ config.ts
│  ├─ main.tsx
│  ├─ styles.css
│  └─ types.ts
├─ index.html
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
├─ README.md
└─ TECHNICAL.md
```

如果开发后发现文件拆分没有带来收益，可以继续合并。目录结构不是扩展目标。

## 5. 页面与状态

### 5.1 页面与路由原则

使用浏览器 Hash 路由，不引入路由库，同时避免 GitHub Pages 刷新子路径时返回 404。

页面状态分为：

- 公开首页。
- 公开产品特点页。
- 公开接入教程。
- 独立注册 / 登录页。
- 控制台概览。
- 控制台充值。
- 控制台 API Keys。
- 控制台使用日志。
- 控制台模型价格。

路由使用 `#/`、`#/guides`、`#/features`、`#/auth`、`#/console/overview`、`#/console/topup`、`#/console/keys`、`#/console/usage` 和 `#/console/pricing`。`#/guides` 为公开接入教程，`#/features` 为公开产品特点页；未登录访问控制台路由时跳转到认证页；已登录访问认证页时进入概览。

首页、产品特点、接入教程和认证页统一使用 `PublicHeader` 公共页头。页头保持相同的品牌位置、导航顺序、激活状态和账户入口。控制台使用同高度、同品牌标识的产品顶栏，展示当前位置、账户余额和退出入口；侧栏专注功能导航，并提供接入教程与返回站点入口。

控制台使用固定左侧导航和右侧内容区。概览根据余额和 Key 状态突出下一步并展示最近使用日志；充值页展示当前余额、充值操作和订单记录；API Keys 展示经济版、官方版、智能路由令牌、OpenAI、Claude 与 Gemini 三种兼容 Base URL，以及常用端点列表；使用日志合并两个渠道的消费与错误记录，并提供时间、渠道、Key、模型筛选及动态统计；模型价格支持渠道切换和供应商分类。

接入教程使用左侧工具目录与右侧步骤正文布局，支持 Codex CLI、Claude Code、Codex 桌面端、Gemini CLI 和 OpenClaw。教程中的复制操作仅复制公开 Base URL、环境变量名或示例文本，用户 API Key 仍必须在控制台主动创建和复制。

### 5.2 初始加载

页面加载顺序：

1. 立即渲染静态首屏。
2. 并行请求公共模型价格。
3. 请求当前用户接口。
4. 若存在登录态，并行请求当前用户、充值配置、充值记录、业务 Key、两个渠道的使用日志和模型价格。
5. 单个接口失败不能阻塞整个页面。

模型 API 慢或不可用时，显示轻量错误状态和重试按钮，不隐藏首屏。

### 5.3 客户端状态

只使用少量 Hooks 管理：

- 当前用户。
- 当前标签。
- 余额。
- API Key 列表。
- 充值记录。
- 使用日志。
- 模型价格。
- 加载和错误状态。
- 弹窗开关。

不引入全局状态库。刷新后的状态重新从 OmniRouters 获取，不把余额或权限存入 localStorage。

## 6. API 客户端

### 6.1 基础配置

生产 API：

```text
https://omnirouters.com
```

开发环境通过 Vite 环境变量配置 API Base URL。该地址是公开配置，不是秘密。

所有请求由 `src/api/client.ts` 统一处理：

- API Base URL。
- `credentials: include`。
- JSON 解析。
- HTTP 错误。
- OmniRouters 业务错误。
- 登录过期。
- 请求取消。
- 从 localStorage 读取登录响应返回的用户 ID，并为受保护请求附加 `New-Api-User`。

示意：

```ts
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

export async function api<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(API_BASE_URL + path, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(localStorage.getItem('uid')
        ? { 'New-Api-User': localStorage.getItem('uid')! }
        : {}),
      ...init.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  return response.json() as Promise<T>
}
```

正式实现必须适配 OmniRouters 的真实响应包装，不假设所有接口直接返回业务对象。

### 6.2 接口模块

各模块只负责薄封装：

- `auth.ts`：注册、登录、退出、当前用户。
- `wallet.ts`：余额、充值、订单状态。
- `keys.ts`：Key 列表和写操作。
- `models.ts`：模型与实际价格。

不在前端复制 OmniRouters 业务规则。

### 6.3 已核验接口契约

| 模块 | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 系统 | GET | `/api/status` | 公开配置、币种和 `quota_per_unit` |
| 定价 | GET | `/api/pricing` | 模型、供应商、可用分组和 `group_ratio` |
| 认证 | POST | `/api/user/register` | 注册成功后不会自动登录 |
| 认证 | POST | `/api/user/login` | 返回用户 ID；可能要求 2FA |
| 认证 | POST | `/api/user/login/2fa` | 完成两步登录 |
| 认证 | POST | `/api/user/passkey/login/begin` | 获取 WebAuthn challenge |
| 认证 | POST | `/api/user/passkey/login/finish` | 提交 assertion 并建立会话 |
| 认证 | GET | `/api/user/logout` | 清除 Session |
| 用户 | GET | `/api/user/self` | 用户、分组、内部 quota 和统计 |
| 充值 | GET | `/api/user/topup/info` | 渠道、最小值、快捷金额和折扣 |
| 充值 | GET | `/api/user/topup/self` | 当前用户充值记录 |
| 充值 | POST | `/api/user/amount` | 易支付金额试算 |
| 充值 | POST | `/api/user/pay` | 易支付下单 |
| 充值 | POST | `/api/user/stripe/amount` | Stripe 金额试算 |
| 充值 | POST | `/api/user/stripe/pay` | Stripe 下单，支持成功/取消回跳参数 |
| 日志 | GET | `/api/log/self?type=<2|5>&group=<group>` | 分别读取经济版、官方版最近 90 天的消费与错误日志；每个类型、分组最多读取 100 条，前端合并后统计与筛选 |
| Key | GET | `/api/token/` | 分页列表；前端只保留两个业务分组的记录 |
| Key | POST | `/api/token/` | 创建 |
| Key | POST | `/api/token/:id/key` | 获取完整 Key |

V1 核心操作由 GET 和 POST 组成，不存在“全部 GET”的实现前提。

### 6.4 受保护请求鉴权

`middleware/auth.go` 要求受保护请求同时具备：

1. Session Cookie，或 `Authorization` access token。
2. 与登录用户一致的 `New-Api-User` 请求头。

TokenPlan V1 沿用当前前端的 Session 方案：登录请求使用 `credentials: 'include'`，成功后将响应中的 `data.id` 保存为 localStorage 的 `uid`，后续请求附加 `New-Api-User`。登出或确认 Session 失效时删除 `uid`。

本地开发时，Vite 将同源 `/api` 请求代理到 `https://omnirouters.com`，用于避开生产服务尚未开放 localhost Origin 的 CORS 限制。生产构建不使用该代理，仍由浏览器直接请求 OmniRouters，因此正式域名的精确 CORS 白名单仍是上线前置条件。

本地联调统一使用 `npm run preview`（Vite 开发模式并启用 `/api` 代理）。只有检查生产构建产物时使用 `npm run preview:dist`；后者从 localhost 直连 OmniRouters，需要额外允许对应本地 Origin，不能用于日常接口联调。

不要把 `uid` 当作认证凭据；它只是服务端要求的用户 ID 一致性请求头。

## 7. 认证与跨域

### 7.1 Origin

前端正式 Origin：

```text
https://tokenplan.omnirouters.com
```

API Origin：

```text
https://omnirouters.com
```

两者属于同一主域，但仍然是跨 Origin 请求。

### 7.2 CORS

OmniRouters 需要精确允许：

```http
Access-Control-Allow-Origin: https://tokenplan.omnirouters.com
Access-Control-Allow-Credentials: true
Access-Control-Allow-Headers: Content-Type, Authorization, New-Api-User
```

实际允许的方法和请求头以接口为准。不得使用带凭据请求配合通配符 Origin。

如果使用自定义请求头，浏览器可能发送 OPTIONS 预检，OmniRouters 必须正确响应。

2026-07-30 实测发现生产环境尚未满足该条件：普通 `GET /api/status` 响应没有 `Access-Control-Allow-Origin`；OPTIONS 预检同时返回 `Access-Control-Allow-Credentials: true` 与通配符 `Access-Control-Allow-Origin: *`，浏览器不会接受该组合。正式发布前必须在反向代理或 OmniRouters 全局 `/api` 路由上修正为上面的精确 Origin 响应头。

### 7.3 Cookie

前端请求统一携带：

```ts
credentials: 'include'
```

开发前验证：

- 登录响应可以在浏览器保存 Cookie。
- TokenPlan 发起的 API 请求会携带 Cookie。
- Cookie 使用 HTTPS Secure 属性。
- SameSite 策略允许同站点子域场景。
- 登出后 Cookie 和前端状态同时失效。
- 刷新页面后可通过当前用户接口恢复登录状态。

当前服务端 Cookie 为 HttpOnly、30 天有效期、`SameSite=Strict`，Secure 属性由 `SESSION_COOKIE_SECURE` 控制。两个 HTTPS 子域属于同站点，但仍需 `credentials: 'include'` 才会在跨 Origin fetch 中发送 Cookie。生产环境还必须设置 `SESSION_COOKIE_SECURE=true`，并将 TokenPlan HTTPS 地址加入 `SESSION_COOKIE_TRUSTED_URL`。

前端不读取 HttpOnly Cookie，也不保存密码。

### 7.4 CSRF

注册、充值、创建 Key、删除 Key 等写操作必须沿用 OmniRouters 的安全校验。

如果接口使用 Cookie 会话，需要确认：

- Origin 或 Referer 校验。
- CSRF Token 机制。
- 写操作不会被第三方页面静默触发。
- GET 写操作有额外防护。

TokenPlan 不通过关闭安全校验解决跨域问题。

## 8. 业务模块

### 8.1 模型价格

- 页面首次加载时尝试请求，遇到 `401/403` 时等待登录后重试。
- 只展示公开字段。
- 以 API 返回的实际价格和倍率为准。
- 使用渠道切换、动态供应商页签和动态列价格表展示经济版、官方版可用模型：按 OpenAI、Anthropic、Google、DeepSeek 和其他分类，输入、输出、缓存读取、缓存创建、1h 缓存创建、图片和音频价格各自独立成列，只生成接口数据实际存在的列；展示原价删除线、倍率计算后的实付价以及中文折扣。
- 不向用户暴露渠道密钥、内部成本或路由策略。
- 可使用短时间内存缓存。
- 生产环境当前将价格模块配置为登录后可用；登录后同步实时模型价格和两个业务分组倍率。

当前源码中的美元价格计算规则可直接复用：

- Token 计费模型输入价（每 1M Token）：`model_ratio × 2 × group_ratio`。
- 输出价（每 1M Token）：`输入价 × completion_ratio`。
- 按次模型：`model_price × group_ratio`。
- 具体分组倍率来自 `/api/pricing` 的 `group_ratio`；接口暂不可用时仅以 `0.15` 和 `0.8` 作为展示回退值。
- 动态阶梯模型以 `billing_mode` 和 `billing_expr` 为准；前端解析价格系数并乘以所选渠道分组倍率后逐档展示。

### 8.2 注册与登录

- 使用原有 OmniRouters 账号体系。
- 表单只在提交时将数据发送到 OmniRouters。
- 密码不写入 URL、日志、localStorage 或错误上报。
- 注册成功后继续执行登录，因为注册接口只创建账号，不建立 Session。
- 登录成功后保存 `data.id`，再请求当前用户。
- 当 `/api/status` 返回 `passkey_login: true` 且浏览器支持 WebAuthn 时，登录页显示 Passkey 入口；Passkey 的 RP ID 和允许 Origin 必须由 OmniRouters 配置覆盖 TokenPlan 正式域名。
- 登录失败显示通用错误，不泄露账号存在性之外的敏感信息。

### 8.3 充值

- 用户自由输入美元金额，不设置套餐或强制预设档位。
- 当前请求字段 `amount` 是 `int64`；V1 已确认只接受整数美元。
- 前端同时遵守 `/api/user/topup/info` 返回的渠道最小值；部分渠道还有服务端最大值。
- 正式订单金额由 OmniRouters 决定。
- TokenPlan 不保存支付配置。
- 支付完成后轮询或手动刷新订单状态。
- 只有 OmniRouters 返回成功后才更新余额显示。
- V1 不处理退款。

外部支付网关页面不属于 OmniRouters 跳转限制；具体打开方式以充值接口返回为准。

V1 只接入易支付和 Stripe：

- Stripe 请求原生接受 `success_url` 和 `cancel_url`，域名必须包含在 `TRUSTED_REDIRECT_DOMAINS` 中。
- 易支付默认回到 OmniRouters 的日志页。
- 易支付需要在上线前确认是否通过现有服务端地址或配置返回 TokenPlan；异步 notify 仍由 OmniRouters 处理。

OmniRouters 当前已配置为支付 `$X`、余额增加 `$X`。上线验收仍使用小额真实订单确认易支付和 Stripe 均保持 1:1 入账。

### 8.4 API Key

- 创建请求根据用户选择提交 `group: "TokenPlan"`（经济版）、`group: "TokenPlan-Official"`（官方版）或 `group: "auto"`（智能路由）。智能路由允许用户调整 `auto_groups` 中两个 TokenPlan 分组的优先顺序，并设置 `cross_group_retry`。
- 初始加载与创建后的列表只保留 `TokenPlan`、`TokenPlan-Official` 分组 Key，以及 `auto_groups` 明确且仅包含这两个分组的智能路由 Key，不展示用户其他分组或其他 Auto 配置的 Key。
- 模型选择列表按所选分组请求 `/api/user/models?group=<group>`。
- 默认创建永久有效且 `unlimited_quota=true` 的 Key，消费上限由账户余额控制。
- 列表默认只展示掩码，需要时通过现有完整 Key 接口读取。
- 创建成功后提醒用户立即复制。
- 复制操作必须由用户主动点击。
- 前端不持久化完整 Key。
- 页面离开后清除内存中的完整 Key。

## 9. 视觉与性能

### 9.1 视觉

- 使用纯白主背景、黑白灰文字和单一浅绿色强调色。
- 首屏采用左右分栏：左侧以“主流模型，一个 Key 接入”作为主要价值表达，右侧展示真实 Base URL、Key 和端点配置。
- 首屏下方使用轻量终端配置卡展示 Base URL 和 API Key 的接入关系，不使用产品截图或大型图片。
- 首页不展示经济版与官方版的内部倍率；实时倍率仅用于控制台模型价格的折后价计算。
- 落地页依次解释产品用途、接入方式、三项真实优势和四步使用流程；操作功能统一进入登录后控制台。
- 控制台使用白色侧栏、浅灰页面背景和低密度卡片，保持与公开首页一致的极简视觉。
- 控制台页头不显示重复的余额胶囊或全局刷新按钮；余额只在侧栏账户区、概览和充值页的必要位置出现。
- 使用圆角胶囊按钮、轻边框和柔和卡片建立层级。
- 不使用工业仪表、刻度尺、深色分屏、插画、视频或重型阴影。
- 金额和倍率使用轻量等宽字体。
- 中文正文使用系统可用字体，避免下载大型字库。

### 9.2 性能预算

目标：

- JavaScript gzip 尽量控制在 40 KB 内。
- CSS gzip 尽量控制在 15 KB 内。
- 首屏不等待 API。
- 不加载背景视频。
- 不引入大图。
- 图标优先使用内联 SVG。
- 模型列表只请求一次。
- 非必要模块可在登录后再加载。

性能预算是指导目标，不以牺牲可用性和安全性为代价。

## 10. GitHub Pages 部署

### 10.1 自定义域名

`public/CNAME`：

```text
tokenplan.omnirouters.com
```

DNS：

```text
Type: CNAME
Name: tokenplan
Target: 1412212638.github.io
```

GitHub Pages 启用自定义域名和 Enforce HTTPS。

### 10.2 Vite

使用自定义根域时，生产 `base` 为 `/`。

如果先使用默认项目地址 `1412212638.github.io/TokenPlan/` 测试，则构建时需要对应的 `/TokenPlan/` base。正式域名启用后切换为 `/`。

### 10.3 GitHub Actions

工作流职责：

1. Checkout。
2. 安装 Node.js。
3. 安装依赖。
4. 运行类型检查和测试。
5. 执行生产构建。
6. 上传 `dist/`。
7. 发布 GitHub Pages。

工作流只使用公开 API Base URL，不保存用户凭据或 OmniRouters 管理密钥。

## 11. 安全约束

- GitHub Pages 仓库和构建产物均视为公开。
- 不提交管理员 Token、支付密钥、SMTP 密码或上游 Key。
- 不在前端环境变量中放秘密。
- 不把密码和完整 API Key写入 URL。
- 不把完整 API Key 持久化到浏览器存储。
- 不信任客户端提交的余额、倍率、订单金额和权限。
- 所有受保护操作由 OmniRouters 鉴权。
- 页面使用安全的 DOM 渲染，避免直接插入未清洗 HTML。
- 外部链接使用必要的 `rel` 属性。
- 错误信息不包含响应中的敏感调试内容。

## 12. 测试与验收

### 12.1 本地检查

建议命令：

```powershell
npm run typecheck
npm run test
npm run build
```

### 12.2 功能覆盖

- 公共模型加载、空态和失败状态。
- 注册成功和失败。
- 登录、退出和刷新恢复。
- 当前余额。
- 整数美元自由金额充值。
- 支付处理中、成功和失败。
- API Key 创建、查看和复制。
- 登录过期。
- CORS 拒绝。
- 网络中断。
- 360px 移动端。
- 键盘操作和焦点。
- GitHub Pages 刷新首页。
- 自定义域名 HTTPS。

### 12.3 发布验收

- GitHub Actions 构建成功。
- GitHub Pages 发布成功。
- CNAME 文件存在。
- 正式域名解析正确。
- HTTPS 证书有效。
- OmniRouters CORS 精确允许正式 Origin。
- 不含 Source Map 中的敏感信息。
- 浏览器控制台无持续错误。
- 未登录状态不能执行受保护操作。

## 13. 实施顺序

### 阶段 A：接口与生产配置核验

- API Base URL、核心路径和 HTTP 方法已完成源码核验。
- 获取生产环境核心响应样例。
- 验证浏览器 CORS。
- 验证登录 Cookie。
- 验证充值回跳。
- 验证 Key 的完整值展示规则。

### 阶段 B：最小前端

- 初始化 Vite、Preact 和 TypeScript。
- 完成静态首屏和模型价格。
- 完成登录与注册。
- 完成余额、充值和 Key。
- 完成错误状态。

### 阶段 C：上线

- 添加 GitHub Actions。
- 配置 GitHub Pages。
- 添加 CNAME。
- 配置 DNS。
- 启用 HTTPS。
- 执行生产验收。

## 14. 开发前待确认

1. 易支付返回 TokenPlan 的具体配置方式。
2. `TRUSTED_REDIRECT_DOMAINS` 是否允许 `tokenplan.omnirouters.com`（Stripe 场景）。
3. `SESSION_COOKIE_SECURE=true` 且 `SESSION_COOKIE_TRUSTED_URL` 包含 `https://tokenplan.omnirouters.com`。
4. 生产环境是否启用邮箱验证码、Turnstile 和 2FA。
5. GitHub Pages、DNS、HTTPS、首期语言和品牌资产。

分组内部名称已确定为 `TokenPlan`（经济版）和 `TokenPlan-Official`（官方版）。整数美元、易支付与 Stripe、充值 1:1 到账已经确认；支付返回配置完成后即可实现完整最小流程。
