export interface OfficialDocItem {
  id: string;
  platform: "Google" | "web.dev" | "Bing" | "OpenAI" | "Anthropic" | "Perplexity";
  title: { zh: string; en: string };
  url: string;
  /** Whether appending ?hl=zh-cn works on Google/web.dev URLs */
  supportsZhParam?: boolean;
  updated: string;
  tag: { zh: string; en: string };
  why: { zh: string; en: string };
}

export interface OfficialDocGroup {
  id: string;
  num: string;
  title: { zh: string; en: string };
  subtitle: { zh: string; en: string };
  items: OfficialDocItem[];
}

export const OFFICIAL_DOC_GROUPS: OfficialDocGroup[] = [
  {
    id: "google-fundamentals",
    num: "01",
    title: { zh: "Google 基础入门、排名原则与质量红线", en: "Google Fundamentals, Ranking Principles & Quality Guardrails" },
    subtitle: {
      zh: "原有 8 篇核心必读的底座 + 2026 年 10–11 月刚更新的排名原则与 AI 内容红线。",
      en: "The foundational Google Search Central guides plus the Oct–Nov 2026 ranking principles and generative AI content rules.",
    },
    items: [
      {
        id: "seo-starter-guide",
        platform: "Google",
        title: { zh: "SEO 入门指南（Starter Guide）", en: "SEO Starter Guide" },
        url: "https://developers.google.com/search/docs/fundamentals/seo-starter-guide",
        supportsZhParam: true,
        updated: "2025-12-18",
        tag: { zh: "入门第 1 篇", en: "Start Here" },
        why: {
          zh: "从这篇开始：Google 怎么找到、看懂你的网站，网址、标题、摘要、链接、图片这些基本功，最后一节专讲哪些玄学不用操心。",
          en: "How Google finds and understands a site—URLs, titles, snippets, links, images—plus a closing section on myths to ignore.",
        },
      },
      {
        id: "how-search-works",
        platform: "Google",
        title: { zh: "Google 搜索运作方式的深度指南", en: "How Google Search Works, in Depth" },
        url: "https://developers.google.com/search/docs/fundamentals/how-search-works",
        supportsZhParam: true,
        updated: "2025-12-18",
        tag: { zh: "底层机制", en: "Pipeline" },
        why: {
          zh: "拆透抓取（Crawling）、编入索引（Indexing）、呈现结果（Serving）三阶段，页面没被收录时一眼定位卡在哪一步。",
          en: "Breaks down crawling, indexing, and serving so you can diagnose exactly where an unindexed URL is stuck.",
        },
      },
      {
        id: "search-essentials",
        platform: "Google",
        title: { zh: "Google 搜索要素（Search Essentials）", en: "Google Search Essentials" },
        url: "https://developers.google.com/search/docs/essentials",
        supportsZhParam: true,
        updated: "2025-12-18",
        tag: { zh: "入场门槛", en: "Baseline" },
        why: {
          zh: "能进 Google 搜索的最低门槛：技术要求、垃圾内容政策与核心最佳实践总览。",
          en: "The baseline eligibility checklist: technical requirements, spam policies, and key best practices.",
        },
      },
      {
        id: "principles-for-ranking-results",
        platform: "Google",
        title: { zh: "Google 搜索排名原则总纲（2026-11 新板块）", en: "Our Principles for Ranking Results" },
        url: "https://developers.google.com/search/docs/ranking/principles-for-ranking-results",
        supportsZhParam: true,
        updated: "2026-11",
        tag: { zh: "2026-11 新发", en: "New Nov 2026" },
        why: {
          zh: "Google 首次单开 /ranking 官方板块：经典蓝色链接、图片视频到生成式 AI 体验全部遵循同一套「用户第一与实用性」原则，不给任何站点开后门。",
          en: "Google's dedicated /ranking principles hub: classic blue links, media, and AI features all follow the same people-first helpfulness standard.",
        },
      },
      {
        id: "spam-policies",
        platform: "Google",
        title: { zh: "Google 垃圾内容政策（Spam Policies）", en: "Spam Policies for Google Web Search" },
        url: "https://developers.google.com/search/docs/essentials/spam-policies",
        supportsZhParam: true,
        updated: "2026-08-28",
        tag: { zh: "惩罚红线", en: "Penalties" },
        why: {
          zh: "明确列出会触发降权或除名的雷区：买卖链接、批量内容滥用（Scaled Content Abuse）、过期域名滥用、寄生 SEO（站点声誉滥用）等。",
          en: "Lists demotion and de-indexing triggers: link spam, scaled content abuse, expired domain abuse, and site reputation abuse.",
        },
      },
      {
        id: "creating-helpful-content",
        platform: "Google",
        title: { zh: "创建实用、可靠、以用户为中心的内容", en: "Creating Helpful, Reliable, People-First Content" },
        url: "https://developers.google.com/search/docs/fundamentals/creating-helpful-content",
        supportsZhParam: true,
        updated: "2026-10-08",
        tag: { zh: "内容自查", en: "Self-Audit" },
        why: {
          zh: "自查文章是写给人还是凑排名的；2026-10 新增「主要内容」条款明确指出：靠 Feed 自动生成或 AI 批量写又没人把关算几乎零投入，注明出处替代不了原创。",
          en: "Self-assessment checklist; Oct 2026 update clarifies that feed-generated or unreviewed bulk AI pages show near-zero effort and citations don't replace originality.",
        },
      },
      {
        id: "using-gen-ai-content",
        platform: "Google",
        title: { zh: "Google 关于网站使用生成式 AI 内容的专门指南", en: "Google Search's Guidance on Generative AI Content" },
        url: "https://developers.google.com/search/docs/fundamentals/using-gen-ai-content",
        supportsZhParam: true,
        updated: "2026-10-01",
        tag: { zh: "AI 内容实操", en: "GenAI Rules" },
        why: {
          zh: "不罚「用 AI 写」，罚低价值批产；官方特别提醒：AI 自动生成的 <title>、meta description、结构化数据（Schema）和图片 alt 都会出现幻觉，发前必须人工核验。",
          en: "AI use itself is allowed, low-value scaling is not—and human fact-checking applies to AI-generated titles, meta descriptions, structured data, and image alt text too.",
        },
      },
      {
        id: "search-console-start",
        platform: "Google",
        title: { zh: "Search Console 使用入门", en: "Get Started with Search Console" },
        url: "https://developers.google.com/search/docs/monitor-debug/search-console-start",
        supportsZhParam: true,
        updated: "2025-12-18",
        tag: { zh: "唯一官方数据源", en: "First-Party Data" },
        why: {
          zh: "验证网站、查收录、交 Sitemap、看搜索效果报告；官方建议每月固定巡检一次，并在大改版后复查。",
          en: "Verify ownership, inspect indexing, submit sitemaps, and monitor Search performance directly from Google's own telemetry.",
        },
      },
      {
        id: "debugging-search-traffic-drops",
        platform: "Google",
        title: { zh: "调试 Google 搜索流量下降问题", en: "Debugging Drops in Google Search Traffic" },
        url: "https://developers.google.com/search/docs/monitor-debug/debugging-search-traffic-drops",
        supportsZhParam: true,
        updated: "2025-12-18",
        tag: { zh: "掉量排障", en: "Troubleshooting" },
        why: {
          zh: "流量掉了先按官方 6 类原因排查：算法更新、技术/抓取故障、安全/人工处置、季节性、改版迁移，再拉 16 个月数据找规律。",
          en: "Systematic 6-bucket diagnosis for traffic drops—algorithm updates, technical issues, manual/security actions, seasonality, or migrations—using 16-month trends.",
        },
      },
    ],
  },
  {
    id: "google-ai-geo-2026",
    num: "02",
    title: { zh: "Google 2026 生成式 AI / GEO / Agent 官方新规", en: "Google 2026 Generative AI, GEO & Agentic Web Docs" },
    subtitle: {
      zh: "2026 年 Google 针对 AI Overviews、AI Mode、流量识别、偏好信源与浏览器 Agent 密集发布的最新一手文档。",
      en: "Official 2026 documentation covering AI Overviews, AI Mode attribution, AI crawler controls, preferred sources, and browser agents.",
    },
    items: [
      {
        id: "ai-optimization-guide",
        platform: "Google",
        title: { zh: "针对 Google 搜索中的生成式 AI 功能优化网站", en: "Optimizing Your Website for Generative AI Features on Google Search" },
        url: "https://developers.google.com/search/docs/fundamentals/ai-optimization-guide",
        supportsZhParam: true,
        updated: "2026-07-10",
        tag: { zh: "GEO 官方定调", en: "GEO Official" },
        why: {
          zh: "Google 对 GEO 的正式定调：在 Google 搜索里它本质仍是 SEO；明确点出哪些 GEO 智商税可以忽略，以及为什么不该为每条 Query Fan-Out 子词批量造页。",
          en: "Google's formal stance on GEO: strong SEO fundamentals remain the core; explains which GEO gimmicks to ignore and why per-fanout page spamming backfires.",
        },
      },
      {
        id: "gen-ai-attribution-factuality",
        platform: "Google",
        title: { zh: "搜索生成式 AI 功能中的归因与事实性", en: "Attribution and Factuality in Search Generative AI Features" },
        url: "https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality",
        supportsZhParam: true,
        updated: "2026-11-24",
        tag: { zh: "2026-11-24 新发", en: "New Nov 24" },
        why: {
          zh: "官方首次详细拆解 AI Overviews / AI Mode 选链逻辑：先依托搜索排名底座，再做 Query Fan-Out 捞页面，最后为生成的每句陈述挂上能「佐证」事实的来源链接。",
          en: "Explains how AI Overviews and AI Mode choose links: ranking baseline → query fan-out retrieval → post-generation corroboration links backing specific claims.",
        },
      },
      {
        id: "gen-ai-controls",
        platform: "Google",
        title: { zh: "控制内容在 Google 生成式 AI 中的使用方式（三开关）", en: "Control How Your Content Is Used for Generative AI at Google" },
        url: "https://developers.google.com/search/docs/fundamentals/gen-ai-controls",
        supportsZhParam: true,
        updated: "2026-11-24",
        tag: { zh: "2026-11-24 新发", en: "New Nov 24" },
        why: {
          zh: "一次把容易误伤流量的三组开关彻底拆开：Search Console AI 控制管 AIO/AI Mode 展示与链接；robots.txt 的 Google-Extended 管训练；GoogleOther 管非搜索抓取。",
          en: "Separates the three controls cleanly: Search Console AI control (AIO/AI Mode links), Google-Extended (model training), and GoogleOther (non-search fetches).",
        },
      },
      {
        id: "identify-google-search-traffic",
        platform: "Google",
        title: { zh: "在统计工具与服务器日志中识别 Google 搜索流量", en: "Identify Google Search Traffic in Analytics or Server Logs" },
        url: "https://developers.google.com/search/docs/monitor-debug/identify-google-search-traffic",
        supportsZhParam: true,
        updated: "2026-11",
        tag: { zh: "2026-11 新发", en: "New Nov 2026" },
        why: {
          zh: "讲清为什么 GA4/日志永远看不到搜索词：Google 默认用 origin Referrer 策略（只传协议+域名，不带路径与查询词），且 Discover 共用相同 Referrer，查词只能看 GSC。",
          en: "Documents exact HTTP Referer values (origin policy—no query terms or path, including Android app referrers and Discover overlap) and why query data only lives in GSC.",
        },
      },
      {
        id: "preferred-sources",
        platform: "Google",
        title: { zh: "Google 搜索「偏好信源」按钮（支持 AI Mode / AIO 徽章）", en: "Help Readers Find Your Site via Preferred Sources in Google Search" },
        url: "https://developers.google.com/search/docs/appearance/preferred-sources",
        supportsZhParam: true,
        updated: "2026-08",
        tag: { zh: "2026-08 增长新功能", en: "Growth Feature" },
        why: {
          zh: "站长可嵌入官方 JS 按钮引导读者将根域名/子域名设为偏好信源：被选中的站点不仅在 Top Stories，连在 AI Mode 和 AI Overviews 里都会带「preferred」徽章高亮。",
          en: "Embed Google's official JS button so readers mark your domain as a preferred source—unlocking 'preferred' badge highlights in Top Stories, AI Overviews, and AI Mode.",
        },
      },
      {
        id: "search-profiles",
        platform: "Google",
        title: { zh: "Google Search Profile 搜索资料徽章（profile.google.com/@handle）", en: "Add a Search Profile Badge to Your Website" },
        url: "https://developers.google.com/search/docs/appearance/search-profiles",
        supportsZhParam: true,
        updated: "2026-09",
        tag: { zh: "2026-09 实体绑定", en: "Entity Profile" },
        why: {
          zh: "将你的网站与 X、YouTube、TikTok、Instagram 聚合成单一 Google 官方创作者主页，读者关注后你在 Google Discover 里的推送曝光概率更高（本站实测主页：profile.google.com/@gosailglobal）。",
          en: "Unifies your website and social accounts under profile.google.com/@handle; followers boost your cross-platform visibility in Google Discover (live example: profile.google.com/@gosailglobal).",
        },
      },
      {
        id: "webdev-ai-agent-site-ux",
        platform: "web.dev",
        title: { zh: "web.dev：构建对 AI Agent 友好的网站（无障碍树 + WebMCP）", en: "Build Agent-Friendly Websites (Accessibility Tree & WebMCP)" },
        url: "https://web.dev/articles/ai-agent-site-ux",
        supportsZhParam: true,
        updated: "2026-04-01",
        tag: { zh: "浏览器 Agent 规范", en: "Agentic UX" },
        why: {
          zh: "浏览器里的 AI Agent 靠截图、DOM 和无障碍树读页面（无障碍树最可靠）：按钮用 <button>、输入框配 label、可点元素加 cursor: pointer、不盖透明遮罩，并配合 WebMCP。",
          en: "Google's official browser-agent UX guide: semantic <button> and <label>, cursor cues, no transparent overlays, clean accessibility tree, and WebMCP tool exposure.",
        },
      },
    ],
  },
  {
    id: "google-antifraud-tech",
    num: "03",
    title: { zh: "Google 防骗打假 & 技术 SEO 排雷圣经", en: "Google Anti-Scam Guidance & Technical SEO Essentials" },
    subtitle: {
      zh: "专治“独家 AI 排名数据 / 包上首页”话术，以及大站抓取预算、JS 渲染、状态码、Canonical 与外链标记五大高频技术雷区。",
      en: "Official rebuttals to 'exclusive ranking data' pitches plus core technical manuals on crawl budget, JavaScript rendering, HTTP codes, canonicals, and outbound links.",
    },
    items: [
      {
        id: "third-party-seo",
        platform: "Google",
        title: { zh: "Google 对第三方 SEO 工具与建议的官方指南", en: "Google Search's Guidance on Third-Party SEO Tools & Advice" },
        url: "https://developers.google.com/search/docs/fundamentals/third-party-seo",
        supportsZhParam: true,
        updated: "2026-06-05",
        tag: { zh: "打假必甩", en: "Anti-Hype" },
        why: {
          zh: "官方原话：没有任何第三方 SEO / GEO 工具能拿到 Google 内部排名数据，也不存在 Google 认证的工具；看自己网站表现唯一可信源是 Search Console。",
          en: "States plainly that no third-party SEO/GEO tool accesses Google's internal ranking data and no tool is Google-certified—Search Console is the sole authoritative source.",
        },
      },
      {
        id: "do-i-need-seo",
        platform: "Google",
        title: { zh: "你需要聘请 SEO 吗？（防骗子机构指南）", en: "Do You Need an SEO? Tips for Hiring an SEO" },
        url: "https://developers.google.com/search/docs/fundamentals/do-i-need-seo",
        supportsZhParam: true,
        updated: "2026-06-05",
        tag: { zh: "防割韭菜", en: "Hiring Guide" },
        why: {
          zh: "与 third-party-seo 是官方亲兄弟：明确指出“保证排第一”都是骗子，投 Google 广告对自然排名零加成，进入自然搜索完全免费。",
          en: "Companion to third-party-seo: warns against 'guaranteed #1 rankings', confirms ads never boost organic ranking, and outlines how to vet SEO/GEO consultants.",
        },
      },
      {
        id: "crawl-budget",
        platform: "Google",
        title: { zh: "大型网站抓取预算管理指南（Crawl Budget）", en: "Crawl Budget Management for Large Sites" },
        url: "https://developers.google.com/search/docs/crawling-indexing/large-site-managing-crawl-budget",
        supportsZhParam: true,
        updated: "2026-07-22",
        tag: { zh: "破万页大站", en: "10k+ URLs" },
        why: {
          zh: "页面过万、高频更新，或 GSC 出现大量「已发现，尚未编入索引」必看：提速降 5xx/429 让 Googlebot 主动加配额，清理参数页与薄页。",
          en: "Crucial for 10k+ page directories or 'Discovered – currently not indexed' backlogs: stay fast with zero 5xx/429 errors and prune thin/parameterized URLs.",
        },
      },
      {
        id: "javascript-seo-basics",
        platform: "Google",
        title: { zh: "JavaScript SEO 基础知识（两波渲染队列）", en: "Understand JavaScript SEO Basics" },
        url: "https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics",
        supportsZhParam: true,
        updated: "2026-03-04",
        tag: { zh: "SSR vs CSR", en: "Rendering" },
        why: {
          zh: "拆解 Googlebot「抓取 → Chromium 渲染队列 → 编入索引」三阶段机制，且明确提醒 robots.txt 拦截 JS 会导致不渲染；而多数 AI 爬虫根本不跑 JS。",
          en: "Explains Google's crawling → rendering queue → indexing pipeline (and why blocking JS breaks rendering), while noting most AI bots skip client-side JS entirely.",
        },
      },
      {
        id: "http-network-errors",
        platform: "Google",
        title: { zh: "HTTP 状态码如何影响 Google 爬虫", en: "How HTTP Status Codes Affect Google's Crawlers" },
        url: "https://developers.google.com/search/docs/crawling-indexing/http-network-errors",
        supportsZhParam: true,
        updated: "2026-02-04",
        tag: { zh: "状态码排雷", en: "HTTP Codes" },
        why: {
          zh: "逐一拆解 Top 20 状态码：空内容返回 200 会被判软 404（Soft 404），删页应老实返回 404/410，频繁 429/503 会触发爬虫降频。",
          en: "Details how Googlebot treats top 20 status codes: empty 200 pages trigger Soft 404s, removed pages belong on 404/410, and 429/503 responses throttle crawl rate.",
        },
      },
      {
        id: "consolidate-duplicate-urls",
        platform: "Google",
        title: { zh: "合并重复网址（Canonical 规范网址信号权重）", en: "How to Specify a Canonical URL" },
        url: "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls",
        supportsZhParam: true,
        updated: "2026-07-10",
        tag: { zh: "防权重分散", en: "Canonical" },
        why: {
          zh: "给规范网址信号排出明确强弱榜：重定向（强）> rel=\"canonical\"（强）> Sitemap（弱），并指出多信号叠加一致时效果最强。",
          en: "Ranks canonicalization signals from strongest to weakest—redirects and rel=canonical (strong) over sitemap inclusion (weak)—and recommends stacking consistent signals.",
        },
      },
      {
        id: "qualify-outbound-links",
        platform: "Google",
        title: { zh: "向 Google 标明出站链接性质（sponsored / ugc / nofollow）", en: "Qualify Your Outbound Links to Google" },
        url: "https://developers.google.com/search/docs/crawling-indexing/qualify-outbound-links",
        supportsZhParam: true,
        updated: "2025-12-10",
        tag: { zh: "KOL 外链合规", en: "Link Rel" },
        why: {
          zh: "付费软文/送测测评标 rel=\"sponsored\"，评论区/论坛帖标 rel=\"ugc\"，不愿背书标 rel=\"nofollow\"；做海外 KOL 合作必防的垃圾外链雷区。",
          en: "Use rel=\"sponsored\" for paid/gifted placements, rel=\"ugc\" for comments/forums, and rel=\"nofollow\" when declining endorsement.",
        },
      },
    ],
  },
  {
    id: "other-ai-platforms-2026",
    num: "04",
    title: { zh: "非 Google 平台：Bing / OpenAI / Anthropic / Perplexity 官方一手文档", en: "Non-Google Platforms: Bing, OpenAI, Anthropic & Perplexity Docs" },
    subtitle: {
      zh: "覆盖 Copilot 免费 AI 引用后台与三大 AI 搜索引擎官方爬虫分流名单，避免 robots.txt 一刀切误杀实时搜索流量。",
      en: "Official grounding analytics from Bing Webmaster Tools plus crawler split documentation for OpenAI, Anthropic, and Perplexity.",
    },
    items: [
      {
        id: "bing-webmasters",
        platform: "Bing",
        title: { zh: "Bing Webmaster Tools（免费 AI Performance 与 Grounding 指南）", en: "Bing Webmaster Tools (Free AI Performance & Grounding)" },
        url: "https://www.bing.com/webmasters/about",
        updated: "2026-10-13",
        tag: { zh: "免费看 AI 引用词", en: "Grounding Queries" },
        why: {
          zh: "唯一能免费看 Copilot 引用页与 Grounding Queries（含 2026-10 新增 Topics Portfolio）的官方后台；注意页面加 NOARCHIVE 会被踢出 Copilot 引用，加 NOCACHE 仅剩标题与摘要。",
          en: "Free official dashboard revealing Copilot citations, Grounding Queries, and Topics Portfolio; note NOARCHIVE opts out of Copilot grounding and NOCACHE limits depth.",
        },
      },
      {
        id: "openai-bots",
        platform: "OpenAI",
        title: { zh: "OpenAI 官方爬虫文档（GPTBot / OAI-SearchBot / ChatGPT-User）", en: "Overview of OpenAI Crawlers" },
        url: "https://developers.openai.com/api/docs/bots",
        updated: "2026",
        tag: { zh: "训练 vs 搜索分流", en: "Bot Split" },
        why: {
          zh: "拆清三个独立 UA：GPTBot 管模型训练，OAI-SearchBot 管 ChatGPT Search 收录，ChatGPT-User 管用户实时点击抓取——想拒训练但保搜索推荐时只拦 GPTBot 即可。",
          en: "Distinguishes GPTBot (training), OAI-SearchBot (search index), and ChatGPT-User (live user fetches) so sites can block training without losing ChatGPT Search citations.",
        },
      },
      {
        id: "anthropic-bots",
        platform: "Anthropic",
        title: { zh: "Anthropic 官方爬虫文档（ClaudeBot / Claude-SearchBot / Claude-User）", en: "Anthropic Web Crawler Documentation" },
        url: "https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler",
        updated: "2026",
        tag: { zh: "Claude 爬虫规则", en: "Claude Bots" },
        why: {
          zh: "明确区分训练爬虫 ClaudeBot、搜索索引 Claude-SearchBot 与用户触发的 Claude-User，方便在 robots.txt 与 WAF 层做精细放行。",
          en: "Separates ClaudeBot (training), Claude-SearchBot (search indexing), and Claude-User (user-initiated fetches) for granular robots.txt and WAF rules.",
        },
      },
      {
        id: "perplexity-bots",
        platform: "Perplexity",
        title: { zh: "Perplexity 官方爬虫文档（PerplexityBot / Perplexity-User）", en: "Perplexity Crawlers Documentation" },
        url: "https://docs.perplexity.ai/guides/bots",
        updated: "2026",
        tag: { zh: "Perplexity 爬虫规则", en: "Perplexity Bots" },
        why: {
          zh: "说明 PerplexityBot（自动检索索引）与 Perplexity-User（用户实时提问触发）的 robots.txt 独立控制与 24 小时生效机制。",
          en: "Documents independent robots.txt controls and 24-hour refresh behavior for PerplexityBot (indexing) and Perplexity-User (live user queries).",
        },
      },
    ],
  },
];

export const OFFICIAL_DOCS_TOTAL = OFFICIAL_DOC_GROUPS.reduce((sum, g) => sum + g.items.length, 0);
