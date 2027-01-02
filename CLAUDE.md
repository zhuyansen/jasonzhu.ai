# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

JasonZhu.AI — 中文为主、双语（zh/en）的 AI 博客 + 每日 AI 快讯站。Next.js App Router，全站 SSG，内容以 Markdown 为源，Vercel 部署（push 到 main 自动部署）。订阅（lead magnet 换邮箱）是核心引流渠道。

## Commands

```bash
npm run dev                      # 本地开发（prebuild 会先跑内容生成）
npm run build                    # 生产构建（= 验证一切正常的"测试"）
npx tsc --noEmit                 # 类型检查
npx eslint .                     # lint（.obsidian/ 和 scripts/ 已 ignore）

# 内容变更后必跑（把 md 编译进 src/generated/）：
node scripts/generate-posts.mjs  # 博客 md → posts.json + post-content/*.json
node scripts/generate-news.mjs   # 快讯 md → news.json（含融资段/双语字段解析）
node scripts/generate-opus-prompts.mjs  # 提示词库 cases.json → generated + public/data

# 快讯手动补日（cron 失败时）：
CLAUDE_TRANSPORT=curl DATE=2026-XX-XX node scripts/collect-news.mjs --force

# 批量翻译（2026-12-24 起走 Jason 的 Claude Code 订阅：工作流里用 secret CLAUDE_CODE_OAUTH_TOKEN；本机已登录 Claude Code 就加 TRANSLATE_TRANSPORT=claude-cli）：
gh workflow run translate-content.yml -f mode=news -f all=true   # 给缺英文的快讯条目补 TitleEN / EN
node scripts/translate-big-blogs.mjs [slug...]   # 超大文分块翻（默认走本机已登录的 Claude Code 订阅）
node scripts/check-tag-labels.mjs   # 博客新用的中文标签有没有英文显示名

node scripts/check-sitemap.mjs   # 线上 sitemap URL 数量断言（防再次静默坏掉）
node scripts/indexnow.mjs [range|--url u...] [--dry-run]  # 推 Bing IndexNow；.github/workflows/indexnow.yml 在内容 push / 快讯与提示词 cron 后自动跑
node scripts/reconcile-leads.mjs # Supabase 恢复后把 KV 兜底的订阅线索、退订写回主表
node scripts/check-frozen-pages.mjs  # 冻结页名单（src/lib/frozen-pages.ts）和 GEO 实验题库对不对得上

# 群发邮件只看效果、不发信（不读名单、不需要密钥）：
MODE=preview PREVIEW_OUT=/tmp/d.html node scripts/send-digest-email.mjs   # DATE=YYYY-MM-DD 换一期
MODE=preview POST_SLUG=chuhai-weekly-01 PREVIEW_OUT=/tmp/w.html node scripts/send-weekly-email.mjs
```

Git：commit 后如远程有新提交（cron 会自动 commit 快讯），先 `git pull --rebase` 再 push。

## ops/geo 只放脚本和数据

`ops/geo/` 里只提交脚本和数据（题库、实验表、面板结果、指数 CSV）。手写的文档（方法手册、计划、记录、草稿）只留本机，不提交，`ops/growth/` 下的文档同样；`.gitignore` 已经按路径拦住，不要用 `git add -f` 绕过。

## Architecture

**内容管线（核心模式：md 是源，generated JSON 是编译产物）**
- `src/content/blog/<slug>.md` → `generate-posts.mjs` → `src/generated/posts.json`（meta）+ `post-content/<slug>.json`（正文）。页面经 `src/lib/mdx.ts` 读取，MDXRemote 渲染。
- 双语约定：`<slug>.en.md` 是英文版（不算独立文章），meta 带 `hasEnglish`；`getPostBySlug(slug, lang)` 在 en 时优先英文、回退中文。frontmatter 支持 `updated`（渲染"更新于" + schema dateModified）。
- 作者：投稿文的作者取文末「`**撰稿人**: [名字](主页) | [原文链接](…)`」那一行（没有这行又要指定作者时，在 frontmatter 写 `author` / `authorUrl`，正文不用动），`generate-posts.mjs` 记进 meta 的 `author`。文章页标题下的撰稿人、文末作者卡、`<meta name="author">`、OG、twitter:creator、Article JSON-LD 的 author 都按它输出；撰稿人是 Jason 或没有这行的，按 Jason Zhu 输出。publisher 不变。
- 英文页不该出现中文（2026-10-31 全站扫过一遍）：新博客发布时一起写 `.en.md`（选品周报的定时任务已经这么做）；标签在 frontmatter 里保持中文，英文显示名在 `src/lib/tag-labels.ts`，新标签补进去；出海专题指南的英文版在 `src/lib/guides/en/`，改中文指南时同步改。封面也分中英：博客有封面的文章要出一张英文封面，`.en.md` frontmatter 写 `coverImage`（编辑式封面用 `python3 scripts/render-blog-cover.py spec.json`，spec 里 `"lang": "en"`，输出 `public/blog/<slug>/cover-en.png`）；快讯英文封面 `public/news/en/<日期>.png` 由 `render-news-cover-en.mjs` 按英文标题排版（字体在 `scripts/fonts/`，开源字体，GitHub Actions 上也能跑），`generate-news.mjs` 识别成 `coverImageEn`，英文页只用它，没有就不放封面。快讯 md 的英文行注入必须按行处理：旧翻译脚本的 `\Z`（JS 里是字面量 Z）和 `String.replace` 注入（标题里的 `$1` 被替换）插坏过 19 期。
- `src/content/news/<日期>.md` → `generate-news.mjs` → `news.json`。解析器把每个 `###` 段解析成结构化 item；特殊行：`- **TitleEN**：`/`- **EN**：`（双语）；`### 💰 AI 融资速递` 段解析成 `funding[]` 结构化卡片（不算 item）。融资卡的英文版在 frontmatter 的 `fundingEn`（按公司名对应，正文不动），由 daily-news 里的翻译步骤（`translate-content.mjs news`，失败不挡发布）补上。翻译之后还有一步出英文封面（`render-news-cover-en.mjs`，同样失败不挡发布）；补历史：`node scripts/render-news-cover-en.mjs --all`。

**快讯收录规则（2026-10-06 起，应对「无人监督批量 AI 内容」审计风险）**
- 快讯每天 AI 生成、自动发布 + 发邮件不变；但**默认 noindex、不进 sitemap**，`/news` 列表页也 noindex。只有 frontmatter 有 `humanComment`（Jason 本人点评）的那期才 index + 进 sitemap（`isDigestIndexable()`）。
- AI 生成的那句（字段名沿用 `jasonSays`）在页面 / 列表 / RSS / 邮件上标「AI 摘要」，不再署 Jason 的名；Jason 点评显示为「Jason 说」。生成 prompt 要求客观、不用第一人称。
- 点评入口：管理后台「快讯点评」标签 → `/api/admin/news` 通过 GitHub API 提交 frontmatter（需 Vercel 的 `GITHUB_CONTENTS_TOKEN`）→ 自动部署。清空点评 = 撤回、重新 noindex。不要再给快讯整体放开收录。
- 署名（2026-11-01 起）：快讯的作者是站点，JSON-LD 写 Organization「JasonZhu.AI」，`<meta name="author">` 和 `article:author` 同；有 `humanComment` 的那期再加 Person「Jason Zhu」，两项分开写。publisher 始终是 Jason。日期后的署名行「JasonZhu.AI · AI 整理 · Jason Zhu 点评」和它对应。不要改回全署 Jason（AI 写的内容署个人，属于 Google 说的误导性作者信息）。

**快讯 cron（.github/workflows/daily-news.yml）**
- **定时触发（2026-11-09 起，快讯 / 数据日报 / 提示词库三个任务）**：GitHub 自己的 schedule 常晚 3–7 小时（10 月实测：快讯 5:30 → 8:19–11:00，日报 8:20 → 12:39–14:59，提示词库 9:17 → 14:51–15:54）。现在由 Vercel Cron 按点调 `/api/cron/<job>`（定时表在 `vercel.json`，接口在 `src/app/api/cron/[job]/route.ts`），接口再用 GitHub API 手动触发工作流，几秒内开跑。
  - 需要 Vercel 生产环境的 `CRON_SECRET`，以及 `GITHUB_CONTENTS_TOKEN`（fine-grained，本仓库 Contents + Actions 读写）。
  - 各工作流的 schedule 留着当备用：快讯晚到的几档看到已发布就跳过；日报、提示词库有 guard job，今天已经跑过就跳过，不多发一封日报、不多一次部署。
  - 快讯 Vercel 三档带 `cron_tier` 输入，按定时档处理（已发布就跳过，第 3 档检查并告警）。手动跑别填它。
  - 每次触发的结果记在 KV `cron:dispatch:<job>`。日报「⏰ 按点触发」一行据此告警：没按点触发、token 14 天内到期。
  - 改时间要同时改三处：`vercel.json`、工作流里的 schedule、`ops/analytics/fetch_site.py` 的 `CRON_SLOTS`。
