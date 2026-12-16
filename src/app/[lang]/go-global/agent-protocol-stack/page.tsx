import type { Metadata } from "next";
import Link from "@/components/Link";
import { GO_GLOBAL } from "@/lib/go-global";
import { PERSON_REF } from "@/lib/profiles";
import { withSocialCards } from "@/lib/social";
import { AGENT_READY_VIDEO, videoObjectLd } from "@/lib/videos";
import VideoWalkthrough from "@/components/VideoWalkthrough";
import GoGlobalBreadcrumb from "../Breadcrumb";
import Community from "../Community";
import { BOX, OUT, PANEL } from "../ui";

const SITE_URL = "https://jasonzhu.ai";
const PATH = "/agent-protocol-stack";
const PUBLISHED = "2026-11-29";
// 2026-12-05 更新 A2A Agent Card 一段（两站都已发布 /.well-known/agent-card.json）
const UPDATED = "2026-12-05";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const isZh = rawLang !== "en";
  const lang = isZh ? "zh" : "en";
  return withSocialCards(
    {
      title: isZh
        ? "六层 Agent 友好协议栈（L1–L6）：从被 AI 抓取到被 Agent 调用的工程哲学"
        : "The Six-Layer Agent-Friendly Protocol Stack (L1–L6): Engineering Philosophy & Live Practice",
      description: isZh
        ? "Jason Zhu（jasonzhu.ai）基于 jasonzhu.ai 与 agentskillshub.top 双站实测沉淀的六层 Agent 友好协议栈（L0 IndexNow → L1 访问发现 → L2 Markdown 低 Token → L3 语义实体与引用佐证 → L4 WebMCP 免 Flag → L5 远程 Streamable HTTP MCP → L6 前沿生态观察位 A2A / x402 / Web Bot Auth）。"
        : "The 6-layer agent-friendly architecture tested live across jasonzhu.ai and agentskillshub.top: L0 IndexNow, L1 Discovery, L2 Low-Token Markdown, L3 Semantic Entities & Grounding, L4 Flag-Free WebMCP, L5 Remote Streamable HTTP MCP, and L6 Frontier Watchlist (A2A, x402, Web Bot Auth).",
      alternates: {
        canonical: `${SITE_URL}/${lang}${GO_GLOBAL}${PATH}`,
        languages: {
          zh: `${SITE_URL}/zh${GO_GLOBAL}${PATH}`,
          en: `${SITE_URL}/en${GO_GLOBAL}${PATH}`,
          "x-default": `${SITE_URL}/en${GO_GLOBAL}${PATH}`,
        },
      },
    },
    rawLang
  );
}

interface LayerRow {
  layer: string;
  name: { zh: string; en: string };
  question: { zh: string; en: string };
  specs: { zh: string; en: string };
  jza: { zh: string; en: string };
  ash: { zh: string; en: string };
  priority: { zh: string; en: string };
}

