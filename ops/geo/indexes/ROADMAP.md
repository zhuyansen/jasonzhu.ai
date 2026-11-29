# JasonZhu.AI Monthly Answer Index Roadmap（一榜四吃月度指数规划）

通过每月发布一份基于真实多引擎（ChatGPT / Perplexity / Gemini App / Google AI Mode）或真实全网探测的公开月榜，建立「**AI 引用磁铁 + 行业自然外链 + 诊断工具导流 + Zenodo DOI 学术背书**」飞轮。

## 标准化「一榜四吃」流程

1. **站内极简白底榜单页**：发布 `/en/geo/<slug>` 与 `/zh/geo/<slug>`（统一归口 `Jason Zhu GEO`），并在 `/go-global/ai-readiness` 顶部挂细条横幅导流。
2. **Zenodo DOI 数据归档**：上传当期聚合 CSV + Methodology README 到 Zenodo（CC-BY-4.0），拿到永久 Concept DOI 后写回页面 JSON-LD 与 `llms.txt`。
3. **社媒反差传播（X / LinkedIn / Reddit / Dev.to）**：提炼 **3 个最具反差的数字**配 1 张对比图发布，并在 X 上 `@` 榜单里的中小挑战者厂商（如 Creem、Polar、Dodo Payments、Paddle）；LinkedIn/X 深度获客走「Comment-to-DM → `/lp/` 落地页 → 转化后 5 步分诊 → 内嵌 MCP 的 Google Doc」漏斗，详见 `ops/growth/linkedin-post-optin-mcp-funnel-playbook.md`。
4. **严格数据合规**：公开仓库只存聚合分数、矩阵状态与 CSV，付费接口返回的完整回答原文与第三方 URL 仅存本地 `/tmp/` 或加密存档，不进 Git。

---

## 首批打穿（Phase 1）

### #01 · 独立开发 / AI SaaS 收款与 MoR 英文 AI 推荐月榜（已上线）
- **英文标题**：AI SaaS Payments & Merchant of Record (MoR) Answer Index
- **路由**：`/[lang]/geo/payments-mor`（旧 `/[lang]/answer-index/ai-saas-payments-mor` 301 重定向）
- **题库**：`ops/geo/indexes/payments-mor/questions.json`（20 题真实英文买方问题 × 4 引擎 × 2 采样 = 160 次实时回答）
- **独家护城河叠加**：
  - 20 万条真实收款链接新增卖家占比与 AI 产品占比（Zenodo DOI `10.5281/zenodo.24386242`）
  - \$20 跨国 AI SaaS 订阅实测到手费率对比（Zenodo DOI `10.5281/zenodo.24387071`）
- **核心反差钩子**：AI 嘴上还在惯性推谁 vs 独立开发者实际在往哪家迁移 vs 真实到手差多少钱。

### #02 · Top 100 AI SaaS / 独立开发站「AI 可读性」月榜（AI Readiness Index 100）
- **定位**：直接复用 `src/lib/ai-readiness-scanner.ts`（26 项真实 HTTP 探测，**0 LLM 成本**），每月自动批扫 100 个知名 AI SaaS、开源工具与 MCP 目录站。
- **导流闭环**：每行直接链到 `/go-global/ai-readiness?domain=<domain>` 永久报告页；重点曝光「做 AI/MCP 的知名产品自己反而封了 AI 爬虫或缺少 WebMCP」的反差榜单。

---

## 后续选题池（Phase 2，按月滚动上线）

### #03 · AI Agent Skills & MCP 生态「AI 推荐 vs 真实安全」月榜
- **独家资产**：复用 `agentskillshub.top` 安全分级库与 Working Paper 2（DOI `10.5281/zenodo.24420919`）。
- **核心反差**：问 4 大 AI「最值得装的 MCP Server / Claude Skills」，对照真实安全扫描评级，揭露 AI 推荐名单里存在高危权限/供应链隐患的比例。

### #04 · AI 选品趋势与「双通道防封」观察月报
- **独家资产**：聚合 `/go-global/weekly` 每周 7 家收款平台 4,800+ 新增卖家数据，按月输出英文精简版趋势指数。
- **看点**：新增结账站最多的 AI 细分品类 Top 10、同时挂载双收款通道（如 Stripe + Dodo/Creem）防封的站点比例变化。

### #05 · 出海公司注册 & 离岸收款开户「AI 幻觉打假」月榜
- **衔接页面**：`/go-global/open-account`
- **看点**：测 4 大 AI 对非美居民 / 中国开发者开 US LLC、UK Ltd、Mercury、Wise、Airwallex、Stripe Atlas 的建议，重点标注 **AI 仍在推荐但已收紧/失效的过时政策**。

### #06 · AI SaaS 建站技术栈（Hosting / DB / Auth / Email）英文 AI 推荐月榜
- **衔接页面**：`/go-global/growth-stack`
- **范围**：Vercel vs Cloudflare vs Railway vs Fly.io、Supabase vs Neon、Clerk vs Better Auth、Resend vs Postmark。追踪开源与轻量替代方案在 AI 推荐份额里的月度爬坡曲线。

### #07 · GEO / AI 可见度工具英文 AI 推荐月榜
- **范围**：Profound、Peec AI、Ahrefs Brand Radar、Surfer AI Tracker、Otterly、Scrunch 等。
- **看点**：「问 AI 自己：测 AI 搜索可见度该用什么工具？」读者 100% 为精准 GEO 需求方，天然承接诊断工具与 1v1 咨询转化。