- 北京时间清晨 5:30/6:30/7:15 三档重试；`collect-news.mjs` 抓 RSS → Claude 结构化 → 写 md + Supabase → commit。今天的快讯已发出（≥3 条）时，后面几档不再采集、重画封面、提交：以前每档都重画封面、多一次提交和部署、给订阅者重复发信（2026-10-27 修）。邮件脚本按北京日期取当期。
- 发信账本（2026-11-06 起）：KV `digest-email:<北京日期>` 记这期邮件发到哪（`scripts/lib/digest-email-ledger.mjs`）。发信前先记「发送中」和按 50 人一批固定的名单，每批带 Resend `Idempotency-Key`（24 小时内同一个 key 不会再发），5xx / 429 / 超时当场重试；还有批次没发出去就以失败退出（以前一批被拒照样算成功，10 月每天 100 人收不到没人发现）。后面两档看到「快讯已发布、邮件没发完」只补发没发出的批次；已发完再跑（包括手动重跑）不会再发。最后一档快讯没生成、或邮件没发完（账本不是 sent / skipped），给 ALERT_EMAIL 告警。KV 不通就不发；停在「发送中」（发到一半进程没了，或收尾记账失败）不自动重发，看运行日志和 Resend 后台后用 `node --env-file=.env.local scripts/lib/digest-email-ledger.mjs set <日期> sent|failed` 改。补发：原因修好后在 Actions 里手动 Run workflow，date 留空、cron_tier 填 2（`gh workflow run daily-news.yml -f cron_tier=2`）：按自动重试那档处理，今天已发布就不采集、不重画封面、不提交，只看账本补没收到的人。cron_tier 留空的手动跑会重跑生图，换掉当天已经发布的中文封面（`generate-news-image.mjs` 不管文件在不在，2026-12-27 查到）。补发要在北京时间当天跑完，过了 16:00 UTC「今天」就是下一期。别用 Re-run：它检出的是原来那次的提交，可能还没有今天的快讯。被 Resend 整批拒掉（4xx，比如地址格式不对）的批次一封都没发出去，账本给它换新的发送编号再补（`batch-13` → `batch-13-r2`）：补发前名单常有变化（剔掉了坏地址），同一个编号配上不同内容，Resend 可能回 409，代码会当成已经发过。没收到回应或 5xx 的批次不换编号，那批可能已经发出去了。手动跑选了 skip_email 会记成 skipped，之后的定时档不补发。
- 快讯、周报的收件人（2026-12-24 起，Jason 同意）：读全表（分页），再剔掉五类，规则都在 `scripts/lib/newsletter.mjs` 的 `pickRecipients`，见下面订阅段的「退订」。
  - 已退订的。
  - example.com 之类保留域名的测试地址：Resend 会把含它们的整批 50 封一起拒掉。
  - 英文提示词库的订阅者（来源 `prompts-en*`）：不发中文快讯和周报。
  - 2026-04-29 到 05-03 灌水那批（`isFlood`，定义在 `scripts/lib/subscriber-flood.json`，日报也读它）：六个博客订阅框三天进了 3,957 个假邮箱，订阅表 5,114 行里真订阅约 1,157 行。
  - 地址不合格式的（`SENDABLE_ADDRESS`，2026-12-26 起）：Resend 遇到这种地址会把含它的整批 50 封一起拒掉（422 Invalid `to` field）。12-25 改成读全表的当晚，一个 4 月订阅的坏地址（域名后缀不足两个字母）让第 13 批 50 人没收到快讯，后面 5 次自动补发都卡在同一批。规则比 RFC 严；每次发信日志里的 `invalid N` 就是被它剔掉的人数，突然变多要查。英文提示词邮件的 `pickEnglishRecipients` 同样剔。
  - 12-24 以前没分页，只发最新的 1000 个（10-27 Jason 说先不扩）：那 1000 个里有 163 个灌水邮箱，4 月 13–28 日的 317 个真订阅者反而排在外面收不到。改完收件人从 669 个变成 823 个。以后再要扩大或缩小发信范围，照旧先问 Jason。
- API 容灾链：快讯是 flatrouter（OpenAI 兼容，只有 GPT：gpt-6-astra / gpt-5.6-sol，主力）→ Jason 的 Claude Code 订阅（`claude -p`，2026-12-24 起替代 apimart 的 Claude，工作流传 `CLAUDE_CODE_OAUTH_TOKEN`）→ 官方。提示词库的工作流 2026-12-24 起不传 apimart 的 Claude key（Jason 选 A，终审在本机做），云端只有 flatrouter。2026-10-24 起不用 aigocode（余额用完，用户决定去掉；工作流不再传 `ANTHROPIC_AUTH_TOKEN`，代码里的 proxy 通道只在设了这个变量时才启用）。5xx/超时/账号干涸/429 限流自动切。主通道模型链 claude-opus-5-5 → claude-sonnet-5 → …（代理开通什么用什么，404「not available for this group」自动换下一个）。模型被下线时 9/29–9/30 曾因降级条件只认 400 而两天没出快讯。
- apimart 的 key 按模型分组开通，分两个 secret：`APIMART_CLAUDE_KEY` 调 Claude（只开通 claude-opus-5-5；代码模型顺序 opus-5-5 → sonnet-5-5 → opus-4-6，旧 key 也能跑），`APIMART_API_KEY` 只给生图（快讯/博客封面，模型 gpt-image-2.5-flare，`APIMART_IMAGE_MODEL` 可覆盖）。生图原图约 2MB，下载后用 sharp 转调色板 PNG（quality 100，约原图一半；90 及以下会在米色圆章、深蓝侧栏上压出噪点）再存，快讯和博客封面都这样。其他 PNG（正文配图、手动做的封面）用 `node scripts/compress-png.mjs <文件…>`：先试调色板，颜色多的截图会整块偏色（小块平均色差超过 6 级）就自动改无损，并保留色彩配置文件（macOS 截图常带 Display P3）；render-blog-cover.py 出图后自动调，发博客时新拷进来的配图也跑一遍。它只能保留原图的大截图（调色板偏色、无损省不下来）转 WebP：sharp `keepIccProfile().webp({ quality: 90, smartSubsample: true })`，比 PNG 小约 85%，正文中英文 md 的链接改成 .webp 再跑 generate-posts。历史快讯封面、博客封面、正文配图 2026-10-31 已回填（吴恩达 Module 2/3 等 12 张大截图已转 WebP）。public/downloads/ 下的 PDF（handbook.pdf、ai-free-learning-guide.pdf，都是 Chrome 打印的）换新版时用 `python3 scripts/compress-pdf.py 原文件 输出` 压：先把页面大图转 JPEG（字体和 emoji 不动），再无损整理结构（要求逐像素一致），最后核对文字和链接（handbook 32MB → 12.7MB，学习全景图 0.9MB → 0.34MB）。别用 Ghostscript 或 PyMuPDF 的 rewrite_images。邮件里写的大小在 `src/lib/download-link.ts` 的 LEAD_MAGNETS，跟着改。提示词库终审只用 Opus，不让 GPT 拍板：2026-12-23 起在本机用 Claude Code 判（`scripts/opus-prompts/arbitrate-local.sh`），工作流不再调 apimart 的 Claude；apimart 的 Claude key（`APIMART_CLAUDE_KEY`）2026-12-24 起停用：卖家周报写稿改走 Jason 的 Claude Code 订阅（secret `CLAUDE_CODE_OAUTH_TOKEN`，`claude setup-token` 生成、一年有效），补英文（translate-content，包括快讯里补英文那一步）也走这个 token（`scripts/lib/claude-cli.mjs`，工具全关、空目录、不留会话），快讯生成的 Claude 备用（`collect-news.mjs` 的 claude-subscription 通道）和本机的 `translate-big-blogs.mjs` 也走它。
- 数据日报每天做模型通道体检（`ops/analytics/fetch_channels.py`：每条通道 8 token 探测、生图空 prompt 探测），任何通道不通在日报开头告警——2026-10-04 备用 key 坏了几个月没人发现，主代理一限流 11 个作品卡进待审。2026-12-21 起 X 数据检查改为 xdataapi.io，低于 5,000 credits 告警。
- `CLAUDE_TRANSPORT=curl` 仅本地用——本机 Node/undici 连不上代理（UND_ERR_CONNECT_TIMEOUT），curl 加 `--http1.1` 正常。
- 融资段规则（在 prompt 里）：只收真实到账事件（含已完成收购）、绝不与当天 items 重复、跨天去重（getRecentFundingCompanies 注入近 4 天清单）。Claude 生成后有代码层复核 `reviewFunding()`：近 7 天同公司同金额去重、与当天正文重复去重、Jev 判传闻/洽谈/未完成 IPO（合计 ≥0.7）删掉；VC 基金募资和只有估值变化的按编辑规则保留。Jev 通道（`scripts/opus-prompts/lib/jev.mjs` 的 `jevDecide`，快讯和提示词库共用）：Jev 官方 `JEV_API_KEY`（`api.typesafe.ai/v1/systemone`，模型 `jev-latest`）。2026-10-08 前走 OpenRouter，余额用光后换官方、OpenRouter key 已删。缺 key 或调用失败时：快讯只跳过 Jev 那一步，提示词库审核退回 GPT。

