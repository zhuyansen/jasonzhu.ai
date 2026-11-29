# LinkedIn / X Comment-to-DM + Post-Optin Progressive Qualification + MCP Trojan Horse Funnel Playbook

> **沉淀日期**：2026-11-29
> **拆解样本**：AdManage (`https://admanage.ai/lp/the-complete-grok-bot-guide-for-media-buyers`) + 500KB Google Doc (`The Complete Grok Bot Guide For Media Buyers`)
> **适用业务**：`jasonzhu.ai` 英文出海 / GEO 顾问咨询（高客单 B2B）、Club 付费社群、MoR 收款 Partner 佣金、`https://jasonzhu.ai/api/mcp` 生态分发

---

## 一、全链路漏斗架构（5 步闭环）

```text
[1. 社媒流量入口：LinkedIn / X]
  高密度干货架构图 / 反差数据图（主帖零外链，防平台限流）
  CTA：评论关键词（如 "GEO" / "PLAYBOOK"）自动或手动私信发链接
        │
        ▼
[2. 极简落地页：/[lang]/lp/<slug>]
  去导航 / 去干扰，只保留：1 个强承诺标题 + 1 句资产清单 + 1 个 Email 输入框（Gate #1）
  目标：把 Opt-in 转化率拉到最高（40%+）
        │
        ▼
[3. 转化后渐进式画像：Post-Optin Progressive Profiling（Gate #2，最核心杀招）]
  提交邮箱瞬间，顶部立刻弹出绿条：
    ✓ Your download is ready — Open it now ↗（同时邮件已发副本）
  正中央无缝接管视觉焦点：超大单选/多选卡片 + 蓝色进度条（0%→20%→40%→60%→80%）+ "Optional · 10 sec"
  利用微承诺惯性 + 零欺骗感，静默收割高价值线索画像（预算/阶段、痛点、域名/联系方式、团队规模、紧迫度）
        │
        ▼
[4. 交付物：超级厚实的 Google Doc（内嵌 MCP 木马）]
  不是营销 PDF，而是「内部 SOP / 可直接复制粘贴的代码 + Prompt + 实测数据合集」
  第 1 章直接教读者连接远程 MCP（如 https://jasonzhu.ai/api/mcp）作为底层基础设施
        │
        ▼
[5. 自动化分诊与变现（Lead Routing）]
  高意向 / 高 MRR / 留联系方式 → 1v1 GEO 诊断 & 顾问咨询（SQL）
  个人 / 早期独立开发 → 定制网站自动扫描报告邮件 + 导流 Club 社群 + MoR 收款 Partner 链接（PLG）
```

---

## 二、标杆案例关键设计拆解（AdManage）

### 1. 为什么「先放行，再选填问卷」远胜传统长表单？
- **传统长表单的死穴**：一上来问「月预算 + 渠道 + 手机号 + 团队人数」，70% 的访客直接关闭页面，连邮箱都没拿到。
- **AdManage 做法**：
  - **Step 0**：只填邮箱即可提交。
  - **Step 1–5（提交后立刻展示）**：
    - 顶部常驻绿框：`Your download is ready — Open it now ↗` + `A copy is also in your inbox.`（彻底消除「被套路」的反感）。
    - 主体卡片标 `HELP US TAILOR THE FOLLOW-UP` + 右上角 `Optional · 10 sec` + 蓝色进度条：
      1. `0%`：月广告预算（`Under $10k` / `$10k-$50k` / `$50k-$250k` / `$250k+`）→ **先用 1 秒无脑单选建立点击惯性**；
      2. `20%`：要放大的广告渠道（Meta / TikTok / Google / Snapchat / Pinterest / Reddit）→ **多选卡片，继续拉高沉没成本**；
      3. `40%`：手机号（`What phone number should we use if there is a clear fit?`）→ **最敏感字段刻意藏在第 3 步，此时已完成前两步，填写率暴涨**；
      4. `60%`：营销团队规模（`1-2` / `3-5` / `6-10` / `11+`）；
      5. `80%`：尝试放大广告多久了（`1 month` / `3 months` / `6 months` / `12+ months`）→ **判断痛点紧迫度**。

