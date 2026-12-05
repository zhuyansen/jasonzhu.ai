import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

// Claude 提示词库的旧详情页 301 到同语言列表页（2026-11-25 起）。
// 11-17 起没有提示词的作品不建详情页，更早还有作品移出合集。这些旧地址每天有一千多次爬虫来访，全是 404，
// 其中有 Claude、ChatGPT 替用户现场读页，还有 AI 自己编出来的编号（GEOInflow 爬虫日志：近 30 天 9,700 多次）。
// 规则：凡是数字编号、又没有详情页的地址，一律跳走。有详情页的编号从 src/generated/opus-prompts.json 现算，
// 和详情页 generateStaticParams 用同一份数据、同一个条件（带提示词），所以每次构建自动更新：作品有了提示词就不再被跳走。
// 规则在 Vercel 路由层执行，不经过 middleware，也不调函数。Next 要求每条规则编译后的正则不超过 4096 个字符，
// 所以按编号前缀分组：每组一条规则，排除这组里有详情页的编号；不属于任何一组的编号，由最后一条兜底。
const PROMPT_LIB = "prompts/claude-opus-5-5";
const MAX_GROUP_CHARS = 1500;

function promptDetailRedirects() {
  const lib = JSON.parse(readFileSync(join(process.cwd(), "src/generated/opus-prompts.json"), "utf8")) as {
    cases: { id: string; prompt: unknown }[];
  };
  const live = lib.cases.filter((c) => c.prompt).map((c) => c.id);
  if (live.length === 0 || live.some((id) => !/^\d+$/.test(id))) {
    throw new Error("提示词库没有带提示词的作品，或出现了非数字编号：先核对数据，再改 next.config.ts 的跳转规则");
  }
  const groups: [string, string[]][] = [];
  const byPrefix = (ids: string[], len: number) => {
    const m = new Map<string, string[]>();
    for (const id of ids) m.set(id.slice(0, len), [...(m.get(id.slice(0, len)) ?? []), id]);
    return [...m].sort(([a], [b]) => a.localeCompare(b));
  };
  const add = (prefix: string, ids: string[]) => {
    const chars = ids.reduce((n, id) => n + id.length - prefix.length + 1, 0);
    if (chars <= MAX_GROUP_CHARS || ids.every((id) => id.length <= prefix.length + 1)) groups.push([prefix, ids]);
    else for (const [p, sub] of byPrefix(ids, prefix.length + 1)) add(p, sub);
  };
  for (const [p, ids] of byPrefix(live, 4)) add(p, ids);
  const rule = (idPattern: string) => ({
    source: `/:lang(zh|en)/${PROMPT_LIB}/:id(${idPattern})`,
    destination: `/:lang/${PROMPT_LIB}`,
    statusCode: 301,
  });
  return [
    // 以 p 开头、但后面不是这组任何一个有详情页的编号
    ...groups.map(([p, ids]) => rule(`${p}(?!(?:${ids.map((id) => id.slice(p.length)).join("|")})(?!\\d))\\d+`)),
    // 不以任何一组的前缀开头
    rule(`(?!(?:${groups.map(([p]) => p).join("|")}))\\d+`),
  ];
}