**路由/i18n（app/[lang]/，lang = zh|en）**
- 无 app/layout.tsx——`app/[lang]/layout.tsx` 就是 root layout（html lang 来自路由参数；admin 有独立 root layout）。不要在 root 层用 headers()，会把全站打回动态渲染（历史事故：曾因此全站 ƒ Dynamic + sitemap 空）。
- 404 走 `app/global-not-found.tsx`（`experimental.globalNotFound`）+ 各动态段 `dynamicParams = false`。根布局是动态段时 Next 对 `notFound()` 只能客户端渲染 404（HTML body 为空，vercel/next.js#62228），所以不要再加 `[lang]/[...rest]` 兜底或指望 `[lang]/not-found.tsx` 出 SSR 内容。
- 未翻译内容的 en 页 canonical 指回 zh 版、hreflang 不声明 en；sitemap（app/sitemap.ts，动态生成）只收录真有英文内容的 en URL。
- 快讯分类标签双语在组件内 `categoryConfig.en` 映射；digestTitle()/digestJasonSays() 做标题/点评本地化。

**提示词库（app/[lang]/prompts/claude-opus-5-5，收 Opus 5.5 + Sonnet 5.5 + Haiku 5.5（10/7 发布）+ Fable 5.5（内测·未官宣，`MODEL_PREVIEW` 标注），URL 保留原样）**
- 源 `src/content/opus-prompts/cases.json`（全部作品，含无提示词的）→ `generate-opus-prompts.mjs`（已接入 prebuild）→ 站内列表收全部作品，和 GitHub 合集一致；没有提示词的作品不建详情页、卡片直链 X 原帖（2026-11-17 起与图片库/Gemini 库统一，不再产生上千个 noindex 详情页）。采集管线和已知的坑见 `scripts/opus-prompts/README.md`。
- 没有详情页的数字编号（没有提示词的作品、移出合集的作品、AI 编出来的编号）301 到同语言列表页（2026-11-25 起，以前每天一千多次爬虫 404）。规则是 `next.config.ts` 的 `promptDetailRedirects()`，每次构建按 `opus-prompts.json` 里带提示词的编号现算，和详情页 `generateStaticParams` 同一个条件；改「哪些作品有详情页」的条件时两边一起改。
- 视频和封面是 X 的外链。`video.twimg.com` 拒绝带外站 Referer 的请求；靠 `no-referrer` 绕过它违反 X 条款（不许绕过技术限制），2026-11-21 起不再站内播放：只显示封面（pbs.twimg.com 带本站 Referer 也能加载），点封面去 X 看原视频。**不要再把 `no-referrer` 加回来。**
- 客户端组件只能引 `@/lib/opus-prompts-shared`；`@/lib/opus-prompts` 导入整份 JSON，引了会打进 JS 包。
- 提示词一律原文照录，出处必须可追溯；人工把关记录在 `scripts/opus-prompts/data/curation.json`，下架也走这里。
- **详情页收不收录只看一处**：`src/lib/prompt-indexing.ts` 读 `src/content/opus-prompts/noindex.json`，三个库的详情页、sitemap、IndexNow 都走它。名单由 `ops/analytics/prompt_noindex.py` 生成（在 `ops/analytics/` 下跑，加 `--write` 才写文件）。规则：作品同时满足三条才 `noindex`：收进库里满 28 天，检查窗口内中英两个网址的 Google 点击合计为 0，曝光合计不超过 5。有点击的、还在被搜到的（曝光超过 5）、面板题目的目标页、不满 28 天的都可收录。新收录的作品不在名单里，默认可收录。
  - 只看零点击不够（曝光这一条是 2026-12-12 加的）：长尾页单页点击很少，一个月零点击是常态，不等于没人搜。回测把「满 28 天且零点击」放到 11-05（当时详情页全部可收录）去切，被切掉的 213 个作品之后 16 天仍拿到同期点击的 11.7%；加上曝光不超过 5 是 1.2%。以后改规则或门槛（`MIN_AGE_DAYS`、`MAX_IMPRESSIONS`），先做同样的回测再上线。
  - 点击和曝光只能用 Search Console「按页面」一个维度取。页面再叠加查询词、国家或设备，接口只返回非匿名查询那部分（约两成点击），拿它定名单会把点击最高的页当成零点击。脚本写文件前有自检，不要手改名单。
  - 不要再用白名单决定收录。2026-12-04 改成过只留 20 个作品的白名单，其余详情页全是 `noindex`，点击最高的页也在里面，12-10 改回。
  - 名单不会自己更新，过期只会多收录，不会少收录。重算要手动跑，注意三点：已在名单里的页重算时不再看曝光（`noindex` 之后的曝光说明不了什么），没有点击就留着、有点击才放出来，所以页面不会来回跳，但进了名单、被 Google 移出索引后基本出不来，窗口宁可取长（`--start` 往前放到 90 天）；12-04 到 12-10 被关过的页、12-12 放回的 237 个作品，都要等 Google 重新收录、有了完整窗口再判，2027-01 中旬之前先别重算；现有名单如果是按别的门槛建的，脚本拒绝沿用，要加 `--from-scratch` 全部重判（12-12 那次就是：窗口不变，只放回、没有新增）。改完上线后抓几个高点击页，看线上的 `robots` 标记对不对。
  - `src/app/[lang]/prompts/noindex.ts` 是旧入口，已经没人引用；它所在目录对应冻结页 `/en/prompts`，提交守卫不让动，2027-01-01 解冻后删。
