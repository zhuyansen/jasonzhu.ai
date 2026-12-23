/**
 * Live Founder & CEO GEO Entity Health Auditor（查的是人；品牌名不支持：Wikidata 只认 human）
 * - Free Tier: Zero-JS HTML/Schema + sameAs + Wikidata/Wikipedia + AI Crawler Probes + DeepSeek Parametric Recall (deepseek-chat)
 * - Pro Tier ($1 USD): Live Google SERP Top-10 & Knowledge Panel (DataForSEO) + OpenAI models (API) Live Web Search Recall
 *   vs No-Web Parametric Memory Delta (OpenAI) + Google KG API Top-5 Lookup.
 */

import { normalizeAndValidateDomain } from "@/lib/ai-readiness-scanner";
import { crawlerFindings, scoreCrawlerAccess, toBotProbe, type BotProbe } from "@/lib/bot-probe";
import { companyTerms, matchEntry, unconfirmedFinding, type UnconfirmedEntry } from "@/lib/namesake";

export interface EntityAuditInput {
  entityName: string;
  companyName?: string;
  domain?: string;
  altName?: string;
  role?: string;
}

export interface EntityDimensionScore {
  key: "entity_home" | "same_as_graph" | "knowledge_graph" | "ai_crawler_access" | "disambiguation";
  label: { zh: string; en: string };
  score: number;
  max: number;
  status: "passed" | "partial" | "failed";
  findings: { zh: string; en: string }[];
}

export interface DeepSeekRecallResult {
  enabled: boolean;
  model: string;
  ceoToCompanyOk: boolean;
  companyToCeoOk: boolean;
  entitySnippet: string;
  companySnippet: string;
}

export interface EntityAuditReport {
  entityName: string;
  altName: string;
  companyName: string;
  role: string;
  domain: string | null;
  auditedAt: string;
  totalScore: number;
  grade: "A" | "B" | "C" | "D" | "F";
  collisionRisk: "low" | "medium" | "high";
  kgApiConfigured: boolean;
  deepseekRecall: DeepSeekRecallResult;
  dimensions: EntityDimensionScore[];
  knowledgeGraph: {
    googleKgFound: boolean;
    googleKgMid: string;
    googleKgDescription: string;
    googleKgScore: number;
    googleKgBareRank: number | null;
    wikidataQid: string;
    wikidataDescription: string;
    wikidataSitelinks: number;
    enwikiUrl: string;
    zhwikiUrl: string;
    authorityIds: string[];
    linkedToOrg: boolean;
    collisionCandidates: { label: string; description: string; id: string }[];
  };
  siteSignals: {
    auditedDomain: string | null;
    homeStatus: number;
    homeReadable: boolean;
    hasCanonical: boolean;
    entityInSsrHtml: boolean;
    pagesChecked: string[];
    jsonLdCount: number;
    hasOrgSchema: boolean;
    hasPersonSchema: boolean;
    hasAtId: boolean;
    idCollision: boolean;
    sameAsExternal: string[];
    sameAsSelfDomain: string[];
    llmsTxt: boolean;
    robotsFound: boolean;
    robotsSearchBotsAllowed: number;
    botProbes: BotProbe[];
  };
  actionPlan: {
    priority: "P0" | "P1" | "P2";
    title: { zh: string; en: string };
    detail: { zh: string; en: string };
  }[];
  jsonLdPatch: string;
  agentFixPrompt: { zh: string; en: string };
}

export interface SerpOrganicItem {
  rank: number;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  matchesEntity: boolean;
}

export interface ProEntityAuditExtras {
  generatedAt: string;
  serp: {
    enabled: boolean;
    bareQuery: string;
    contextQuery: string;
    hasKnowledgePanel: boolean;
    knowledgePanelTitle: string;
    knowledgePanelSubtitle: string;
    page1OwnershipCount: number;
    page1TotalCount: number;
    bareTopResults: SerpOrganicItem[];
    contextTopResults: SerpOrganicItem[];
    error?: string;
  };
  chatgpt: {
    enabled: boolean;
    parametricModel: string;
    parametricAnswer: string;
    parametricMatched: boolean;
    webSearchModel: string;
    webSearchAnswer: string;
    webSearchMatched: boolean;
    webCitations: { title: string; url: string }[];
    recallGapDiagnosis: { zh: string; en: string };
    error?: string;
  };
  googleKgCandidates: {
    rank: number;
    name: string;
    mid: string;
    description: string;
    score: number;
    types: string[];
    wikiUrl: string;
  }[];
}

export interface CombinedProReport {
  sessionId: string;
  base: EntityAuditReport;
  pro: ProEntityAuditExtras;
}

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const BOT_UAS: { name: string; ua: string }[] = [
  {
    name: "OAI-SearchBot",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  },
  {
    name: "PerplexityBot",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot",
  },
  {
    name: "Claude-SearchBot",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; Claude-SearchBot/1.0; +https://www.anthropic.com",
  },
];

interface FetchRes {
  ok: boolean;
  status: number;
  text: string;
  headers: Record<string, string>;
}

async function safeFetch(url: string, ua = BROWSER_UA, timeoutMs = 5500, maxChars = 250000): Promise<FetchRes> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": ua,
        Accept: "text/html,application/xhtml+xml,application/json,text/plain;q=0.9,*/*;q=0.7",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    const raw = await res.text();
    return { ok: res.ok, status: res.status, text: raw.slice(0, maxChars), headers };
  } catch {
    return { ok: false, status: 0, text: "", headers: {} };
  } finally {
    clearTimeout(timer);
  }
}

/** 超时或连不上时再试一次，时间放宽一半；有回应（包括 403）就不重试 */
async function fetchWithRetry(url: string, ua: string, timeoutMs: number, maxChars?: number): Promise<FetchRes> {
  const first = await safeFetch(url, ua, timeoutMs, maxChars);
  return first.status === 0 ? safeFetch(url, ua, Math.round(timeoutMs * 1.5), maxChars) : first;
}

function isChallenge(res: FetchRes): boolean {
  if (!res || res.status === 0) return true;
  if ([401, 403, 429, 503].includes(res.status)) return true;
  if (res.headers["cf-mitigated"]) return true;
  const head = res.text.slice(0, 4000).toLowerCase();
  return [
    "just a moment...",
    "attention required! | cloudflare",
    "cf-browser-verification",
    "enable javascript and cookies to continue",
    "verify you are human",
  ].some((m) => head.includes(m));
}

function extractJsonLdNodes(html: string): Record<string, unknown>[] {
  const nodes: Record<string, unknown>[] = [];
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const collect = (obj: unknown) => {
    if (!obj) return;
    if (Array.isArray(obj)) {
      for (const item of obj) collect(item);
      return;
    }
    if (typeof obj === "object") {
      const rec = obj as Record<string, unknown>;
      if (Array.isArray(rec["@graph"])) {
        for (const item of rec["@graph"]) collect(item);
      } else {
        nodes.push(rec);
      }
    }
  };

  while ((match = regex.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      collect(JSON.parse(raw));
    } catch {
      // ignore invalid JSON-LD
    }
  }
  return nodes;
}

