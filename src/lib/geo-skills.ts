export const GEO_SKILLS_GITHUB_REPO = "zhuyansen/geo-seo-skills";
export const GEO_SKILLS_GITHUB_URL = `https://github.com/${GEO_SKILLS_GITHUB_REPO}`;

export function getGeoSkillGithubUrl(slug: string): string {
  return `${GEO_SKILLS_GITHUB_URL}/blob/main/skills/${slug}/SKILL.md`;
}

export interface GeoSkill {
  slug: string;
  name: string;
  version: string;
  updated: string;
  category: { en: string; zh: string };
  title: { en: string; zh: string };
  summary: { en: string; zh: string };
  tags: string[];
  worksWith: string[];
  /** Search-intent keywords targeted by this landing page */
  keywords: string[];
  /** Direct raw markdown URL path */
  rawPath: string;
  /** Related live pages on jasonzhu.ai */
  relatedLinks: { href: { en: string; zh: string }; label: { en: string; zh: string } }[];
  /** Complete open-source SKILL.md body (served both on the landing page and at /skills/<slug>/skill.md) */
  skillMd: string;
}

export const GEO_SKILLS: GeoSkill[] = [
  {
    slug: "geo-entity-gap-audit",
    name: "geo-entity-gap-audit",
    version: "1.1.0",
    updated: "2026-12-03",
    category: { en: "Entity SEO & Knowledge Graph", zh: "实体 SEO 与知识图谱" },
    title: {
      en: "GEO & Knowledge Graph Entity Gap Audit Skill",
      zh: "GEO 与知识图谱（KG）实体缺口诊断 Skill",
    },
    summary: {
      en: "Audit how Google Knowledge Graph, Wikidata, Schema.org JSON-LD, and AI answer engines disambiguate your brand or founder—and generate an exact entity-home + sameAs repair spec.",
      zh: "系统排查 Google Knowledge Graph、Wikidata、Schema.org JSON-LD 与 AI 搜索引擎对品牌/创始人的实体识别缺口，自动生成精确的 Entity Home 与 sameAs 修复方案。",
    },
    tags: ["GEO", "Knowledge Graph", "Schema.org", "Entity SEO", "JSON-LD"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Windsurf", "OpenSEO MCP"],
    keywords: [
      "geo entity gap audit skill",
      "knowledge graph entity seo",
      "schema org person sameAs audit",
      "claude code seo skill",
    ],
    rawPath: "/skills/geo-entity-gap-audit/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/geo/entity-checker", zh: "/zh/geo/entity-checker" },
        label: { en: "Run Live GEO Entity Checker (Free DeepSeek + $1 Pro)", zh: "在线免费跑 GEO 实体健康度体检（DeepSeek 免费 + $1 高级版）" },
      },
      {
        href: { en: "/en/geo/top50-ai-ceos", zh: "/zh/geo/top50-ai-ceos" },
        label: { en: "a16z Top 50 Gen AI CEOs Entity Health Index", zh: "a16z Top 50 AI 公司 CEO 实体得分榜" },
      },
      {
        href: { en: "/en/go-global/ai-readiness", zh: "/zh/go-global/ai-readiness" },
        label: { en: "Run 26-Check Live AI Readiness Scanner", zh: "跑一次 26 项实时 AI 可读性扫描" },
      },
      {
        href: { en: "/en/geo/ai-readiness-100", zh: "/zh/geo/ai-readiness-100" },
        label: { en: "Top 100 AI SaaS AI Readiness Index", zh: "Top 100 AI SaaS 可读性月榜" },
      },
    ],
    skillMd: `---
name: geo-entity-gap-audit
description: Audit a brand or founder's Knowledge Graph footprint, Schema.org @id graph, disambiguation risks, and off-site co-citation gaps. Outputs a prioritized entity-home repair checklist and clean JSON-LD patch.
version: 1.1.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# GEO & Knowledge Graph Entity Gap Audit

Use this skill when auditing why a B2B SaaS brand, developer tool, or founder is missing from Google Knowledge Graph, misattributed by ChatGPT/Perplexity/Gemini, or suffering from same-name entity collisions.

## When to Trigger
- A brand or founder shares a common name and AI search confuses them with unrelated entities.
- Search Console's branded-query filter shows little branded demand, or brand searches stay flat.
- You are shipping a new Entity Home (\`/about\`, \`/company\`, or homepage \`@graph\`) and want zero schema contamination.

## Audit Workflow (5 Steps)

### Step 1: Resolve Entity Home & Canonical \`@id\`
1. Fetch every URL in the sitemap as raw HTML without JavaScript (not only the homepage and the about page; its path varies). Collect every JSON-LD node: each \`@id\` defined, each \`@id\` referenced, and each page's \`rel=canonical\`.
2. Verify there is **exactly one** canonical Entity Home URL per entity:
   - Founder: \`https://<domain>/#person\` declared on \`/about\` with \`ProfilePage\` + \`mainEntity\`.
   - Company / Product: \`https://<domain>/#organization\` or \`#software\` linked via \`founder\` / \`publisher\` — **never** merge a Person and a Company into one \`@id\`.
   - Flag any \`@id\` that is referenced but defined on no page, any \`@id\` used with two different \`@type\`s, the same person or company declared under two different \`@id\`s, and any page whose canonical does not point to itself.
3. Inspect \`alternateName\`: if the primary name has heavy global collisions, add a unique disambiguation bridge (e.g., legal/native romanization, handle, or maiden/full name) consistently across the first paragraph, \`<title>\`, and top 3 external bios.

### Step 2: Enforce Strict \`sameAs\` Hygiene
Check every URL inside \`Person.sameAs\` and \`Organization.sameAs\`:
- **PASS:** Canonical profile pages that unambiguously represent *the exact same entity* (ORCID, LinkedIn, GitHub, X, YouTube, Crunchbase, Wikidata Q-ID, official registry record).
- **FAIL (remove immediately):** URLs on your own domain, any URL that returns 4xx/5xx, and papers, DOIs, PyPI packages, GitHub repos, or separate product domains. Those belong in \`ScholarlyArticle\`, \`Dataset\`, \`SoftwareSourceCode\`, or a separate \`WebSite\` node whose \`author\` / \`founder\` references \`{"@id": ".../#person"}\`.

### Step 3: Check External Corroboration & Bidirectional Bio Links
Verify that at least 4 high-authority third-party profiles link **back** to the exact Entity Home URL using the identical disambiguated name string:
- GitHub profile (\`name\`, \`bio\`, \`blog\`)
- LinkedIn headline + About + Featured URL
- X / Twitter bio + website field
- Domain-specific authority profile (ORCID, Google Scholar, Crunchbase, Product Hunt, or Hugging Face)

### Step 4: Probe Multi-Engine Entity Recall & Co-Citation Gaps
Run 4 standardized probes in the AI engines you care about, plus a crawler-access check:
1. \`"Who is <Name>?"\` (checks disambiguation accuracy)
2. \`"What is <Brand>?"\` (checks category framing and factual drift)
3. \`"<Category> best tools <Year>"\` (checks unbranded commercial recall)
4. \`"<Brand> vs <Top Competitor>"\` (checks comparative grounding)
5. Fetch \`/robots.txt\`: \`OAI-SearchBot\`, \`ChatGPT-User\`, \`PerplexityBot\` and \`Claude-SearchBot\` must not be disallowed (\`Google-Extended\` is a control token, not a crawler, and does not affect AI Overviews). robots.txt can say yes while a firewall says no, so also request a page with each search bot's user agent and flag any 403 (see the robots-ai-crawler-audit skill).

### Step 5: Output Deliverable Format
Always return a compact, engineering-ready report with:
1. **Entity Health Scorecard (0–100):** Entity Home, \`sameAs\` Hygiene, External Reciprocity, AI Crawler Access, Unbranded Recall.
2. **Collision Risk Table:** Conflicting entities found + exact disambiguation string to standardize.
3. **Copy-Paste JSON-LD Patch:** Valid Schema.org \`@graph\` ready to drop into \`<head>\`.
4. **30-Day Off-Site Co-Citation Sprint:** Top 5 missing third-party citations (original dataset/DOI, Reddit/HN technical threads, industry directories, podcast/newsletter appearances) ordered by effort vs. authority.

## Optional MCP Acceleration
If you run OpenSEO with its MCP server, use its entity, crawler-access and branded-demand tools instead of manual lookups (in our build: \`check_entity_association_gaps\`, \`check_ai_crawler_access\`, \`get_gsc_branded_demand\`). Tool names vary between versions, so list the available tools first. Report what you could not measure instead of guessing a score.
`,
  },
  {
    slug: "aeo-answer-index",
    name: "aeo-answer-index",
    version: "1.1.0",
    updated: "2026-12-03",
    category: { en: "Answer Engine Optimization", zh: "AEO 答案引擎优化" },
    title: {
      en: "AEO Answer Index & Multi-Engine Citation Benchmark Skill",
      zh: "AEO 行业推荐月榜（Answer Index）与多引擎引用基准 Skill",
    },
    summary: {
      en: "Design, run, and publish a reproducible multi-engine AI Answer Index (ChatGPT, Perplexity, Gemini, Claude) with Schema.org Dataset JSON-LD, downloadable CC BY 4.0 CSV, and zero-fluff buyer methodology.",
      zh: "设计、运行并发布可复现的多引擎 AI 推荐月榜（ChatGPT / Perplexity / Gemini / Claude），自带 Schema.org Dataset 结构化数据、CC BY 4.0 原始 CSV 与买方实证方法论。",
    },
    tags: ["AEO", "Answer Index", "AI Visibility", "Dataset SEO", "Benchmark"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Python", "OpenSEO MCP"],
    keywords: [
      "aeo answer index skill",
      "ai visibility benchmark template",
      "track chatgpt perplexity recommendations",
      "schema dataset seo",
    ],
    rawPath: "/skills/aeo-answer-index/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/geo/payments-mor", zh: "/zh/geo/payments-mor" },
        label: { en: "Live Example: AI SaaS Payments & MoR Index", zh: "线上案例：AI SaaS 收款与 MoR 四引擎月榜" },
      },
      {
        href: { en: "/en/geo", zh: "/zh/geo" },
        label: { en: "All Jason Zhu GEO Monthly Indices", zh: "全部 Jason Zhu GEO 月度实证榜单" },
      },
    ],
    skillMd: `---
name: aeo-answer-index
description: Build a reproducible monthly AI Answer Index across ChatGPT, Perplexity, Gemini, and Claude. Produces prompt panels, normalized scoring scripts, CSV exports, and Schema.org Dataset landing pages that earn natural backlinks and B2B leads.
version: 1.1.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# AEO Answer Index & Multi-Engine Citation Benchmark

Use this skill to turn opaque AI search opinions into a citable, recurring **Monthly Answer Index**—one of the highest-leverage linkable assets and B2B lead magnets in GEO/AEO.

## Core Principles
- **Reproducible beats anecdotal:** Fix a stable 20-prompt buyer panel, run it cleanly without personalized chat history, and timestamp every capture (\`YYYY-MM\`).
- **Open data earns citations:** Publish the raw anonymized CSV under **CC BY 4.0** and attach a valid \`Schema.org/Dataset\` JSON-LD block pointing directly to \`DataDownload.contentUrl\`.
- **Separate market reality from AI perception:** Whenever possible, overlay an independent empirical baseline (e.g., public checkout links, GitHub stars, HTTP crawl checks, or G2/pricing specs) to highlight where LLMs hallucinate or lag behind reality.

## Build Workflow

### 1. Construct a Balanced 20-Prompt Buyer Panel
Divide prompts across 4 commercial stages (5 prompts each):
1. **Category Discovery:** *"Best <category> for <ICP> in <year>"*
2. **Constraint-Led Selection:** *"Which <category> handles <hard requirement: VAT/MoR/SOC2/self-hosting>?"*
3. **Head-to-Head Comparison:** *"<Incumbent> vs <Challenger> for <use case>"*
4. **Migration / Switching:** *"Alternatives to <Incumbent> when <pain point>"*

Rules:
- Never inject your own brand name into discovery prompts.
- Keep prompt wording frozen across monthly waves so month-over-month deltas are statistically meaningful.

### 2. Score Every Response Consistently
For each \`(prompt_id, engine, run_date)\` record:
- \`recommended_brands\`: ordered list of brands recommended as actionable picks (ignore passing disclaimers).
- \`top_pick\`: first or explicitly favored recommendation (weight = 2.0 vs mention = 1.0).
- \`cited_urls\`: exact domains/URLs cited by web-grounded engines (Perplexity, ChatGPT Search, Gemini).
- \`factual_errors\`: outdated pricing, dead tiers, or wrong geographic limits.

### 3. Publish the Answer Index Landing Page
Structure the page for both human B2B buyers and RAG retrieval:
1. **Executive Summary Box (first 120 words):** Issue date, prompt count, engine count, top 3 findings with exact percentages.
2. **Interactive / Sortable Leaderboard Table:** Brand, Overall Visibility %, Top-Pick Rate %, Per-Engine Breakdown, Empirical Reality Delta.
3. **Source Domain Citation Breakdown:** Which third-party domains (docs, Reddit, benchmarks, review sites) actually fed the AI answers.
4. **Methodology & Raw CSV Download:** Exact prompt list, capture date, model versions, CC BY 4.0 license.
5. **Conversion Bridge:** Directly below the leaderboard table, place a contextual *"Run Your Free AEO & Entity Gap Audit"* CTA so SaaS teams checking their rank convert into pipeline.

### 4. Ship Valid \`Dataset\` + \`BreadcrumbList\` JSON-LD
These Dataset checks apply to any data page you publish (the rest of section 3 is specific to an Answer Index): ensure \`Dataset.creator\` references your canonical \`@id\` (\`Person\` or \`Organization\`), \`datePublished\` / \`dateModified\` match the latest wave, \`distribution.contentUrl\` (a single \`DataDownload\`, or the first in a list) returns HTTP 200 \`text/csv\`, and a DOI, if you have one, is in \`Dataset.identifier\`.
`,
  },
  {
    slug: "gsc-genai-branded-halo",
    name: "gsc-genai-branded-halo",
    version: "1.2.1",
    updated: "2026-12-15",
    category: { en: "AI Search Analytics", zh: "AI 搜索归因与数据分析" },
    title: {
      en: "GSC Branded Classification & AI Search Halo Tracker Skill",
      zh: "GSC 原生品牌词分类与 AI 搜索光环效应追踪 Skill",
    },
    summary: {
      en: "Measure real AI search ROI by combining Google Search Console's native brandedClassification API, GSC Generative AI CSV exports, and GA4 ChatGPT/Perplexity organic referral regex.",
      zh: "结合 Google Search Console 官方 brandedClassification API、GSC Generative AI 导出 CSV 与 GA4 ChatGPT/Perplexity 自然流量正则，精确衡量 AI 推荐带来的品牌搜索增长。",
    },
    tags: ["GSC API", "GA4", "ChatGPT Traffic", "Branded Search", "Attribution"],
    worksWith: ["Claude Code", "Cursor", "Google Search Console", "GA4", "OpenSEO MCP"],
    keywords: [
      "gsc brandedClassification api",
      "track chatgpt organic traffic ga4",
      "ai search attribution skill",
      "gsc generative ai csv",
    ],
    rawPath: "/skills/gsc-genai-branded-halo/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/research/ai-crawlers", zh: "/zh/research/ai-crawlers" },
        label: { en: "Live AI Crawler & Citation Telemetry", zh: "AI 爬虫与引用公开监测数据" },
      },
      {
        href: { en: "/en/contact", zh: "/zh/contact" },
        label: { en: "Request Custom OpenSEO Attribution Setup", zh: "预约 OpenSEO AI 归因看板部署" },
      },
    ],
    skillMd: `---
name: gsc-genai-branded-halo
description: Measure AI search attribution without vanity metrics by combining Google Search Console native brandedClassification, the Search Console Generative AI performance report, and GA4 AI referral channel groups.
version: 1.2.1
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# GSC Branded Classification & AI Search Halo Tracker

Most AI search traffic does **not** arrive via a clean referrer click—users read an AI answer in ChatGPT, Perplexity, or Gemini, then open Google and search your brand name directly. Use this skill to track both **direct AI referrals** and the **branded search halo**.

## 3-Layer Measurement Stack

### Layer 1: Direct AI Organic Referrals in GA4
Create a custom GA4 Channel Group (or Explore free-form segment) matching \`Session source\` via regex:
\`\`\`regex
^(.*\\.)?(chatgpt\\.com|chat\\.openai\\.com|perplexity\\.ai|claude\\.ai|gemini\\.google\\.com|copilot\\.microsoft\\.com|edgeservices\\.bing\\.com|you\\.com|phind\\.com|meta\\.ai|deepseek\\.com|grok\\.com|doubao\\.com|yuanbao\\.tencent\\.com)$
\`\`\`
(Anchored because GA4's "matches regex" must match the whole value; same list as the ga4-chatgpt-ai-traffic skill.) Treat this layer as a floor: AI clicks that arrive with no referrer and no tag land in Direct and never match (see ga4-chatgpt-ai-traffic, Step 5).
Rules:
- Exclude paid media (\`Medium\` does not match \`.*(cpc|ppc|paid|display|cpm|affiliate|sponsored).*\`) so paid placements do not contaminate organic AI traffic.
- Track **engaged sessions**, **landing page**, and **key events (demo/signup/checkout)**—not raw pageviews. AI referral sessions are usually low volume; compare their conversion rate with organic on your own data.

### Layer 2: Google Search Console Native \`brandedClassification\`
Query the Search Analytics API using Google's native \`brandedClassification\` (values \`BRANDED\` / \`NON_BRANDED\`) as a dimension or as a filter (only \`equals\` is supported). It cannot be combined with a \`query\` filter in the same request. API data starts on 2026-02-21, only for top-level properties with enough volume, and Google calls the classification approximate (Google Search Central blog, 2025-11).
- **Why native beats regex:** Google's classifier catches brand misspellings, spacing variants and person-name queries that a simple brand regex misses. Note that rows grouped by \`query\` never include anonymized queries, so a query-level sum is usually below the property total (equal only when nothing was anonymized).
- **Graceful fallback for smaller domains:** Google only activates \`brandedClassification\` once a domain property crosses Google's internal query/impression confidence threshold. If the API returns unsupported or zero native rows, automatically fall back to an explicit brand regex list (brand, misspellings and spaced variants, \`domain.tld\`, founder name; exclude known homonyms, e.g. a famous sample database with your brand's name) and label the metric \`regex_fallback\`. While native data is available, run both side by side for a few weeks to calibrate the regex, so dashboards never silently break or conflate methodologies.

### Layer 3: Search Console Generative AI Performance Report
Search Console's **Performance on Search generative AI features** report (Search Console Help, answer 16984139) exports a zip with one CSV per tab: chart (by date), pages, countries, devices and filters. The pages file has only page, clicks, impressions and CTR (no query, no position), and column names follow your UI language.
1. Normalize the pages file to \`page, clicks, impressions, ctr\` and tag \`surface = "google_genai"\`.
2. Join on the page URL (normalize trailing slashes and locale prefixes) against your 28-day standard GSC pages table to isolate pages earning **high impressions + low CTR**, e.g. at least 500 impressions and CTR below half your site-wide CTR for the same 28 days (total clicks ÷ total impressions from the standard pages table; if you don't have that table, from the Generative AI pages file). This is the classic zero-click AI citation pattern. Don't use a median: with a handful of pages it swings so much that the same data gives zero pages or several.
3. Compare those pages with 28-day \`BRANDED\` growth. Without page-level branded data and a control group, this shows that the two happened together, not that one caused the other.

## Weekly Reporting Output
Always output a 4-row summary table comparing the current 28 days with the previous 28 days (GSC data lags 2–3 days):
1. Direct AI Referral Sessions & Conversions (GA4 regex)
2. Branded Search Clicks & Impressions (GSC \`google_native\` or \`regex_fallback\`)
3. Non-Branded Discovery Clicks & Impressions (GSC)
4. Top 5 rising landing pages by AI referral sessions (needs GA4) or by Generative AI report impressions (export the previous 28 days too; with only one period, rank by impressions and say it is not a trend); write "no data" when a source is missing

When a branded query appears only in the current period (a new misspelling, the founder's name), it may have been anonymized or below the threshold before rather than truly zero. Report growth both with and without those new rows.
`,
  },
  {
    slug: "seo-image-chisel",
    name: "seo-image-chisel",
    version: "1.2.0",
    updated: "2026-12-03",
    category: { en: "Technical Content & Image SEO", zh: "内容剪枝与图片 SEO" },
    title: {
      en: "SEO Blog Images & Content Chisel Spec Skill",
      zh: "高信息密度内容剪枝（Chisel）与博客图片 SEO 规范 Skill",
    },
    summary: {
      en: "Eliminate AI-generated content fluff and decorative stock images: enforce real screenshots, deterministic SVG charts, <=220KB WebP assets, 80-160 char descriptive alt text, and high-gain RAG-ready paragraphs.",
      zh: "彻底干掉 AI 废话与装饰性配图：强制使用真实截图、确定性 SVG 数据图、<=220KB WebP、80–160 字符描述性 alt 与高信息密度 RAG 段落结构。",
    },
    tags: ["Image SEO", "Content Chisel", "Core Web Vitals", "RAG Chunking", "WebP"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Next.js", "Astro"],
    keywords: [
      "seo blog images skill",
      "content chisel seo",
      "webp image seo checklist",
      "rag chunk optimization",
    ],
    rawPath: "/skills/seo-image-chisel/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/go-global/official-docs", zh: "/zh/go-global/official-docs" },
        label: { en: "26 Verified Official SEO & GEO Primary Docs", zh: "26 篇官方 SEO / GEO 一手文档总库" },
      },
      {
        href: { en: "/en/go-global/geo-decision-kit", zh: "/zh/go-global/geo-decision-kit" },
        label: { en: "GEO Keyword & Brand Evidence Decision Kit", zh: "GEO 选词与品牌证据决策器" },
      },
    ],
    skillMd: `---
name: seo-image-chisel
description: Audit and upgrade technical blog posts and landing pages for maximum information gain per token (Content Chisel) and strict image SEO hygiene (real screenshots, deterministic SVG charts, <=220KB WebP, no image layout shift).
version: 1.2.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# SEO Blog Images & Content Chisel Spec

Use this skill before publishing any pillar guide, benchmark report, or product comparison page. It removes two things that waste readers' and crawlers' attention: **low-density AI filler prose** and **bloated, decorative AI stock imagery**.

## Part 1: Content Chisel (Information Gain per Token)
Search engines and RAG pipelines retrieve pages in passages. Filler dilutes each passage's relevance and makes the useful part harder to extract.

1. **Delete Throat-Clearing Intros:** Never open with *"In today's fast-paced digital landscape..."* or *"Whether you are a startup or enterprise..."*. The first sentence after the H1 must state the core finding, verdict, or scope.
2. **One Claim = One Evidence Unit:** Every H2 section must carry at least one concrete artifact: a measured number, a reproducible command, a comparison table, a primary-source citation, or a real error log.
3. **Kill Decorative E-E-A-T:** Do not add fake *"Reviewed by Dr. X"* badges or bloated author boxes without verifiable off-site credentials. Real experience shows up in edge cases, failure modes, and original screenshots.
4. **Answer-First H2 Structure:** Immediately below every question-shaped H2, write a direct answer paragraph that stands cleanly on its own when extracted out of context. Our house habit is roughly 40–70 words; a shorter answer that already carries the number passes, as long as the text or a caption nearby names its source. Never pad to reach a length.

## Part 2: Strict Blog & Docs Image SEO Checklist
Every image embedded in Markdown/MDX/HTML must pass all 7 gates:

1. **Zero Stock-Slop Rule:** Open each image and judge what it shows, not its filename. Never embed generic AI-generated "glowing brain / neon robot / smiling office team" banners. Allowed visual types only:
   - Real product / terminal / GSC / GA4 screenshots (annotated cleanly)
   - Deterministic SVG or plotted charts rendered from real CSV/JSON data
   - Crisp architecture / workflow diagrams with legible labels
2. **Format & Weight Budget** (check the real format from the file's first bytes, not the extension and not the \`Content-Type\` header; a header that disagrees with the bytes is a separate bug to report. 1 KB = 1,000 bytes; the budgets below are our house limits):
   - Photos/screenshots: \`WebP\` or \`AVIF\`, strictly \`<= 220 KB\` (hero \`<= 180 KB\`).
   - Diagrams/charts: inline or external minified \`SVG\` preferred; a crisp 2x \`WebP\` or lossless \`PNG\` \`<= 120 KB\` is also fine.
3. **Descriptive Filenames:** Use kebab-case matching the entity/topic (e.g. \`gsc-branded-classification-delta-2026.webp\`), never \`IMG_4821.png\` or \`image-1.webp\`.
4. **Alt Text:** An image is *informative* if it carries information the surrounding text doesn't (chart, annotated screenshot, diagram); it is *decorative* if removing it loses nothing. Informative images need alt text that says what the visual proves, including key metrics or entities (our house range: 80–160 characters). Decorative images get \`alt=""\`, or better, are removed. If the page doesn't tell you which it is, open the image; if that still doesn't settle it, ask the author instead of guessing. An uncaptioned image inside a content section is usually there to show something, so treat it as informative until the author says otherwise. Never stuff raw keyword lists.
5. **No Image Layout Shift:** Always declare explicit \`width\` and \`height\` attributes (or a fixed aspect-ratio wrapper), and check their ratio matches the file's real dimensions. Also check the file is at least as wide as its displayed width (ideally 2x for high-density screens); an upscaled image passes the ratio check but renders blurry.
6. **LCP Discipline:** Set \`loading="eager"\` + \`fetchpriority="high"\` on the hero visual (the first image in the main content that survives gate 1; if the hero is deleted, the next image takes its place); set \`loading="lazy"\` on every image below the fold (outside the first screen at a 1366×768 desktop and a 390×844 phone viewport).
7. **Caption & Source Line:** Every data chart must include a \`<figcaption>\` stating sample size \`n\`, capture date, and data source URL so journalists and AI agents can cite it accurately.
`,
  },
  {
    slug: "llms-txt-validator",
    name: "llms-txt-validator",
    version: "1.1.0",
    updated: "2026-12-03",
    category: { en: "AI Agent Discovery", zh: "AI Agent 协议与发现" },
    title: {
      en: "llms.txt Generator & Spec Validator Skill",
      zh: "llms.txt 生成与规范校验 Skill",
    },
    summary: {
      en: "Generate and audit a clean /llms.txt, /llms-full.txt, RFC 8288 Link header, and raw .md twin URLs so ChatGPT, Claude, and coding agents ingest your highest-signal pages without choking on site dumps.",
      zh: "生成并校验规范的 /llms.txt、/llms-full.txt、RFC 8288 Link 响应头与 Markdown 镜像（.md），让 ChatGPT、Claude 与编码 Agent 高信噪比读取全站核心页面。",
    },
    tags: ["llms.txt", "AI Discovery", "Markdown", "RFC 8288", "Agent SEO"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Next.js", "Cloudflare"],
    keywords: [
      "llms.txt generator",
      "llms.txt validator",
      "llms.txt best practices",
      "claude code llms.txt skill",
    ],
    rawPath: "/skills/llms-txt-validator/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/geo/ai-readiness-100", zh: "/zh/geo/ai-readiness-100" },
        label: { en: "Live Data: /llms.txt Adoption Across Top 100 AI SaaS", zh: "实测数据：Top 100 AI SaaS 的 /llms.txt 覆盖率" },
      },
      {
        href: { en: "/en/go-global/ai-readiness", zh: "/zh/go-global/ai-readiness" },
        label: { en: "Test Your Domain's /llms.txt Live", zh: "立即在线检测你的 /llms.txt" },
      },
    ],
    skillMd: `---
name: llms-txt-validator
description: Generate and validate a spec-compliant /llms.txt index, /llms-full.txt archive, RFC 8288 discovery headers, and clean Markdown (.md) twins for LLM retrieval and coding agents.
version: 1.1.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# llms.txt Generator & Spec Validator

Use this skill when creating or auditing \`/llms.txt\` for a SaaS product, developer documentation site, or content hub. Most \`/llms.txt\` files fail because they dump 500 unfiltered sitemap URLs instead of curating high-signal canonical sources.

## Checks (6 Gates + Output)

### 1. Structure (llmstxt.org format plus our stricter house rules)
The llmstxt.org proposal only requires the H1; the summary and per-link notes are optional there. We require them because agents use them to decide what to read.
- **Single H1:** \`# <Site or Brand Name>\` on line 1.
- **Concise Blockquote Summary:** Immediately under H1, a 1–3 sentence \`> ...\` summary stating what the product/site does, who built it, and its canonical domain.
- **Curated H2 Sections:** Group links under clear H2 headings (\`## Docs\`, \`## Primary Research\`, \`## API & Pricing\`, \`## About / Canonical Entity\`, \`## Optional\`). In the proposal, \`## Optional\` marks links an agent may skip.
- **Bullet Format:** Every entry must follow \`- [Exact Title](https://...): One-line factual description\`.

### 2. Signal-to-Noise Weight Budget
- Keep \`/llms.txt\` **<= 15 KB** (our budget, not a spec rule) (typically 15–40 pillar URLs) so agents can read the whole file in a single cheap context pass.
- Put full archives, changelogs, or complete inline dumps at \`/llms-full.txt\` (a common convention, not part of the proposal) and link it under \`## Optional\`.

### 3. HTTP & Content-Type Hygiene
Verify via \`curl -sI https://<domain>/llms.txt\`:
- HTTP status is \`200 OK\` with no redirect chain. Headers alone can't reveal a soft 404, so also \`GET\` the body and confirm it is the file, not an HTML "not found" page.
- \`Content-Type: text/plain; charset=utf-8\` (or \`text/markdown; charset=utf-8\`).
- Never blocked by Cloudflare Bot Fight Mode, geo-fencing, or \`robots.txt\`.

### 4. Link Integrity & Auth Check
Fetch every URL listed in \`/llms.txt\` **without following redirects**, then read the body:
- Zero \`404\`, \`403\`, \`5xx\`.
- Zero redirects to a login or sign-in page.
- Zero soft 404s: an HTTP 200 that is really an error page (title or H1 says "not found" / "unavailable", or the body is an empty template).
- Prefer Markdown versions where they really exist (the proposal suggests the page URL with \`.md\` appended). Check that a \`.md\` URL returns Markdown, not your site's not-found page.

### 5. Optional: \`Link\` Discovery Header
RFC 8288 defines the \`Link\` header format; no major AI crawler is documented to read it, so treat this as optional. If you add it on the homepage (\`/\`), use \`type="text/markdown"\` when you serve Markdown:
\`\`\`http
Link: </llms.txt>; rel="describedby"; type="text/plain"
\`\`\`

### 6. Entity & Author Grounding
Include a dedicated \`## About / Canonical Entity\` block with whatever applies: the legal company name, the founder's name (with disambiguation if needed), the canonical about URL, and the main external profiles (GitHub, docs; a DOI only if you publish datasets). Never invent facts the site doesn't state.

### Output
Always return:
1. Pass/Fail scorecard across gates 1–6.
2. Exact broken/bloated URLs to prune.
3. A ready-to-deploy \`/llms.txt\` draft + a route/header config snippet for the user's actual stack (Next.js, Cloudflare, Nginx, …).
`,
  },
  {
    slug: "robots-ai-crawler-audit",
    name: "robots-ai-crawler-audit",
    version: "1.1.0",
    updated: "2026-12-03",
    category: { en: "AI Crawlers & Technical SEO", zh: "AI 爬虫与 robots.txt 审计" },
    title: {
      en: "robots.txt & AI Crawler Access Audit Skill",
      zh: "robots.txt 与 AI 爬虫放行策略审计 Skill",
    },
    summary: {
      en: "Separate AI search/retrieval bots (OAI-SearchBot, PerplexityBot, Claude-SearchBot) from model training crawlers (GPTBot, ClaudeBot), catch silent Cloudflare WAF blocks, and ship a clean robots.txt.",
      zh: "精准区分 AI 搜索抓取爬虫（OAI-SearchBot / PerplexityBot / Claude-SearchBot）与模型训练爬虫（GPTBot / ClaudeBot），排查 Cloudflare WAF 误拦截并输出标准 robots.txt。",
    },
    tags: ["robots.txt", "AI Crawlers", "OAI-SearchBot", "PerplexityBot", "Cloudflare WAF"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Cloudflare", "Vercel"],
    keywords: [
      "robots.txt ai crawlers",
      "oai-searchbot vs gptbot robots.txt",
      "allow perplexitybot claudebot",
      "cloudflare ai bot blocking seo",
    ],
    rawPath: "/skills/robots-ai-crawler-audit/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/research/ai-crawlers", zh: "/zh/research/ai-crawlers" },
        label: { en: "Live AI Crawler & Citation Telemetry", zh: "AI 爬虫抓取与引用公开实测数据" },
      },
      {
        href: { en: "/en/go-global/ai-readiness", zh: "/zh/go-global/ai-readiness" },
        label: { en: "Run Live AI Crawler & WAF Check", zh: "实时检测域名是否被 WAF 误拦 AI 爬虫" },
      },
    ],
    skillMd: `---
name: robots-ai-crawler-audit
description: Audit robots.txt and edge WAF behavior across all major AI search and training user-agents. Separates live search citation bots from training scrapers and verifies real HTTP 200 zero-JS responses.
version: 1.1.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# robots.txt & AI Crawler Access Audit

Many SaaS sites accidentally vanish from ChatGPT Search, Perplexity, and Claude because an aggressive \`robots.txt\` rule or Cloudflare's default *"Block AI Scrapers and Crawlers"* toggle blocks live search bots alongside training scrapers.

## Bot Taxonomy (Never Confuse Search vs. Training)

### Tier 1: Live AI Search & User-Triggered Retrieval (ALLOW for AI Visibility)
- \`OAI-SearchBot\` — ChatGPT Search index crawler
- \`ChatGPT-User\` — Live user-triggered fetches inside ChatGPT
- \`PerplexityBot\` & \`Perplexity-User\` — Perplexity answer engine crawlers
- \`Claude-SearchBot\` & \`Claude-User\` — Anthropic Claude web search & live fetches
- \`Googlebot\` — Powers Google Search, AI Overviews, and AI Mode (also followed by Brave Search)
- \`Bingbot\` — Powers Bing & feeds parts of ChatGPT Search

### Tier 2: Foundation Model Training Crawlers (Policy Choice)
- \`GPTBot\` (OpenAI training)
- \`ClaudeBot\` (Anthropic training)
- \`Google-Extended\` (a robots.txt control token for Gemini training, not a crawler: it never fetches pages, so don't probe it; it does **not** block Google Search or AI Overviews)
- \`CCBot\` (Common Crawl), \`Meta-ExternalAgent\`, \`Bytespider\`, \`Amazonbot\`

## 4-Step Audit Workflow

### Step 1: Parse \`/robots.txt\`
Check for:
- Accidental \`Disallow: /\` under \`User-agent: *\` or specific Tier 1 bots.
- Missing \`Sitemap: https://<domain>/sitemap.xml\` directive.
- Disallowing \`/api/\`, \`/admin\`, \`/dashboard\`, and infinite search query parameters (\`/*?q=\`) to protect crawl budget.

### Step 2: Live Edge WAF & User-Agent Probe
\`robots.txt\` saying \`Allow: /\` means nothing if Cloudflare / Vercel WAF returns \`403 Forbidden\` or a JS Challenge page (\`cf-mitigated: challenge\`). Run live HTTP probes with realistic UAs:
\`\`\`bash
# the homepage plus 3–5 deep pages from your sitemap
for url in "https://<domain>/" "https://<domain>/<deep-page-1>" "https://<domain>/<deep-page-2>"; do
  for ua in "OAI-SearchBot/1.0" "ChatGPT-User/1.0" "PerplexityBot/1.0" "Perplexity-User/1.0" "Claude-SearchBot/1.0" "Claude-User/1.0" "bingbot/2.0" "Googlebot/2.1" "GPTBot/1.2" "ClaudeBot/1.0"; do
    out=$(curl -s -o /dev/null -D - -w "HTTP %{http_code}" -A "$ua" "$url")
    echo "$url | $ua -> $(echo "$out" | tail -1) $(echo "$out" | grep -i '^cf-mitigated' | tr -d '\\r')"
  done
done
\`\`\`
Any \`403\`, \`429\`, or \`503\` on Tier 1 bots is a **critical visibility blocker**. A \`cf-mitigated: challenge\` header means a challenge page even when the status is 200. A spoofed user agent from your own IP is not the real bot: firewalls that verify bot IPs (such as Cloudflare verified bots) may treat the real crawler differently, so confirm any block in the firewall logs.

### Step 3: Zero-JS Content Visibility Check
AI search bots rarely execute heavy client-side React/Vue hydration. Fetch the raw HTML without JS and verify:
- Main H1, pricing/feature tables, and a canonical \`<link>\` that points to the page itself (not the homepage) exist in the initial SSR payload.
- Response time is \`< 1500 ms\` and uncompressed HTML size is \`< 1.5 MB\`.

### Step 4: Output Clean \`robots.txt\` Template
Produce a ready-to-commit \`robots.txt\` matching the user's policy (either *Open for Search + Training* or *Allow Search Citations, Disallow Training Only*), including a \`Content-Signal:\` line in robots.txt (Cloudflare's Content Signals Policy) where appropriate and an explicit Cloudflare WAF exception checklist.
`,
  },
  {
    slug: "schema-org-graph-builder",
    name: "schema-org-graph-builder",
    version: "1.1.0",
    updated: "2026-12-03",
    category: { en: "Structured Data & JSON-LD", zh: "结构化数据与 JSON-LD 图谱" },
    title: {
      en: "Schema.org @graph JSON-LD Builder & Validator Skill",
      zh: "Schema.org @graph 结构化数据构建与校验 Skill",
    },
    summary: {
      en: "Build clean, interconnected Schema.org @graph JSON-LD (WebSite, Organization, Person, SoftwareApplication, Article, Dataset) using stable @id links—with zero orphaned nodes or sameAs contamination.",
      zh: "用稳定 @id 锚点构建互联的 Schema.org @graph JSON-LD（WebSite / Organization / Person / SoftwareApplication / Article / Dataset），杜绝孤立节点与 sameAs 污染。",
    },
    tags: ["Schema.org", "JSON-LD", "@graph", "Structured Data", "Next.js SEO"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Next.js", "Astro"],
    keywords: [
      "schema.org graph generator",
      "json-ld entity graph seo",
      "nextjs json-ld best practices",
      "schema org id linking",
    ],
    rawPath: "/skills/schema-org-graph-builder/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/skills/geo-entity-gap-audit", zh: "/zh/skills/geo-entity-gap-audit" },
        label: { en: "Pair With: GEO Entity Gap Audit Skill", zh: "搭配使用：GEO 实体缺口诊断 Skill" },
      },
      {
        href: { en: "/en/go-global/official-docs", zh: "/zh/go-global/official-docs" },
        label: { en: "26 Verified Official Google & Schema Docs", zh: "26 篇 Google 与官方结构化数据文档" },
      },
    ],
    skillMd: `---
name: schema-org-graph-builder
description: Generate and audit interconnected Schema.org @graph JSON-LD blocks using stable @id references across WebSite, Organization, Person, Article, SoftwareApplication, and Dataset pages.
version: 1.1.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# Schema.org @graph JSON-LD Builder & Validator

Disconnected JSON-LD scripts create fragmented entities in Google and LLM knowledge graphs. Use this skill to unify page markup into a single deterministic \`@graph\` connected by stable \`@id\` URIs.

## Golden \`@id\` Architecture
Define permanent fragment IDs anchored to canonical URLs:
- Website: \`https://<domain>/#website\`
- Organization: \`https://<domain>/#organization\`
- Founder / Author: \`https://<domain>/#person\`
- Current Page: \`https://<domain>/<path>#webpage\`
- Primary Content: \`https://<domain>/<path>#article\` (or \`#dataset\`, \`#software\`, \`#skill\`)

## Strict Graph Hygiene Rules
1. **Single \`@context\`:** Emit one \`<script type="application/ld+json">\` with \`"@context": "https://schema.org"\` and a \`"@graph": [...] \` array per page.
2. **Never Conflate Entity Types:**
   - Put personal social profiles (LinkedIn, GitHub user pages such as \`github.com/<user>\` but not repositories, X, ORCID) ONLY on \`Person.sameAs\`.
   - Put company profiles (Crunchbase, LinkedIn Company, Wikidata company Q-ID) ONLY on \`Organization.sameAs\`.
   - Never put papers, DOIs, npm/PyPI packages, repositories, or separate product domains inside \`Person.sameAs\`; a DOI belongs on the work's own node (\`ScholarlyArticle.identifier\`, \`Dataset.identifier\`).
3. **Reference, Don't Duplicate:** On blog posts or product pages, link \`"author": { "@id": "https://<domain>/#person" }\` and \`"publisher": { "@id": "https://<domain>/#organization" }\` rather than re-declaring conflicting author objects.
4. **Visible Parity Rule (Google Policy):** Every claim in JSON-LD (dates, prices, ratings, FAQ answers, author names) must match visible content rendered on the page. Never inject fake \`AggregateRating\` or hidden \`FAQPage\` spam.
5. **No Dead Rich-Result Chasing:** Google retired HowTo rich results in 2023 and limits FAQ rich results to well-known government and health sites, so don't add those types for rich results; focus on \`Article\`, \`SoftwareApplication\`, \`SoftwareSourceCode\`, \`Dataset\`, \`ProfilePage\`, \`Organization\`, \`BreadcrumbList\`.

## Verification Checklist
Before finishing any implementation, and when auditing an existing site (fetch every URL in the sitemap):
1. Parse every \`<script type="application/ld+json">\` block with \`JSON.parse()\` to guarantee zero syntax/escaping bugs.
2. Confirm every internal \`@id\` reference resolves to a node in the site graph.
3. Confirm \`datePublished\` and \`dateModified\` use ISO-8601 format (\`YYYY-MM-DD\` or full timestamp with timezone).
4. Verify zero \`undefined\`, \`null\` or empty-string fields remain in the serialized JSON.
5. Confirm no \`@id\` is used with two different \`@type\`s (for example the \`#person\` id reused for an Organization) and that each person or company has exactly one \`@id\`.
6. Confirm each page's \`rel=canonical\` points to the page itself, because every \`@id\` is anchored to it.
`,
  },
  {
    slug: "ga4-chatgpt-ai-traffic",
    name: "ga4-chatgpt-ai-traffic",
    version: "1.2.0",
    updated: "2026-12-15",
    category: { en: "AI Search Analytics", zh: "AI 流量归因与 GA4 实战" },
    title: {
      en: "Track Organic ChatGPT & AI Search Traffic in GA4 Skill",
      zh: "GA4 追踪 ChatGPT 与 AI 搜索自然流量实战 Skill",
    },
    summary: {
      en: "Configure a dedicated GA4 AI Search channel group with a maintained referral regex (ChatGPT, Perplexity, Claude, Gemini, Copilot, Meta AI, Doubao, Yuanbao), compare conversions without paid UTM pollution, and split out the Direct visits where AI clicks without a referrer hide.",
      zh: "在 GA4 中配置专属 AI Search 渠道分组，维护 ChatGPT / Perplexity / Claude / Gemini / 豆包 / 元宝等引荐正则，对比 AI 流量与传统自然搜索的真实转化率，并把直接访问里从别的网站点过来的那部分拆出来（不带来源的 AI 点击就藏在这里）。",
    },
    tags: ["GA4", "ChatGPT Traffic", "AI Referrals", "Attribution", "Analytics"],
    worksWith: ["Claude Code", "Cursor", "GA4", "Looker Studio", "BigQuery"],
    keywords: [
      "track organic traffic from chatgpt in ga4",
      "ga4 ai search channel group regex",
      "perplexity traffic ga4",
      "chatgpt referral analytics",
      "ai assistant clicks direct traffic ga4",
    ],
    rawPath: "/skills/ga4-chatgpt-ai-traffic/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/skills/gsc-genai-branded-halo", zh: "/zh/skills/gsc-genai-branded-halo" },
        label: { en: "Pair With: GSC Native Branded Halo Tracker", zh: "搭配使用：GSC 原生品牌词光环追踪" },
      },
      {
        href: { en: "/en/research/ai-crawlers", zh: "/zh/research/ai-crawlers" },
        label: { en: "Live AI Crawler & Referral Benchmarks", zh: "AI 爬虫与引用流量公开数据" },
      },
    ],
    skillMd: `---
name: ga4-chatgpt-ai-traffic
description: Set up accurate organic ChatGPT, Perplexity, Claude, Gemini, Copilot, Meta AI, Doubao and Yuanbao referral tracking in GA4 via custom Channel Groups, Explorations, and BigQuery SQL, and split out the Direct visits where AI clicks without a referrer hide—excluding paid traffic and vanity pageviews.
version: 1.2.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# Track Organic Traffic from ChatGPT & AI Search in GA4

Since May 2026, GA4's default channel group has an **AI Assistant** channel, but it only recognises a click that arrives with a known AI referrer or a ChatGPT \`utm_source\` tag. Some AI referrers still land in **Referral** (in our own property, November–December 2026: \`l.meta.ai\`, \`doubao.com\`, \`yuanbao.tencent.com\`), and clicks that carry neither a referrer nor a tag land in **Direct** (Step 5). Use this skill to isolate the AI traffic GA4 can see, benchmark it against organic, and report it as a floor, not the whole.

## Step 1: Canonical AI Search Source Regex (2026)
Use this regex for \`Session source\`. GA4's **matches regex** must match the whole value, so the pattern is anchored: it accepts subdomains (\`chat.deepseek.com\`, \`l.meta.ai\`) and rejects look-alike domains (\`notchatgpt.com\`). Referrer domains arrive in lowercase, but GA4 keeps the case of \`utm_source\` / \`utm_medium\`, so keep your own UTM tags lowercase (or add the capitalised variants).
\`\`\`regex
^(.*\\.)?(chatgpt\\.com|chat\\.openai\\.com|perplexity\\.ai|claude\\.ai|gemini\\.google\\.com|copilot\\.microsoft\\.com|edgeservices\\.bing\\.com|you\\.com|phind\\.com|meta\\.ai|deepseek\\.com|grok\\.com|doubao\\.com|yuanbao\\.tencent\\.com)$
\`\`\`
Test it against your own source list before saving: every AI row should match and nothing else.
Note: ChatGPT automatically appends \`?utm_source=chatgpt.com\` on many outbound citation links—matching \`Session source\` captures **both** UTM-tagged clicks and referrer-only clicks. In our own property (November–December 2026), every session GA4 filed in its built-in AI Assistant channel showed the medium \`ai-assistant\` (e.g. \`chatgpt.com / ai-assistant\`); older data, and AI sessions GA4 did not recognise, show \`referral\` or \`(not set)\` (usually a \`utm_source\` without a \`utm_medium\`). The regex matches all of them by source, and the paid exclusion in Step 2 keeps them.
Bare \`openai.com\` is OpenAI's company site, not a chat surface, so it stays out. Leave \`bing.com\` in Organic Search: this regex cannot tell a click from an AI answer inside Bing from a web-result click.
Compare your channel with GA4's built-in AI Assistant channel for the same dates: rows in yours but not in GA4's are AI traffic GA4 still files under Referral; rows in GA4's but not in yours mean your regex needs another domain.

## Step 2: Create a Custom GA4 Channel Group
1. Go to **GA4 Admin -> Data display -> Channel groups -> Create new channel group** (copy Default Channel Group).
2. Add a new channel named **\`AI Search\`** with two AND conditions:
   - \`Source\` **matches regex** (use the regex above)
   - \`Medium\` **does not match regex** \`.*(cpc|ppc|paid|display|cpm|affiliate|sponsored).*\` (the \`.*\` on both sides is needed because GA4 matches the whole value)
3. **CRITICAL:** Drag **\`AI Search\`** to the **top** of the channel order list (above \`Organic Search\` and \`Referral\`); GA4 assigns each session to the first channel that matches, so otherwise \`Referral\` claims these sessions and your new channel stays at zero.

## Step 3: Build a Conversion-First Exploration Report
Create a GA4 **Free-form Exploration** comparing your custom channel group's dimension (GA4 names it after the group, e.g. \`Session <your group name>\`) = \`AI Search\` vs \`Organic Search\`:
- **Rows:** \`Landing page + query string\`, \`Session source\`
- **Metrics:** \`Sessions\`, \`Engaged sessions\`, \`Engagement rate\`, \`Key events\`, \`Session key event rate\`
- **Why:** AI search sessions are usually a small share of Organic Search, and their conversion rate can differ a lot from it. Measure the ratio on your own data instead of assuming one.
- With only an export (no Exploration), key events ÷ sessions is a different metric from \`Session key event rate\` (the share of sessions with at least one key event); say which one you report.

## Step 4: Optional BigQuery SQL Snippet
Use the session's own source. \`traffic_source.*\` in the export is the user's **first** acquisition source, not this session's. \`session_traffic_source_last_click.cross_channel_campaign\` (in exports since mid-2024) mirrors GA4's session source/medium. The regex and the paid exclusion are the same as in Steps 1–2, so the numbers match the UI channel closely (GA4's interface estimates session counts, and the SQL lowercases sources, so keep your own UTM tags lowercase as Step 1 says).
\`\`\`sql
SELECT
  CASE
    WHEN REGEXP_CONTAINS(LOWER(IFNULL(session_traffic_source_last_click.cross_channel_campaign.source, '')),
           r'^(.*\\.)?(chatgpt\\.com|chat\\.openai\\.com|perplexity\\.ai|claude\\.ai|gemini\\.google\\.com|copilot\\.microsoft\\.com|edgeservices\\.bing\\.com|you\\.com|phind\\.com|meta\\.ai|deepseek\\.com|grok\\.com|doubao\\.com|yuanbao\\.tencent\\.com)$')
      AND NOT REGEXP_CONTAINS(LOWER(IFNULL(session_traffic_source_last_click.cross_channel_campaign.medium, '')),
           r'(cpc|ppc|paid|display|cpm|affiliate|sponsored)')
    THEN 'AI Search'
    ELSE 'Other'
  END AS ai_channel,
  session_traffic_source_last_click.cross_channel_campaign.source AS session_source,
  COUNT(DISTINCT CONCAT(user_pseudo_id, '-',
    CAST((SELECT value.int_value FROM UNNEST(event_params) WHERE key = 'ga_session_id') AS STRING))) AS sessions
FROM \`your_project.analytics_XXXX.events_*\`
-- the last 28 complete days (today's table is still filling)
WHERE _TABLE_SUFFIX BETWEEN FORMAT_DATE('%Y%m%d', DATE_SUB(CURRENT_DATE(), INTERVAL 28 DAY))
  AND FORMAT_DATE('%Y%m%d', DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY))
GROUP BY 1, 2
ORDER BY sessions DESC;
\`\`\`

## Step 5: Size the AI Clicks Hiding in Direct
The channel above only sees a click that carries a referrer or a tag. In a controlled test (Andre Alpar, Search Engine Journal, 2026-12-14: 6 assistants × 4 access paths, clicks on plain links the assistant was asked to return, October–November 2026), GA4 filed 18 of the 24 combinations as **Direct**:
- **Arrived with a tag or a referrer (GA4 saw them, 6 combinations):** ChatGPT consumer accounts added \`utm_source=chatgpt.com\` on all four paths; Gemini's web app sent a \`gemini.google.com\` referrer in both Chrome and Firefox.
- **Arrived with neither (Direct):** ChatGPT in a business workspace, Codex, Claude and Copilot on every path; Gemini's desktop and iPhone apps.
- **The author's limits:** one tester, German prompts, no Perplexity, AI Mode or Android, and links the assistant was asked for rather than its own citation links. 18 of 24 counts combinations, not a share of traffic. Assistants change how they hand out links without notice, so re-test on your own site.

So report the AI Search channel as a **floor**, and never multiply it by a correction factor: the gap depends on which assistants, account types and devices your audience uses.

To see part of the gap, record the **\`Sec-Fetch-Site\`** request header of each HTML page request. Current browsers send it with page requests over HTTPS (see the cautions for who doesn't); page JavaScript cannot read it, so only your server or edge (CDN worker, middleware) sees it:
1. Read \`Sec-Fetch-Site\` on top-level page loads (\`Sec-Fetch-Mode: navigate\`): \`cross-site\` means the visit started on another website; \`none\` means a typed address, a bookmark or, in the test above, most links opened from desktop and phone apps; later pages in the same visit carry \`same-origin\`.
2. Hand the value to the page for that request only: an inline variable in HTML rendered for that request, or a short-lived first-party cookie your edge sets on every page response. Never bake it into cached HTML, or every visitor gets the first visitor's value. Send it to GA4 with the page view as an event parameter, e.g. \`nav_site\` (send \`missing\` when the header is absent, so it differs from \`(not set)\` when your code did not run), and register it as an event-scoped custom dimension.
3. Split **Direct** sessions by the value on each session's first page view. \`cross-site\` Direct sessions landing on pages that AI assistants link to (the landing pages of your AI Search channel in Step 3) are the best clue to unattributed AI clicks. In the test, the parameter reached GA4 in 17 of the 18 second-round clicks, each with the value the server had logged.

Cautions:
- It is not AI-specific: any site that withholds its referrer looks the same, and the header never says *which* assistant.
- Treat a missing value as unknown (older browsers, plain HTTP, simple bots), not as a typed address.
- Clicks opened from desktop and phone apps mostly arrive as \`none\`, so that part of the gap stays hidden.
- It needs code that runs on every HTML request; fully cached or static pages need an edge worker or middleware, which can be awkward to add. Custom dimensions count only from the day you add them.

## Step 6: Pair With Branded Search Halo
Always remind stakeholders that AI referral sessions undercount true AI impact: besides the Direct gap in Step 5, many users copy your brand name from ChatGPT into Google. Pair this report with **GSC \`brandedClassification\`** (\`gsc-genai-branded-halo\`) for a fuller picture.
`,
  },
  {
    slug: "reddit-ai-visibility-playbook",
    name: "reddit-ai-visibility-playbook",
    version: "1.1.0",
    updated: "2026-12-03",
    category: { en: "Off-Site Co-Citation & GEO", zh: "站外共现与 Reddit GEO" },
    title: {
      en: "Reddit Strategy for AI Search Visibility (GEO) Skill",
      zh: "面向 AI 搜索引用的 Reddit 高信噪比增长策略 Skill",
    },
    summary: {
      en: "Earn authentic, ban-proof Reddit mentions that Google AI Overviews, ChatGPT, and Perplexity repeatedly cite: thread discovery, evidence-first replies, founder disclosure, and citation monitoring.",
      zh: "通过零垃圾广告、防封号的 Reddit 真实参与赢得 Google AI Overviews、ChatGPT 与 Perplexity 的高频引用：高权帖子发现、数据先行回复、创始人透明披露与引用监测。",
    },
    tags: ["Reddit SEO", "AI Visibility", "Co-Citation", "Perplexity", "B2B GEO"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "OpenSEO MCP"],
    keywords: [
      "reddit strategy for ai visibility",
      "reddit seo for chatgpt",
      "get cited by perplexity reddit",
      "b2b saas reddit geo",
    ],
    rawPath: "/skills/reddit-ai-visibility-playbook/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/geo/payments-mor", zh: "/zh/geo/payments-mor" },
        label: { en: "See Which Domains AI Cites in Payments & MoR", zh: "看 AI 在收款月榜里到底引用了哪些站外来源" },
      },
      {
        href: { en: "/en/go-global/geo-decision-kit", zh: "/zh/go-global/geo-decision-kit" },
        label: { en: "GEO Keyword & Brand Evidence Decision Kit", zh: "GEO 选词与品牌证据决策器" },
      },
    ],
    skillMd: `---
name: reddit-ai-visibility-playbook
description: Execute a rule-respecting, non-spammy Reddit co-citation strategy to increase brand mentions in ChatGPT, Perplexity, and Google AI Overviews using verifiable buyer evidence and high-ranking thread discovery.
version: 1.1.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# Reddit Strategy for AI Search Visibility (GEO)

Reddit is often among the most-cited domains in Google AI Overviews, Perplexity and ChatGPT Search answers for software comparisons and buyer advice; check this for your own category in your own AI answer panel. Astroturfing gets banned fast and destroys trust—use this skill to earn durable, high-signal co-citations legitimately.

## Step 0: Relevance & Rules Gate (Before Every Reply)
1. **Is your product a real answer to this question?** If not, answer helpfully and don't mention your product at all. Co-citation earned by forcing your brand into unrelated threads is shilling.
2. **Read the subreddit rules** on self-promotion, links and AI-generated content. Many subreddits ban AI-written posts: use any draft from this skill as notes and write the reply yourself.
3. Never post from several accounts or ask others to upvote.

## Step 1: Map Threads Already Cited by Search & AI
Do not guess subreddits blindly. Run targeted discovery queries for your top 10 buyer-intent terms:
1. Google query: \`site:reddit.com "<category> vs" OR "best <category>" OR "alternative to <incumbent>"\`
2. Perplexity / ChatGPT probe: Ask your 5 core buyer questions and extract every \`reddit.com/r/...\` URL appearing in the citations panel.
3. Rank target subreddits by: (a) citation frequency in AI answers, (b) whether their rules allow your kind of contribution (never pick a subreddit because enforcement is lax), and (c) ICP match.

## Step 2: The Evidence-First Comment Structure (Zero Shilling)
When replying to a buyer comparison thread that passed Step 0:
1. **Disclose Affiliation Upfront** whenever you mention your product: *"Full disclosure: I built / work on <Product>, so take my bias into account—here's the real trade-off breakdown..."*
2. **Name 2–3 Competitors Fairly:** Explicitly state when a competitor is a **better** fit than your product; readers trust balanced comparisons.
3. **Drop Concrete Numbers or Failure Modes:** Share real pricing edge cases, latency numbers, fee tables, or migration gotchas—never generic marketing adjectives.
4. **Links Follow the Subreddit's Rules:** Mention your brand by name only when it is relevant (Step 0); a plain mention can be cited without a link. Where links to your own site are banned, post no link at all, not even to a benchmark. If your reply uses your own company's data without naming the product, still say where it comes from ("from a fee table my company publishes"); if someone asks for it, name or link it only where the rules allow.

## Step 3: Publish Original Linkable Benchmarks (1x/Month)
High-upvote original posts in technical subreddits (\`r/SaaS\`, \`r/ClaudeAI\`, \`r/TechSEO\`, \`r/webdev\`, \`r/Entrepreneur\`) follow one template:
- **Title:** \`I audited [N] [category sites/tools] for [specific measurable thing] — here's the raw data\`
- **Body:** Put the top 5 findings + summary table **directly inside the Reddit post** so readers get 100% value without leaving Reddit. Put the full CSV / methodology link at the bottom only where the subreddit allows links to your own site; otherwise post the data in full. Check the self-promotion rule first: in some subreddits an "I audited N tools" post from a vendor counts as promotion even without links.

## Step 4: Measure Real Impact
Track monthly across 20 fixed buyer prompts:
- How many cited Reddit threads mention your brand accurately?
- Did branded impressions in GSC (\`BRANDED\`) and AI referral sessions in GA4 (the AI Search channel from the ga4-chatgpt-ai-traffic skill) rise in the weeks after high-engagement threads? Treat it as a correlation, not proof.
`,
  },
  {
    slug: "technical-seo-crawl-budget",
    name: "technical-seo-crawl-budget",
    version: "1.2.0",
    updated: "2026-12-03",
    category: { en: "Technical SEO Engineering", zh: "技术 SEO 与抓取预算工程" },
    title: {
      en: "Technical SEO & Crawl Budget Pre-Launch Audit Skill",
      zh: "Next.js / SaaS 技术 SEO 与抓取预算上线前审计 Skill",
    },
    summary: {
      en: "Catch the silent technical SEO bugs that kill programmatic and multilingual SaaS sites: untranslated hreflang cannibalization, preview-domain leaks, sitemap regressions, and zero-impression crawl traps.",
      zh: "排查程序化与多语言 SaaS 站点最致命的隐性技术 SEO 坑：未翻译双语页规范冲突、预览域名泄漏、sitemap 回归与零曝光抓取黑洞。",
    },
    tags: ["Technical SEO", "Crawl Budget", "Canonical", "Hreflang", "Next.js"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Next.js", "Vercel"],
    keywords: [
      "technical seo audit skill",
      "crawl budget optimization nextjs",
      "hreflang canonical duplicate fix",
      "sitemap regression check",
    ],
    rawPath: "/skills/technical-seo-crawl-budget/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/go-global/official-docs", zh: "/zh/go-global/official-docs" },
        label: { en: "Google Search Central Official Docs Digest", zh: "Google 官方技术 SEO 核心文档总库" },
      },
      {
        href: { en: "/en/go-global/ai-readiness", zh: "/zh/go-global/ai-readiness" },
        label: { en: "Run 26-Check Live Technical & AI Scan", zh: "跑一次 26 项技术与 AI 可读性扫描" },
      },
    ],
    skillMd: `---
name: technical-seo-crawl-budget
description: Run an engineering-grade technical SEO and crawl-budget audit on Next.js, Astro, or programmatic SaaS sites. Catches canonical/hreflang mismatches, preview-domain indexing leaks, sitemap regressions, and zero-impression page bloat.
version: 1.2.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# Technical SEO & Crawl Budget Pre-Launch Audit

Use this skill before major releases or when Google Search Console shows rising *"Duplicate, Google chose different canonical"*, *"Crawled - currently not indexed"*, or flat impressions despite publishing new pages.

## 6 Engineering Gates

### Gate 1: Host & Preview Domain Consolidation
- Enforce a single permanent redirect (301 or 308; Google treats them the same) from \`www.<domain>\` -> \`<domain>\` (or vice versa).
- Redirect the production platform host (\`<project>.vercel.app\`, \`*.pages.dev\`) to the apex domain, and keep git preview deployments \`noindex\` (Vercel sends \`X-Robots-Tag: noindex\` on previews by default; check your host does too).
- Check that no production page's canonical, sitemap entry or internal link points at a preview or platform host; point any that do at the production URL.

### Gate 2: Multilingual \`canonical\` & \`hreflang\` Hygiene
- Never submit untranslated fallback pages (e.g., Chinese text copied verbatim onto \`/en/...\`) in \`sitemap.xml\`. Google may treat them as duplicates and choose another URL as canonical. Spot them by comparing each page's \`<html lang>\` and main-text language with the locale in its path.
- Every localized page must self-canonicalize (\`/en/foo\` -> \`canonical: /en/foo\`) and declare reciprocal alternates (\`zh\`, \`en\`, \`x-default\`) **for translations that exist**. A page with no translation needs only its self-canonical.
- Exception: an untranslated fallback (found above) must not be made self-canonical, because that declares a duplicate to be an original. Until it is translated, keep its canonical on the original-language page (or return 404), and remove it from the sitemap and from other pages' \`hreflang\` alternates.

### Gate 3: Sitemap Count Regression Guard
Silent sitemap bugs can freeze indexation for months without breaking builds. Add a CI/post-deploy assertion script:
- Fetch live \`/sitemap.xml\`, count \`<loc>\` entries, and fail if \`actual < expected_content_floor\` (for example, the last release's count minus 5%).
- Confirm every \`<loc>\` is a real, indexable page: \`HTTP 200\` with no redirect, not a soft 404 (200 with "not found" content), no \`noindex\` in the meta tag or the \`X-Robots-Tag\` header, and a canonical pointing to itself.
- Fix a failing \`<loc>\` by removing it from the sitemap (or fixing the page), not by swapping in its redirect target unless that target passes these same checks. When you turn a page into a \`404\` or \`301\`, also update the redirects and internal links that point to it.

### Gate 4: Prune Zero-Impression Programmatic Bloat
For directories or programmatic landing pages. Google's crawl-budget guide is written for very large sites (roughly 1M+ pages, or 10k+ pages that change daily); on smaller sites this gate is about index quality, not crawl budget.
- Audit 90-day GSC performance. Pages with \`0 impressions\` targeting generic head terms owned by official docs/apps are candidates.
- Retire them by deleting them and returning \`404\`/\`410\` (or \`301\` to a close equivalent), then remove them from the sitemap and from internal links. Do not use \`noindex\` to save crawl budget: Google still has to fetch a page to see the tag, and its crawl-budget guide says not to use \`noindex\` for this. \`noindex\` is for pages that must stay up for users but should not appear in search.

### Gate 5: Zero-JS SSR & Proper 404 Semantics
- Request one made-up URL per locale folder and verify each returns a real HTTP \`404\` (not 200 with a "not found" page). The fix is to make the server send the \`404\` status with the not-found page; in Next.js, call \`notFound()\` in dynamic routes such as \`[lang]\` (\`experimental.globalNotFound\` only covers routes that match nothing).
- Confirm core headings, tables, and structured data appear in \`curl\` raw HTML without JavaScript execution.

### Gate 6: Fast Indexation Loop
After every production deploy:
1. Verify live \`HTTP 200\` + a canonical pointing to itself on the routes this deploy added or changed (plus JSON-LD where that page type uses it; Google indexes pages without structured data).
2. Push changed sitemap URLs via **IndexNow** (Bing, Yandex and other participating engines; Google doesn't use IndexNow. ChatGPT Search has its own crawler, \`OAI-SearchBot\`, so make sure robots.txt allows it instead of counting on IndexNow).
3. Request Indexing in GSC for flagship new pillar/landing pages.
`,
  },
  {
    slug: "seo-content-factory-audit",
    name: "seo-content-factory-audit",
    version: "1.2.0",
    updated: "2026-12-03",
    category: { en: "AI Content Factory & GEO Ops", zh: "AI 内容流水线与 GEO 质检" },
    title: {
      en: "SEO & GEO Content Factory Pipeline (CSV Handoff + Sameness Test) Skill",
      zh: "SEO / GEO 内容工厂流水线（CSV 交接 + 跨页同质化质检）Skill",
    },
    summary: {
      en: "Turn Gemini 4 Neon, Claude Code, or Codex + OpenSEO MCP into an anti-cannibalization SEO & GEO content factory: brief.md proof inventory, deterministic plan.csv verdicts (KEEP/IMPROVE/MERGE/CREATE/CUT/FROZEN_HOLD), 7-check gate, Cross-Page Sameness Test, and 60-day edit cooldown.",
      zh: "把 Gemini 4 Neon / Claude Code + OpenSEO MCP 改造成反自相残杀的 SEO & GEO 内容流水线：包含 brief.md 原创证据清单、确定性 plan.csv 五态裁决、冻结页 60 天冷却护栏、单页 7 项门禁与跨页 Sameness Test 防批量内容惩罚。",
    },
    tags: ["Content Factory", "GEO", "OpenSEO MCP", "Sameness Test", "Gemini 4 Neon", "Anti-Cannibalization"],
    worksWith: ["Claude Code", "Cursor", "Codex CLI", "Gemini 4 Neon", "OpenSEO MCP"],
    keywords: [
      "seo content factory skill",
      "ai seo pipeline csv handoff",
      "cross page sameness test scaled content abuse",
      "gemini 4 neon seo factory",
      "openseo mcp plan csv",
      "anti cannibalization content audit",
    ],
    rawPath: "/skills/seo-content-factory-audit/skill.md",
    relatedLinks: [
      {
        href: { en: "/en/skills/geo-entity-gap-audit", zh: "/zh/skills/geo-entity-gap-audit" },
        label: { en: "GEO & Knowledge Graph Entity Gap Audit Skill", zh: "GEO 与知识图谱实体缺口诊断 Skill" },
      },
      {
        href: { en: "/en/go-global/ai-readiness", zh: "/zh/go-global/ai-readiness" },
        label: { en: "Run 26-Check Live AI Readiness Scanner", zh: "跑一次 26 项实时 AI 可读性扫描" },
      },
      {
        href: { en: "/en/geo/payments-mor", zh: "/zh/geo/payments-mor" },
        label: { en: "Live AEO Answer Index (Payments / MoR)", zh: "多引擎 AEO 实证月榜（出海支付 / MoR）" },
      },
    ],
    skillMd: `---
name: seo-content-factory-audit
description: Run a disciplined, file-based SEO & GEO content factory with deterministic CSV handoffs (brief.md -> inventory.csv -> technical.csv -> plan.csv -> links.csv), anti-cannibalization KEEP/IMPROVE/MERGE/CREATE/CUT/FROZEN_HOLD verdicts, a 7-check single-page gate, a Cross-Page Sameness Test against Scaled Content Abuse, and a 60-day edit cooldown.
version: 1.2.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# SEO & GEO Content Factory Pipeline (CSV Handoff + Sameness Test)

Use this skill to run an AI-assisted SEO & GEO content pipeline without hallucinated metrics, keyword cannibalization, or Google Scaled Content Abuse penalties.

**Core principle:** *Model = assembly line, MCP = ground-truth brain, Human = quality inspector.*
Why rankings come first: in our own panel (late 2026; 657 answers from 5 AI engines on 47 non-branded prompts, 46 of them with usable ChatGPT answers; data not published), 56% of ChatGPT's answers cited us on the 6 prompts where at least one of its search sub-queries had us in Google's top 20, and none did on the other 40 (permutation test \`p = 0.0002\`). Six prompts is a small base, so read it as a direction, not a rate. It is why this pipeline pushes existing striking-distance pages (average position 4.5–20) onto page 1 before it creates new ones.

---

## Cost & Thinking-Budget Routing (Prompt Caching Economics)
Long-context models with prompt caching charge much less for cached input than for fresh input (check your provider's current prices), so they only stay cheap when you keep a stable reusable prefix (\`brief.md\` + CSV handoff files) instead of restarting chats from zero.
- **Station 1a/1b (Inventory + Technical crawl):** \`low\` thinking budget.
- **Monday 1-hour GSC/GEO loop:** \`medium\` thinking budget.
- **Station 3a/3b (Improve / Create drafting):** \`high\` thinking budget.
- **Hard rule:** Always ask the agent for the estimated token/credit bill before running batches over 10 URLs.

---

## Station 0: Create \`brief.md\` (The Anti-Spam Firewall)
Before touching any URL, create \`brief.md\` in the project root with 5 short blocks:
1. **ICP & Buying Triggers:** Who buys, what breaks right before they search, and what makes them distrust generic advice.
2. **Original Proof Inventory (NON-NEGOTIABLE):** Concrete first-party data, live benchmarks, error logs, fee tables, code repos, or customer tear-downs that top-3 Google results do **not** have. *If Question #2 is empty, stop — a content factory without original proof only manufactures spam.*
3. **Entity & Author Ground Truth:** Canonical \`@id\` (\`Person\` + \`Organization\`), author bio, and verified external profiles.
4. **Frozen Pages & Cooldown Policy:** List all URLs under active controlled experiments or edited within the last **60 days** (re-editing weekly makes it impossible to tell which change caused a ranking or citation move).
5. **House Style & Forbidden Filler:** Exact tone rules and banned AI clichés.

---

## Station 1a & 1b: Ground-Truth Inventory (\`inventory.csv\` & \`technical.csv\`)
Never let the model guess traffic, rankings, or live SERPs. Pull ground truth from **OpenSEO MCP** (or GSC + crawler exports):
- \`inventory.csv\`: \`url,title,word_count,status_code,is_indexable,in_sitemap,h1_count,has_schema,internal_links,crawl_depth,clicks_28d,impressions_28d,ctr,position,top_query\` (\`internal_links\` = inbound internal links)
- \`technical.csv\`: flag stray \`noindex\`, broken \`4xx/5xx\`, redirect chains in sitemap, duplicate titles, missing JSON-LD, and orphan pages (\`crawl_depth = null\`).

---

## Station 2a & 2b: Verdict Engine (\`inventory.csv\` + planned topics -> \`plan.csv\`)
Assign **strictly ONE verdict per URL** in \`plan.csv\` (columns: \`url, verdict, trigger, batch, thaw_date, action\`). When a URL matches several triggers, the first match in this order wins: **FROZEN_HOLD > CUT > MERGE > IMPROVE > KEEP**.

| Verdict | Trigger Criteria | Execution Rule |
| :--- | :--- | :--- |
| **\`FROZEN_HOLD\`** | Matches active \`frozen-pages\` experiment guard OR edited \`< 60 days\` ago | **Hard lock.** Never edit until thaw date. |
| **\`IMPROVE\`** | Striking-distance (\`pos 4.5–20\`), high impressions / low CTR (\`>=100 impr, CTR < 2.5%\`), or, for pages with real demand (\`>=20 impr\`), an orphan page, missing schema/H1, or thin \`<350w\` | **Run FIRST** in batches of **10 URLs** (\`IMPROVE-B1\`, \`IMPROVE-B2\`...). |
| **\`MERGE\`** | Identical main content (same hash of the body text), shared \`top_query\`, or titles sharing the same multi-word stem for the same intent across \`>=2\` URLs (one shared word such as "pricing" does not count) | Keep the strongest URL (most clicks, then best position) as canonical; consolidate unique proof & \`301\` weaker siblings. In \`plan.csv\` the surviving URL stays \`MERGE\` (its \`action\` notes the follow-up); after the merge ships it gets any \`IMPROVE\` work its numbers call for. |
| **\`CUT\`** | \`4xx/5xx\`, \`noindex\` pages with no clicks and no inbound links, or \`<150w\` with \`0 clicks\` & \`<20 impressions\` | Remove from sitemap; \`301\` or drop cleanly. |
| **\`CREATE\`** | Net-new topic that passes **exact GSC/inventory cannibalization check** AND has Question #2 original proof | **Run SECOND** (after \`IMPROVE\`) in batches of **5 URLs** (\`CREATE-B1\`...). |
| **\`KEEP\`** | Passes all 7 structural checks with healthy CTR/rankings | Leave untouched. |

**Anti-Cannibalization Gate:** Before approving ANY \`CREATE\` row, search GSC and \`inventory.csv\` for the exact target query and significant token stem. If an existing URL already covers that **intent** (same question, not just shared words: "pricing page examples" and "pricing page teardown" are different intents), **block the \`CREATE\`** and route the brief to that URL: into \`IMPROVE\` if it is \`KEEP\` or \`IMPROVE\`, into the surviving URL if it is \`MERGE\`, and after the thaw date if it is \`FROZEN_HOLD\`. Record the blocked topic in \`plan.csv\` as \`CREATE_BLOCKED\`, with the URL it was routed to in \`action\`.

### OpenSEO MCP Automation (#19)
\`\`\`text
Call OpenSEO MCP tool: generate_action_plan_csv
Args: {
  "projectId": "<PROJECT_ID>",
  "includeAuditPages": true,
  "cooldownDays": 60,
  "improveBatchSize": 10,
  "createBatchSize": 5,
  "plannedTopics": [
    {
      "targetQuery": "llms txt validator",
      "proposedUrl": "/en/skills/llms-txt-validator",
      "originalProof": "100 SaaS domain live crawl benchmark (Dec 2026)"
    }
  ]
}
\`\`\`
\`generate_action_plan_csv\`, \`manage_geo_frozen_pages\` and \`check_content_sameness\` are tools in our self-hosted OpenSEO build, not stock OpenSEO; without them, do these steps by hand from GSC and crawler exports. The tool loads your latest crawl inventory + active \`manage_geo_frozen_pages\` locks, detects cannibalization clusters, blocks redundant \`CREATE\` topics, and outputs RFC-4180 \`plan.csv\`.

---

## Station 3a, 3b & \`links.csv\`: Execute in Strict Order
1. **Run \`3a Improve\` (batches of 10) BEFORE \`3b Create\` (batches of 5).**
2. Every edit/draft must inject at least **1 concrete piece of original proof** from \`brief.md\` that none of Google's top-3 results include.
3. Mark any unverified claim with \`[CHECK]\` — never fabricate numbers.
4. Generate \`links.csv\`: add **3–5 descriptive contextual internal links** per edited/new page and adopt at least **1 orphan page** per batch.

---

## Station 4a, 4b & 4c: Quality & Anti-Scaled-Content-Abuse Gates

### Station 4a — Single-Page 7-Check Gate (Re-run on Live URL After Publish)
Every page must pass all 7 checks before shipping:
1. Contains \`>= 1\` concrete original proof element (data table, live benchmark, primary error trace, or statistical test) absent from top-3 SERP competitors.
2. **Zero** \`[CHECK]\`, \`[TODO]\`, or \`[TBD]\` placeholders remaining.
3. Exactly **1 \`<h1>\`** matching primary search intent.
4. \`<title>\` length \`<= 60\` characters and unique across \`inventory.csv\`.
5. \`>= 2\` contextual inbound internal links (no orphans).
6. Valid Schema.org JSON-LD whose main node uses the page's canonical \`@id\` (we put each page in one \`@graph\`; that is our convention, not a validity rule).
7. Present in \`/sitemap.xml\` returning \`HTTP 200\` on publish day (+ ping IndexNow for Bing, Yandex, Naver, Seznam and other participating engines; Google doesn't use IndexNow).

### Station 4b — Cross-Page Sameness Test (Catches What Single-Page Gates Miss)
Thirty pages can each pass all 7 checks above yet read like a **swap-the-noun template** (*"Best CRM for Dentists"* vs. *"Best CRM for Plumbers"*). Google's scaled content abuse policy targets many pages made mainly to manipulate rankings, and near-identical templates are the easiest way to look like that, so compare pages with each other, not just one at a time.

Run **OpenSEO MCP \`check_content_sameness\`** on every batch of 5–25 live URLs or pre-publish drafts:
\`\`\`text
Call OpenSEO MCP tool: check_content_sameness
Args: {
  "projectId": "<PROJECT_ID>",
  "urls": ["https://example.com/page-1", "https://example.com/page-2", "..."],
  "samenessThreshold": 0.55
}
\`\`\`
- Computes **template-masked 3-gram skeleton similarity** (masking proper nouns, slugs, and numbers into \`<ENT>\` / \`<NUM>\`), **4-gram shingle Jaccard**, and **H2/H3 outline similarity**.
The two thresholds are our starting defaults, not calibrated against any public benchmark; check a few flagged pairs by eye and adjust.
- **\`FAIL_TEMPLATE_RISK\` (\`composite >= 0.72\`):** Stop scaling immediately. Merge the cluster into one authoritative category/hub page with distinct primary evidence.
- **\`WARN_SIMILAR_PAGES\` (\`0.55 <= composite < 0.72\`):** Rewrite H2 outlines and inject unique vertical-specific proof before publishing more pages.

### Station 4c — Human Sampling & 60-Day Cooldown
- Read **1 in every 5 drafts** end-to-end as a human editor. If you wouldn't bookmark it yourself, fix the prompt before running the next batch.
- Once published, register key test URLs in \`manage_geo_frozen_pages\` (or your own frozen-pages list) and enforce a **60-day edit cooldown** (our house rule, not a Google number) so one change has time to show before the next one starts.

---

## Monday 1-Hour Operating Loop (4 GSC + AI Checks)
Every Monday, run exactly 4 checks at \`medium\` thinking:
1. **Average position 4.5–20 (the same striking-distance range as \`IMPROVE\`):** Pick the top 5 pages one edit away from page 1.
2. **High Impressions / Low CTR:** Rewrite \`<title>\` on the top 5 under-clicked URLs.
3. **28-Day Click Drops:** Inspect pages losing clicks vs. prior 28 days for SERP intent drift or lost AI citations.
4. **Wrong-Page Impressions:** Queries showing impressions on an unintended URL go into next week's \`IMPROVE\` or \`CREATE\` queue (subject to the cannibalization gate).
`,
  },
];

export function getGeoSkill(slug: string): GeoSkill | undefined {
  return GEO_SKILLS.find((s) => s.slug === slug);
}