- X 数据（各提示词库共用 `scripts/opus-prompts/lib/x.mjs`）：2026-12-21 起 Jason 指定 xdataapi.io（`XDATAAPI_IO_KEY`）。twitterapi.io 已于 12-19 停服，依赖同一上游的 AIsa X 代理也停用。搜索按 7 秒间隔节流，429/503 遵守 `Retry-After`、最多尝试 6 次；持续失败抛错，不当空结果推进窗口。账户要求等待超过 60 秒时直接报错，留待后续任务重试。日报只检查实际使用的 xdataapi 余额，低于 5,000 credits 告警；余额正常不代表搜索可用。手动发现和作者回复也共用该适配。
- 三条自动任务：每日收录新作品（`opus-prompts-daily.yml`，Opus / Sonnet / Haiku / Fable 5.5，一天跑一次（北京 9:17；每次 push 都是一次 Vercel 部署、约 1.4 GB 按月计存储费，别再加档）、每次最多 80 个，延迟 24 小时，Jev 审核、拿不准的进 `pending.json` 和滚动 PR `opus-prompts/pending`，本机每天用 Opus 终审清掉）、每周数据核验、GitHub 合集每日同步。细节在 `scripts/opus-prompts/README.md`。
- **第二个库：ChatGPT Images 2.6 合集（2026-11-05 起，`app/[lang]/prompts/chatgpt-images-2-6`）**：OpenAI 11-04 发布的图像模型，收 X 上浏览 ≥5000、作者说用 Images 2.6 做的图片 / GIF / 视频。管线在 `scripts/image-prompts/`（流程同 Claude 库，共用 `opus-prompts/lib`，共用模块只加了可选参数，不传就是原行为），每天在同一个工作流里接着 Claude 库跑、一起提交一次（失败不挡 Claude 库）。源 `src/content/image-prompts/chatgpt-images-2-6.json` → `generate-image-prompts.mjs`（已接入 prebuild）。没有提示词的作品不建详情页，卡片直链原帖，别加回 noindex 详情页（robots.txt 会再涨）。分类之后有一步看图（第一张图 + 帖子文字交给能看图的 GPT）：重写标题、核对视觉分类，也是唯一看像素的安全检查；看图写的标题终审不能改。`/prompts` 是两个库的总览页（以前直接跳 Claude 库），导航「提示词」指向它。GitHub 合集 `zhuyansen/awesome-chatgpt-images-2.6`。细节见 `scripts/image-prompts/README.md`。
- **第三个库：Gemini 4 合集（2026-11-16 起，`app/[lang]/prompts/gemini-4`）**：作者说用 Gemini 4（Argon、Carbon…）写代码做的作品，和 Claude 库同类，但大多是同题对比，所以按题材分类，另有子模型、对比对象两个筛选。数据 = 种子（Claude 库里作者本人提到 Gemini 4 的作品，题材人工定在 `scripts/gemini-prompts/data/seed-curation.json`）+ 每日收录（`scripts/gemini-prompts/daily.mjs`，流程同图片库，同一个工作流里接着跑、一起提交，失败不挡别的库；手动 `only=gemini`），`assemble.mjs` 是唯一写 `src/content/gemini-prompts/gemini-4.json` 的地方 → `generate-gemini-prompts.mjs`（已接入 prebuild）。页面规则同图片库：没有提示词的不建详情页。细节见 `scripts/gemini-prompts/README.md`。

- **第四个库：Claude 动画提示词库（2026-11-21 起，`app/[lang]/prompts/claude-animation`）**：从 Claude 库里挑出来的动画作品（动态图形与宣传片、科普讲解、故事与卡通、3D 动画、网页动效、数学与代码艺术），回应「Claude 做的动画千篇一律、缺参考」这个需求（调研在 agent-skills-hub 仓库 `ops/research/animation-demand/`）。只有种子数据：`scripts/animation-prompts/assemble.mjs` 每次重读 Claude 库，规则在代码里，人工剔除和改分类在 `data/curation.json`；没有自己的采集，2026-12-16 起每日收录工作流在 Claude 库组装后紧跟着重组它（之前一直没重组，停在 11-20）。详情页和 Claude 库是同一作品同一提示词，canonical 指向 Claude 库那页、不进 sitemap，只有列表页参与收录。细节见 `scripts/animation-prompts/README.md`。

- **第五个库：GPT-6.3 Astra 合集（2026-12-16 起，`app/[lang]/prompts/gpt-6-3-astra`）**：OpenAI 12-11 发布的 GPT-6.3 Astra（也写 Astra 6.3）做的**视频**：写代码做的 3D、动画、游戏、物理模拟，和它剪的视频（多一个题材 `video`）。照抄 Gemini 4 库，只收带视频的帖子，子模型换成推理档位（`efforts`，作者写了 xhigh、Max 才有），对比对象多一组 Gemini。数据 = 种子（Claude 库和 Gemini 库里作者本人提到 Astra 6.3 的作品，题材人工定在 `scripts/astra-prompts/data/seed-curation.json`）+ 每日收录（`scripts/astra-prompts/daily.mjs`，同一个工作流里接在 Gemini 库后面，手动 `only=astra`），`assemble.mjs` 是唯一写 `src/content/astra-prompts/gpt-6-3-astra.json` 的地方 → `generate-astra-prompts.mjs`（已接入 prebuild）。GitHub 公开合集 `zhuyansen/awesome-astra6-3-videos`（每天同步）。英文订阅框暂用 Claude 库那份，页脚、统计页面分组没加：这几处在冻结页上，01-01 之后再加。细节见 `scripts/astra-prompts/README.md`。

**订阅（核心引流，4 个入口共用 /api/subscribe）**
- 反 bot：honeypot(website 字段) + time-trap(ts<1.5s 拒) + Origin 白名单（localhost 任意端口放行）。被判 bot 时静默返回 success。
- **Lead magnet 订阅后邮件发 7 天限时链接（2026-10-31 起）**：handbook、学习全景图、送手册的订阅框（SubscribeForm）带 `magnet` + `lang` 调 /api/subscribe，订阅成功或已订阅都用 Resend 发一封带签名下载链接的邮件（`src/lib/lead-magnet-email.ts`），页面只显示「已发送」+ 重新发送。PDF 在 `public/downloads/`，`middleware.ts` 匹配 `/downloads/:path*` 校验签名（`src/lib/download-link.ts`，密钥 `DOWNLOAD_LINK_SECRET` 在 Vercel），无效或过期跳回订阅页 `?expired=1`；旧直链 `/handbook.pdf`、`/ai-free-learning-guide.pdf` 在 next.config 跳回订阅页。不要再在页面上放 PDF 直链或 `?unlocked=true` 这类前端解锁。防刷：同一 IP 每小时 10 封、同一邮箱 24 小时 3 封（KV 计数）；发信失败返回 502 让用户重试，线索照样存。中间件在 `next dev` 下不生效，测下载校验用 launch.json 的 `start`（生产构建）。
- **英文提示词库的订阅入口（PromptsSubscribe）**：中文手册对英文访客没用，Claude 库和 ChatGPT Images 2.6 图片库的英文列表页、英文详情页用这个组件，订阅后当场解锁 Top 50 页，并发一封英文欢迎信（2026-11-21 起，`sendPromptsEnWelcomeEmail`：Top 50 书签链接 + 两份公开数据；之前订阅的 154 人没收到过）。来源以 `prompts-en` 开头（Claude 库 `prompts-en`，图片库 `prompts-en-images`），英文邮件按这个前缀挑人。订阅框只承诺「有值得一试的新提示词才发」，所以中文快讯和周报的发信脚本剔除这批人（2026-11-06 起；之前 10-27 起的 83 个人每天都收到了中文快讯）。
  - **英文提示词邮件（2026-12-24 起，`scripts/send-prompts-email.mjs`，工作流 `prompts-email.yml`）**：只发给这批人（`pickEnglishRecipients`）。没有定时，每一期手动触发：`mode=test` 先发给 ALERT_EMAIL，确认后 `mode=all` + `confirm=SEND`。内容是最近 14 天入库、带提示词、浏览量最高的 Claude 库 5 个 + Astra 库 3 个（`scripts/lib/prompts-email.mjs`）；Claude 库不够 3 个新提示词就不发；发之前检查每个链接都是 200。某个作品不想放进这一期（比如作者后来更正了用的模型）：`exclude` 填它的编号或详情页网址（逗号分隔），后面的顺延；编号认不出来、或者哪个库都没有，就报错不发（2027-01-02 起）。走发信账本 `weekly-email:prompts-en-<期号>`，一期只发一次。预览：`MODE=preview PREVIEW_OUT=/tmp/p.html node scripts/send-prompts-email.mjs`（不读名单、不需要密钥）。发不发、多久发一次由 Jason 定。
- **退订（2026-11-06 起；以前邮件头的退订地址指向快讯页，Gmail 一键退订点了没用）**：快讯、周报的每封邮件带收件人自己的退订链接——邮件头 `List-Unsubscribe` 是一键退订（RFC 8058，POST `/api/unsubscribe`），页脚「退订」打开确认页 `/[lang]/unsubscribe`。一次退订 = 快讯和周报都停，写 `subscribers.unsubscribed_at`（`supabase/add-unsubscribed-at.sql`）。
  - 签名在 `src/lib/unsubscribe-token.ts`：URL 只带订阅者 id 和 HMAC，不带邮箱。`UNSUBSCRIBE_SECRET` 在 Vercel 和 GitHub Actions 各存一份、值相同，**不能换**，换了历史邮件里的退订链接全部失效。
  - GET 绝不退订（企业邮件网关、Outlook 安全链接会预先打开邮件里的每个链接），只有 POST 才算；确认页用原生表单，不依赖 JS。
  - 群发的收件人规则统一在 `scripts/lib/newsletter.mjs`（`fetchSubscribers` / `pickRecipients` / `personalize`）。以后新加的群发（包括英文邮件）也必须走它：跳过已退订、每封带退订链接。缺 secret 或缺这一列时发信脚本报错退出、不发。
  - 退订的人自己在网站上再订阅 = 重新同意，`/api/subscribe` 清空 unsubscribed_at（subscribed_at 不动）。确认页也有「重新订阅」按钮。
  - Supabase 写不进时退订记进 KV hash `pending_unsubscribes`，页面照常显示已退订；日报会告警，跑 `reconcile-leads.mjs` 写回。日报 KPI 里有每天的退订数。
