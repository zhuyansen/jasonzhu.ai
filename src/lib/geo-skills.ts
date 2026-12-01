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
    version: "1.0.0",
    updated: "2026-12-01",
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
version: 1.0.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# GEO & Knowledge Graph Entity Gap Audit

Use this skill when auditing why a B2B SaaS brand, developer tool, or founder is missing from Google Knowledge Graph, misattributed by ChatGPT/Perplexity/Gemini, or suffering from same-name entity collisions.

## When to Trigger
- A brand or founder shares a common name and AI search confuses them with unrelated entities.
- Google Search Console \`brandedClassification\` has not activated yet or shows low branded recall.
- You are shipping a new Entity Home (\`/about\`, \`/company\`, or homepage \`@graph\`) and want zero schema contamination.

## Audit Workflow (5 Steps)

### Step 1: Resolve Entity Home & Canonical \`@id\`
1. Fetch the target homepage and \`/about\` page HTML without JavaScript execution.
2. Verify there is **exactly one** canonical Entity Home URL per entity:
   - Founder: \`https://<domain>/#person\` declared on \`/about\` with \`ProfilePage\` + \`mainEntity\`.
   - Company / Product: \`https://<domain>/#organization\` or \`#software\` linked via \`founder\` / \`publisher\` — **never** merge a Person and a Company into one \`@id\`.
3. Inspect \`alternateName\`: if the primary name has heavy global collisions, add a unique disambiguation bridge (e.g., legal/native romanization, handle, or maiden/full name) consistently across the first paragraph, \`<title>\`, and top 3 external bios.

### Step 2: Enforce Strict \`sameAs\` Hygiene
Check every URL inside \`Person.sameAs\` and \`Organization.sameAs\`:
- **PASS:** Canonical profile pages that unambiguously represent *the exact same entity* (ORCID, LinkedIn, GitHub, X, YouTube, Crunchbase, Wikidata Q-ID, official registry record).
- **FAIL (remove immediately):** Papers, DOIs, PyPI packages, GitHub repos, or separate product domains. Those belong in \`ScholarlyArticle\`, \`Dataset\`, \`SoftwareSourceCode\`, or a separate \`WebSite\` node whose \`author\` / \`founder\` references \`{"@id": ".../#person"}\`.

### Step 3: Check External Corroboration & Bidirectional Bio Links
Verify that at least 4 high-authority third-party profiles link **back** to the exact Entity Home URL using the identical disambiguated name string:
- GitHub profile (\`name\`, \`bio\`, \`blog\`)
- LinkedIn headline + About + Featured URL
- X / Twitter bio + website field
- Domain-specific authority profile (ORCID, Google Scholar, Crunchbase, Product Hunt, or Hugging Face)

### Step 4: Probe Multi-Engine Entity Recall & Co-Citation Gaps
Run 5 standardized probes (or invoke OpenSEO MCP \`entity_gap_audit\`):
1. \`"Who is <Name>?"\` (checks disambiguation accuracy)
2. \`"What is <Brand>?"\` (checks category framing and factual drift)
3. \`"<Category> best tools <Year>"\` (checks unbranded commercial recall)
4. \`"<Brand> vs <Top Competitor>"\` (checks comparative grounding)
5. \`site:<domain> /llms.txt\` and \`robots.txt\` check for \`OAI-SearchBot\`, \`PerplexityBot\`, \`ClaudeBot\`, \`Google-Extended\`.

### Step 5: Output Deliverable Format
Always return a compact, engineering-ready report with:
1. **Entity Health Scorecard (0–100):** Entity Home, \`sameAs\` Hygiene, External Reciprocity, AI Crawler Access, Unbranded Recall.
2. **Collision Risk Table:** Conflicting entities found + exact disambiguation string to standardize.
3. **Copy-Paste JSON-LD Patch:** Valid Schema.org \`@graph\` ready to drop into \`<head>\`.
4. **30-Day Off-Site Co-Citation Sprint:** Top 5 missing third-party citations (original dataset/DOI, Reddit/HN technical threads, industry directories, podcast/newsletter appearances) ordered by effort vs. authority.

## Optional MCP Acceleration
If connected to **OpenSEO MCP**, chain \`kg_entity_lookup\` -> \`ai_readiness_scan\` -> \`gsc_branded_classification\` to replace manual lookups with live API evidence.
`,
  },
  {
    slug: "aeo-answer-index",
    name: "aeo-answer-index",
    version: "1.0.0",
    updated: "2026-12-01",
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
version: 1.0.0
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
5. **Conversion Bridge:** Directly above the fold and below the table, place a contextual *"Run Your Free AEO & Entity Gap Audit"* CTA so SaaS teams checking their rank convert into pipeline.

### 4. Ship Valid \`Dataset\` + \`BreadcrumbList\` JSON-LD
Ensure \`Dataset.creator\` references your canonical \`@id\` (\`Person\` or \`Organization\`), \`datePublished\` / \`dateModified\` match the latest wave, and \`distribution[0].contentUrl\` returns HTTP 200 \`text/csv\`.
`,
  },
  {
    slug: "gsc-genai-branded-halo",
    name: "gsc-genai-branded-halo",
    version: "1.0.0",
    updated: "2026-12-01",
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
description: Measure AI search attribution without vanity metrics by combining Google Search Console native brandedClassification, GSC Generative AI Search CSV exports, and GA4 AI referral channel groups.
version: 1.0.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# GSC Branded Classification & AI Search Halo Tracker

Most AI search traffic does **not** arrive via a clean referrer click—users read an AI answer in ChatGPT, Perplexity, or Gemini, then open Google and search your brand name directly. Use this skill to track both **direct AI referrals** and the **branded search halo**.

## 3-Layer Measurement Stack

### Layer 1: Direct AI Organic Referrals in GA4
Create a custom GA4 Channel Group (or Explore free-form segment) matching \`Session source\` via regex:
\`\`\`regex
(?i)(chatgpt\\.com|chat\\.openai\\.com|perplexity\\.ai|claude\\.ai|gemini\\.google\\.com|copilot\\.microsoft\\.com|you\\.com|phind\\.com|meta\\.ai)
\`\`\`
Rules:
- Exclude \`utm_medium=cpc|paid\` so paid placements do not contaminate organic AI traffic.
- Track **engaged sessions**, **landing page**, and **key events (demo/signup/checkout)**—not raw pageviews. AI referral sessions are typically lower volume but 2–4x higher intent.

### Layer 2: Google Search Console Native \`brandedClassification\`
Query the GSC Search Analytics API with \`dimensions: ["query"]\` and filter/segment using Google's native \`brandedClassification\` (\`BRANDED\` vs \`NON_BRANDED\`):
- **Why native beats regex:** Google's classifier captures brand misspellings, spacing variants, and anonymized branded long-tail queries (often 5–8x larger than naive regex counts).
- **Graceful fallback for smaller domains:** Google only activates \`brandedClassification\` once a domain property crosses Google's internal query/impression confidence threshold. If the API returns unsupported or zero native rows, automatically fall back to an explicit brand regex list (\`brand\`, \`domain.tld\`, founder disambiguation name) and label the metric \`regex_fallback\` so dashboards never silently break or conflate methodologies.

### Layer 3: GSC Generative AI Search CSV Import
When exporting Google Search Console Generative AI / AI Mode performance CSVs:
1. Normalize headers (\`Query\`, \`Page\`, \`Clicks\`, \`Impressions\`, \`CTR\`, \`Position\`) and tag \`surface = "google_genai"\`.
2. Join on \`canonical_url\` against your 28-day standard organic GSC table to isolate pages earning **high impressions + low CTR** (classic zero-click AI citation pattern).
3. Cross-check those exact pages against 28-day \`BRANDED\` query growth to quantify whether zero-click citations are lifting branded demand.

## Weekly Reporting Output
Always output a 4-row executive summary table:
1. Direct AI Referral Sessions & Conversions (GA4 regex, WoW / MoM)
2. Branded Search Clicks & Impressions (GSC \`google_native\` or \`regex_fallback\`)
3. Non-Branded Discovery Clicks & Impressions (GSC)
4. Top 5 Rising Landing Pages by AI Referral or Branded Halo Lift
`,
  },
  {
    slug: "seo-image-chisel",
    name: "seo-image-chisel",
    version: "1.0.0",
    updated: "2026-12-01",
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
description: Audit and upgrade technical blog posts and landing pages for maximum information gain per token (Content Chisel) and strict image SEO hygiene (real screenshots, deterministic SVG charts, <=220KB WebP, zero CLS).
version: 1.0.0
author: Jason Zhu (Yansen Zhu) <https://jasonzhu.ai>
license: MIT
---

# SEO Blog Images & Content Chisel Spec

Use this skill before publishing any pillar guide, benchmark report, or product comparison page. It eliminates two silent ranking killers: **low-density AI filler prose** and **bloated, decorative AI stock imagery**.

## Part 1: Content Chisel (Information Gain per Token)
Modern search engines and RAG pipelines chunk pages into 150–400 token passages. Filler dilutes passage relevance and wastes crawl/retrieval budget.

1. **Delete Throat-Clearing Intros:** Never open with *"In today's fast-paced digital landscape..."* or *"Whether you are a startup or enterprise..."*. Sentence 1 must state the core finding, verdict, or scope.
2. **One Claim = One Evidence Unit:** Every H2 section must carry at least one concrete artifact: a measured number, a reproducible command, a comparison table, a primary-source citation, or a real error log.
3. **Kill Decorative E-E-A-T:** Do not add fake *"Reviewed by Dr. X"* badges or bloated author boxes without verifiable off-site credentials. Real experience shows up in edge cases, failure modes, and original screenshots.
4. **Answer-First H2 Structure:** Immediately below every question-shaped H2, write a 40–70 word direct answer paragraph that stands cleanly on its own when extracted out of context.

## Part 2: Strict Blog & Docs Image SEO Checklist
Every image embedded in Markdown/MDX/HTML must pass all 7 gates:

1. **Zero Stock-Slop Rule:** Never embed generic AI-generated "glowing brain / neon robot / smiling office team" banners. Allowed visual types only:
   - Real product / terminal / GSC / GA4 screenshots (annotated cleanly)
   - Deterministic SVG or plotted charts rendered from real CSV/JSON data
   - Crisp architecture / workflow diagrams with legible labels
2. **Format & Weight Budget:**
   - Photos/screenshots: \`WebP\` or \`AVIF\`, strictly \`<= 220 KB\` (hero \`<= 180 KB\`).
   - Diagrams/charts: inline or external minified \`SVG\` (or crisp 2x \`WebP\` \`<= 120 KB\`).
3. **Descriptive Filenames:** Use kebab-case matching the entity/topic (e.g. \`gsc-branded-classification-delta-2026.webp\`), never \`IMG_4821.png\` or \`image-1.webp\`.
4. **Alt Text (80–160 characters):** Describe what the visual actually proves, including key metrics or entities—never stuff raw keyword lists and never leave \`alt=""\` on informative charts.
5. **Zero Layout Shift (CLS = 0):** Always declare explicit \`width\` and \`height\` attributes (or fixed aspect-ratio wrapper).
6. **LCP Discipline:** Set \`loading="eager"\` + \`fetchpriority="high"\` on the single above-the-fold hero visual; set \`loading="lazy"\` on every image below the fold.
7. **Caption & Source Line:** Every data chart must include a \`<figcaption>\` stating sample size \`n\`, capture date, and data source URL so journalists and AI agents can cite it accurately.
`,
  },
];

export function getGeoSkill(slug: string): GeoSkill | undefined {
  return GEO_SKILLS.find((s) => s.slug === slug);
}
