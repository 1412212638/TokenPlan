# OmniRouters-TokenPlan 需求说明

> 文档版本：V0.6
>
> 当前阶段：冻结轻量化前端需求。
>
> 核心决策：OmniRouters-TokenPlan 是独立部署的纯前端 SPA，通过 OmniRouters 公开 API 完成全部用户操作。
> 技术文档：[TECHNICAL.md](./TECHNICAL.md)

## 1. 项目定位

OmniRouters-TokenPlan 是 OmniRouters 的独立品牌前端，以极简流程让用户完成注册、登录、充值和创建 API Key。

TokenPlan 不是 OmniRouters 的代码分支，不修改 OmniRouters，不建设自己的后端、数据库、支付、账号或计费系统。所有业务数据和操作结果均来自 OmniRouters。

产品目标是快速上线一个轻量、有记忆点、能完成核心操作的站点；控制台只承载概览、充值、API Keys 和模型价格，不复制 OmniRouters 的完整管理能力。

## 2. 已确认决策

- 正式站点计划使用 `https://tokenplan.omnirouters.com/`。
- 前端部署到 GitHub Pages。
- 站点为纯静态构建产物，不运行服务端代码。
- 浏览器直接请求 `https://omnirouters.com/` 的公开 API。
- 不跳转到 OmniRouters 页面完成注册、登录、充值或创建 Key。
- 用户在 TokenPlan 内完成核心操作。
- 不新增 TokenPlan 后端、数据库或 API 代理。
- 不销售包月、包年或固定额度套餐。
- 用户自由输入美元充值金额，不设置固定套餐或固定充值档位；合法范围以 OmniRouters 返回的支付渠道限制为准。
- 充值多少美元，账户余额增加多少美元。
- 余额永久有效。
- 模型价格优势来自模型或用户分组倍率。
- 提供经济版和官方版两个调用渠道；目标倍率分别为 `0.15` 和 `0.8`，最终以 API 返回为准。
- V1 暂不处理退款。
- 首期采用公开首页、独立产品特点页、轻量接入教程、独立认证页和轻量控制台，不建设复杂用量分析页面。
- V1 主流程固定为：注册 → 登录 → 充值 → 创建 Key → 复制使用。
- 充值只接受整数美元。
- 首发支持易支付和 Stripe。
- OmniRouters 已配置为支付 `$X`、账户余额增加 `$X`。
- 创建 Key 时允许用户选择经济版、官方版或智能路由，不展示平台中的其他分组。

## 3. 产品表达

首页核心信息：

> 主流模型，一个 Key 接入
>
> 注册、充值并选择经济版、官方版或智能路由创建 Key，即可接入 OpenAI、Claude、Gemini 和更多模型。

首屏紧随核心标题说明：

- 充值多少到账多少，按实际用量扣费。
- 无需订阅，余额永久有效。
- 经济版依托多源算力整合提供更优价格；官方版提供 SLA 保障、高速低延和官方渠道。

辅助信息：

- 无套餐。
- 无订阅。
- 无自动续费。
- 余额永久有效。
- 支持常用 AI Coding 客户端。

禁止使用：

- 赠送额度。
- 充值倍率。
- “充值 $10 到账 $100”。
- 套餐额度。
- 余额到期倒计时。
- 虚构划线价。

用户充值 `$10` 时，账户余额应显示增加 `$10`。价格优势通过模型最终实际价格体现。

## 4. 产品架构

```mermaid
flowchart LR
    U["用户浏览器"] --> T["TokenPlan 静态前端"]
    T --> A["OmniRouters 公开 API"]
    A --> AUTH["账号与会话"]
    A --> WALLET["余额与充值"]
    A --> KEY["API Key"]
    A --> PRICE["模型与价格"]
    A --> USAGE["调用记录"]
```

边界原则：

- TokenPlan 只负责界面、交互和 API 调用。
- OmniRouters 是唯一业务后端和数据事实来源。
- TokenPlan 不保存用户密码、支付密钥、管理员 Token 或上游 Key。
- 前端不得自行计算正式余额、订单金额或最终扣费。
- 接口参数、权限和计费规则以 OmniRouters 实际响应为准。

## 5. 页面信息结构

### 5.1 未登录状态

页面依次包含：