- **Supabase 权限（2026-10-05 修复泄露后）**：服务端 `getSupabase()` 用 `SUPABASE_SERVICE_KEY`（Vercel 和 GitHub Actions 各存一份，必须是 `sb_secret_…` 或旧版 service_role JWT——`sb_publishable_…` 是公开 key，等同 anon，曾经存错过一次）。subscribers / member_codes / club_applications 对 anon 完全不开放，news_* / page_views / page_likes 只读；浏览器端只用 Supabase 做登录。管理后台读订阅者和阅读数走 `/api/admin/subscribers`、`/api/admin/page-views`。策略以 `supabase/lock-down-rls.sql` 为准，新建表不要写 `FOR ALL USING (true)`。
- 容灾：Supabase 主写 + Vercel KV 兜底（src/lib/lead-backup.ts，Upstash REST，list `pending_subscribers`）。Supabase 写失败但 KV 兜住时照常给 PDF、不报错。Supabase 免费档 0.5GB 超限会锁全项目写入且要等下个计费周期才解——见 memory。
- views/likes API 有 isKnownSlug 白名单（历史上被 bot 灌了 46 万行撑爆过库）。
- **「从哪知道这里」（2026-11-26 起）**：订阅框（SubscribeForm、PromptsSubscribe、手册、学习全景图）和虎皮椒结账框上一个选填下拉，选「其他」再多一个说明框（200 字），用来数从 AI 助手来的订阅和付费（GA4 认不出来）。选项、白名单在 `src/lib/heard-from.ts`，存固定英文值。/api/subscribe 在主写入之后单独 update `subscribers.heard_from / heard_from_note`（`supabase/add-heard-from.sql`；没加列时写不进只记日志，订阅照常），老订阅者只在没填过时写；KV 兜底和 reconcile-leads 带着它。结账存在 KV 订单的 `heardFrom`，付款回调只是整单带着走。GA4 的 newsletter_subscribe / checkout_order_created 多带参数 heard_from。日报订阅段「7 天从哪知道」一行（订阅 + 付费订单）。
- **冻结页（到 2027-01-01 复测跑完）**：GEO 实验的目标页（`src/lib/frozen-pages.ts` 的 25 个英文页）渲染出来的 HTML 不能变，全站组件改样子也算。新加的页面功能用 `heardFromProps(路径)` 这种写法：冻结页一个 prop 都不传（传 false 也会写进页面的 RSC 数据），新组件默认不显示。加实验、换题后跑 `node scripts/check-frozen-pages.mjs`；实验结束后删名单，这些页才出现新功能。

**会员 / 支付（2026-11-10 修过一轮，起因是全站隐式状态机排查）**
- `profiles` 只能由服务端 service key 写（redeem、link-github、会员中心按邮箱认领）；登录用户对自己那行只读。以前用户能把自己的 `role` 改成 member（`supabase/lock-profiles-update.sql`）。新加会写 profiles 的功能也走 `getSupabase()`，不要用登录 session 的客户端写。
- 会员内容不能只靠页面不显示来挡：课程、讨论会页面在服务端按 `isPaidRole` 决定给不给数据（非会员拿到的是空列表）。
- 会员内容不进仓库（仓库是公开的）：原始文件在本机 `~/content/jasonzhu-members/`，`node scripts/publish-members-content.mjs` 发到 Supabase 私有桶 `members-content`，5 分钟内生效、不用部署。页面和 `/api/sessions-transcript` 经 `src/lib/members-content.ts` 用 service key 读。
- 会员视频在 Cloudflare Stream 上开了 `requireSignedURLs`，只有服务端签的 12 小时链接能播（Vercel 的 `CLOUDFLARE_STREAM_KEY_ID` / `CLOUDFLARE_STREAM_KEY_JWK`）。上传脚本会自动上锁；加了新视频跑一次 `publish-members-content.mjs --check`，没锁住或桶对外读得到会报错。
- `/api/dashboard/link-github` 要求会员身份（以前只查登录，任何注册账号都能把任意 GitHub 账号拉进付费 team）。
- 虎皮椒回调（`checkout/xunhupay/notify`）：KV 读不到订单返回 500 让它重试，不当成「订单不存在」；发 Key 失败、「已发过码」、找不到订单的付款、订单状态写不进，都给 Jason 发告警邮件（`sendOpsAlert`）；同一订单用 KV 锁串行处理；收过钱的订单留 30 天。
- 周报群发走发信账本（KV `weekly-email:<slug>`，和快讯同一套代码：`scripts/lib/ledger-send.mjs` + `resend-batch.mjs`）：一期只发一次，没发完再跑只补没发出的批次，KV 不通就不发。查看：`node --env-file=.env.local scripts/lib/digest-email-ledger.mjs show weekly:<slug>`。

**数据日报（.github/workflows/analytics-daily.yml，北京 8:20 邮件）**
- `ops/analytics/`（Python）：fetch_site（订阅 / 文章阅读增量 / KV 漏回灌 / 管线健康）、fetch_gsc、fetch_vercel、fetch_ga、fetch_clarity → digest.py → send_email.py（Resend）。一个源失败只在日报里标 ⚠️，没配凭证的源写「未接入」。
- KV `pending_subscribers` 是每次订阅都双写的镜像，有积压不代表丢线索；只有「KV 有、Supabase 没有」才需要跑 reconcile-leads。
- 「昨日快讯邮件」一行（2026-11-06 起）：只读 KV 发信账本 `digest-email:<昨天>`，给 daily-news 最后一档的告警兜底（那档被 GitHub 丢掉、或 runner 中途没了，就没人告警）。昨天的快讯没生成，或生成了但账本没有记录 / failed / sending / 读不到，日报开头告警。看昨天不看今天：快讯和日报的 cron 都常被 GitHub 推迟好几个小时（11-06 快讯 9:44–11:26 才跑；日报排在 8:20，近 10 天实际 13:54–14:59 才跑），日报跑的时候今天这期不一定发完，昨天的已经定了。2026-11-09 起三个任务都由 Vercel 按点触发（见快讯 cron 段），GitHub 定时只当备用，照样看昨天。
- 转化事件统一走 `src/lib/track.ts` 的 `track()`，事件名和 digest.py 的 CONVERSIONS 对应；GA4/Clarity ID 没填时不加载任何第三方脚本。
- Vercel Web Analytics 用官方 `/v1/query/web-analytics/visits/aggregate`，前提是项目里 Analytics 开关已打开。
- 日报口径（2026-12-24 校准）：
  - GA4 会话剔除两类机器会话（`fetch_ga.py` 的 `_BOTS`）：三种无头浏览器分辨率，加上「Linux 桌面 + 1536x960」。后一类 11-26 那周有 1,705 次、占当周会话近三成，参与率 2–8%。只按 1536x960 筛会误伤真的 Windows 笔记本，所以系统和分辨率都中才算。临时查 GA 时用 `fetch_ga.flt()`，别自己另写过滤。
  - 订阅「累计」不含 4 月底灌水那批（`fetch_site.flood_count`，规则和发信共用 `scripts/lib/subscriber-flood.json`）。
  - Vercel 的浏览量和访客没按这个口径筛过，比 GA 高是正常的。