function parseRobotsRules(robotsTxt: string): Record<string, "allowed" | "disallowed"> {
  const bots = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot"];
  if (!robotsTxt || robotsTxt.length < 5) {
    return Object.fromEntries(bots.map((b) => [b, "allowed"]));
  }
  const lines = robotsTxt.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim());
  const groups: { agents: string[]; rules: { action: string; path: string }[] }[] = [];
  let curAgents: string[] = [];
  let curRules: { action: string; path: string }[] = [];

  for (const line of lines) {
    if (!line) {
      if (curAgents.length) {
        groups.push({ agents: curAgents, rules: curRules });
        curAgents = [];
        curRules = [];
      }
      continue;
    }
    const uaMatch = /^user-agent\s*:\s*(.+)$/i.exec(line);
    if (uaMatch) {
      if (curRules.length) {
        groups.push({ agents: curAgents, rules: curRules });
        curAgents = [];
        curRules = [];
      }
      curAgents.push(uaMatch[1].trim().toLowerCase());
    } else {
      const ruleMatch = /^(disallow|allow)\s*:\s*(.*)$/i.exec(line);
      if (ruleMatch && curAgents.length) {
        curRules.push({ action: ruleMatch[1].toLowerCase(), path: ruleMatch[2].trim() });
      }
    }
  }
  if (curAgents.length) groups.push({ agents: curAgents, rules: curRules });

  const out: Record<string, "allowed" | "disallowed"> = {};
  for (const b of bots) {
    const bl = b.toLowerCase();
    let rules = groups.filter((g) => g.agents.includes(bl)).flatMap((g) => g.rules);
    if (!rules.length) {
      rules = groups.filter((g) => g.agents.includes("*")).flatMap((g) => g.rules);
    }
    let blocked = false;
    let allowedRoot = false;
    for (const r of rules) {
      if (r.action === "disallow" && r.path === "/") blocked = true;
      if (r.action === "allow" && r.path === "/") allowedRoot = true;
    }
    out[b] = blocked && !allowedRoot ? "disallowed" : "allowed";
  }
  return out;
}

async function queryWikidata(entityName: string, altName: string, companyKeywords: string[]) {
  const terms = [entityName, ...(altName ? [altName] : [])];
  const companies = companyTerms(...companyKeywords);

  let qid = "";
  let wdDesc = "";
  const collisionCandidates: { label: string; description: string; id: string }[] = [];
  let unconfirmed: UnconfirmedEntry | null = null;

  for (const term of terms.slice(0, 2)) {
    const langCode = /[\u4e00-\u9fff]/.test(term) ? "zh" : "en";
    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      term
    )}&language=${langCode}&format=json&limit=8`;
    const res = await safeFetch(url, "JasonZhuGEOAuditBot/1.0 (https://jasonzhu.ai)", 5500);
    if (!res.ok) continue;
    try {
      const parsed = JSON.parse(res.text);
      const hits: { id?: string; label?: string; description?: string }[] = parsed?.search || [];
      for (const h of hits) {
        const matchesContext = matchEntry(h.description || "", "", companies) !== "unconfirmed";
        if (!qid && matchesContext && h.id) {
          qid = h.id;
          wdDesc = h.description || "";
          continue;
        }
        if (!matchesContext && !unconfirmed && h.description && terms.some((x) => x.toLowerCase() === (h.label || "").toLowerCase())) {
          unconfirmed = { source: "Wikidata", name: h.label || "", description: h.description };
        }
        if (h.id && h.label && collisionCandidates.length < 5) {
          collisionCandidates.push({
            id: h.id,
            label: h.label,
            description: h.description || "No description",
          });
        }
      }
    } catch {
      // ignore
    }
    if (qid) break;
  }

  let sitelinks = 0;
  let enwikiUrl = "";
  let zhwikiUrl = "";
  const authorityIds: string[] = [];
  let linkedToOrg = false;

  if (qid) {
    const eRes = await safeFetch(
      `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`,
      "JasonZhuGEOAuditBot/1.0 (https://jasonzhu.ai)",
      6000,
      400000
    );
    if (eRes.ok) {
      try {
        const ent = JSON.parse(eRes.text)?.entities?.[qid];
        const claims = ent?.claims || {};
        const p31 = claims.P31 || [];
        const isHuman =
          p31.length === 0 ||
          p31.some(
            (c: { mainsnak?: { datavalue?: { value?: { id?: string } } } }) =>
              c?.mainsnak?.datavalue?.value?.id === "Q5"
          );
        if (!isHuman) {
          qid = "";
          wdDesc = "";
        } else {
          const sl = ent?.sitelinks || {};
          sitelinks = Object.keys(sl).length;
          if (sl.enwiki?.title) {
            enwikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
              String(sl.enwiki.title).replace(/ /g, "_")
            )}`;
          }
          if (sl.zhwiki?.title) {
            zhwikiUrl = `https://zh.wikipedia.org/wiki/${encodeURIComponent(
              String(sl.zhwiki.title).replace(/ /g, "_")
            )}`;
          }
          const propMap: Record<string, string> = {
            P2002: "X/Twitter",
            P6634: "LinkedIn",
            P856: "Official Website",
            P2037: "GitHub",
            P496: "ORCID",
            P1960: "Google Scholar",
            P2088: "Crunchbase",
            P2397: "YouTube",
            P2671: "Google KG ID",
          };
          for (const [code, label] of Object.entries(propMap)) {
            if (Array.isArray(claims[code]) && claims[code].length > 0) {
              authorityIds.push(label);
            }
          }
          if (["P108", "P39", "P488", "P1830", "P127"].some((p) => Array.isArray(claims[p]) && claims[p].length > 0)) {
            linkedToOrg = true;
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return {
    qid,
    wdDesc,
    sitelinks,
    enwikiUrl,
    zhwikiUrl,
    authorityIds,
    linkedToOrg,
    collisionCandidates,
    unconfirmed,
  };
}