1. 顶部品牌、接入教程、页面锚点和开始入口。
2. 明确说明产品用途的首屏标题、充值规则和主按钮。
3. OpenAI、Claude/Anthropic 与 Gemini 兼容 Base URL 及 API Key 配置示例。
4. 按量付费、余额永久有效、TokenPlan 分组三项真实优势。
5. “注册 → 充值 → 创建 Key → 配置客户端”的四步说明。
6. 登录 / 注册入口和页脚。

主要按钮：

- 免费注册 / 继续当前步骤。
- 查看接入教程。
- 现在开始。

登录和注册位于独立认证页面，登录成功后进入控制台概览。

### 5.2 接入教程

接入教程为公开页面，使用 Hash 路由 `#/guides`，不要求登录。页面采用工具目录与步骤正文布局，首期包含：

- OpenAI Codex CLI。
- Claude Code。
- Codex 桌面端。
- Gemini CLI。
- OpenClaw。

产品特点为公开页面，使用 Hash 路由 `#/features`，集中说明统一模型接入、多协议兼容、三种调用路线、API Key 管理、使用日志和动态模型价格。首页仅保留简短产品介绍，通过顶部导航进入完整特点页。

每篇教程展示对应的兼容 Base URL、安装或进入设置的步骤、配置片段、复制按钮和验证方式。Codex CLI 与 Claude Code 的配置已按当前工具文档核对；其余工具会明确标记为兼容方式，避免将版本相关字段写成固定结论。

### 5.3 登录后控制台

控制台采用左侧导航和右侧内容布局，拆分为五个页面：

| 页面 | 内容 |
| --- | --- |
| 概览 | 余额、累计消费、请求次数、可用渠道、下一步操作和使用日志 |
| 充值 | 当前余额、整数美元金额、支付渠道、到账检查和充值记录 |
| API Keys | 创建、查看、复制和删除经济版、官方版、智能路由 Key；不展示其他分组 Key |
| 使用日志 | 时间、渠道、Key、模型筛选，用量趋势、成功率、错误趋势、模型汇总、请求明细与 CSV 导出 |
| 模型价格 | 登录后同步经济版、官方版实时模型价格 |

未登录用户访问任意控制台页面时自动进入认证页面。登录成功默认进入概览。

控制台根据用户状态突出下一步操作：

| 用户状态 | 主要动作 |
| --- | --- |
| 未注册 | 注册 |
| 已注册、未登录 | 登录 |
| 已登录、未充值 | 充值 |
| 已到账、没有 Key | 创建 Key |
| 已有 Key | 显示并复制 Key |

侧栏用户区域始终保持简洁，只显示：

- 当前用户。
- 当前美元余额。
- 退出登录入口。

控制台页头只显示当前页面标题和说明，不重复显示余额或放置全局刷新按钮。已有 Key 的用户可以查看 Key 列表，但列表不能压过常驻的创建令牌入口。

### 5.4 充值

充值界面只包含：

- 当前美元余额。
- USD 整数金额输入框。
- 支付方式。
- 确认充值按钮。
- 到账检查按钮（支付处理中显示）。
- 充值订单记录。

充值页不展示套餐、赠送额度、`$10 = $10` 或余额有效期等额外营销说明。最终订单和到账状态必须重新从 OmniRouters 获取。

### 5.5 API Key

V1 支持：

- 创建 Key。
- 复制新创建的 Key。
- 查看已创建的 Key。
- 创建时选择经济版、官方版或智能路由。
- 经济版内部组名为 `TokenPlan`；官方版内部组名为 `TokenPlan-Official`。
- 智能路由内部组名为 `auto`，用户可选择 `TokenPlan`、`TokenPlan-Official` 的优先顺序，并可开启跨分组重试。
- 列表只显示这两个业务分组的 Key。
- 支持名称、过期时间、独立配额、模型限制、IP 白名单和删除。
- 展示 OpenAI 兼容 Base URL `https://omnirouters.com/v1`、Claude/Anthropic 兼容 Base URL `https://omnirouters.com` 和 Gemini 兼容 Base URL `https://omnirouters.com/v1beta`；Claude 消息接口为 `/v1/messages`，Gemini 内容生成接口为 `/v1beta/models/{model}:generateContent`。
- Base URL 下方展示 OmniRouters 已实现的常用调用端点、HTTP 方法和用途。

默认创建永久有效、无限额度限制的 Key，实际消费仍从用户账户余额扣除；用户可按需启用高级限制。

### 5.6 模型价格