**GEO 引用面板（.github/workflows/geo-panel.yml，每周一北京 11:37，2026-11-21 起）**
- `ops/geo/panel_run.py` 用 backlink-guard 的 `asked` 把题库问一遍（2026-12-01 起配了 `DATAFORSEO_B64` 就直连 DataForSEO：backlink-guard 问的本来就是 DataForSEO 的接口，AIsa 只是转发，直连是同一份回答；AIsa 余额 11-30 前后见底）：ChatGPT、Gemini App、Google AI Mode、Perplexity 每题 3 次，Claude 每月第一个周一 1 次。记引用本站、引用对应页面、正文点名、排第一四个口径，和上周、和 11-17 的基线比，发邮件给 ALERT_EMAIL。说明在 `ops/geo/PANEL.md`。
- **取数走 DataForSEO 排队接口（2026-12-10 起，Jason 选的省钱方案 A）**：ChatGPT、Gemini App、Google AI Mode 和子查询 / 品牌词的 Google 查词先交任务（task_post）、过几分钟再取（task_get），每个 $0.0012，实时接口 $0.004；Perplexity、Claude、Gemini 接口没有排队接口，照旧实时。实现在 `ops/geo/dfs_queue.py`：backlink-guard 一行不改，`QueueRest` 顶替它的 `aisa.rest`，`panel_run.queued(fn, cap)` 分几轮跑 fn（还在排队的先给空结果、这一轮作废，等出结果再跑），预算在排队那层按实际价格管（所以走排队时给 backlink-guard 的 max_usd 用 `bg_cap()` 放宽）。面板、子查询、中文检查、消歧题都走它，结果文件的 lineage 记 `delivery`，换方式的那期摘要会提示。排队接口出问题：工作流 env 加 `DATAFORSEO_LIVE: "1"` 退回全实时。改了这层跑 `python3 ops/geo/panel_run.py --selftest`（含排队层的离线自测）。
- 题库的题目不要改，要加题就加新 id：`ops/geo/questions.json` 是冻结组（GIGALinks 的实验 12-01、12-15、01-01 用它复测），`questions-real.json` 是不带品牌名的真实问法组。改页面前在 `ops/geo/experiments.json` 记一笔（改了哪些题对应的页面、哪些故意不改），摘要会分组算。
- **AI 爬虫来访已经在记（2026-10-26 起），不要在 middleware 里再记一份**：Vercel Log Drain → 本仓库 `supabase/functions/vercel-drain`（真源已迁出 geo-chain）实时分类并按每日刷新的官方 IP 段（`bot_ip_ranges`，`.github/workflows/bot-ip-ranges.yml`）或反向 DNS 核实，写入 Supabase 长期表 `ai_crawler_hits`（只存 IPv4 `/24`、IPv6 `/48` 前缀，不存完整 IP）。历史（2026-10-26 至 2026-11-26 13:35 UTC）已导入 `ai_crawler_daily`，统一视图 `ai_crawler_all` 供 `ops/geo/crawler_stats.py`、`read_vs_cited.py`、`crawler_report.py`（写入 OpenSEO「AI 爬虫与核实」周报）经 `ops/geo/crawler_db.py` 读取。并行期内 `vercel-drain` 仍继续写中转表 `vercel_drain`，本机 GEOInflow 照常运行直到确认下线（Phase 5）。
- 公开仓库只提交分数（`ops/geo/panel/`）。回答原文和别的网站的网址来自付费接口，加密后放草稿 release `geo-panel-state`（密钥 `SELLER_STATE_KEY`），不进仓库，也不打印到 Actions 日志。
- 每格都带按题算的 95% 区间。单家要区间不重叠、大约差 10–15 个百分点以上才算数；5 个百分点这种门槛太低（同一次运行里每题问 3 次几乎不独立，有效样本是题数）。
- **AI 推荐月榜（`.github/workflows/ai-visibility-monthly.yml`，每月 2 号，`ops/geo/leaderboard_build.py`）采样不够不发布（2026-12-05 起）**：有效回答为 0、少于预期一半、任何一个引擎少于它那份的一半、或者一个品牌都没提到，`run-aisa` / `run-live` 都不写 `src/generated/ai-visibility-leaderboard.json` 和 CSV、以 2 退出，线上保留上一期；`aggregate` 拿上一期已发布的回答数当参照（`--allow-smaller` 跳过）。「有效回答」和周面板 `status_of` 同口径，空白、过短又没引用的、被拒答的不算，也不进分母。没发布的榜发告警邮件、运行标红，不存档（不顶掉上次的加密存档）。起因：12-03 那次 360 次请求全报错，照样提交了全 0 的空榜，`/geo` 首屏变成「#1 Canva · 0.0%」。**采样直连 DataForSEO**（`DATAFORSEO_B64`，`ops/geo/dfs_direct.py`，2026-12-05 起，和周面板一样；之前月榜还走 AIsa，12-03 那次 360 次请求、12-05 补跑 160 次请求全是 402）。日报每天查 DataForSEO 余额，低于 $12 告警。**收款榜（`payments-mor`）2026-12-05 起每月和 11 月同一套题：20 题、16 家、4 引擎 × 2 轮**（Jason 定的）。题和品牌别名在 `ops/geo/indexes/payments-mor/questions.json`，`leaderboard-configs/payments-mor.json` 由它生成（题号、品牌编号和 11 月一致，`rounds: 2`；自检会核对两边一字不差，改题两边一起改）。一次采样出两份：`run-aisa` 更新总榜 JSON（`/geo` 总览、MCP 接口；官网被引用率按回答里的引用链接统计），通过之后工作流再用 `run_answer_index.py --rescore-from <原始回答>` 给同一批回答重新打分（不调接口），出收款榜页面的数据 `src/data/indexes/payments-mor-<期>.json` 和 `-latest.json`（两个页面都 import latest）以及公开 CSV（列和 11 月一样，所以这张榜配置了 `write_csv: false`，总榜脚本不写它的 CSV）。`run_answer_index.py` 也有同样的采样不够不发布（以 2 退出、一个文件都不写）。11 月那期总榜 JSON 里这张榜的「官网直引」一列原来误填的是「被列进推荐名单」的比例，已改成空（null），那个比例看 CSV 的 `ai_recommended_pct`。改脚本后跑 `python3 ops/geo/leaderboard_build.py --selftest` 和 `python3 ops/geo/indexes/run_answer_index.py --selftest`（重演了 12-03 和空回答、单引擎全挂等情况）。
- 子查询（`fanout.py`）之后是行动清单（`fanout_actions.py`，2026-11-24 起，不另花钱）：每题的公共词和页面比、列出页面缺的词，每题代表搜索词的 Google 名次，外部网站按能补上几道没排上的题排，页面按 `demand.json`（Search Console 展示数）排先后；第四张表列 AI 引用本站时指向的原句（引用链接里的 `#:~:text=`，主要是 Gemini App），原句只进邮件。缺的词要先判断再补（AI 会理解偏，比如把 fable 5.5 当成 Xbox 游戏）。`questions-gsc.json`（Search Console 真题组，每周跑）和 `zh_check.py`（每月第一个周一的中文检查）2026-11-24 Jason 确认打开，开关在工作流的 `DEFAULT_SETS`、`ZH_MONTHLY`；再加题组、加钱先问他。

**GEO 月榜（.github/workflows/ai-visibility-monthly.yml，每月最后一天，2027-01 起）**
- 三张榜：收款 / MoR（payments-mor）、中国出海 AI 工具（china-ai-global）、Top 100 AI 可读性（ai-readiness-100）。2026-12-05 Jason 定：固定在每月最后一天（北京时间）跑，期数 = 这个月，不再每期换时间。cron 写不出「最后一天」，28–31 号 09:17 / 14:17 各叫醒一次，`ops/geo/monthly_plan.py` 判断是不是月底、只跑这个月还没发布的榜（14:17 是补跑档）。手动 Run workflow 不看日期，period / boards 照填的跑。
- 每期自动追加往期文件（`src/data/indexes/*-history.json`），页面的「往期对比」跟着变长。采样不够、可读性榜测到的站不到九成就不发布（脚本以 2 退出），线上保留上一期并发告警邮件；日报月初 3 天查上个月那期发了没有（GitHub 整次丢掉定时时工作流自己不会告警）。
- 两张 AI 榜直连 DataForSEO 采样（`DATAFORSEO_B64`），一期约 $1.7。CEO 实体榜（#4）还没有生成脚本，不在定时里。可读性榜 11、12 月是在 Jason 的 Mac 上跑的，2027-01 起在 GitHub 的机器上跑。