async function queryGoogleKg(entityName: string, altName: string, companyKeywords: string[]) {
  const apiKey = (process.env.GOOGLE_KG_API_KEY || "").trim();
  if (!apiKey) {
    return {
      configured: false,
      found: false,
      mid: "",
      description: "",
      score: 0,
      bareRank: null as number | null,
      candidates: [] as ProEntityAuditExtras["googleKgCandidates"],
      unconfirmed: null as UnconfirmedEntry | null,
    };
  }

  const runQuery = async (q: string) => {
    const url = `https://kgsearch.googleapis.com/v1/entities:search?query=${encodeURIComponent(
      q
    )}&key=${encodeURIComponent(apiKey)}&limit=5`;
    const res = await safeFetch(url, "JasonZhuGEOAuditBot/1.0", 5000);
    if (!res.ok) return [];
    try {
      return JSON.parse(res.text)?.itemListElement || [];
    } catch {
      return [];
    }
  };

  const names = [entityName, ...(altName ? [altName] : [])].map((n) => n.toLowerCase());
  const companies = companyTerms(...companyKeywords);
  /** Google 给这个名字排在最前、但确认不了是本人的词条 */
  let unconfirmed: UnconfirmedEntry | null = null;

  const parseCandidates = (items: { result?: Record<string, unknown>; resultScore?: number }[]) =>
    items.map((el, i) => {
      const r = el?.result || {};
      const types = (Array.isArray(r["@type"]) ? r["@type"] : [r["@type"]]).filter(Boolean).map(String);
      return {
        rank: i + 1,
        name: String(r.name || ""),
        mid: String(r["@id"] || "").replace(/^kg:/, ""),
        description: String(r.description || ""),
        score: Math.round(Number(el?.resultScore || 0) * 10) / 10,
        types,
        wikiUrl: String((r.detailedDescription as Record<string, unknown> | undefined)?.url || ""),
      };
    });

  const matchList = (items: { result?: Record<string, unknown>; resultScore?: number }[]) => {
    for (let i = 0; i < items.length; i++) {
      const r = items[i]?.result || {};
      const types = (Array.isArray(r["@type"]) ? r["@type"] : [r["@type"]]).map((t) =>
        String(t || "").toLowerCase()
      );
      if (!types.includes("person") && !types.includes("organization")) continue;
      const name = String(r.name || "").toLowerCase();
      const description = String(r.description || "");
      const detail = String((r.detailedDescription as Record<string, unknown> | undefined)?.articleBody || "");
      const nameOk = names.some((n) => name.includes(n) || n.includes(name));
      const ctxOk = matchEntry(description, detail, companies) !== "unconfirmed";
      if (nameOk && !ctxOk && !unconfirmed && description && types.includes("person") && names.includes(name)) {
        unconfirmed = { source: "Google Knowledge Graph", name: String(r.name || ""), description };
      }
      if (nameOk && ctxOk) {
        return {
          found: true,
          rank: i + 1,
          mid: String(r["@id"] || "").replace(/^kg:/, ""),
          description,
          score: Math.round(Number(items[i]?.resultScore || 0) * 10) / 10,
        };
      }
    }
    return null;
  };

  const bareItems = await runQuery(entityName);
  const candidates = parseCandidates(bareItems);
  const bareHit = matchList(bareItems);
  if (bareHit) {
    return {
      configured: true,
      found: true,
      mid: bareHit.mid,
      description: bareHit.description,
      score: bareHit.score,
      bareRank: bareHit.rank,
      candidates,
      unconfirmed,
    };
  }

  if (companyKeywords[0]) {
    const ctxItems = await runQuery(`${entityName} ${companyKeywords[0]}`);
    const ctxHit = matchList(ctxItems);
    if (ctxHit) {
      return {
        configured: true,
        found: true,
        mid: ctxHit.mid,
        description: ctxHit.description,
        score: ctxHit.score,
        bareRank: null,
        candidates,
        unconfirmed,
      };
    }
  }

  return {
    configured: true,
    found: false,
    mid: "",
    description: "",
    score: 0,
    bareRank: null as number | null,
    candidates,
    unconfirmed,
  };
}

/**
 * FREE Tier LLM Recall Probe using DeepSeek (`deepseek-chat` via DEEPSEEK_API_KEY)
 */
async function probeDeepSeekRecall(
  entityName: string,
  altName: string,
  companyName: string,
  domain: string | null
): Promise<DeepSeekRecallResult> {
  const apiKey = (process.env.DEEPSEEK_API_KEY || "").trim();
  if (!apiKey) {
    return {
      enabled: false,
      model: "deepseek-chat",
      ceoToCompanyOk: false,
      companyToCeoOk: false,
      entitySnippet: "",
      companySnippet: "",
    };
  }

  const ask = async (prompt: string): Promise<string> => {
    try {
      const res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          temperature: 0,
          max_tokens: 120,
          messages: [
            {
              role: "system",
              content:
                "Answer factually and concisely in 1-2 sentences using only your training memory. If unsure or ambiguous, explicitly say you are unsure.",
            },
            { role: "user", content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) return "";
      const data = await res.json();
      return String(data?.choices?.[0]?.message?.content || "").trim();
    } catch {
      return "";
    }
  };

  const q1 = `Who is ${entityName}${altName ? ` (${altName})` : ""}? Name the main company, product, or domain they are known for.`;
  const targetOrg = companyName || domain || "";
  const q2 = targetOrg ? `Who is the founder or CEO of ${targetOrg}?` : "";

  const [a1, a2] = await Promise.all([ask(q1), q2 ? ask(q2) : Promise.resolve("")]);

  const unsureMarkers = [
    "i'm not sure", "i am not sure", "unsure", "not widely known",
    "don't have information", "do not have information", "cannot confirm", "不确定", "没有足够信息",
  ];
  const a1Low = a1.toLowerCase();
  const a2Low = a2.toLowerCase();

  const orgTokens = [companyName, domain ? domain.split(".")[0] : ""]
    .flatMap((s) => s.toLowerCase().split(/[\s./()-]+/))
    .filter((t) => t.length >= 3 && !["com", "org", "net", "inc", "ltd", "the", "and"].includes(t));

  const ceoToCompanyOk =
    Boolean(a1) &&
    !unsureMarkers.some((m) => a1Low.includes(m)) &&
    (orgTokens.length > 0 ? orgTokens.some((t) => a1Low.includes(t)) : a1.length > 30);

  const nameTokens = [entityName, altName]
    .flatMap((s) => s.toLowerCase().split(/\s+/))
    .filter((t) => t.length >= 3);
  const companyToCeoOk =
    Boolean(a2) &&
    !unsureMarkers.some((m) => a2Low.includes(m)) &&
    (a2Low.includes(entityName.toLowerCase()) ||
      (altName ? a2Low.includes(altName.toLowerCase()) : false) ||
      (nameTokens.length > 0 && nameTokens.every((t) => a2Low.includes(t))));

  return {
    enabled: true,
    model: "deepseek-chat",
    ceoToCompanyOk,
    companyToCeoOk,
    entitySnippet: a1.slice(0, 260),
    companySnippet: a2.slice(0, 260),
  };
}

function buildJsonLdPatch(params: {
  entityName: string;
  altName: string;
  companyName: string;
  role: string;
  domain: string | null;
  sameAsUrls: string[];
  enwikiUrl: string;
  wikidataQid: string;
}): string {
  const cleanDomain = params.domain || "yourdomain.com";
  const baseUrl = `https://${cleanDomain}`;
  const sameAs = Array.from(
    new Set([
      ...params.sameAsUrls.slice(0, 6),
      ...(params.wikidataQid ? [`https://www.wikidata.org/wiki/${params.wikidataQid}`] : []),
      ...(params.enwikiUrl ? [params.enwikiUrl] : []),
    ])
  );
  if (sameAs.length === 0) {
    sameAs.push(
      "https://www.linkedin.com/in/YOUR_HANDLE",
      "https://x.com/YOUR_HANDLE",
      "https://github.com/YOUR_HANDLE"
    );
  }

  const personNode: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${baseUrl}/#person`,
    name: params.entityName,
    ...(params.altName ? { alternateName: params.altName } : {}),
    jobTitle: params.role || "Founder & CEO",
    url: `${baseUrl}/about`,
    worksFor: { "@id": `${baseUrl}/#organization` },
    sameAs,
  };

  const orgNode: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${baseUrl}/#organization`,
    name: params.companyName || cleanDomain,
    url: baseUrl,
    founder: { "@id": `${baseUrl}/#person` },
  };

  const profilePageNode: Record<string, unknown> = {
    "@type": "ProfilePage",
    "@id": `${baseUrl}/about#profilepage`,
    url: `${baseUrl}/about`,
    mainEntity: { "@id": `${baseUrl}/#person` },
  };

  return JSON.stringify(
    {
      "@context": "https://schema.org",
      "@graph": [profilePageNode, personNode, orgNode],
    },
    null,
    2
  );
}