### 2. 交付物 Google Doc（10,140 行 / 500KB）的 4 个底层心法
1. **旧资产工业化拼装（Compilation Flywheel）**：
   - 不是从零写 50 万字，而是把 9–11 月攒下的 8 套单篇 Pack（`batch-30` ~ `batch-40`）原样合并成 Chapter 2–9，只补写 Chapter 1（统一安装与安全护栏）+ Chapter 10（30 天执行排期），再用校验脚本自动核对出 `46 Bots / 57 Skills / 57 Routines / 6 Python Scripts`。
   - **启示**：边际制作成本极低，但用户滑开几百页可复制代码块时的「感知价值」极高。
2. **MCP 木马（Product-Led Trojan Horse）**：
   - 第 1、3、4、5、9 章全部硬绑定 `https://mcp.admanage.ai/mcp`（先 read-only 再开 read-write，且自然带出 AdScan 属于 Enterprise 功能）。
   - **启示**：白送的是 SOP，真正卖的是「把自家 MCP Server 装进目标客户的日常 AI 工作流」。
3. **极度坦诚反而拉满专业信任**：
   - 开头 `Read This First` 直接明说「Grok Bot 付费门控我们没实机跑过，但全部规则脚本都跑在真实测试数据上（1,855 条英国广告 + 1,500 条真实 App Store 评论）」，并列出「刻意剔除未测旧包」清单。
4. **为什么选 Google Doc 而不是 PDF / 网页？**
   - 天然像团队内部 SOP，不像营销白皮书；
   - 团队成员极易直接转发链接进 Slack/飞书，每次二次传播都自带 MCP 入口；
   - 可随时热更新 CTA、链接与版本号，方便读者整段复制进 Claude / Cursor / Grok。

---

## 三、`jasonzhu.ai` 1:1 落地蓝图

### 1. 首批可拼装的 2 个高转化 Lead Magnet（零从零写作成本）

#### 诱饵 #1（主力 · 面向出海 SaaS 创始人 / 增长负责人）
- **标题**：`The Complete 2026 GEO & Agent-Ready Playbook for SaaS Founders`
- **落地页**：`https://jasonzhu.ai/en/lp/geo-playbook`（中文版 `/zh/lp/geo-playbook`）
- **旧资产拼装结构**：
  - `Read This First`：透明交代方法论与实测样本（100 家 AI SaaS 26 项实测 + 151 条 4 引擎 AI 实时回答 + 20 万条真实收款链接）。
  - `Chapter 1`：**5 分钟接入 `https://jasonzhu.ai/api/mcp`**（Claude Code / Cursor / ChatGPT Custom Connector 配置步骤 + 3 个必跑工具：`scan_ai_readiness`、`get_ai_visibility_index`、`pick_payment_platform`）。
  - `Chapter 2`：六层 Agent 友好协议栈（L1–L6）完整落地模板（`robots.txt`、`llms.txt`、`/.well-known/mcp/server-card.json`、WebMCP、`Content-Signal`、`Markdown` 端点）。
  - `Chapter 3`：26 项 AI 可读性自查清单 + **可直接复制进 Cursor / Claude Code 的一键修复 Prompt 包**。
  - `Chapter 4`：Top 100 AI SaaS 实测基准拆解（为什么 Dev Infra 均分 86.0 而 AI Apps 只有 57.0、35% 误拦 AI 爬虫）。
  - `Chapter 5`：AI 搜索推荐月榜实证（如何把产品从「仅提及」推到「First Pick 首选」）。
  - `Chapter 6`：30 天执行排期表（Day 1–30 每天 1 个动作）。

#### 诱饵 #2（面向独立开发者 / 出海冷启动人群）
- **标题**：`The 2026 Indie SaaS Global Payments & MoR Field Guide (200k Checkouts + 4-Engine AI Benchmark)`
- **落地页**：`https://jasonzhu.ai/en/lp/indie-payments-guide`
- **拼装资产**：20 万收款链接数据集 + \$20 订阅真实到手费率表 + 4 大 AI 推荐差异 + 主体开户防坑清单 + `pick_payment_platform` MCP 工具配置。

---

### 2. `jasonzhu.ai` 专属 5 步转化后问卷设计（`Optional · 10 sec`）

提交邮箱后，顶部立刻显示绿条：`✓ Your playbook is ready — Open Google Doc ↗`（同步 Resend 邮件送达），正文弹出 5 步卡片：