模型价格由 API 动态读取，默认突出用户实际承担的价格：

- 页面可切换经济版和官方版，并展示所选分组可用模型。
- 模型支持按 OpenAI、Anthropic、Google、DeepSeek 和其他供应商页签筛选；页签与数量均由当前接口数据动态生成。
- 输入价格和输出价格统一按每 1M Token 展示。
- 缓存读取、缓存创建、1h 缓存创建、图片输入/输出和音频输入/输出各自使用独立列；只生成当前模型数据实际存在的价格列。
- 按次计费模型显示每次价格；动态阶梯模型解析 `billing_expr`，逐档展示乘以所选渠道倍率后的价格。
- 页面以“几折”展示渠道价格；每个价格同时展示带删除线的原价和计算完成的实付价。

不能在前端硬编码正式模型价格和倍率。

生产环境当前要求登录后才能访问 `/api/pricing`。登录后页面同步两个分组的实时模型价格和倍率，不在前端硬编码正式价格。

## 6. 用户流程

### 6.1 注册与登录

1. 用户在 TokenPlan 打开注册或登录弹窗。
2. 前端调用 OmniRouters 对应公开接口。
3. 注册成功后继续登录；注册接口本身不建立登录会话。
4. 登录成功后 OmniRouters 建立 Cookie 会话并返回用户 ID。
5. TokenPlan 保存用户 ID，重新查询当前用户。
6. 页面原地切换为登录状态。

当 OmniRouters 的 Passkey 登录开关开启且当前浏览器支持 WebAuthn 时，登录页会额外显示 Passkey 登录入口。Passkey 认证仍由 OmniRouters 完成，TokenPlan 不保存生物识别或硬件凭证。

### 6.2 充值

1. 用户输入合法的整数美元金额。
2. TokenPlan 调用 OmniRouters 充值接口。
3. OmniRouters 创建订单并返回支付信息。
4. 用户完成支付。
5. TokenPlan 查询订单与余额。
6. 页面显示最终到账结果。

TokenPlan 不接触商户密钥，不自行确认支付成功。

### 6.3 创建与使用 Key

1. 用户打开 API Key 标签。
2. 用户选择经济版、官方版或智能路由，TokenPlan 带入对应内部组名和路由配置并调用 OmniRouters 创建接口。
3. 新 Key 展示并提供复制按钮。
4. 用户将 Key 配置到 Coding 客户端。
5. 调用费用由 OmniRouters 按现有规则扣除。
6. TokenPlan 重新查询并展示余额。

## 7. 已核验 API 范围

已根据 OmniRouters 当前源码核验核心接口：

| 功能 | 方法与路径 |
| --- | --- |
| 站点配置 | `GET /api/status` |
| 模型价格 | `GET /api/pricing`（生产环境当前要求登录） |
| 注册 | `POST /api/user/register` |
| 登录 | `POST /api/user/login` |
| 两步登录 | `POST /api/user/login/2fa` |
| Passkey 开始登录 | `POST /api/user/passkey/login/begin` |
| Passkey 完成登录 | `POST /api/user/passkey/login/finish` |
| 退出 | `GET /api/user/logout` |
| 当前用户、余额与分组 | `GET /api/user/self` |
| 充值配置 | `GET /api/user/topup/info` |
| 充值记录 | `GET /api/user/topup/self` |
| 使用日志 | 分别按两个业务分组请求 `GET /api/log/self` 的消费日志（`type=2`）与错误日志（`type=5`），合并最近 90 天数据 |
| 计算支付金额 | `POST /api/user/amount` 或支付渠道对应的 `amount` 接口 |
| 创建支付订单 | `POST /api/user/pay` 或支付渠道对应的 `pay` 接口 |
| Key 列表 | `GET /api/token/` |
| 创建 Key | `POST /api/token/` |
| 查看完整 Key | `POST /api/token/:id/key` |

这些接口不是“全部 GET”。TokenPlan 使用源码规定的 HTTP 方法，不复制或改变接口。

除注册、登录等匿名接口外，受保护接口需要同时携带登录 Cookie 和 `New-Api-User: <用户 ID>`。登录响应返回用户 ID，TokenPlan 仅将该 ID 保存在 localStorage 中用于请求头；余额、权限、完整 Key 和用户密码不写入 localStorage。

## 8. 跨域与会话条件