export async function runLiveEntityAudit(input: EntityAuditInput): Promise<EntityAuditReport> {
  const entityName = input.entityName.trim();
  const altName = (input.altName || "").trim();
  const companyName = (input.companyName || "").trim();
  const role = (input.role || "Founder & CEO").trim();

  let domain: string | null = null;
  if (input.domain && input.domain.trim()) {
    domain = normalizeAndValidateDomain(input.domain.trim());
  }

  const companyKeywords = [
    ...(companyName ? [companyName] : []),
    ...(domain ? [domain.split(".")[0]] : []),
  ];

  const [wd, kg, deepseekRecall, site] = await Promise.all([
    queryWikidata(entityName, altName, companyKeywords),
    queryGoogleKg(entityName, altName, companyKeywords),
    probeDeepSeekRecall(entityName, altName, companyName, domain),
    (async () => {
      if (!domain) {
        return {
          auditedDomain: null,
          homeStatus: 0,
          homeReadable: false,
          hasCanonical: false,
          entityInSsrHtml: false,
          pagesChecked: [] as string[],
          jsonLdCount: 0,
          hasOrgSchema: false,
          hasPersonSchema: false,
          hasAtId: false,
          idCollision: false,
          sameAsExternal: [] as string[],
          sameAsSelfDomain: [] as string[],
          llmsTxt: false,
          robotsFound: false,
          robotsSearchBotsAllowed: 0,
          botProbes: [] as BotProbe[],
        };
      }

      const base = `https://${domain}`;
      const [home, about, company, robots, llms, ...botResults] = await Promise.all([
        fetchWithRetry(base, BROWSER_UA, 6000),
        safeFetch(`${base}/about`, BROWSER_UA, 5000),
        safeFetch(`${base}/company`, BROWSER_UA, 5000),
        safeFetch(`${base}/robots.txt`, BROWSER_UA, 5000, 80000),
        safeFetch(`${base}/llms.txt`, BROWSER_UA, 5000, 60000),
        ...BOT_UAS.map((b) => fetchWithRetry(base, b.ua, 5500, 40000)),
      ]);

      const pages: { path: string; html: string }[] = [];
      if (home.ok && !isChallenge(home) && home.text.length > 500) pages.push({ path: "/", html: home.text });
      if (about.ok && !isChallenge(about) && about.text.length > 500) pages.push({ path: "/about", html: about.text });
      if (company.ok && !isChallenge(company) && company.text.length > 500) pages.push({ path: "/company", html: company.text });

      const nameTargets = [entityName, ...(altName ? [altName] : [])].map((n) => n.toLowerCase()).filter((n) => n.length >= 2);
      let entityInSsrHtml = false;
      const allNodes: Record<string, unknown>[] = [];
      for (const p of pages) {
        allNodes.push(...extractJsonLdNodes(p.html));
        const low = p.html.toLowerCase();
        if (nameTargets.some((t) => low.includes(t))) entityInSsrHtml = true;
      }

      const hasCanonical = /<link[^>]+rel=["']canonical["']/i.test(home.text || "");
      let hasOrgSchema = false;
      let hasPersonSchema = false;
      let hasAtId = false;
      let idCollision = false;
      const typeById = new Map<string, string>();
      const rawSameAs: string[] = [];

      for (const node of allNodes) {
        const rawType = node["@type"];
        const types = (Array.isArray(rawType) ? rawType : [rawType]).map((t) => String(t || "").toLowerCase());
        const nid = typeof node["@id"] === "string" ? node["@id"] : "";
        if (nid) {
          hasAtId = true;
          const sig = types.slice().sort().join(",");
          if (typeById.has(nid) && typeById.get(nid) !== sig) idCollision = true;
          typeById.set(nid, sig);
        }
        if (types.some((t) => ["organization", "corporation", "softwareapplication", "webapplication", "website"].includes(t))) {
          hasOrgSchema = true;
          for (const key of ["founder", "founders", "ceo", "employee", "author"]) {
            if (node[key]) {
              const s = JSON.stringify(node[key]).toLowerCase();
              if (nameTargets.some((t) => s.includes(t))) hasPersonSchema = true;
            }
          }
        }
        if (types.includes("person")) {
          const s = JSON.stringify(node).toLowerCase();
          if (nameTargets.some((t) => s.includes(t))) hasPersonSchema = true;
        }
        const sa = node.sameAs;
        if (typeof sa === "string") rawSameAs.push(sa);
        else if (Array.isArray(sa)) {
          for (const u of sa) if (typeof u === "string") rawSameAs.push(u);
        }
      }

      const cleanSameAs = Array.from(new Set(rawSameAs.map((u) => u.trim()).filter((u) => u.startsWith("http"))));
      const bareDom = domain.toLowerCase().replace(/^www\./, "");
      const sameAsSelfDomain = cleanSameAs.filter((u) => {
        try {
          return new URL(u).hostname.toLowerCase().includes(bareDom);
        } catch {
          return false;
        }
      });
      const sameAsExternal = cleanSameAs.filter((u) => !sameAsSelfDomain.includes(u));

      const robotsFound =
        robots.ok && robots.status === 200 && robots.text.length > 5 && !robots.text.slice(0, 300).toLowerCase().includes("<html");
      const robotsRules = parseRobotsRules(robotsFound ? robots.text : "");
      const robotsSearchBotsAllowed = Object.values(robotsRules).filter((v) => v === "allowed").length;

      const llmsTxt =
        llms.ok &&
        llms.status === 200 &&
        llms.text.trim().length > 30 &&
        !llms.text.slice(0, 300).toLowerCase().includes("<html") &&
        !llms.text.slice(0, 300).toLowerCase().includes("<!doctype");

      const botProbes = BOT_UAS.map((b, idx) => {
        const br = botResults[idx];
        return toBotProbe(b.name, {
          status: br.status,
          challenge: isChallenge(br),
          cfMitigated: Boolean(br.headers["cf-mitigated"]),
        });
      });

      return {
        auditedDomain: domain,
        homeStatus: home.status,
        homeReadable: home.ok && !isChallenge(home) && home.text.length > 500,
        hasCanonical,
        entityInSsrHtml,
        pagesChecked: pages.map((p) => p.path),
        jsonLdCount: allNodes.length,
        hasOrgSchema,
        hasPersonSchema,
        hasAtId,
        idCollision,
        sameAsExternal: sameAsExternal.slice(0, 12),
        sameAsSelfDomain: sameAsSelfDomain.slice(0, 5),
        llmsTxt,
        robotsFound,
        robotsSearchBotsAllowed,
        botProbes,
      };
    })(),
  ]);

  // ── 5-Dimension Scoring (0–20 each) ────────────────────────────────────────
  // D1: Entity Home & Schema
  let d1 = 0;
  const d1Findings: { zh: string; en: string }[] = [];
  // 首页重试后仍连不上、一页都没抓到：没测出来，不能说「没有 JSON-LD」
  const siteUnreachable = Boolean(domain) && site.homeStatus === 0 && site.pagesChecked.length === 0;
  if (siteUnreachable) {
    d1Findings.push({
      zh: "首页重试后仍超时或连不上，页面内容和 JSON-LD 没测出来，这一项暂无得分；请检查域名，或过一会儿再测",
      en: "The homepage did not respond after a retry, so page content and JSON-LD could not be checked and this part has no points. Check the domain or try again later",
    });
  } else if (!domain) {
    d1Findings.push({
      zh: "未提供 Entity Home 域名，跳过零 JS HTML 与 JSON-LD 检测（建议填入官网或个人站域名）。",
      en: "No Entity Home domain provided — skipped zero-JS HTML & JSON-LD checks.",
    });
  } else {
    if (site.homeReadable) {
      d1 += 4;
      d1Findings.push({
        zh: `首页 HTTP ${site.homeStatus} 零 JS 可读（已抓取 ${site.pagesChecked.join(", ")}）`,
        en: `Homepage HTTP ${site.homeStatus} readable without JS (checked ${site.pagesChecked.join(", ")})`,
      });
    } else {
      d1Findings.push({
        zh: `首页 HTTP ${site.homeStatus || "超时"} 无法零 JS 正常读取或触发 WAF 质询`,
        en: `Homepage HTTP ${site.homeStatus || "timeout"} unreadable without JS or WAF-challenged`,
      });
    }
    if (site.entityInSsrHtml) {
      d1 += 4;
      d1Findings.push({
        zh: `原始 SSR HTML 中检测到「${entityName}」实体名称`,
        en: `Entity name "${entityName}" found in raw zero-JS HTML`,
      });
    } else {
      d1Findings.push({
        zh: `首页与 /about 原始 HTML 未出现「${entityName}」（纯 CSR 或缺少实体主页）`,
        en: `"${entityName}" missing from raw HTML on / and /about (CSR-only or missing Entity Home)`,
      });
    }
    if (site.hasOrgSchema) d1 += 4;
    if (site.hasPersonSchema) {
      d1 += 5;
      d1Findings.push({
        zh: "检测到关联该人物的 Schema.org Person / founder JSON-LD",
        en: "Schema.org Person / founder JSON-LD detected for this entity",
      });
    } else {
      d1Findings.push({
        zh: `未检测到关联「${entityName}」的 Person / founder JSON-LD（共解析 ${site.jsonLdCount} 个节点）`,
        en: `No Person / founder JSON-LD linked to "${entityName}" (${site.jsonLdCount} total JSON-LD nodes)`,
      });
    }
    if (site.hasAtId && !site.idCollision) d1 += 2;
    if (site.hasCanonical) d1 += 1;
  }
  d1 = Math.min(20, d1);

  // D2: sameAs & Authority Graph
  let d2 = 0;
  const d2Findings: { zh: string; en: string }[] = [];
  if (site.sameAsExternal.length >= 4) d2 += 6;
  else if (site.sameAsExternal.length >= 2) d2 += 4;
  else if (site.sameAsExternal.length >= 1) d2 += 2;

  if (site.sameAsSelfDomain.length > 0) {
    d2 = Math.max(0, d2 - 2);
    d2Findings.push({
      zh: `发现 ${site.sameAsSelfDomain.length} 条自域名污染 sameAs（需立即移除，只保留第三方权威档案）`,
      en: `Found ${site.sameAsSelfDomain.length} self-domain URL(s) polluting sameAs (remove immediately)`,
    });
  } else if (domain) {
    d2Findings.push({
      zh: `站内 JSON-LD 包含 ${site.sameAsExternal.length} 条干净的外部 sameAs 链接`,
      en: `Site JSON-LD declares ${site.sameAsExternal.length} clean external sameAs URL(s)`,
    });
  }

  if (wd.authorityIds.length >= 4) d2 += 12;
  else if (wd.authorityIds.length === 3) d2 += 10;
  else if (wd.authorityIds.length === 2) d2 += 7;
  else if (wd.authorityIds.length === 1) d2 += 4;
  if (wd.linkedToOrg) d2 += 2;

  d2Findings.push({
    zh: wd.authorityIds.length
      ? `Wikidata 关联 ${wd.authorityIds.length} 项权威标识：${wd.authorityIds.join("、")}`
      : "Wikidata 未关联任何外部权威档案标识（X / LinkedIn / GitHub / ORCID / Crunchbase）",
    en: wd.authorityIds.length
      ? `Wikidata links ${wd.authorityIds.length} authority ID(s): ${wd.authorityIds.join(", ")}`
      : "No external authority identifiers found in Wikidata (X / LinkedIn / GitHub / ORCID / Crunchbase)",
  });
  d2 = Math.min(20, Math.max(0, d2));

  // D3: Knowledge Graph & Corroboration
  let d3 = 0;
  const d3Findings: { zh: string; en: string }[] = [];
  if (kg.configured) {
    if (kg.found) {
      d3 += 6 + (kg.score >= 100 ? 2 : 0);
      d3Findings.push({
        zh: `已收录 Google Knowledge Graph（MID: ${kg.mid}，得分 ${kg.score}，描述：${kg.description || "—"}）`,
        en: `Found in Google Knowledge Graph (MID: ${kg.mid}, score ${kg.score}, "${kg.description || "—"}")`,
      });
    } else {
      d3Findings.push({
        zh: kg.unconfirmed ? "Google Knowledge Graph 没有能确认是本人的词条（见第 5 项）" : "Google Knowledge Graph 未查到该人物的独立 MID 实体节点",
        en: kg.unconfirmed ? "No Google Knowledge Graph entry we can confirm as this person (see part 5)" : "No dedicated Google Knowledge Graph MID found for this person",
      });
    }
    if (wd.qid) d3 += 4 + (wd.sitelinks >= 5 ? 2 : 0);
    if (wd.enwikiUrl && wd.zhwikiUrl) d3 += 6;
    else if (wd.enwikiUrl) d3 += 4;
    else if (wd.zhwikiUrl) d3 += 2;
  } else {
    if (wd.qid) d3 += 8 + (wd.sitelinks >= 5 ? 4 : 0);
    if (wd.enwikiUrl && wd.zhwikiUrl) d3 += 8;
    else if (wd.enwikiUrl) d3 += 6;
    else if (wd.zhwikiUrl) d3 += 4;
  }
  d3Findings.push({
    zh: wd.qid
      ? `Wikidata ${wd.qid}（${wd.sitelinks} 个跨语种链接；EN Wiki ${wd.enwikiUrl ? "有" : "无"} / ZH Wiki ${wd.zhwikiUrl ? "有" : "无"}）`
      : "Wikidata 无独立人类实体（Q-ID 缺失），亦无独立中英文维基词条",
    en: wd.qid
      ? `Wikidata ${wd.qid} (${wd.sitelinks} sitelinks; EN Wiki ${wd.enwikiUrl ? "Yes" : "No"} / ZH Wiki ${wd.zhwikiUrl ? "Yes" : "No"})`
      : "No human Wikidata Q-ID or dedicated Wikipedia biography detected",
  });
  d3 = Math.min(20, d3);

  // D4: AI Crawler Access
  let d4 = 0;
  const d4Findings: { zh: string; en: string }[] = [];
  if (!domain) {
    d4Findings.push({
      zh: "未提供域名，跳过 robots.txt、/llms.txt 与 AI 搜索爬虫放行实测",
      en: "No domain provided — skipped robots.txt, /llms.txt, and live AI bot probes",
    });
  } else {
    d4 = scoreCrawlerAccess({ robotsAllowed: site.robotsSearchBotsAllowed, llmsTxt: site.llmsTxt, probes: site.botProbes });
    d4Findings.push(...crawlerFindings(site.botProbes, site.robotsSearchBotsAllowed));
    d4Findings.push({
      zh: site.llmsTxt ? "已上线标准 /llms.txt 入口" : "未检测到 /llms.txt",
      en: site.llmsTxt ? "Valid /llms.txt detected" : "No /llms.txt detected",
    });
  }
  d4 = Math.min(20, d4);

  // D5: AI Recall (DeepSeek Free Probe) & Disambiguation Safety
  let d5 = 0;
  let collisionRisk: "low" | "medium" | "high" = "high";
  const d5Findings: { zh: string; en: string }[] = [];

  if (deepseekRecall.enabled) {
    if (deepseekRecall.ceoToCompanyOk) d5 += 8;
    if (deepseekRecall.companyToCeoOk) d5 += 6;
    d5Findings.push({
      zh: !deepseekRecall.entitySnippet
        ? "DeepSeek 这次没有返回（超时或接口出错），这一项没测出来，不代表它不认识你；请再测一次"
        : deepseekRecall.ceoToCompanyOk
        ? `DeepSeek 无联网盲测命中实体：「${deepseekRecall.entitySnippet.slice(0, 120)}…」`
        : `DeepSeek 无联网盲测未准确命中实体（可能缺失参数记忆或发生同名幻觉）：「${deepseekRecall.entitySnippet.slice(0, 120)}」`,
      en: !deepseekRecall.entitySnippet
        ? "DeepSeek did not answer this time (timeout or API error), so this check has no result. It does not mean the model doesn't know you; please run it again"
        : deepseekRecall.ceoToCompanyOk
        ? `DeepSeek blind parametric probe matched: "${deepseekRecall.entitySnippet.slice(0, 120)}…"`
        : `DeepSeek blind parametric probe missed/hallucinated: "${deepseekRecall.entitySnippet.slice(0, 120)}"`,
    });
  }

  if (kg.configured && kg.found && kg.bareRank === 1) {
    d5 += 6;
    collisionRisk = "low";
  } else if (wd.qid && wd.sitelinks >= 10) {
    d5 += 6;
    collisionRisk = "low";
  } else if (wd.qid || deepseekRecall.ceoToCompanyOk) {
    d5 += 3;
    collisionRisk = wd.collisionCandidates.length >= 2 ? "medium" : "low";
  } else {
    collisionRisk = "high";
  }

  // 有确认不了的同名词条：不能说「命名辨识度较好」。已经确认到本人的那一边不再提
  const unconfirmed = [kg.found ? null : kg.unconfirmed, wd.qid ? null : wd.unconfirmed].filter((x): x is UnconfirmedEntry => Boolean(x));
  if (unconfirmed.length > 0 && collisionRisk === "low") collisionRisk = "medium";
  for (const u of unconfirmed) d5Findings.push(unconfirmedFinding(u, companyName || domain || ""));
  if (wd.collisionCandidates.length >= 2) {
    d5Findings.push({
      zh: `Wikidata 检测到 ${wd.collisionCandidates.length} 个同名实体冲突候选（如 ${wd.collisionCandidates[0].label}：${wd.collisionCandidates[0].description}）`,
      en: `Detected ${wd.collisionCandidates.length} Wikidata namesake collision(s) (e.g. ${wd.collisionCandidates[0].label}: ${wd.collisionCandidates[0].description})`,
    });
  } else if (unconfirmed.length === 0) {
    d5Findings.push({
      zh: "Wikidata 同名冲突较低，实体命名辨识度较好",
      en: "Low Wikidata namesake collision count — distinctive entity name",
    });
  }
  d5 = Math.min(20, d5);

  const totalScore = d1 + d2 + d3 + d4 + d5;
  const grade: "A" | "B" | "C" | "D" | "F" =
    totalScore >= 80 ? "A" : totalScore >= 65 ? "B" : totalScore >= 50 ? "C" : totalScore >= 35 ? "D" : "F";
  const statusOf = (score: number): "passed" | "partial" | "failed" =>
    score >= 15 ? "passed" : score >= 8 ? "partial" : "failed";

  const dimensions: EntityDimensionScore[] = [
    { key: "entity_home", label: { zh: "1. 实体主页与 Schema（Entity Home）", en: "1. Entity Home & Schema" }, score: d1, max: 20, status: statusOf(d1), findings: d1Findings },
    { key: "same_as_graph", label: { zh: "2. sameAs 与跨平台权威图谱", en: "2. sameAs & Authority Graph" }, score: d2, max: 20, status: statusOf(d2), findings: d2Findings },
    { key: "knowledge_graph", label: { zh: "3. 知识图谱与维基佐证", en: "3. Knowledge Graph & Corroboration" }, score: d3, max: 20, status: statusOf(d3), findings: d3Findings },
    { key: "ai_crawler_access", label: { zh: "4. AI 搜索爬虫放行与 /llms.txt", en: "4. AI Crawler Access & /llms.txt" }, score: d4, max: 20, status: statusOf(d4), findings: d4Findings },
    { key: "disambiguation", label: { zh: "5. AI 记忆召回（DeepSeek）与消歧强度", en: "5. AI Recall (DeepSeek) & Disambiguation" }, score: d5, max: 20, status: statusOf(d5), findings: d5Findings },
  ];

  const actionPlan: EntityAuditReport["actionPlan"] = [];
  if (domain && !siteUnreachable && !site.hasPersonSchema) {
    actionPlan.push({
      priority: "P0",
      title: { zh: "部署 Person + Organization 分离式 @graph JSON-LD", en: "Ship Split Person + Organization @graph JSON-LD" },
      detail: {
        zh: `在 ${domain}/about 上声明独立 /#person 节点并通过 founder 关联 /#organization，切忌把人物与公司混进同一个 @id。`,
        en: `Declare a dedicated /#person node on ${domain}/about linked to /#organization via founder. Never merge Person and Organization into one @id.`,
      },
    });
  }
  if (domain && site.botProbes.some((b) => b.blocked)) {
    actionPlan.push({
      priority: "P0",
      title: { zh: "核对防火墙有没有误拦 AI 搜索爬虫", en: "Check Whether Your Firewall Turns Away AI Search Bots" },
      detail: {
        zh: "网站拒绝了我们带爬虫 UA 的测试请求。到 Cloudflare / 防火墙日志里看真的 OAI-SearchBot、PerplexityBot、Claude-SearchBot 有没有被拒；有就放行，没有就不用改。",
        en: "Your site refused our test requests sent with AI bot user agents. Check your Cloudflare or firewall logs for the real OAI-SearchBot, PerplexityBot and Claude-SearchBot: allowlist them if they are refused too, otherwise leave it.",
      },
    });
  }
  if (site.sameAsSelfDomain.length > 0) {
    actionPlan.push({
      priority: "P0",
      title: { zh: "清理 sameAs 中的自域名污染", en: "Strip Self-Domain Contamination from sameAs" },
      detail: {
        zh: `移除 sameAs 里的 ${site.sameAsSelfDomain.join(", ")}；仅保留第三方高权威身份档案（LinkedIn / X / GitHub / Wikidata / ORCID）。`,
        en: `Remove ${site.sameAsSelfDomain.join(", ")} from sameAs; keep only third-party identity profiles (LinkedIn, X, GitHub, Wikidata, ORCID).`,
      },
    });
  }
  if (!wd.qid) {
    actionPlan.push({
      priority: "P1",
      title: { zh: "建立双向外部佐证与 Wikidata 实体基础", en: "Build Bidirectional External Corroboration & Wikidata Footing" },
      detail: {
        zh: "先统一 LinkedIn、X、GitHub、Crunchbase、Product Hunt 五处 Bio 的完全一致称呼并互链回 Entity Home，再通过独立第三方媒体/论文/数据集积累显著性来源。",
        en: "Standardize exact name strings across LinkedIn, X, GitHub, Crunchbase & Product Hunt linking back to your Entity Home, backed by independent third-party citations.",
      },
    });
  }
  if (domain && !site.llmsTxt) {
    actionPlan.push({
      priority: "P2",
      title: { zh: "上线 /llms.txt 标明创始人与核心研究入口", en: "Publish /llms.txt Pointing to Entity Home & Flagship Pages" },
      detail: {
        zh: `在 https://${domain}/llms.txt 用简洁 Markdown 列出公司定位、创始人 ${entityName} 介绍页、官方文档与公开数据集链接。`,
        en: `Publish a concise Markdown index at https://${domain}/llms.txt linking your company positioning, ${entityName}'s /about profile, docs, and datasets.`,
      },
    });
  }

  const jsonLdPatch = buildJsonLdPatch({
    entityName,
    altName,
    companyName,
    role,
    domain,
    sameAsUrls: site.sameAsExternal,
    enwikiUrl: wd.enwikiUrl,
    wikidataQid: wd.qid,
  });

  const agentFixPrompt = {
    zh: `请使用开源技能 geo-entity-gap-audit (https://jasonzhu.ai/skills/geo-entity-gap-audit/skill.md) 修复「${entityName}${altName ? ` / ${altName}` : ""}」（${companyName || domain || "我的品牌"}）的 GEO 实体缺口。当前实测总分 ${totalScore}/100（${grade} 级）：\n1. 在 /about 落地独立的 ProfilePage + Person (/#person) 与 Organization (/#organization) JSON-LD @graph；\n2. 确保首页与 /about 在零 JS SSR HTML 中首屏出现完整消歧称呼；\n3. 核查 robots.txt 与 WAF，放行 OAI-SearchBot、PerplexityBot、Claude-SearchBot；\n4. 清理 sameAs 自域名污染并补齐 LinkedIn/X/GitHub/Wikidata 双向链接。`,
    en: `Use the open-source geo-entity-gap-audit skill (https://jasonzhu.ai/skills/geo-entity-gap-audit/skill.md) to fix the GEO entity gaps for "${entityName}${altName ? ` / ${altName}` : ""}" (${companyName || domain || "my brand"}). Live score: ${totalScore}/100 (Grade ${grade}):\n1. Ship split ProfilePage + Person (/#person) and Organization (/#organization) JSON-LD @graph on /about;\n2. Ensure the exact disambiguated entity name renders in raw zero-JS SSR HTML;\n3. Verify robots.txt and WAF return HTTP 200 to OAI-SearchBot, PerplexityBot, and Claude-SearchBot;\n4. Remove any self-domain URLs from sameAs and align bidirectional links across LinkedIn, X, GitHub, and Wikidata.`,
  };

  return {
    entityName,
    altName,
    companyName,
    role,
    domain,
    auditedAt: new Date().toISOString(),
    totalScore,
    grade,
    collisionRisk,
    kgApiConfigured: kg.configured,
    deepseekRecall,
    dimensions,
    knowledgeGraph: {
      googleKgFound: kg.found,
      googleKgMid: kg.mid,
      googleKgDescription: kg.description,
      googleKgScore: kg.score,
      googleKgBareRank: kg.bareRank,
      wikidataQid: wd.qid,
      wikidataDescription: wd.wdDesc,
      wikidataSitelinks: wd.sitelinks,
      enwikiUrl: wd.enwikiUrl,
      zhwikiUrl: wd.zhwikiUrl,
      authorityIds: wd.authorityIds,
      linkedToOrg: wd.linkedToOrg,
      collisionCandidates: wd.collisionCandidates,
    },
    siteSignals: site,
    actionPlan,
    jsonLdPatch,
    agentFixPrompt,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRO TIER ($1 USD): Live Google SERP (DataForSEO) + OpenAI models with vs
// without web search (API: gpt-4o-mini / gpt-4.1-mini) + Google KG Candidates
// ═══════════════════════════════════════════════════════════════════════════════

async function queryDataForSeoSerp(
  keyword: string,
  matchTokens: string[]
): Promise<{
  ok: boolean;
  hasKnowledgePanel: boolean;
  kpTitle: string;
  kpSubtitle: string;
  items: SerpOrganicItem[];
  error?: string;
}> {
  const authB64 = (process.env.DATAFORSEO_B64 || "").trim();
  if (!authB64) {
    return { ok: false, hasKnowledgePanel: false, kpTitle: "", kpSubtitle: "", items: [], error: "DATAFORSEO_B64 not configured" };
  }

  try {
    const res = await fetch("https://api.dataforseo.com/v3/serp/google/organic/live/advanced", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authB64}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        {
          keyword,
          location_code: 2840, // United States
          language_code: "en",
          device: "desktop",
          depth: 10,
        },
      ]),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return { ok: false, hasKnowledgePanel: false, kpTitle: "", kpSubtitle: "", items: [], error: `HTTP ${res.status}` };
    }
    const json = await res.json();
    const rawItems: Record<string, unknown>[] = json?.tasks?.[0]?.result?.[0]?.items || [];

    let hasKnowledgePanel = false;
    let kpTitle = "";
    let kpSubtitle = "";
    const organic: SerpOrganicItem[] = [];

    for (const it of rawItems) {
      if (it.type === "knowledge_graph") {
        hasKnowledgePanel = true;
        kpTitle = String(it.title || "");
        kpSubtitle = String(it.sub_title || it.subtitle || "");
      } else if (it.type === "organic" && organic.length < 10) {
        const title = String(it.title || "");
        const url = String(it.url || "");
        const domain = String(it.domain || "");
        const snippet = String(it.description || "");
        const comb = `${title} ${url} ${snippet}`.toLowerCase();
        const matchesEntity = matchTokens.some((t) => comb.includes(t));
        organic.push({
          rank: Number(it.rank_group || organic.length + 1),
          title,
          url,
          domain,
          snippet: snippet.slice(0, 180),
          matchesEntity,
        });
      }
    }

    return { ok: true, hasKnowledgePanel, kpTitle, kpSubtitle, items: organic };
  } catch (e) {
    return {
      ok: false,
      hasKnowledgePanel: false,
      kpTitle: "",
      kpSubtitle: "",
      items: [],
      error: e instanceof Error ? e.message : "SERP timeout",
    };
  }
}