**Vercel 请求额度（2026-10-07 事故后，Pro 套餐，每月 1000 万 Edge Requests）**
- 全站链接一律 `import Link from "@/components/Link"`（默认 `prefetch={false}`），**不要直接用 `next/link`**：默认预加载会让导航 / 页脚 / 提示词卡片每次访问多发十几到几十个请求。2026-10-07 免费版 30 天用到 440 万次（额度 100 万），整站被停用（402 DEPLOYMENT_DISABLED），升级 Pro 才恢复。
- `middleware.ts` 只匹配 `/`、`/admin`、`/auth`、会员中心 / 登录、不带语言前缀的旧链接；带 `/zh` `/en` 的公开页不经过它，不要改回匹配全部页面。本地 `next dev` 下 `/` 会 404（中间件在开发环境不生效），用生产构建 `next start` 验证 rewrite。
- `src/app/robots.txt/route.ts` 生成 robots.txt：搜索引擎和 `*-User` 代理不受影响。不要再加回 `public/robots.txt`（会和它冲突）。
  - AI 爬虫分两组（2026-11-02）：检索类（OAI-SearchBot、Claude-SearchBot、PerplexityBot）单独一组、明确 Allow: /，放在前面；训练类（GPTBot、ClaudeBot 等）在后面。2026-11-17 起 Claude 库统一改为「无提示词不建详情页」，不再逐条列 `Disallow`，文件体积压回 `< 1 KB`（远低于 RFC 9309 的 500 KiB 上限）。
  - 站内搜索结果不让抓（2026-11-25）：`BASE_DISALLOW` 里有 `/*?q=`，三组都带。提示词详情页的标签链到 `列表页?q=标签`、页脚搜博客也是 `?q=`，这些网址 canonical 指回列表页，11-22 审计里有 516 个，只占抓取量。要做能收录的标签页，用固定路径，别用 `?q=`。
  - noindex 的页不要再写指向别处的 canonical（2026-11-25）：登录页不写 canonical；动画库详情页在 Claude 库同号那页 noindex 时 canonical 指回本页。审计会把「canonical 指向 noindex 页」记成问题。
- 用量查询：`GET https://api.vercel.com/v2/usage?teamId=…&type=requests`（按天），`/v4/usage/top?pathType=request_path&sortKey=requests`（按路径）。

**SEO/AI-SEO 已就位的约定**
- 文章里写 `## 常见问题`（或英文 `## FAQ`）段 + `### 问题`，src/lib/faq.ts 自动生成 FAQPage JSON-LD——写内容时优先带上。
- 博客里的推广链接（带邀请码、有返佣）写成 `[文字](网址 "sponsored")`，博客页渲染成 `rel="sponsored"`、不显示这个 title；正文写明哪些链接有返佣（2026-11-25 起，中转站那篇原来写「纯推荐无广」，其实 5 个链接带邀请码）。别写成 `<a>` 标签，generate-posts 会把 href、rel 收进搜索关键词。
- app/llms.txt/route.ts 动态生成 LLM 爬虫导览；/feed/blog.xml、/feed/news.xml 双 RSS。
- MCP 服务卡片 `/.well-known/mcp/server-card.json` 照实写（2026-12-05 起）：远程 MCP 服务是 `POST /api/mcp`（11-28 上线），卡片不再是 public/ 里的手写 JSON，而是 `src/app/api/well-known-mcp-server-card` 用 `src/lib/mcp-tools.ts` 生成，和 tools/list 同一份工具定义，改工具只改 `mcp-tools.ts`。浏览器端 WebMCP 工具（`WebMcpRegister.tsx`、页脚搜索表单）不属于这个服务，不进卡片（11-30 把 `classify_geo_keyword` 写进卡片，线上 tools/list 没有它）。A2A 名片 `public/.well-known/agent-card.json` 的 skills 和这些工具一一对应（id 是工具名把 `_` 换成 `-`），`public/auth.md`、llms.txt 里的工具名单也一样；改工具后跑 `node --test tests/agent-manifests.test.mjs`，上线后用 tools/list 核对。
- 急诊室（`src/lib/ai-readiness-scanner.ts` 第 7 关 7.2）给别的网站的修复建议（2026-11-25 起）：有远程 MCP 服务才发卡片。模板按 MCP 的 SEP-2127 写（name + remotes，不列工具；规范在 github.com/modelcontextprotocol/experimental-ext-server-card），评分多认 `remotes`、分值不变；没有远程 MCP 服务的建议不发，空着这 4 分。以前给每个网站一张带 `search_site` 工具的模板，别加回来。
- **急诊室怎么算分（2026-12-25 起，报告里 `scoringVersion: 2`）**：规则写在 `src/lib/ai-readiness-scanner.ts` 开头，改之前先读。
  - 总分只算 24 项核心检查，折算成 100；4 项实验标准（llms.txt 两项、WebMCP、MCP Server Card）单列，不进总分、不决定等级。`legacyScore` 是旧算法（7 关直接相加）的数，只留着对照。
  - 我们是从自己的服务器带着爬虫名去请求的，不是真爬虫：被拒写「拒绝了测试请求」，当线索让站长去日志核对；超时重试一次后写「没测出来」。两种都是 `status: "untested"`，不计分、不进分母，也不算进待修复和门禁的名额。别再写「被拦」。首页拒绝我们普通请求的站直接报「没测出来」、不出分数（以前会拿拒绝页的 HTML 去打分）。
  - 训练类爬虫（GPTBot、ClaudeBot、CCBot 等）和 Google-Extended、Applebot-Extended 挡不挡是站长的选择，不扣分；第 1.2、1.6 项只看检索类（OAI-SearchBot、Claude-SearchBot、PerplexityBot）和用户触发类（ChatGPT-User、Claude-User、Perplexity-User）。给别人的修复指令不写 `ai-train=yes`。
  - robots.txt 把三个检索爬虫全挡住时卡在第 1 关（`stoppedAt: 1`）：后面各关照常列出，但不计分。
  - 爬虫归哪一类看 `src/lib/ai-crawler-catalog.ts`：由 `scripts/gen-ai-crawler-catalog.mjs` 从钉住版本的 `ai-robots-txt/ai.robots.txt` 生成（MIT，文件头带许可），不要手改。核心八个的归属回官方页核过，其余按名单的分类标签，说不清的留「未归类」。OpenSEO 二开仓库里有同一份（`src/shared/ai-crawler-catalog.ts`），换版本时两边一起换。
  - 新旧分数不能直接比（规则在 `src/lib/clinic-score-compat.ts`）：列表和均分用 `comparableScore` 把旧记录换成当时的核心分，新算法的记录攒够 10 条后只用新的；「较上次」的涨跌只在两次都是新算法时才算；库里旧算法存下来的报告不再通过 `?domain=` 给出，会重新体检。Top 100 月榜（`ops/geo/indexes/ai-readiness-100/`）从 2027-01 那期起是新算法，拒绝跑榜机器的站不给分、不排名，但算进「测到的站」；月榜页的标签按那一期的 `scoring_version` 换说法。
  - 「没测出来」在页面上怎么算（`src/lib/clinic-compare.ts`，`node --test tests/clinic-compare.test.mjs`）：三组百分比的分母扣掉没测出来的项（一组全没测到就显示「—」）；和对手比时任何一边没测出来的项不算差距；页内 Agent 工具的 `topIssues` 只列测到了、没通过的项，没测出来的单列在 `untestedChecks`。新加用到检查结果的地方，别再写 `status !== "passed"`。