const nextConfig: NextConfig = {
  // 根布局是动态段 [lang]，Next 无法在 layout 里 SSR 出 404（body 只剩脚本，见 vercel/next.js#62228）。
  // global-not-found 在路由层直接返回完整 HTML 文档，未匹配 URL 走它。
  experimental: { globalNotFound: true },
  async redirects() {
    return [
      // 选品周报 10-17 挪进出海专题：旧地址永久跳到 /go-global/weekly（周报各期仍在 /blog/<slug>）
      { source: "/:lang(zh|en)/weekly", destination: "/:lang/go-global/weekly", permanent: true },
      // 2026-11-29 统一 GEO 榜单矩阵至 /:lang/geo（旧 /research/ai-visibility* 与 /answer-index* 301 合并权重）
      { source: "/:lang(zh|en)/research/ai-visibility", destination: "/:lang/geo", statusCode: 301 },
      { source: "/:lang(zh|en)/research/ai-visibility/:board", destination: "/:lang/geo/:board", statusCode: 301 },
      { source: "/:lang(zh|en)/answer-index", destination: "/:lang/geo", statusCode: 301 },
      { source: "/:lang(zh|en)/answer-index/ai-saas-payments-mor", destination: "/:lang/geo/payments-mor", statusCode: 301 },
      { source: "/:lang(zh|en)/answer-index/ai-readiness-100", destination: "/:lang/geo/ai-readiness-100", statusCode: 301 },
      // lead magnet PDF 2026-10-31 起改成订阅后邮件发 7 天限时链接（文件在 /downloads/，middleware 校验签名），旧直链跳回订阅页
      { source: "/handbook.pdf", destination: "/zh/handbook", permanent: false },
      { source: "/ai-free-learning-guide.pdf", destination: "/zh/ai-learning-guide", permanent: false },
      // www → apex 308，统一权重避免双域名收录
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.jasonzhu.ai" }],
        destination: "https://jasonzhu.ai/:path*",
        permanent: true,
      },
      // .vercel.app 默认域名 → apex 308，防止 ChatGPT/Claude/搜索引擎收录并引用 vercel.app 替代主域名
      {
        source: "/:path*",
        has: [{ type: "host", value: "jasonzhuai.vercel.app" }],
        destination: "https://jasonzhu.ai/:path*",
        permanent: true,
      },
      // 2026-12-05 AI 幻觉常见 404 路径 301 接回（实测 AI 送进 404 概率为传统搜索 2.87x）
      { source: "/pricing", destination: "/en/services", statusCode: 301 },
      { source: "/:lang(zh|en)/pricing", destination: "/:lang/services", statusCode: 301 },
      { source: "/plans", destination: "/zh/club", statusCode: 301 },
      { source: "/:lang(zh|en)/plans", destination: "/:lang/club", statusCode: 301 },
      { source: "/entity-checker", destination: "/en/geo/entity-checker", statusCode: 301 },
      { source: "/:lang(zh|en)/entity-checker", destination: "/:lang/geo/entity-checker", statusCode: 301 },
      { source: "/checker", destination: "/en/geo/entity-checker", statusCode: 301 },
      { source: "/:lang(zh|en)/checker", destination: "/:lang/geo/entity-checker", statusCode: 301 },
      { source: "/top50", destination: "/en/geo/top50-ai-ceos", statusCode: 301 },
      { source: "/:lang(zh|en)/top50", destination: "/:lang/geo/top50-ai-ceos", statusCode: 301 },
      { source: "/top-50", destination: "/en/geo/top50-ai-ceos", statusCode: 301 },
      { source: "/:lang(zh|en)/top-50", destination: "/:lang/geo/top50-ai-ceos", statusCode: 301 },
      { source: "/leaderboard", destination: "/en/geo/top50-ai-ceos", statusCode: 301 },
      { source: "/:lang(zh|en)/leaderboard", destination: "/:lang/geo/top50-ai-ceos", statusCode: 301 },
      { source: "/about-us", destination: "/en/about", statusCode: 301 },
      { source: "/:lang(zh|en)/about-us", destination: "/:lang/about", statusCode: 301 },
      { source: "/contact", destination: "/en/services", statusCode: 301 },
      { source: "/:lang(zh|en)/contact", destination: "/:lang/services", statusCode: 301 },
      { source: "/contact-us", destination: "/en/services", statusCode: 301 },
      { source: "/:lang(zh|en)/contact-us", destination: "/:lang/services", statusCode: 301 },
      { source: "/ai-readiness", destination: "/en/go-global/ai-readiness", statusCode: 301 },
      { source: "/:lang(zh|en)/ai-readiness", destination: "/:lang/go-global/ai-readiness", statusCode: 301 },
      { source: "/payments", destination: "/en/go-global/payments", statusCode: 301 },
      { source: "/:lang(zh|en)/payments", destination: "/:lang/go-global/payments", statusCode: 301 },
      { source: "/mcp", destination: "/en/go-global/agent-protocol-stack", statusCode: 301 },
      { source: "/:lang(zh|en)/mcp", destination: "/:lang/go-global/agent-protocol-stack", statusCode: 301 },
      // 提示词库没有详情页的旧编号 → 列表页（说明见文件开头）
      ...promptDetailRedirects(),
    ];
  },
  async rewrites() {
    // Agent-native Markdown content negotiation on /zh & /zh/blog/* (2026-11-29).
    // Runs at the Vercel routing layer (0 Middleware invocations for normal HTML traffic).
    // Deliberately skips /en and frozen /zh/blog/video-to-live-photo to preserve GEO experiment controls.
    const wantsMarkdown = [
      {
        type: "header" as const,
        key: "accept",
        value: ".*[tT][eE][xX][tT]/[mM][aA][rR][kK][dD][oO][wW][nN].*",
      },
    ];
    return {
      beforeFiles: [
        // Explicit .md twin URLs & well-known Agent Discovery endpoints
        {
          source: "/.well-known/search",
          destination: "/api/well-known-search",
        },
        {
          source: "/.well-known/agent-skills/index.json",
          destination: "/api/well-known-agent-skills",
        },
        {
          source: "/.well-known/api-catalog",
          destination: "/api/well-known-api-catalog",
        },
        {
          // MCP 服务卡片：和 /api/mcp 的 tools/list 用同一份工具定义（src/lib/mcp-tools.ts），不再手写
          source: "/.well-known/mcp/server-card.json",
          destination: "/api/well-known-mcp-server-card",
        },
        {
          source: "/:lang(zh|en)/blog/:slug.md",
          destination: "/api/md/:lang/blog/:slug",
        },
        {
          source: "/zh",
          has: wantsMarkdown,
          destination: "/llms.txt?format=markdown",
        },
        {
          source: "/zh/blog/:slug((?!video-to-live-photo$)[^/]+)",
          has: wantsMarkdown,
          destination: "/api/md/zh/blog/:slug",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            // Chrome WebMCP Origin Trial (Chrome 149–162, origin https://jasonzhu.ai, expires 2027-03-29, registration 2623610665733980161)
            key: "Origin-Trial",
            value:
              "AkXVskd0NyBZIc5EHmIQwmGBijmoV//aMxMft3l/PaYSmUFwOP/uIGilupEBFeBhZ7c237QIO6x2o9JI//u0BQQAAABLeyJvcmlnaW4iOiJodHRwczovL2phc29uemh1LmFpOjQ0MyIsImZlYXR1cmUiOiJXZWJNQ1AiLCJleHBpcnkiOjE4MDYzNjQ4MDB9",
          },
        ],
      },
      // 提示词库原来在这里单独发 Referrer-Policy: no-referrer，好让 video.twimg.com 不认出外站引用、站内播放 X 原视频。
      // X 条款不允许绕开技术限制，2026-11-21 起视频改成封面加去原帖的链接，这组页面和全站一样用上面的策略。
      {
        // Vercel git preview URL（jasonzhuai-*.vercel.app）加 noindex 兜底，避免预览环境被索引
        source: "/(.*)",
        has: [{ type: "host", value: ".*\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // RFC 8288 Link header for AI agent discovery (llms.txt + MCP Server Card + RFC 9727 API Catalog)
        source: "/:path(|zh|en)",
        headers: [
          {
            key: "Link",
            value:
              '</llms.txt>; rel="describedby"; type="text/plain", </.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json", </.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
          },
        ],
      },
      {
        source: "/.well-known/mcp/server-card.json",
        headers: [
          { key: "Content-Type", value: "application/json; charset=utf-8" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
      {
        source: "/openapi.json",
        headers: [
          { key: "Content-Type", value: "application/openapi+json; charset=utf-8" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
};

export default nextConfig;