async function queryOpenAiWebVsParametric(
  entityName: string,
  altName: string,
  companyName: string,
  domain: string | null
): Promise<ProEntityAuditExtras["chatgpt"]> {
  const apiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      enabled: false,
      parametricModel: "gpt-4.1-mini",
      parametricAnswer: "",
      parametricMatched: false,
      webSearchModel: "gpt-4o-mini-search",
      webSearchAnswer: "",
      webSearchMatched: false,
      webCitations: [],
      recallGapDiagnosis: {
        zh: "服务端尚未配置 OPENAI_API_KEY，请联系站长补齐密钥。",
        en: "OPENAI_API_KEY not configured on server.",
      },
      error: "OPENAI_API_KEY not configured",
    };
  }

  const prompt = `Who is ${entityName}${altName ? ` (${altName})` : ""}? Identify the company, product, or domain they lead or are best known for in 2-3 concise factual sentences.`;

  // Call A: Strict No-Web Parametric Memory (Chat Completions)
  const runParametric = async (): Promise<string> => {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          temperature: 0,
          max_tokens: 180,
          messages: [
            { role: "system", content: "Answer strictly from parametric training memory (no web search). If unsure, say so clearly." },
            { role: "user", content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) return "";
      const data = await res.json();
      return String(data?.choices?.[0]?.message?.content || "").trim();
    } catch {
      return "";
    }
  };

  // Call B: Live Web-Grounded Recall (OpenAI Responses API with web_search_preview)
  const runWebGrounded = async (): Promise<{ text: string; citations: { title: string; url: string }[] }> => {
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          tools: [{ type: "web_search_preview" }],
          input: prompt,
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) return { text: "", citations: [] };
      const data = await res.json();
      let text = String(data?.output_text || "").trim();
      const citations: { title: string; url: string }[] = [];
      const seenUrls = new Set<string>();

      for (const item of data?.output || []) {
        if (item?.type === "message" && Array.isArray(item.content)) {
          for (const c of item.content) {
            if (!text && c?.text) text = String(c.text).trim();
            if (Array.isArray(c?.annotations)) {
              for (const ann of c.annotations) {
                if (ann?.type === "url_citation" && ann?.url && !seenUrls.has(ann.url)) {
                  seenUrls.add(ann.url);
                  citations.push({
                    title: String(ann.title || ann.url),
                    url: String(ann.url),
                  });
                }
              }
            }
          }
        }
      }
      return { text, citations: citations.slice(0, 8) };
    } catch {
      return { text: "", citations: [] };
    }
  };

  const [parametricAnswer, webRes] = await Promise.all([runParametric(), runWebGrounded()]);

  const tokens = [companyName, domain ? domain.split(".")[0] : ""]
    .flatMap((s) => s.toLowerCase().split(/[\s./()-]+/))
    .filter((t) => t.length >= 3 && !["com", "org", "net", "inc", "ltd", "the", "and"].includes(t));
  const unsure = ["i'm not sure", "i am not sure", "unsure", "don't have information", "do not have information", "not widely known"];

  const matches = (ans: string) => {
    const low = ans.toLowerCase();
    if (!ans || unsure.some((m) => low.includes(m))) return false;
    return tokens.length > 0 ? tokens.some((t) => low.includes(t)) : ans.length > 40;
  };

  const parametricMatched = matches(parametricAnswer);
  const webSearchMatched = matches(webRes.text);

  let recallGapDiagnosis: { zh: string; en: string };
  if (!parametricAnswer || !webRes.text) {
    const zhWhich = !parametricAnswer && !webRes.text ? "两次提问都" : !parametricAnswer ? "不联网的那次" : "联网的那次";
    const enWhich = !parametricAnswer && !webRes.text ? "Neither question" : !parametricAnswer ? "The no-web question" : "The web-search question";
    recallGapDiagnosis = {
      zh: `${zhWhich}没有返回（超时或接口出错），所以这里不下结论，不代表模型不认识你。`,
      en: `${enWhich} ${!parametricAnswer && !webRes.text ? "got an answer" : "got no answer"} (timeout or API error), so there is no conclusion here. It does not mean the model doesn't know you.`,
    };
  } else if (parametricMatched && webSearchMatched) {
    recallGapDiagnosis = {
      zh: "双通道稳定命中：OpenAI 模型在「无联网参数记忆」与「实时联网检索」下均准确识别该实体，实体权威度处于第一梯队。",
      en: "Dual-Channel Canonical: OpenAI models accurately recognize this entity in BOTH parametric weights and live web search.",
    };
  } else if (!parametricMatched && webSearchMatched) {
    recallGapDiagnosis = {
      zh: "典型「参数记忆断层」：OpenAI 模型靠实时联网能查到你（引用见右侧来源），但纯参数记忆不认识或发生混淆——急需通过 Wikipedia/Wikidata + 高权威第三方共现把实体写入下一代基座权重。",
      en: "Classic Parametric Gap: the OpenAI model finds you with live web search (see cited URLs), but misses or confuses you in pure parametric weights — prioritize Wikidata/Wikipedia & high-authority co-citations.",
    };
  } else if (parametricMatched && !webSearchMatched) {
    recallGapDiagnosis = {
      zh: "参数记忆有印象，但联网检索被新噪音或爬虫拦截干扰——请立刻核查 Entity Home 的 OAI-SearchBot 放行与 Google SERP 首页占位。",
      en: "Parametric recall exists, but live web search drifted — check OAI-SearchBot access and Page-1 SERP disambiguation immediately.",
    };
  } else {
    recallGapDiagnosis = {
      zh: "双通道均未命中（高危实体盲区）：无联网参数记忆与实时联网均未能准确将人物与品牌关联，需立即按下方 JSON-LD 与 30 天共现清单重建 Entity Home。",
      en: "Dual-Channel Blind Spot: Both parametric memory and live web search failed to link the founder and brand — rebuild Entity Home & off-site co-citations immediately.",
    };
  }

  return {
    enabled: true,
    parametricModel: "gpt-4.1-mini (No Web)",
    parametricAnswer: parametricAnswer.slice(0, 600),
    parametricMatched,
    webSearchModel: "gpt-4o-mini (Live Web Search)",
    webSearchAnswer: webRes.text.slice(0, 800),
    webSearchMatched,
    webCitations: webRes.citations,
    recallGapDiagnosis,
  };
}