- **急诊室邮箱门禁（2026-12-05 起）**：上线 16 天 358 次体检，页底的「14 天复测」邮箱框收到 0 个邮箱（修复指令在留邮箱之前已经全给了）。现在免费给总分、28 项逐项结果、竞品对比和最该先修的 5 项修法；其余失败项的实测证据、修复指令和合并好的一键修复 Prompt 留邮箱解锁。失败项不超过 5 项的报告不设门禁。规则在 `src/lib/clinic-gate.ts`（不引任何模块，`node --test tests/clinic-gate.test.mjs tests/clinic-lead-email.test.mjs`）。
  - 「最该先修」= 核心检查排在实验标准前面，再按能补回的分数。只按分数排，80 分的独立站免费拿到的会是 WebMCP、MCP Server Card 这些页面上写着「选做」的项。
  - 裁剪在服务端做：`/api/ai-readiness` 的体检（POST）和读缓存报告（GET `?domain=`）对没带有效令牌的请求返回 `lockReport()` 之后的报告，页面只是照着返回的 `gate` 画。不要改成前端隐藏。MCP 的 `scan_ai_readiness` 只回分数和失败项名单，不受影响。
  - 令牌是 HMAC 签的，180 天有效，存在访客的 localStorage（`clinic_unlock_v1`），请求时放 `x-clinic-unlock` 头。不要放进网址：GA4、PostHog 会记页面地址，令牌里有邮箱。密钥用 `CLINIC_UNLOCK_SECRET`，没配就借 `DOWNLOAD_LINK_SECRET`（签名内容带 `clinic-unlock:v1:` 前缀，互不通用）。不借 `UNSUBSCRIBE_SECRET`：那个永远不能换，这个要能换（换了所有令牌作废；页面发现令牌不管用会扔掉它，邮箱留着给输入框预填）。线上两个都没有时门禁自动不启用；`CLINIC_GATE=off` 是不用改代码的总开关。
  - 留邮箱（`action: "unlock"`）做三件事，互不拖累，哪件失败都照样解锁：存线索（KV `ai_clinic_leads` + Supabase `ai_readiness_monitors`；分级、来源这些附加字段要先跑 `supabase/add-clinic-lead-columns.sql`，没跑只记日志）、给对方发完整报告、给 Jason 发即时线索通知（回信地址是线索的邮箱）。存和发在 `src/lib/clinic-lead.ts`，邮件内容在 `src/lib/clinic-lead-email.ts`：来自被体检网站的文字（标题、JSON-LD 里的公司名、robots.txt 片段）全部转义，别拼未转义的字符串进去。
  - 解锁的是页面上那一份报告：页面传 `scannedAt`，服务端按它在库里找（隐藏的记录也算：那次的 scannedAt 只有扫的人拿得到），找不到取一小时内最近的公开记录，再没有才现扫。线索只记到那一行体检记录上（`notify_email`），不碰别人扫同一个域名的记录。
  - 反 bot：Origin 只收本站页面（`unlock` 和 `monitor` 都查）；`unlock` 另有 honeypot 和 time-trap，time-trap 用页面传来的 `elapsed`（表单出现了多少毫秒），不传时间戳：访客电脑时钟不准会被误拦。旧页面的 `monitor` 表单走同一个处理，但只存基线、不发报告邮件（它没有反 bot 字段，也没说过会发邮件）。页面上的提示语不写邮箱（Clarity 会录下页面文字）。
  - 报告邮件发到没验证过的邮箱（谁都能填别人的），内容里又有对方网站自己写的文字，不设防就是一个能借我们的发信域名发钓鱼邮件的口子。两道防线：① 发信前报告过 `emailSafeReport`（`clinic-gate.ts`）：不属于被体检网站的网址、域名隐去，证据截到 240 字；规范网站和修复指令里提到的官方文档站在白名单里，扫描器新写的文案提到新的外站要加进去（`tests/clinic-gate.test.mjs` 拿一份几乎全失败的报告检查：扫描器自己写的指令和证据一处都不能被隐去）。② 发信上限（KV 计数，`route.ts` 的 `MAIL_CAPS`）：同一个邮箱一天 3 封（+标签、Gmail 加点的写法算同一个）、同一个被体检网站一天 10 封、全站一天 150 封，KV 数不了就不发（照样解锁，页面说这次没发邮件）。给 Jason 的通知同一邮箱 + 域名一天一封、全站一小时最多 20 封，KV 不通时照发（库和 KV 都没存进时它是唯一的记录）；通知里提醒邮箱没验证过。
  - 不把人加进 `subscribers`：对方只同意收这份报告，而且中文快讯会发给英文访客（以前的 `monitor` 会顺手订阅）。报告邮件结尾的种子案例邀请是 `SEED_CASE_INVITE`，名额满了设成 null。
  - 分级（`classifyLead`）：邮箱和体检的网站同一个主域名 = 热，别的公司邮箱 = 温，个人邮箱 = 凉。
  - 日报「🩺 急诊室线索」一节只写数量和本来就在公开目录里的域名。日报内容会进公开仓库的 Actions 摘要和 artifact，邮箱不能出现在 `ops/analytics/out/*.json` 和 digest 里；留邮箱也只给 7 天合计和分级，不按天拆（哪天只有一个站来扫，按天的数能把那个站和留邮箱的人对上）。它只数访客自己在输入框里发起的体检（打开别人的报告链接、加竞品对比不算），留邮箱率 = 访客扫过、又有人留了邮箱的域名数 / 访客扫过的域名数，自己的站不算。
- 博客封面用 next/image + priority（勿改回裸 img，LCP 曾 13.8s）。作者中文名是**祝彦森**（不是朱延森）。
- 标题：站名由 layout 的标题模板加，页面标题里不要再写「— JasonZhu.AI」（联系页、全站目录页写过，成了「… — JasonZhu.AI | JasonZhu.AI」）。标题加站名超过 60 个字符时自动不带站名：`withSocialCards` 统一处理，没走它的页面（博客文章、Claude 库详情页）自己调 `fitTitle`（`src/lib/social.ts`）。提示词详情页和博客的 meta description 超过 160 个字符时用 `fitDescription` 截到完整句子。
- 标题层级不跳级（2026-11-20 全站审计后）：H1 下面的小节用 h2。页脚三栏、订阅框（SubscribeForm）、手册 / 学习全景图 / 收款选择器的小节标题都是 h2；BlogCard 默认 h3（首页在 h2 小节下面），博客列表页传 `heading="h2"`。博客正文里的「# 标题」渲染成 h2，一页只有一个 H1。
- 页面组件里不要用 `fs` 读 `public/`：Next 会把整个 public/ 打进这个页面的函数（2026-11-20 快讯详情页 336MB，超过 Vercel 250MB 上限，之后每次部署都失败）。要知道文件在不在，在 prebuild 脚本里查、记进 generated JSON（快讯封面的 `coverWebp` 就是这样）。也不要在渲染期用 `useSearchParams`：整页会退回客户端渲染，服务端 HTML 没有正文（手册页、学习全景图页出过，被判无 H1、内容过少）；URL 参数用 `useSyncExternalStore` 在浏览器端读。
- 快讯封面：页面显示 WebP（`public/news/**/<日期>.webp`，约 150KB，两个出图脚本自动生成，补历史用 `node scripts/news-webp.mjs`），图片链接和 og:image 仍是 PNG 原图。

## 上线检查（docs/launch-checklist.html，任何功能上线都走）

总规则：代码写好 ≠ 功能上线，每项在「数据终点」验证（数据真的进来、邮件真的到、接口真的拒绝）。
- G0 开工：`git status` 有不认识的改动先问；只推自己的提交（可能有别的会话同时在改 main）。
- G1 代码：tsc + eslint + build，内容页必须还是 ○/●；还原误改的 `src/generated/*`。
- G2 开关与凭证：控制台开关单独打开（Vercel Analytics 曾经只装了代码、从没采过数据）；secret 让用户用 `gh secret set NAME` 的提示符粘贴，存完看长度/格式；每个查询维度确认套餐支持（402）。
- G3 数据终点：线上页确认脚本加载、上报请求发出；平台后台看到访问；定时任务手动跑一次，邮件到收件箱；新页面和改版页在 Search Console「网址检查」→「测试实际网址」看 Google 渲染出来的 HTML，正文、H1、canonical、JSON-LD 都要在（第三方爬虫测过不算）。
- G4 安全：anon key 对每张隐私表查数量，必须 0 或 401/403；隐私表禁止 `USING (true)`；存 service key 后检查前缀是 `sb_secret_`（不是 `sb_publishable_`），并用「只有 service key 才能通过」的功能验证（如订阅重复识别）。
- G5 失败路径：上游出错时任务必须报错停住，不能当 0 条推进进度；降级覆盖 400/401/403/404/429/5xx；抽查 10 条产出，发现一类问题就加代码层结构检查。
- G6 告警对账：每条告警先和实际情况核对一次；依赖时间的告警加时间条件；总数用平台总数，不自己加。
- 交付：结论用短句写清通过/未通过；流程改动配图；上线类交付出 HTML 看版。

## Skill routing

When the user's request matches an available skill, ALWAYS invoke it using the Skill
tool as your FIRST action. Do NOT answer directly, do NOT use other tools first.
The skill has specialized workflows that produce better results than ad-hoc answers.

Key routing rules:
- Product ideas, "is this worth building", brainstorming → invoke office-hours
- Bugs, errors, "why is this broken", 500 errors → invoke investigate
- Ship, deploy, push, create PR → invoke ship
- QA, test the site, find bugs → invoke qa
- Code review, check my diff → invoke review
- Update docs after shipping → invoke document-release
- Weekly retro → invoke retro
- Design system, brand → invoke design-consultation
- Visual audit, design polish → invoke design-review
- Architecture review → invoke plan-eng-review
- Save progress, save state, save my work → invoke context-save
- Resume, where was I, pick up where I left off → invoke context-restore
- Code quality, health check → invoke health

## Health Stack

- typecheck: npx tsc --noEmit
- lint: npx eslint .
- test: npm run build
