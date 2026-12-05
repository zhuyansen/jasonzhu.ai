# jasonzhu.ai PostHog Free Tier + Cloudflare Worker Reverse Proxy

对齐 `agentskillshub.top` 的反拦截第一方代理架构，且**不占用 Vercel 免费版 Edge Requests 额度**：
- 浏览器端走 `https://jasonzhu-posthog-proxy.m17551076169.workers.dev`（Cloudflare Worker；账号 2026-12-05 起是 Workers Paid，每月含 1000 万次、没有每日上限，见文末「额度」；自动剥离 Cookie 并透传 `CF-Connecting-IP` 做国家归因，URL 不含 `posthog` 字样防 uBlock / Brave 拦截，国内直连可达）。
- `person_profiles: "identified_only"`：匿名浏览按无画像事件计费，免费档 **100 万事件/月** 可承载数十万 PV。
- 严格对齐 `src/lib/consent.ts`：欧洲经济区 / 英国 / 瑞士访客未点同意前用 `persistence: "memory"`（零 Cookie、零 localStorage），点拒绝即 `opt_out_capturing()`；`src/lib/track.ts` 的 13 个业务事件自动同步上报 PostHog。

## 为什么建议新建第二个免费 Organization（1 分钟，零绑卡）
你当前的 PostHog 账号下 `GoSailGlobal LLC` 组织处于未绑卡免费档（单组织限 1 个项目 `746122`，已被 `agentskillshub.top` 使用，且那边日报 SQL 未加 `$host` 过滤）。
PostHog 允许**同一账号免费创建多个 Organization**，每个免费 Org 各自独享 **100 万事件/月 + 5,000 录屏/月**：

1. 打开 <https://us.posthog.com>，点左上角组织名 `GoSailGlobal LLC` → **New organization**（命名为 `JasonZhu.AI`）。
2. 进入新项目的 **Project Settings → General**，复制 `phc_...`（Project API Key）和数字 `Project ID`。
3. 填入 Vercel 环境变量（或在 `src/lib/track.ts` 填入公开的 `phc_...`）：
   ```bash
   vercel env add NEXT_PUBLIC_POSTHOG_KEY production
   ```
4. 如需本地 / GitHub Actions 跑 HogQL 日报（`ops/posthog/fetch_posthog.py`）：
   - Personal API Key（`phx_...`，`query:read` 权限）账号通用，可直接复用；
   - 存入 `ops/posthog/.api_key` 与 `ops/posthog/.project_id`（已 gitignore）或 GitHub Secrets `POSTHOG_API_KEY` / `POSTHOG_PROJECT_ID`。

## 额度（2026-12-05 起）

这个代理和 agentskillshub.top 的几个 Worker 在同一个 Cloudflare 账号下，额度按账号算，不按 Worker 算。

- 免费版是整个账号每天 10 万次请求，UTC 0 点重置，用完后 workers.dev 上的 Worker 一律返回 Error 1027。12-05 那边的边缘 Worker 改成通配路由，15:12 UTC 把额度用完，这个代理到 20:02 UTC 之前一个事件都没收到（记在 `ops/geo/experiments.json`）。
- 当晚 Jason 把账号升级到 Workers Paid：$5/月，每月含 1000 万次请求和 3000 万毫秒 CPU，超出每百万次 $0.30，没有每日上限。这个代理每天约 2.5–2.7 万次请求；那边改成通配路由之后，整个账号约 20 万次/天，一个月约 620 万次。
- 哪天 PostHog 突然整段没数据，先看 `curl -sI https://jasonzhu-posthog-proxy.m17551076169.workers.dev/` 是不是 429，再看 Cloudflare 后台 Workers & Pages 的用量，不要先当成没流量。