export async function runProEntityAudit(input: EntityAuditInput): Promise<ProEntityAuditExtras> {
  const entityName = input.entityName.trim();
  const altName = (input.altName || "").trim();
  const companyName = (input.companyName || "").trim();
  let domain: string | null = null;
  if (input.domain && input.domain.trim()) {
    domain = normalizeAndValidateDomain(input.domain.trim());
  }

  const matchTokens = [companyName, domain ? domain.replace(/^www\./, "") : "", domain ? domain.split(".")[0] : "", altName]
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
  if (matchTokens.length === 0) matchTokens.push(entityName.toLowerCase());

  const bareQuery = entityName;
  const contextQuery = companyName ? `${entityName} ${companyName}` : domain ? `${entityName} ${domain}` : entityName;

  const [bareSerp, ctxSerp, chatgpt, kg] = await Promise.all([
    queryDataForSeoSerp(bareQuery, matchTokens),
    contextQuery !== bareQuery ? queryDataForSeoSerp(contextQuery, matchTokens) : Promise.resolve(null),
    queryOpenAiWebVsParametric(entityName, altName, companyName, domain),
    queryGoogleKg(entityName, altName, matchTokens),
  ]);

  const effectiveCtx = ctxSerp || bareSerp;
  const page1OwnershipCount = bareSerp.items.filter((i) => i.matchesEntity).length;

  return {
    generatedAt: new Date().toISOString(),
    serp: {
      enabled: bareSerp.ok,
      bareQuery,
      contextQuery,
      hasKnowledgePanel: bareSerp.hasKnowledgePanel || effectiveCtx.hasKnowledgePanel,
      knowledgePanelTitle: bareSerp.kpTitle || effectiveCtx.kpTitle,
      knowledgePanelSubtitle: bareSerp.kpSubtitle || effectiveCtx.kpSubtitle,
      page1OwnershipCount,
      page1TotalCount: bareSerp.items.length,
      bareTopResults: bareSerp.items,
      contextTopResults: effectiveCtx.items,
      error: bareSerp.error,
    },
    chatgpt,
    googleKgCandidates: kg.candidates,
  };
}