const LAYER_MATRIX: LayerRow[] = [
  {
    layer: "L0",
    name: { zh: "主动推送底座", en: "Proactive Push Base" },
    question: { zh: "新页上线怎么不等爬虫轮询，直通 Bing / ChatGPT Search？", en: "How do new URLs reach Bing / ChatGPT Search within hours?" },
    specs: { zh: "IndexNow API + Sitemap Diff 增量推送", en: "IndexNow API + Sitemap Diff incremental push" },
    jza: { zh: "已上线（push 自动触发，10 条核心页实测 HTTP 200）", en: "Live (auto-push on git push; HTTP 200 verified)" },
    ash: { zh: "已上线（deploy.yml 自动比对 sitemap 变更推送）", en: "Live (deploy.yml submits sitemap diffs)" },
    priority: { zh: "P0 · 必做", en: "P0 · Required" },
  },
  {
    layer: "L1",
    name: { zh: "访问与发现层", en: "Discovery & Access" },
    question: { zh: "AI 爬虫进不进得来、找不找得到机器入口？", en: "Can AI crawlers reach pages and discover machine manifests?" },
    specs: { zh: "robots.txt + Content-Signal + RFC 8288 Link 头 + 真 404 / 精准 301 + 边缘 CIDR 日志", en: "robots.txt + Content-Signal + RFC 8288 Link headers + true 404 / 301 + CIDR bot logs" },
    jza: { zh: "已全绿（放行主流 AI 爬虫，Link 指向 llms.txt 与 server-card.json）", en: "Live (Link headers to llms.txt & server-card.json)" },
    ash: { zh: "已全绿（含 /audit/* → /skill/* 301 与 Cloudflare Analytics Engine 日志）", en: "Live (/audit/* -> /skill/* 301 + Analytics Engine telemetry)" },
    priority: { zh: "P0 · 必做", en: "P0 · Required" },
  },
  {
    layer: "L2",
    name: { zh: "Markdown 低 Token 层", en: "Zero-JS & Markdown" },
    question: { zh: "如何省掉 70%–80% HTML 噪声，直接喂干净文本给 LLM？", en: "How to serve clean text without JS or 70–80% HTML overhead?" },
    specs: { zh: "无 JS SSR HTML + Accept: text/markdown 协商 + 显式 .md 孪生（Link canonical）+ 精选 llms.txt / 全量 llms-full.txt", en: "No-JS SSR HTML + Accept: text/markdown + explicit .md twins (Link canonical) + curated llms.txt / llms-full.txt" },
    jza: { zh: "已全绿（边缘 rewrites 零 Middleware 消耗；/zh/blog/*.md + 15.3KB 精选 llms.txt）", en: "Live (edge rewrites, zero middleware cost; explicit .md + curated 15.3KB llms.txt)" },
    ash: { zh: "已上线（首页协商 811 tokens + 114 个逐页 .md 孪生与 Worker canonical/统计）", en: "Live (homepage 811 tokens + 114 per-page .md twins + Worker telemetry)" },
    priority: { zh: "P0 · 必做", en: "P0 · Required" },
  },
  {
    layer: "L3",
    name: { zh: "语义实体与引用佐证层", en: "Entities, Passages & Grounding" },
    question: { zh: "模型凭什么认得出你是谁，并在生成答案后把链接挂给你？", en: "Why will models identify your brand and attach your link to claims?" },
    specs: { zh: "JSON-LD sameAs + ORCID / Zenodo DOI / Wikidata + 允许摘要（无 nosnippet）+ 首段前 50 词 BLUF + 站外多源共现", en: "JSON-LD sameAs + ORCID / Zenodo DOI / Wikidata + snippet eligibility + lead-50-word BLUF + off-site co-citation" },
    jza: { zh: "站内实体与 Top 5 核心长文首段打磨完毕；站外推进 GitHub / Dev.to / IndieHackers / X 共现", en: "Entities, SSRN/Zenodo DOIs & Top-5 leads polished; expanding off-site co-citation" },
    ash: { zh: "/ai-info/ 权威事实页 + 130K 公开数据集 + 4 个 Awesome PR", en: "/ai-info/ + 130K CC-BY-4.0 dataset + 4 Awesome PRs" },
    priority: { zh: "P0 · 最高 ROI", en: "P0 · Highest ROI" },
  },
  {
    layer: "L4",
    name: { zh: "浏览器 Agent 交互层", en: "Browser Agent UX & WebMCP" },
    question: { zh: "浏览器内 AI Agent 能否免抓脆弱 DOM，直接调用表单和工具？", en: "Can in-browser agents invoke tools without brittle DOM scraping?" },
    specs: { zh: "无障碍语义表单 + Chrome WebMCP（Origin-Trial 免 Flag + <form toolname> + navigator.modelContext）", en: "Accessible forms + Chrome WebMCP (flag-free Origin-Trial + declarative & imperative tools)" },
    jza: { zh: "已上线（Origin-Trial 有效至 2027-03-29，5 个 WebMCP 工具运行中）", en: "Live (Origin-Trial valid through 2027-03-29; 5 WebMCP tools)" },
    ash: { zh: "已上线（边缘 Origin-Trial 有效至 2027-03-29，3 个 WebMCP 工具运行中）", en: "Live (edge Origin-Trial valid through 2027-03-29; 3 WebMCP tools)" },
    priority: { zh: "P1 · 抢占先机", en: "P1 · Early Edge" },
  },
  {
    layer: "L5",
    name: { zh: "远程工具调用层", en: "Remote Streamable HTTP MCP" },
    question: { zh: "免打开浏览器、免装本地包，外部 Agent 如何直连调用你的数据与能力？", en: "How can external agents call your live data with zero local install?" },
    specs: { zh: "/.well-known/mcp/server-card.json（SEP-2127）+ Stateless Streamable HTTP MCP + 轻量 CLI / SKILL.md", en: "/.well-known/mcp/server-card.json + Stateless Streamable HTTP MCP + CLI / SKILL.md" },
    jza: { zh: "已上线（POST /api/mcp 实时提供 4 个只读业务工具）", en: "Live (POST /api/mcp exposing 4 read-only tools)" },
    ash: { zh: "已上线（POST /mcp 3 个边缘工具 + 本地 npx MCP + 离线 CLI + /skill.md 三线打通）", en: "Live (POST /mcp + npx MCP + offline CLI + /skill.md)" },
    priority: { zh: "P1 · 核心护城河", en: "P1 · Capability Moat" },
  },
  {
    layer: "L6",
    name: { zh: "前沿生态观察层", en: "Frontier Watchlist" },
    question: { zh: "未来多 Agent 异步协作、按次微支付与加密爬虫身份怎么提前占位？", en: "How to track multi-agent tasks, micropayments, and signed bots without overbuilding?" },
    specs: { zh: "A2A Agent Card（/.well-known/agent-card.json）· x402 微支付（HTTP 402）· Web Bot Auth（RFC 9421）· /.well-known/search（HTTP GET / RFC 10008 QUERY，2026-11 新兴约定）", en: "A2A Agent Card · x402 Micropayments (HTTP 402) · Web Bot Auth (RFC 9421) · /.well-known/search (GET / RFC 10008 QUERY, Nov 2026 convention)" },
    jza: { zh: "已上线 $0 自托管 /.well-known/search 语义检索端点与 A2A Agent Card（4 个 skills 对应 /api/mcp 的 4 个 MCP 工具）；x402 / Web Bot Auth 只放探针，急诊室内置全部 4 项 L6 0 分实时探针（2026-12-05 核实）", en: "Live $0 self-hosted /.well-known/search endpoint + A2A Agent Card (4 skills = the 4 MCP tools at /api/mcp); x402 & Web Bot Auth probe-only; all 4 L6 probes at 0 pts in AI Readiness Clinic (verified 2026-12-05)" },
    ash: { zh: "A2A Agent Card 已上线（3 个 skills 对应 /mcp 的 3 个 MCP 工具）；x402 暂留观察位，未来深度审计 API 出现真实付费 Agent 需求时优先接（2026-12-05 核实）", en: "A2A Agent Card live (3 skills = the 3 MCP tools at /mcp); x402 earmarked for future paid deep-audit agent APIs (verified 2026-12-05)" },
    priority: { zh: "P2 · 可选 / 观察", en: "P2 · Optional / Watchlist" },
  },
];