GitHub Pages 无法代理 API，因此 OmniRouters 必须允许来自 TokenPlan 正式域名的跨域请求。

目标 Origin：

```text
https://tokenplan.omnirouters.com
```

2026-07-30 实测表明生产环境尚未满足浏览器跨域要求。正式发布前必须修正并在正式域名用真实浏览器验证：

- 精确的 `Access-Control-Allow-Origin`。
- `Access-Control-Allow-Credentials: true`。
- 所需请求头已加入 `Access-Control-Allow-Headers`。
- 浏览器请求携带 `credentials: include`。
- 登录 Cookie 在两个 HTTPS 子域场景下可正常工作。
- CSRF 和 Origin 校验允许 TokenPlan 正式域名。

不得使用管理员凭据解决跨域或用户鉴权问题。

## 9. 视觉方向

视觉采用接近 ChatGPT 与 Kimi Code 官网的现代极简风：

- 大面积纯白留白和居中内容结构。
- 黑白灰为主，浅绿色仅强调倍率和成功状态。
- 圆角胶囊按钮、轻边框和柔和卡片。
- 双渠道的价格和保障差异作为核心视觉记忆点，但不使用工业仪表或刻度元素。
- 金额、倍率和代码使用等宽字体。
- 仅使用少量 CSS 动效。
- 不使用 3D、背景视频、大型插画或复杂图表。
- 不加载大型中文 Web Font。

设计重点是三秒内让用户理解价格优势并开始使用。

## 10. 部署

GitHub 仓库：

```text
https://github.com/1412212638/TokenPlan
```

正式域名：

```text
https://tokenplan.omnirouters.com
```

DNS 计划：

```text
Type: CNAME
Name: tokenplan
Target: 1412212638.github.io
```

GitHub Pages 使用 GitHub Actions 发布静态构建产物，并启用自定义域名和 HTTPS。

## 11. V1 范围

V1 必须完成：

- 单页品牌首页。
- 注册与登录。
- 当前用户和余额。
- 整数美元自由金额充值。
- 易支付和 Stripe。
- 创建、复制和查看 API Key。
- 创建 Key 时可选择经济版、官方版或智能路由。
- 少量动态模型价格或倍率说明。
- 登录与错误状态。
- 桌面端和 360px 移动端适配。
- GitHub Pages 自动部署。
- 自定义域名和 HTTPS。

V1 不做：

- TokenPlan 后端。
- TokenPlan 数据库。
- 反向代理。
- OmniRouters 源码改造。
- 包月或包年订阅。
- 固定套餐。
- 退款。
- 独立订单中心。
- 独立文档站。
- 管理后台。
- 复杂图表。
- 复杂使用统计图表。
- Key 启用/禁用和批量管理。
- 多主题。
- SEO 服务端渲染。

## 12. 验收标准

- GitHub Pages 可以完成构建和发布。
- `https://tokenplan.omnirouters.com/` 可通过 HTTPS 访问。
- 首屏在模型接口未完成时也能立即展示。
- 模型价格能从 OmniRouters 动态读取。
- 注册、登录和退出在 TokenPlan 内完成。
- 登录后能读取用户和余额。
- 用户能输入合法的整数美元金额，通过易支付或 Stripe 发起充值。
- 支付 `$10` 后账户余额增加 `$10`。
- 支付后能重新获取订单和余额。
- 用户能创建、复制和查看 API Key。
- 新 Key 按用户选择设置为 `TokenPlan` 或 `TokenPlan-Official` 分组。
- 页面刷新后能恢复登录状态。
- 未登录用户不能执行受保护操作。
- 不向浏览器暴露管理员 Token、支付密钥或上游 Key。
- 360px 移动端无横向溢出。

## 13. 开发前剩余确认

接口路径、HTTP 方法、Cookie 会话、`New-Api-User` 请求头和核心响应结构已经完成源码核验。剩余事项：

1. 易支付和 Stripe 的 TokenPlan 支付返回地址配置。
2. 生产环境是否启用邮箱验证码、Turnstile 或两步登录；启用时 TokenPlan 需要一并支持。
3. GitHub Pages、DNS 和 HTTPS 的配置权限。
4. 首期语言、正式 Logo 和最终首屏文案。

分组内部名称为 `TokenPlan`（经济版）和 `TokenPlan-Official`（官方版）。整数美元、易支付与 Stripe、充值 1:1 到账已经确认，不再作为待定项。