| 进度 | 问题 | 选项 / 输入 | 商业分诊用途 |
|---|---|---|---|
| **0%** | What stage is your product at? | `Pre-launch` / `< $10k MRR` / `$10k–$50k MRR` / `$50k+ MRR` | 区分高客单咨询 SQL vs 社群/PLG 用户 |
| **20%** | Which growth bottleneck matters most right now?（多选） | `AI Search / GEO` / `Global Payments & MoR` / `Google SEO` / `Agent & MCP Readiness` / `Launch & Distribution` | 决定后续邮件序列分支 |
| **40%** | **What is your website domain? (We'll email you a free 26-check AI Readiness teardown)** | 域名输入框（如 `yourapp.com`） | **比要手机号更狠！** 后台异步调 `runAiReadinessScan(domain)`，5 分钟后自动发定制诊断邮件（带自家得分 + 同品类均值对比 + 修复建议） |
| **60%** | How big is your team? | `Solo founder` / `2–5 people` / `6–20 people` / `21+ people` | 识别公司级咨询/企业内训客户 |
| **80%** | Want a quick 1-on-1 follow-up if we spot a major gap? | 选填 `X handle / LinkedIn / WhatsApp / WeChat` | 只收真正想聊的人，零打扰 |

---

### 3. 技术落地规格（复用现有 Next.js + Supabase + Resend 栈）

1. **前端路由**：`src/app/[lang]/lp/[slug]/page.tsx` + `LeadMagnetFunnel.tsx`
   - 隐藏全局顶部冗长导航，仅保留极简 Logo + 信任背书（如 `Backed by 200k real checkouts & 100 live AI Readiness audits`）。
   - Step 0 提交邮箱 → `POST /api/lp/lead` 返回 `leadId` + `docUrl` → 立即渲染顶部绿条 + Step 1–5 卡片（每点一次 `Continue` 实时 `PATCH /api/lp/lead`，哪怕用户只填到第 2 步也完整入库）。
2. **数据存储**：Supabase 表 `lp_leads`
   - 字段：`id`, `slug`, `lang`, `email`, `mrr_stage`, `bottlenecks[]`, `domain`, `team_size`, `contact_handle`, `ai_readiness_score`, `utm_source`, `utm_campaign`, `created_at`, `updated_at`。
3. **自动触发邮件（Resend）**：
   - **T+0 分钟**：发送 Google Doc 永久链接 + MCP 接入 1 行命令。
   - **T+5 分钟（若填了域名）**：自动调用 `runAiReadinessScan(domain)`，发出定制报告邮件「`yourapp.com` scored XX/100 on our 26-check AI Readiness Audit — here are the 3 fastest fixes」，底部自然挂 `/[lang]/go-global/ai-readiness?domain=...` 与咨询预约入口。
   - **高分线索通知**：当 `mrr_stage in ('$10k-$50k', '$50k+')` 或 `team_size in ('6-20', '21+')` 且留了 `domain`/`contact_handle` 时，直接发一封高潜线索提醒邮件给 Jason。

---

### 4. LinkedIn / X Comment-to-DM 执行节奏

1. **配图标准**：1 张高反差数据图（如 Top 100 AI Readiness 6 大品类对比柱状图，或 4 引擎收款推荐热力图），或 4–6 页极简 Carousel（白底黑字 + 大号数字）。
2. **主帖模板（零外链）**：
   - Hook：反差数据（e.g. `We audited 100 top AI SaaS & dev tools on 26 AI-readiness checks. Dev Infra averaged 86/100. AI Apps averaged 57/100 — and 35% accidentally block AI crawlers.`）
   - Value：列出 Google Doc 里最硬核的 4 个模块（带具体数字：26 项清单、6 层协议栈、可直接粘贴进 Cursor 的 Prompt、免费远程 MCP）。
   - CTA：`Comment "GEO" and I'll DM you the full Google Doc + open CSV.`（LinkedIn 可加一句 `Connect first so I can send the link`）。
3. **追踪指标（每条 Campaign 必看）**：
   - 评论数 → 私信打开点击率 → LP 邮箱提交率（目标 >35%）→ 转化后问卷完填率（目标 >45%，其中域名填写率 >30%）→ 定制诊断邮件回复率 → SQL / Club 转化。