export default async function AgentProtocolStackPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const l = rawLang === "en" ? "en" : "zh";
  const isZh = l === "zh";
  const canonicalUrl = `${SITE_URL}/${l}${GO_GLOBAL}${PATH}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: isZh
      ? "六层 Agent 友好协议栈（L1–L6）：从被 AI 抓取到被 Agent 调用的工程哲学"
      : "The Six-Layer Agent-Friendly Protocol Stack (L1–L6): Engineering Philosophy & Live Practice",
    description: isZh
      ? "基于 jasonzhu.ai 与 agentskillshub.top 双站实测沉淀的六层 Agent 友好协议栈，拆解 L0–L3 引用底盘、L4–L5 Agent 可调用护城河与 L6 前沿生态观察位的工程取舍。"
      : "Empirical engineering guide to the 6-layer agent-friendly protocol stack tested on jasonzhu.ai and agentskillshub.top.",
    url: canonicalUrl,
    datePublished: PUBLISHED,
    dateModified: UPDATED,
    inLanguage: isZh ? "zh-CN" : "en-US",
    author: PERSON_REF,
    publisher: {
      "@type": "Organization",
      name: "JasonZhu.AI",
      url: SITE_URL,
    },
    // The walkthrough video (evergreen episode 3) is English, so only the English page carries it.
    ...(isZh ? {} : { video: videoObjectLd(AGENT_READY_VIDEO, canonicalUrl) }),
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <GoGlobalBreadcrumb
        lang={l}
        here={isZh ? "六层 Agent 友好协议栈" : "6-Layer Agent Protocol Stack"}
        path={PATH}
      />

      <header className="mb-8 space-y-4">
        <p className="text-sm font-medium text-blue-600">
          {isZh
            ? `出海专题 · GEO 与 Agent 工程哲学（${PUBLISHED} 核实 · ${UPDATED} 更新 A2A 部分）`
            : `Going Global · GEO & Agent Engineering Philosophy (Verified ${PUBLISHED} · A2A section updated ${UPDATED})`}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 leading-tight">
          {isZh
            ? "六层 Agent 友好协议栈（L1–L6）：从被 AI 抓取到被 Agent 调用的工程哲学"
            : "The Six-Layer Agent-Friendly Protocol Stack (L1–L6): Engineering Philosophy & Live Practice"}
        </h1>

        {/* 首段前 50 词 BLUF：自带品牌/站点主语、核心框架、核实日期 */}
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5 text-sm md:text-base text-gray-800 leading-relaxed">
          {isZh ? (
            <p>
              <strong>据 Jason Zhu（jasonzhu.ai）在 jasonzhu.ai 与 agentskillshub.top 两站线上实测沉淀（核实于 2026-11-29）</strong>：
              面向 AI 搜索与自主 Agent 的网站工程应拆成<strong>六层协议栈（L1 访问发现 → L2 Markdown 低 Token → L3 语义实体与佐证 → L4 WebMCP 免 Flag → L5 远程 Streamable HTTP MCP → L6 前沿生态观察位 A2A / x402 / Web Bot Auth）</strong>，外加 <strong>L0 IndexNow 主动推送底座</strong>。核心工程哲学只有三句话：
              <strong>L0–L3 决定今天能不能被搜到并点名引用；L4–L5 把静态网页升级成可调用节点；L6 先装 0 分观察雷达、绝不抢跑发空壳。</strong>
            </p>
          ) : (
            <p>
              <strong>Based on live production deployments across jasonzhu.ai and agentskillshub.top by Jason Zhu (verified 2026-11-29)</strong>:
              engineering a site for AI search and autonomous agents breaks into a <strong>six-layer protocol stack (L1 Discovery → L2 Low-Token Markdown → L3 Semantic Entities & Grounding → L4 Flag-Free WebMCP → L5 Remote Streamable HTTP MCP → L6 Frontier Watchlist: A2A / x402 / Web Bot Auth)</strong> on top of an <strong>L0 IndexNow push base</strong>. The engineering rule is simple: <strong>L0–L3 win search and citations today, L4–L5 turn pages into callable capabilities, and L6 tracks emerging protocols at zero score penalty without shipping fake endpoints.</strong>
            </p>
          )}
        </div>
      </header>

      {!isZh && <VideoWalkthrough video={AGENT_READY_VIDEO} headingId="agent-ready-video-heading" className="mb-10" />}

      {/* 一、核心工程哲学：为什么必须分层，绝不能一把梭？ */}
      <section className={PANEL}>
        <h2 className="text-xl font-bold text-gray-900 mb-3">
          {isZh ? "一、为什么是「六层」？三条必须守住的工程哲学" : "1. Why Six Layers? Three Non-Negotiable Engineering Principles"}
        </h2>
        <p className="text-sm text-gray-600 mb-4 leading-relaxed">
          {isZh
            ? "2026 年做 GEO 和 Agent 基建，最常见的翻车不是技术不够新，而是把优先级搞反了——首页还是纯 CSR 空白页、robots.txt 或 WAF 拦着爬虫、页面加了 nosnippet，却花两周去写假 MCP 卡片和空 A2A 清单。把协议栈分成三段，就是为了把工程时间死死锁在高 ROI 位置："
            : "The most common failure in 2026 GEO/Agent engineering is inverted priority: shipping empty MCP or A2A manifests while CSR pages render blank without JS or WAF blocks crawlers. Grouping the six layers into three tiers keeps engineering effort locked onto real ROI:"}
        </p>

        <div className="grid gap-3 md:grid-cols-3">
          <div className={BOX}>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 mb-1">
              {isZh ? "第一段 · L0–L3（生存与引用底盘）" : "Tier 1 · L0–L3 (Survival & Citations)"}
            </p>
            <h3 className="text-base font-bold text-gray-900 mb-2">
              {isZh ? "先拿入场券，再谈花活" : "Win indexing & grounding first"}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {isZh
                ? "Google 2026-11-24 官方《Attribution and Factuality》文档明说：AI Overviews 与 AI Mode 先用核心排名捞结果，再做 Query Fan-Out 并发子查询，写完答案后找能「佐证每句话」的页面挂链接——且页面必须已收录、允许展示摘要。没有 L0–L3，后面全是空中楼阁。"
                : "Google's Nov 24, 2026 Attribution & Factuality documentation confirms AI Overviews & AI Mode build on core search ranking, query fan-out, and post-generation claim corroboration — requiring indexed, snippet-eligible pages. Without L0–L3, higher layers do nothing."}
            </p>
          </div>

          <div className={BOX}>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 mb-1">
              {isZh ? "第二段 · L4–L5（能力与分发护城河）" : "Tier 2 · L4–L5 (Callable Moat)"}
            </p>
            <h3 className="text-base font-bold text-gray-900 mb-2">
              {isZh ? "从「给人看」升级为「给 Agent 调」" : "Evolve from readable pages to callable tools"}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {isZh
                ? "当工具站、目录站、研究数据库有了真实可计算的逻辑（例如费率测算、安全评级查询），用 L4 WebMCP（浏览器内免 Flag 调用）与 L5 远程 Streamable HTTP MCP（外部 Agent 免安装直连）把能力暴露出来，且每个返回值自带 canonical_url，把工具调用导流回品牌主站。"
                : "Once your site holds live computable data (fee calculators, security audits, benchmarks), expose it via L4 WebMCP for browser agents and L5 Stateless Streamable HTTP MCP for external agents — returning canonical_url in every tool payload to drive human clicks back."}
            </p>
          </div>

          <div className={BOX}>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
              {isZh ? "第三段 · L6（前沿生态观察位）" : "Tier 3 · L6 (Frontier Watchlist)"}
            </p>
            <h3 className="text-base font-bold text-gray-900 mb-2">
              {isZh ? "先装雷达、不发空壳" : "Install radar first, never ship empty shells"}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {isZh
                ? "A2A 多 Agent 协作、x402（HTTP 402）按次微支付、Web Bot Auth（RFC 9421 签名）代表 2027+ 的 Agent 协作与商业结算层。正确的做法是在检测工具里放进「0 分实时探针观察位」持续追踪，绝不发连不上的空卡片，等真实付费 Agent 需求成熟时第一时间接入。（例外：已有真实 MCP / API 端点的站，A2A Agent Card 只是一份静态 JSON，现在就可以发，见下文 L6。）"
                : "A2A, x402 micropayments, and RFC 9421 Web Bot Auth represent the 2027+ collaboration and settlement layer. Track them via 0-point live probes in your audit tool, never publish dead manifests, and ship real endpoints only when genuine agent demand arrives. (Exception: if you already run real MCP/API endpoints, an A2A Agent Card is a static JSON file you can publish now — see L6 below.)"}
            </p>
          </div>
        </div>
      </section>

      {/* 二、六层全景矩阵（含双站实测状态） */}
      <section className="mb-10">
        <h2 className="text-xl font-bold text-gray-900 mb-3">
          {isZh ? "二、六层 Agent 友好协议栈全景与双站实践现状" : "2. Full Six-Layer Matrix & Live Dual-Site Status"}
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          {isZh
            ? "下表记录 JasonZhu.AI（内容研究 + 工具站）与 Agent Skills Hub（28.8 万+ 开源 Skill/MCP 安全目录站）在每一层的真实生产部署状态（核实于 2026-11-29；L6 一行 2026-12-05 复核）："
            : "Live production status across JasonZhu.AI (research & tools) and Agent Skills Hub (288K+ security-graded skills & MCP directory), verified 2026-11-29 (L6 row re-checked 2026-12-05):"}
        </p>

        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-700">
                <th className="py-3 px-3 font-semibold whitespace-nowrap">{isZh ? "层级" : "Layer"}</th>
                <th className="py-3 px-3 font-semibold">{isZh ? "核心标准 / 技术件" : "Specs & Primitives"}</th>
                <th className="py-3 px-3 font-semibold">jasonzhu.ai</th>
                <th className="py-3 px-3 font-semibold">agentskillshub.top</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">{isZh ? "优先级" : "Priority"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {LAYER_MATRIX.map((row) => (
                <tr key={row.layer} className="align-top hover:bg-gray-50/50">
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="inline-block font-mono font-bold text-gray-900">{row.layer}</span>
                    <div className="text-xs font-medium text-gray-600 mt-0.5">{row.name[l]}</div>
                  </td>
                  <td className="py-3 px-3 text-gray-700 leading-relaxed min-w-[200px]">
                    <div className="font-medium text-gray-900 mb-0.5">{row.question[l]}</div>
                    <div className="text-xs text-gray-500">{row.specs[l]}</div>
                  </td>
                  <td className="py-3 px-3 text-xs text-gray-700 leading-relaxed min-w-[160px]">{row.jza[l]}</td>
                  <td className="py-3 px-3 text-xs text-gray-700 leading-relaxed min-w-[160px]">{row.ash[l]}</td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        row.priority.zh.startsWith("P0")
                          ? "border-blue-200 bg-blue-50 text-blue-700"
                          : row.priority.zh.startsWith("P1")
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-gray-200 bg-gray-50 text-gray-600"
                      }`}
                    >
                      {row.priority[l]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 三、逐层拆解：我们踩过的坑与一手工程细节 */}
      <section className="mb-10 space-y-4">
        <h2 className="text-xl font-bold text-gray-900">
          {isZh ? "三、逐层工程拆解：真实踩坑与实操清单" : "3. Layer-by-Layer Engineering Notes & Field Lessons"}
        </h2>

        <article className={BOX}>
          <h3 className="text-base font-bold text-gray-900 mb-2">
            {isZh ? "L0 & L1 · 推送、访问与抓取预算治理" : "L0 & L1 · Proactive Push, Access & Crawl-Budget Hygiene"}
          </h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700 leading-relaxed">
            {isZh ? (
              <>
                <li><strong>IndexNow 直通 Bing / ChatGPT Search</strong>：ChatGPT Search 深度依赖 Bing 索引。每次构建比对 sitemap 变更只推新增/修改 URL，几小时内即可触达 Bing，而不是干等轮询。</li>
                <li><strong>精确区分三类 AI 爬虫</strong>：用 Cloudflare Analytics Engine 配合官方 IP CIDR 核验，区分「训练爬虫（GPTBot / ClaudeBot）」「AI 搜索爬虫（OAI-SearchBot / PerplexityBot）」与「用户实时触发（ChatGPT-User / Perplexity-User）」——后面两类直接带来人类引用与回流点击，绝不能被 WAF 误杀。</li>
                <li><strong>用精准 301 / 410 清空垃圾抓取预算</strong>：在 agentskillshub.top 的边缘日志里，我们发现 Bingbot 抓取的审计页有 29% 返回 404（因星标阈值浮动下线），而其中 99% 仍有活着的 <code>/skill/</code> 页。在 Cloudflare Worker 补上一条精准 301 后，立刻止住死链损耗；对确认永久清退的旧模板死链，则用 410 释放预算。</li>
              </>
            ) : (
              <>
                <li><strong>IndexNow feeds Bing &amp; ChatGPT Search</strong>: Diff your sitemap on every deploy and submit only added/changed URLs so Bing discovers updates within hours instead of waiting on recrawls.</li>
                <li><strong>Classify AI bots by intent using official IP CIDRs</strong>: Separate training bots from search bots (OAI-SearchBot, PerplexityBot) and live user-triggered fetchers (ChatGPT-User, Perplexity-User) — never block the latter two with aggressive WAF rules.</li>
                <li><strong>Protect crawl budget with precision 301 / 410</strong>: Edge telemetry on agentskillshub.top revealed 29% of Bingbot audit fetches hitting 404 even though 99% still had live <code>/skill/</code> pages; a single Worker 301 rule recovered that crawl budget immediately.</li>
              </>
            )}
          </ul>
        </article>

        <article className={BOX}>
          <h3 className="text-base font-bold text-gray-900 mb-2">
            {isZh ? "L2 · Markdown 低 Token 双通道（协商 + 显式 .md 孪生）" : "L2 · Dual-Channel Low-Token Markdown (Negotiation + Explicit .md Twins)"}
          </h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700 leading-relaxed">
            {isZh ? (
              <>
                <li><strong>不要把 Markdown 协商写进全站 Middleware</strong>：Vercel / Next.js 项目如果用 <code>middleware.ts</code> 拦截所有请求，免费或 Pro 套餐的 Edge Middleware 调用量会被爬虫迅速打爆。我们改用 <code>next.config.ts</code> 原生 <code>beforeFiles</code> 条件重写（匹配 <code>Accept: text/markdown</code>），<strong>0 次 Middleware 消耗</strong>即可返回干净 Markdown 与 <code>X-Markdown-Tokens</code>。</li>
                <li><strong>同时提供显式 <code>.md</code> 孪生地址 + HTTP <code>Link: rel=&quot;canonical&quot;</code></strong>：实战日志（Google Developers 文档与海外站长实测）证明，许多 AI Bot 甚至 Googlebot 并不发 <code>Accept: text/markdown</code>，而是顺着 <code>/llms.txt</code> 直接抓 <code>.md</code> URL。给每个核心页生成显式 <code>.md</code> 孪生，并用 HTTP <code>Link: &lt;html-url&gt;; rel=&quot;canonical&quot;</code> 把搜索权重锁回 HTML 规范页，两头通吃且不抢排名。</li>
                <li><strong><code>/llms.txt</code> 必须精选瘦身，全量放 <code>/llms-full.txt</code></strong>：把上百篇文章一股脑塞进 47KB 的 <code>llms.txt</code> 会稀释核心研究页的权重。我们将 <code>jasonzhu.ai/llms.txt</code> 压到 15.3KB（只列核心工具、工作论文、Remote MCP 与精选 Pillar 长文 <code>.md</code>），全量归档单独拆到 <code>/llms-full.txt</code>。</li>
              </>
            ) : (
              <>
                <li><strong>Avoid global Edge Middleware for content negotiation</strong>: Use native <code>next.config.ts</code> <code>beforeFiles</code> rewrites matching <code>Accept: text/markdown</code> to serve low-token Markdown with zero Middleware invocation cost.</li>
                <li><strong>Ship explicit <code>.md</code> twin URLs with HTTP <code>Link: rel=&quot;canonical&quot;</code></strong>: Many AI crawlers and Googlebot fetch <code>.md</code> links directly from <code>llms.txt</code> without sending an <code>Accept: text/markdown</code> header. The canonical HTTP Link header keeps 100% of SEO equity locked on the HTML page.</li>
                <li><strong>Keep <code>/llms.txt</code> lean and curated; put the full dump in <code>/llms-full.txt</code></strong>: We slimmed <code>jasonzhu.ai/llms.txt</code> from 47KB to a high-signal 15.3KB index pointing to pillar <code>.md</code> twins and our live MCP endpoint.</li>
              </>
            )}
          </ul>
        </article>

        <article className={BOX}>
          <h3 className="text-base font-bold text-gray-900 mb-2">
            {isZh ? "L3 · 语义实体、引用佐证与站外多源共现（ROI 最高的一层）" : "L3 · Semantic Entities, Claim Grounding & Off-Site Co-Citation (Highest ROI)"}
          </h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700 leading-relaxed">
            {isZh ? (
              <>
                <li><strong>对齐 Google 2026-11-24 官方引用机制</strong>：据 Google 官方{" "}
                  <a href="https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality" {...OUT} className="text-blue-600 hover:underline">
                    Attribution and Factuality in Search Generative AI Features
                  </a>
                  ，AI 概览与 AI Mode 按四步选来源：① 核心搜索排名 → ② Query Fan-Out 并发拆分子查询 → ③ 答案生成后找能「佐证每条论断」的页面挂链 → ④ 平衡相关性、质量与来源多样性。并且明确强调：<strong>页面必须允许展示摘要（不能误加 <code>nosnippet</code>）</strong>，且<strong>内容没有实质变化时不要假装改日期</strong>。
                </li>
                <li><strong>首段前 50 词 BLUF + 自带品牌主语</strong>：约 1/3 的 AI 引用落在页面前 50 词。每篇核心长文首段直接给「实测口径 + 硬数字 + 核实日期」，并在每个 H2 结论句里显式写出品牌/站点名（防「语料被抽走却没点你名字」），同时补全适用边界与拒审条件来接住 Query Fan-Out 子查询。</li>
                <li><strong>双轨检索 + 跨源交叉验证</strong>：AI 回答并不是只抓 Google 前十，还会直接 <code>site:</code> 行业头部权威官网，并并发读取上百个页面做交叉核验。所以除了传统排名，你必须通过一手数据集（Zenodo DOI / SSRN）、开源目录（GitHub Awesome）、技术解读（Dev.to / Hashnode 设好 <code>canonical_url</code>）与社区实证（YouTube / Reddit / IndieHackers / X）形成多源一致印证。</li>
                <li><strong>实体专有词密度（Entity Density）</strong>：写给 AI 和人看的好内容遵循「<strong>通俗句式 + 专业实体词</strong>」——句子不要拗口，但名词必须精确到行业专有实体（例如写清 <code>Merchant of Record</code>、<code>RFC 9421</code>、<code>Stripe Radar</code> 而非笼统大白话），显著拉高向量检索相关度。</li>
                <li><strong>品牌官方事实母本（Single Source of Truth）保证叙事一致</strong>：为每个产品维护一份固定口径的事实知识库（如 <code>/ai-info/</code>），确保官网、文档、GitHub README、红人 Brief、广告落地页的定位与核心数据口径完全一致，避免 AI 交叉验证时发现定位打架而降权。</li>
                <li><strong>引用源溯源纠偏两步法（Citation-Source Remediation）</strong>：AI 提到你却把定位说偏、甚至说坏话，比不出现更糟。用固定商业问题集定期自检，一旦发现描述失真，先点开 AI 引用的具体来源：① <strong>能直接改的源头</strong>（自家旧文、GitHub、目录页、Dev.to）直接改源头；② <strong>改不了的第三方源头</strong>（过时测评或论坛旧帖），用更高密度、口径一致的新内外实证去覆盖纠偏。</li>
              </>
            ) : (
              <>
                <li><strong>Aligned with Google&apos;s Nov 24, 2026 official attribution doc</strong>:{" "}
                  <a href="https://developers.google.com/search/docs/fundamentals/gen-ai-attribution-factuality" {...OUT} className="text-blue-600 hover:underline">
                    Attribution and Factuality in Search Generative AI Features
                  </a>{" "}
                  confirms four steps (core ranking → query fan-out → post-generation claim corroboration → relevance/quality/diversity balance), requires snippet eligibility (no <code>nosnippet</code>), and explicitly warns against faking page dates without substantive edits.
                </li>
                <li><strong>Lead-50-word BLUF with brand self-attribution</strong>: Put verifiable scope, numbers, verification date, and your brand name in the opening 50 words so passage extraction never strips attribution; include explicit eligibility boundaries to win fan-out sub-queries.</li>
                <li><strong>Dual-track retrieval &amp; cross-source verification</strong>: Models do not only read Google&apos;s top 10 — they directly query known vertical authorities and cross-check dozens of pages. Anchor your entity across Zenodo/SSRN DOIs, Wikidata, GitHub Awesome lists, Dev.to/Hashnode (with canonical tags), YouTube, Reddit, IndieHackers, and X.</li>
                <li><strong>High entity density in plain prose</strong>: Keep sentences clear and readable while using precise domain-specific entity nouns (e.g., <code>Merchant of Record</code>, <code>RFC 9421</code>, exact product SKUs) rather than vague adjectives to maximize vector relevance.</li>
                <li><strong>Brand fact sheet (Single Source of Truth)</strong>: Maintain one canonical positioning &amp; stats sheet (such as <code>/ai-info/</code>) so your website, README, ads, and creator briefs never contradict each other during LLM cross-verification.</li>
                <li><strong>Two-step citation-source remediation</strong>: Being misdescribed in AI answers is worse than being omitted. Track fixed buyer prompts, inspect the exact cited URLs when answers drift, edit sources you control directly, and outweigh outdated third-party pages with consistent new evidence.</li>
              </>
            )}
          </ul>
        </article>

        <article className={BOX}>
          <h3 className="text-base font-bold text-gray-900 mb-2">
            {isZh ? "L4 & L5 · WebMCP 免 Flag + 远程 Streamable HTTP MCP + CLI 三线合一" : "L4 & L5 · Flag-Free WebMCP + Remote Streamable HTTP MCP + CLI Tri-Track"}
          </h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700 leading-relaxed">
            {isZh ? (
              <>
                <li><strong>L4 浏览器端免 Flag</strong>：在响应头与 <code>&lt;meta&gt;</code> 中部署 Chrome WebMCP <code>Origin-Trial</code> 令牌（双站均已有效至 2027-03-29），搭配声明式 <code>&lt;form toolname=&quot;...&quot;&gt;</code> 与 <code>navigator.modelContext.registerTool()</code>，普通 Chrome 用户无需手动开实验 Flag 即可被浏览器 Agent 调用。</li>
                <li><strong>L5 远程无状态 Streamable HTTP MCP</strong>：直接把核心计算与检索能力暴露为免鉴权、免安装的 <code>POST /api/mcp</code>（jasonzhu.ai）与 <code>POST /mcp</code>（agentskillshub.top），并在 <code>/.well-known/mcp/server-card.json</code> 声明真实端点（无远程服务绝不发假卡片）。</li>
                <li><strong>CLI + <code>SKILL.md</code> 轻量化补充</strong>：重型 MCP 一次塞入几十个工具 schema 会消耗大量上下文 Token；对 Coding Agent（Claude Code / Cursor / Codex），在远程 MCP 之外同时提供轻量 CLI（<code>npx @agentskillshub/cli</code> / <code>uvx payment-guard</code>）和极简 <code>/skill.md</code>，谁成为主流分发入口都能无缝承接。</li>
              </>
            ) : (
              <>
                <li><strong>L4 Flag-free browser tools</strong>: Deploy Chrome WebMCP <code>Origin-Trial</code> tokens (active through 2027-03-29 on both sites) alongside declarative <code>&lt;form toolname&gt;</code> and <code>navigator.modelContext.registerTool()</code>.</li>
                <li><strong>L5 Zero-install Remote Streamable HTTP MCP</strong>: Expose live read-only tools at <code>POST /api/mcp</code> (jasonzhu.ai) and <code>POST /mcp</code> (agentskillshub.top) with an honest <code>/.well-known/mcp/server-card.json</code>.</li>
                <li><strong>CLI + <code>SKILL.md</code> companion track</strong>: Heavy MCP tool lists burn context tokens; pairing remote MCP with a lightweight CLI and minimal <code>/skill.md</code> covers every coding-agent workflow.</li>
              </>
            )}
          </ul>
        </article>

        <article className={BOX}>
          <h3 className="text-base font-bold text-gray-900 mb-2">
            {isZh ? "L6 · 前沿生态观察位（A2A / x402 / Web Bot Auth）—— A2A 名片已发，x402 与 Web Bot Auth 仍只放探针" : "L6 · Frontier Watchlist (A2A / x402 / Web Bot Auth) — Agent Card Shipped; x402 & Web Bot Auth Still Probe-Only"}
          </h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700 leading-relaxed">
            {isZh ? (
              <>
                <li>
                  <strong>A2A Agent Card（<code>/.well-known/agent-card.json</code>）· {UPDATED} 更新：两站都已发布</strong>
                  <ul className="list-disc pl-5 mt-1.5 space-y-1">
                    <li><strong>是什么</strong>：
                      <a href="https://a2a-protocol.org/latest/specification/" {...OUT} className="text-blue-600 hover:underline">A2A（Agent2Agent）</a>
                      是 Google 发起、现由 Linux 基金会托管的开放协议。Agent Card 是放在固定地址的一份 JSON「名片」：写明 Agent 叫什么、由谁提供、能做哪些事（skills）、去哪个地址用什么协议调用、要不要鉴权。别的 Agent 读它，决定要不要把任务交给你、怎么交。
                    </li>
                    <li><strong>什么时候值得发</strong>：你已经有 Agent 能真正调用的端点（A2A 服务端，或者像我们这样的远程 MCP / HTTP API），并且卡片上的每个 skill 都对应端点真实提供的能力。只有文章、没有可调用端点的站可以不发；卡片指向 404 或不存在的工具，就是第四节避坑第 2 条。</li>
                    <li><strong>评分里可选，但不是零影响</strong>：在我们自己的 AI 网站急诊室里，它是 0 分的 L6 探针。Cloudflare 的{" "}
                      <a href="https://isitagentready.com/llms-full.txt" {...OUT} className="text-blue-600 hover:underline">isitagentready.com</a>{" "}
                      把它标为可选（opt-in），不发也能到 4 级：4 级只要 MCP Server Card、A2A Agent Card、Agent Skills、API Catalog 四选一。5 级「Agent-Native」则把「四项都有」列为条件之一。2026-12-05 实测：除了没有 Agent Card、计入等级的其余检查和我们结果相同的 developers.cloudflare.com 与 isitagentready.com 是 4/5，jasonzhu.ai 与 agentskillshub.top 是 5/5。
                    </li>
                    <li><strong>它本身不提升 AI 搜索排名</strong>：Google AI 概览 / AI Mode、ChatGPT Search、Perplexity 都没有说过用 Agent Card 挑选或排序引用来源，被引用的仍是已收录的网页（第一段 L0–L3 的事）。Agent Card 只帮「正在找工具来调用」的 Agent 找到你。</li>
                    <li><strong>我们两站怎么用</strong>：jasonzhu.ai 的卡片列 4 个 skills，正好是 <code>POST /api/mcp</code> 的 4 个 MCP 工具；agentskillshub.top 列 3 个，对应 <code>POST /mcp</code> 的 3 个工具。两张卡片的 <code>url</code> 都指向自己的 MCP 端点，另列 <code>/.well-known/search</code> 作为第二个接口，免鉴权，不开流式。两站都没有 A2A 任务端点：对这两个地址发 A2A 的 <code>message/send</code>，返回的是「Method not found」。所以这张名片是路标：告诉认 A2A 的 Agent 我们能做什么、去哪里用 MCP 调用。</li>
                    <li><strong>卡片要和端点对得上</strong>：skills 以 <code>tools/list</code> 的实际返回为准。2026-12-05 我们发现 jasonzhu.ai 的 MCP Server Card 多列了一个只在浏览器里运行的 WebMCP 工具，现在卡片和 <code>tools/list</code> 由同一份代码生成。</li>
                  </ul>
                </li>
                <li><strong>x402 微支付协议（<code>HTTP 402 Payment Required</code>）</strong>：最值得押注的 Agent 商业结算协议。当高价值能力（例如深度供应链安全审计、实时全库检索）出现真实付费 Agent 调用需求时，按次 USDC/稳定币微支付无需订阅开户摩擦即可变现。</li>
                <li><strong>Web Bot Auth（<code>RFC 9421</code> 加密签名）</strong>：用 HTTP 报文签名彻底替代易伪造的 <code>User-Agent</code>。在主流大模型厂商全面切签名之前，边缘侧的官方 IP CIDR 核验已经足够精准。</li>
                <li><strong>我们的做法</strong>：已在{" "}
                  <Link href={`/${l}${GO_GLOBAL}/ai-readiness`} className="text-blue-600 hover:underline">
                    AI 网站急诊室
                  </Link>{" "}
                  中上线 <strong>L6 三项 0 分实时探针</strong>——扫描任意域名都能一眼看到行业领先站点何时开始真部署，同时绝不为了凑分数去造假接口。
                </li>
              </>
            ) : (
              <>
                <li>
                  <strong>A2A Agent Card (<code>/.well-known/agent-card.json</code>) · updated {UPDATED}: both our sites now publish one</strong>
                  <ul className="list-disc pl-5 mt-1.5 space-y-1">
                    <li><strong>What it is</strong>:{" "}
                      <a href="https://a2a-protocol.org/latest/specification/" {...OUT} className="text-blue-600 hover:underline">A2A (Agent2Agent)</a>{" "}
                      is an open protocol started by Google and now hosted by the Linux Foundation. The Agent Card is a JSON &quot;business card&quot; at a fixed URL: the agent&apos;s name, who runs it, what it can do (skills), where and over which protocol to call it, and whether it needs auth. Other agents read it to decide whether and how to hand you a task.
                    </li>
                    <li><strong>When it&apos;s worth publishing</strong>: when you already run endpoints that agents can actually call (an A2A server, or a remote MCP / HTTP API like ours) and every skill on the card maps to something those endpoints really do. A content-only site with nothing to call can skip it; a card that points at a 404 or at tools that don&apos;t exist is anti-pattern #2 in section 4.</li>
                    <li><strong>Optional for scoring, but not zero-impact</strong>: In our own AI Readiness Clinic it is a 0-point L6 probe. Cloudflare&apos;s{" "}
                      <a href="https://isitagentready.com/llms-full.txt" {...OUT} className="text-blue-600 hover:underline">isitagentready.com</a>{" "}
                      marks it opt-in, and you can reach Level 4 without it: Level 4 needs any one of MCP Server Card, A2A Agent Card, Agent Skills and API Catalog. Level 5 &quot;Agent-Native&quot;, however, lists &quot;all four&quot; as one of its conditions. In our 2026-12-05 scans, developers.cloudflare.com and isitagentready.com, which match our results on every level check except the missing agent card, scored 4/5; jasonzhu.ai and agentskillshub.top scored 5/5.
                    </li>
                    <li><strong>It does not improve AI search ranking by itself</strong>: Google AI Overviews / AI Mode, ChatGPT Search and Perplexity don&apos;t say they use agent cards to pick or rank sources; what they cite is still indexed web pages (Tier 1, L0–L3). An agent card only helps agents that are looking for something to call.</li>
                    <li><strong>How our two sites use it</strong>: jasonzhu.ai&apos;s card lists 4 skills, one per MCP tool at <code>POST /api/mcp</code>; agentskillshub.top&apos;s lists 3, one per tool at <code>POST /mcp</code>. Both cards point their <code>url</code> at that MCP endpoint, list <code>/.well-known/search</code> as a second interface, and need no auth (streaming off). Neither site runs an A2A task endpoint: an A2A <code>message/send</code> to either address returns &quot;Method not found&quot;. So the card is a signpost: it tells A2A-aware agents what we do and where to call it over MCP.</li>
                    <li><strong>Keep the card in sync with the endpoint</strong>: skills should match what <code>tools/list</code> actually returns. On 2026-12-05 we found jasonzhu.ai&apos;s MCP Server Card listing a browser-only WebMCP tool; the card is now generated from the same code as <code>tools/list</code>.</li>
                  </ul>
                </li>
                <li><strong>x402 Micropayments (<code>HTTP 402</code>)</strong>: The highest-upside monetization protocol for agent-native APIs (e.g., pay-per-call deep security audits) once real paid-agent demand arrives.</li>
                <li><strong>Web Bot Auth (<code>RFC 9421</code>)</strong>: Replaces spoofable User-Agent strings with cryptographic message signatures; official IP CIDR checks remain sufficient until major crawlers finish rollout.</li>
                <li><strong>Our stance</strong>: All three are probed live at <strong>0 points</strong> inside our{" "}
                  <Link href={`/${l}${GO_GLOBAL}/ai-readiness`} className="text-blue-600 hover:underline">
                    AI Readiness Clinic
                  </Link>{" "}
                  so you can monitor real adoption without distorting your score.
                </li>
              </>
            )}
          </ul>
        </article>
      </section>

      {/* 四、五条反模式避坑 */}
      <section className={PANEL}>
        <h2 className="text-xl font-bold text-gray-900 mb-3">
          {isZh ? "四、做 Agent 友好改造时最容易踩的 5 个坑" : "4. Five Anti-Patterns to Avoid"}
        </h2>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-700 leading-relaxed">
          {isZh ? (
            <>
              <li><strong>跳过 L0–L3 直接冲 L5/L6</strong>：连无 JS 静态 HTML 和正常收录都没过，写了 MCP 和 A2A 也没人发现。</li>
              <li><strong>没有真实后端却抄模板发假 MCP / A2A 卡片</strong>：让外部 Agent 照着卡片去连 404 或假工具，直接损害可信度。</li>
              <li><strong>只为刷“新鲜度”空改文章日期</strong>：Google 官方已明文提示，内容无实质更新时改日期毫无作用。</li>
              <li><strong>把 <code>.md</code> 孪生页暴露出来却漏写 <code>Link: rel=&quot;canonical&quot;</code></strong>：容易和原 HTML 页面竞争索引，导致归属混乱。</li>
              <li><strong>做完站内协议栈就躺平，不做站外共现</strong>：协议栈只是入场券，真正决定大模型推不推荐你的，是站外多源一手实证与行业交叉引用。</li>
            </>
          ) : (
            <>
              <li><strong>Skipping L0–L3 to chase L5/L6</strong>: If pages are blank without JS or blocked from indexing, higher protocols stay invisible.</li>
              <li><strong>Publishing fake MCP or A2A manifests</strong>: Sending external agents to dead endpoints erodes trust.</li>
              <li><strong>Faking page dates without substantive edits</strong>: Explicitly called out as ineffective in Google&apos;s attribution docs.</li>
              <li><strong>Exposing <code>.md</code> twins without HTTP <code>Link: rel=&quot;canonical&quot;</code></strong>: Risks index competition against your primary HTML URLs.</li>
              <li><strong>Stopping at on-site protocols</strong>: Protocols are table stakes; off-site multi-source co-citation drives actual AI recommendations.</li>
            </>
          )}
        </ol>
      </section>

      {/* 五、面向老板与企业团队的 GEO 商业翻译与跨部门协同 */}
      <section className="mb-10">
        <div className={BOX}>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 mb-1">
            {isZh ? "组织与商业交付层 · 给老板和团队的翻译" : "Organizational & Commercial Delivery"}
          </p>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            {isZh ? "五、给企业和决策者讲清 GEO：只解决「被发现」与「被信任」两件事" : "5. The Executive Translation: Only Two Business Outcomes Matter"}
          </h2>
          <p className="text-sm text-gray-700 leading-relaxed mb-3">
            {isZh
              ? "把整套六层协议栈讲给老板、CMO 或业务负责人时，不需要堆砌 MCP、Query Fan-Out 或 JSON-LD 术语。正如「英文SEO实战派」John JP 与 SaaS GEO 顾问 Span 所总结的，GEO 在商业层面归根结底只服务两个目标："
              : "When aligning founders, CMOs, or cross-functional teams, skip protocol jargon. Every layer of the stack exists to serve just two commercial outcomes:"}
          </p>
          <div className="grid gap-3 md:grid-cols-2 mb-3">
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
              <p className="text-sm font-bold text-gray-900 mb-1">
                {isZh ? "① 被目标客户发现（进 Shortlist）" : "1. Get Discovered (Enter the Shortlist)"}
              </p>
              <p className="text-xs text-gray-600 leading-relaxed">
                {isZh
                  ? "买家在 ChatGPT、Perplexity、Claude 或 Google AI Mode 里问选型问题时，你的产品能进入候选名单（L0–L2 打通抓取，L3 接住 Fan-Out 子查询，L4–L5 承接 Agent 直接调用）。"
                  : "When buyers ask ChatGPT, Perplexity, Claude, or Google AI Mode for vendor shortlists, your product shows up consistently."}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4">
              <p className="text-sm font-bold text-gray-900 mb-1">
                {isZh ? "② 被客户信任（说得对、站在你这边）" : "2. Earn Trust (Described Accurately)"}
              </p>
              <p className="text-xs text-gray-600 leading-relaxed">
                {isZh
                  ? "客户下单前去问 AI「这家靠不靠谱、适合谁」时，AI 给出的事实准确、站内外叙事一致、有第三方独立证据佐证——绝不因为过时旧帖或部门口径打架而掉单。"
                  : "When prospects vet your brand before buying, AI answers match your positioning and cite verifiable third-party proof."}
              </p>
            </div>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            {isZh
              ? "落地纪律：GEO 不是 SEO 部门闭门造车的孤岛，必须让产品、技术、内容、红人、广告和 PR 共用同一份品牌事实母本，并用「固定问题集 + 14 天复测 + 单变量 A/B 实验」向团队证明真实增量。"
              : "Operating cadence: align product, engineering, content, creator partnerships, ads, and PR around one brand fact sheet, and prove impact via fixed prompt baselines, 14-day re-checks, and single-variable A/B tests."}
          </p>
        </div>
      </section>

      {/* 闭环三角：技术可访问性 × 站外权威证据 × 90 秒着陆承接 */}
      <section className="mb-10">
        <h2 className="text-xl font-bold text-gray-900 mb-3">
          {isZh
            ? "闭合 GEO 三角：协议栈（Accessibility）× 站外证据（Authority）× 90 秒着陆承接"
            : "Closing the GEO Triangle: Accessibility × Off-Site Authority × 90-Second Continuity"}
        </h2>
        <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <p className="font-bold text-gray-900 mb-1.5">
                {isZh ? "① 技术可访问性（L0–L6 协议栈）" : "1. Accessibility (L0–L6 Stack)"}
              </p>
              <p className="text-gray-600">
                {isZh
                  ? "确保爬虫、RAG 和 Agent 零阻力读懂并调用你的产品（SSR、Schema、.md 孪生、WebMCP、Remote MCP）。没有这一层，你在大模型眼里不存在。"
                  : "Ensure crawlers, RAG pipelines, and agents read and invoke your product cleanly (SSR, Schema, .md twins, WebMCP, Remote MCP)."}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <p className="font-bold text-gray-900 mb-1.5">
                {isZh ? "② 站外权威与选词（5 信号 + 证据分）" : "2. Off-Site Authority (5 Signals & Evidence)"}
              </p>
              <p className="text-gray-600">
                {isZh
                  ? "用 5 信号词分类器把词劈成 Product 词（0–1 分，工具页直接打）与 Brand 词（4–5 分，靠第三方共现打）；用「提及数 × 独立性(1–5) × 时效权重」量化品牌外部证据，且 Reddit 发帖严守 ≤30 分反垃圾红线。"
                  : "Split queries via the 5-signal classifier (0–1 Product vs 4–5 Brand), quantify off-site proof via Mentions × Independence × Recency, and keep Reddit community risk ≤30."}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <p className="font-bold text-gray-900 mb-1.5">
                {isZh ? "③ 90 秒着陆承接 & 追问流（Conversion）" : "3. 90-Second Continuity & Follow-Up"}
              </p>
              <p className="text-gray-600">
                {isZh
                  ? "用户从 AI 引用点进站时已带着上下文：首屏直接接住他的第二问（Follow-up）并给可交互计算器/对比表，避免 90 秒内被泛首页或强制登录墙劝退。"
                  : "Meet AI-referred visitors with an instant post-citation bridge—interactive calculator, comparison table, and follow-up answers within 90 seconds."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-gray-500">
              {isZh
                ? "已把 5 信号词分类器、品牌证据加权算分与 AI-Proof 50 分速检做成 1 分钟免费交互工具。"
                : "Run the 5-signal classifier, Brand Evidence Score, and AI-Proof moat audit in 60 seconds."}
            </p>
            <Link
              href={`/${l}${GO_GLOBAL}/geo-decision-kit`}
              className="inline-flex items-center rounded-xl border border-gray-900 px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-900 hover:text-white transition-colors"
            >
              {isZh ? "打开 GEO 选词与品牌证据决策器 →" : "Open GEO Decision Kit →"}
            </Link>
          </div>
        </div>
      </section>

      {/* 行动入口：立刻测一遍自己的站 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-base font-bold text-gray-900">
            {isZh ? "30 秒实测你的网站走到第几层？" : "Check which layer your site passes in 30 seconds"}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {isZh
              ? "AI 网站急诊室已内置 24 项核心基础分 + 4 项实验标准 + L6（A2A / x402 / Web Bot Auth）0 分实时探针，免费免登录。"
              : "Our AI Readiness Clinic probes 24 Core checks + 4 Experimental standards + L6 Watchlist (A2A / x402 / Web Bot Auth) live, free with no signup."}
          </p>
        </div>
        <Link
          href={`/${l}${GO_GLOBAL}/ai-readiness`}
          className="inline-flex items-center justify-center rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-800 transition-colors shrink-0"
        >
          {isZh ? "打开 AI 网站急诊室 →" : "Open AI Readiness Clinic →"}
        </Link>
      </div>

      <Community lang={l} />

      <p className="mt-6 text-sm text-gray-600">
        {isZh ? "延伸阅读：" : "Further reading: "}
        <Link href={`/${l}/blog/product-led-seo-to-product-led-geo-2026`} className="text-blue-600 hover:underline">
          {isZh
            ? "用 2026 Agent 视角重读《Product-Led SEO》：从 Product-Led SEO 到 Product-Led GEO →"
            : "Re-reading Product-Led SEO in the 2026 Agent Era: From Product-Led SEO to Product-Led GEO →"}
        </Link>
      </p>

      <p className="mt-4 text-sm">
        <Link href={`/${l}${GO_GLOBAL}`} className="text-blue-600 hover:underline">
          {isZh ? "← 回到出海路线图" : "← Back to the going-global roadmap"}
        </Link>
      </p>
    </div>
  );
}
