import type { EntityAuditReport } from "@/lib/geo-entity-auditor";

export interface EntityDemoPreset {
  id: string;
  name: string;
  alt: string;
  company: string;
  domain: string;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  tag: { zh: string; en: string };
  report: EntityAuditReport;
}

function makePatch(name: string, alt: string, company: string, domain: string, wikidata?: string) {
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": `https://${domain}/#ceo`,
    name,
    ...(alt ? { alternateName: alt } : {}),
    jobTitle: "Chief Executive Officer",
    worksFor: { "@id": `https://${domain}/#organization` },
    ...(wikidata ? { sameAs: [`https://www.wikidata.org/wiki/${wikidata}`] } : {}),
  };
  return JSON.stringify(
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          "@id": `https://${domain}/#organization`,
          name: company,
          url: `https://${domain}`,
          founder: { "@id": `https://${domain}/#ceo` },
        },
        person,
      ],
    },
    null,
    2
  );
}

/**
 * NoteGPT-style zero-friction instant demo snapshots sourced directly from
 * our December 2026 a16z Top 50 Gen AI CEOs empirical dataset.
 * Clicking a preset previews the full report in <50ms WITHOUT consuming free quota.
 */
export const ENTITY_DEMO_PRESETS: EntityDemoPreset[] = [
  {
    id: "dario-amodei",
    name: "Dario Amodei",
    alt: "",
    company: "Anthropic",
    domain: "anthropic.com",
    score: 88,
    grade: "A",
    tag: { zh: "88/100 · 高分标杆", en: "88/100 · Top Benchmark" },
    report: {
      entityName: "Dario Amodei",
      altName: "",
      companyName: "Anthropic",
      role: "CEO",
      domain: "anthropic.com",
      auditedAt: "2026-12-04T00:00:00.000Z",
      totalScore: 88,
      grade: "A",
      collisionRisk: "low",
      kgApiConfigured: true,
      deepseekRecall: {
        enabled: true,
        model: "deepseek-chat",
        ceoToCompanyOk: true,
        companyToCeoOk: true,
        entitySnippet:
          "Dario Amodei is a co-founder and CEO of Anthropic, the AI safety company best known for developing the Claude family of AI models.",
        companySnippet:
          "The CEO of Anthropic is Dario Amodei, who co-founded the company and serves as its Chief Executive Officer.",
      },
      dimensions: [
        {
          key: "entity_home",
          label: { zh: "实体主页与零 JS Schema", en: "Entity Home & Zero-JS Schema" },
          score: 11,
          max: 20,
          status: "partial",
          findings: [
            {
              zh: "anthropic.com 返回 HTTP 200 且含 Organization Schema，但首屏无 JS HTML 未显式声明 CEO Person JSON-LD。",
              en: "anthropic.com returns HTTP 200 with Organization Schema, but lacks explicit CEO Person JSON-LD in zero-JS HTML.",
            },
          ],
        },
        {
          key: "same_as_graph",
          label: { zh: "sameAs 跨站图谱洁净度", en: "sameAs External Graph Hygiene" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "检测到 5 条外部权威 sameAs 链接且无站内自引用污染。",
              en: "Detected 5 external authoritative sameAs links with 0 self-domain contamination.",
            },
          ],
        },
        {
          key: "knowledge_graph",
          label: { zh: "Google KG 与 Wikidata", en: "Google KG & Wikidata" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "Google KG 裸搜 #1（/g/11f0yqlbqb，分值 12,498）；Wikidata Q103335665（34 个跨语种条目，含中英维基）。",
              en: "Google KG bare-query #1 (/g/11f0yqlbqb, score 12,498); Wikidata Q103335665 (34 sitelinks, EN+ZH Wikipedia).",
            },
          ],
        },
        {
          key: "ai_crawler_access",
          label: { zh: "AI 检索爬虫可达性", en: "AI Search Bot Access" },
          score: 17,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "OAI-SearchBot / PerplexityBot / Claude-SearchBot 均返回 HTTP 200；缺 /llms.txt 索引文件。",
              en: "OAI-SearchBot, PerplexityBot, and Claude-SearchBot all return HTTP 200; /llms.txt is absent.",
            },
          ],
        },
        {
          key: "disambiguation",
          label: { zh: "大模型无联网记忆与消歧", en: "LLM Blind Recall & Disambiguation" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "DeepSeek 无联网双向实测（人→公司 / 公司→人）全部精准命中，低同名冲突风险。",
              en: "DeepSeek no-web bidirectional probes (CEO→Org & Org→CEO) both matched accurately with low collision risk.",
            },
          ],
        },
      ],
      knowledgeGraph: {
        googleKgFound: true,
        googleKgMid: "/g/11f0yqlbqb",
        googleKgDescription: "CEO of Anthropic",
        googleKgScore: 12498.4,
        googleKgBareRank: 1,
        wikidataQid: "Q103335665",
        wikidataDescription: "CEO of Anthropic",
        wikidataSitelinks: 34,
        enwikiUrl: "https://en.wikipedia.org/wiki/Dario_Amodei",
        zhwikiUrl: "https://zh.wikipedia.org/wiki/%E8%BE%BE%E9%87%8C%E5%A5%A5%C2%B7%E9%98%BF%E8%8E%AB%E4%BB%A3%E4%BC%8A",
        authorityIds: ["LinkedIn", "Official Website", "Google Scholar", "Google KG ID"],
        linkedToOrg: true,
        collisionCandidates: [],
      },
      siteSignals: {
        auditedDomain: "anthropic.com",
        homeStatus: 200,
        homeReadable: true,
        hasCanonical: true,
        entityInSsrHtml: false,
        pagesChecked: ["https://anthropic.com/", "https://anthropic.com/company"],
        jsonLdCount: 1,
        hasOrgSchema: true,
        hasPersonSchema: false,
        hasAtId: true,
        idCollision: false,
        sameAsExternal: ["https://www.wikidata.org/wiki/Q103335665"],
        sameAsSelfDomain: [],
        llmsTxt: false,
        robotsFound: true,
        robotsSearchBotsAllowed: 4,
        botProbes: [
          { bot: "OAI-SearchBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "PerplexityBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "Claude-SearchBot", status: 200, blocked: false, cfMitigated: false },
        ],
      },
      actionPlan: [
        {
          priority: "P1",
          title: { zh: "在官网 /company 补齐 CEO Person JSON-LD", en: "Add CEO Person JSON-LD on /company" },
          detail: {
            zh: "在服务端直出 HTML 中声明 @id 指向 CEO 实体并与 Organization.founder 互链。",
            en: "Publish SSR Person JSON-LD linked via @id to Organization.founder on the entity home.",
          },
        },
        {
          priority: "P2",
          title: { zh: "补充 /llms.txt 精选索引", en: "Publish curated /llms.txt" },
          detail: {
            zh: "为 AI Agent 与开发者工具提供核心研究页与高管信息导航。",
            en: "Provide a concise Markdown map of core pages and leadership profiles for agents.",
          },
        },
      ],
      jsonLdPatch: makePatch("Dario Amodei", "", "Anthropic", "anthropic.com", "Q103335665"),
      agentFixPrompt: {
        zh: "在 anthropic.com 的 SSR 布局中嵌入上述 Person + Organization @graph JSON-LD，并新增 /llms.txt 指向核心产品与领导层页面。",
        en: "Embed the Person + Organization @graph JSON-LD above in anthropic.com SSR HTML and add /llms.txt.",
      },
    },
  },
  {
    id: "mati-staniszewski",
    name: "Mati Staniszewski",
    alt: "",
    company: "ElevenLabs",
    domain: "elevenlabs.io",
    score: 84,
    grade: "A",
    tag: { zh: "84/100 · 官网满分范例", en: "84/100 · Full Entity Home" },
    report: {
      entityName: "Mati Staniszewski",
      altName: "",
      companyName: "ElevenLabs",
      role: "CEO",
      domain: "elevenlabs.io",
      auditedAt: "2026-12-04T00:00:00.000Z",
      totalScore: 84,
      grade: "A",
      collisionRisk: "low",
      kgApiConfigured: true,
      deepseekRecall: {
        enabled: true,
        model: "deepseek-chat",
        ceoToCompanyOk: true,
        companyToCeoOk: true,
        entitySnippet:
          "Mati Staniszewski is a co-founder and CEO of ElevenLabs, an AI voice-generation company known for its text-to-speech and voice-cloning products.",
        companySnippet:
          "Mati Staniszewski is the CEO and co-founder of ElevenLabs.",
      },
      dimensions: [
        {
          key: "entity_home",
          label: { zh: "实体主页与零 JS Schema", en: "Entity Home & Zero-JS Schema" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "Top 50 中极少数满分（20/20）：SSR 直出 CEO 信息 + Organization 与 Person JSON-LD 完整关联。",
              en: "Rare 20/20 in Top 50: SSR CEO presence plus valid Organization & Person JSON-LD graph.",
            },
          ],
        },
        {
          key: "same_as_graph",
          label: { zh: "sameAs 跨站图谱洁净度", en: "sameAs External Graph Hygiene" },
          score: 8,
          max: 20,
          status: "partial",
          findings: [
            {
              zh: "官网有 12 条外部 sameAs，但 Wikidata Q137183852 缺少 LinkedIn / 官方站等外部权威 ID 互证。",
              en: "Site lists 12 external sameAs URLs, but Wikidata Q137183852 lacks external authority IDs.",
            },
          ],
        },
        {
          key: "knowledge_graph",
          label: { zh: "Google KG 与 Wikidata", en: "Google KG & Wikidata" },
          score: 16,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "Google KG 裸搜 #1（/g/11kjg15qwp）；Wikidata Q137183852 含英文维基，缺多语种条目。",
              en: "Google KG bare #1 (/g/11kjg15qwp); Wikidata Q137183852 with EN Wikipedia (4 sitelinks).",
            },
          ],
        },
        {
          key: "ai_crawler_access",
          label: { zh: "AI 检索爬虫可达性", en: "AI Search Bot Access" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "全部主流 AI 检索爬虫 HTTP 200 放行，且已上线 /llms.txt（20/20 满分）。",
              en: "All AI search crawlers return HTTP 200 and /llms.txt is live (20/20).",
            },
          ],
        },
        {
          key: "disambiguation",
          label: { zh: "大模型无联网记忆与消歧", en: "LLM Blind Recall & Disambiguation" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "姓名辨识度高，DeepSeek 无联网双向精准命中。",
              en: "Highly distinctive name; DeepSeek blind recall matches both directions.",
            },
          ],
        },
      ],
      knowledgeGraph: {
        googleKgFound: true,
        googleKgMid: "/g/11kjg15qwp",
        googleKgDescription: "Polish entrepreneur",
        googleKgScore: 1211.3,
        googleKgBareRank: 1,
        wikidataQid: "Q137183852",
        wikidataDescription: "Polish entrepreneur",
        wikidataSitelinks: 4,
        enwikiUrl: "https://en.wikipedia.org/wiki/Mati_Staniszewski",
        zhwikiUrl: "",
        authorityIds: [],
        linkedToOrg: true,
        collisionCandidates: [],
      },
      siteSignals: {
        auditedDomain: "elevenlabs.io",
        homeStatus: 200,
        homeReadable: true,
        hasCanonical: true,
        entityInSsrHtml: true,
        pagesChecked: ["https://elevenlabs.io/", "https://elevenlabs.io/about"],
        jsonLdCount: 2,
        hasOrgSchema: true,
        hasPersonSchema: true,
        hasAtId: true,
        idCollision: false,
        sameAsExternal: ["https://www.wikidata.org/wiki/Q137183852"],
        sameAsSelfDomain: [],
        llmsTxt: true,
        robotsFound: true,
        robotsSearchBotsAllowed: 4,
        botProbes: [
          { bot: "OAI-SearchBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "PerplexityBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "Claude-SearchBot", status: 200, blocked: false, cfMitigated: false },
        ],
      },
      actionPlan: [
        {
          priority: "P1",
          title: { zh: "补全 Wikidata 权威外部 ID（LinkedIn / X / Crunchbase）", en: "Enrich Wikidata Q137183852 authority IDs" },
          detail: {
            zh: "在 Wikidata 条目补齐官方站、X 与 Crunchbase 标识，使 Google KG 简介从泛化的 Polish entrepreneur 升级为 CEO of ElevenLabs。",
            en: "Add official site, X, and Crunchbase identifiers so Google KG refines the subtitle to CEO of ElevenLabs.",
          },
        },
      ],
      jsonLdPatch: makePatch("Mati Staniszewski", "", "ElevenLabs", "elevenlabs.io", "Q137183852"),
      agentFixPrompt: {
        zh: "核对 elevenlabs.io 的 Person.sameAs 与 Wikidata Q137183852 双向一致。",
        en: "Keep elevenlabs.io Person.sameAs bidirectionally aligned with Wikidata Q137183852.",
      },
    },
  },
  {
    id: "liang-wenfeng",
    name: "Liang Wenfeng",
    alt: "梁文锋",
    company: "DeepSeek",
    domain: "deepseek.com",
    score: 62,
    grade: "C",
    tag: { zh: "62/100 · 图谱强/官网零声明", en: "62/100 · Strong KG / Zero Schema" },
    report: {
      entityName: "Liang Wenfeng",
      altName: "梁文锋",
      companyName: "DeepSeek",
      role: "CEO",
      domain: "deepseek.com",
      auditedAt: "2026-12-04T00:00:00.000Z",
      totalScore: 62,
      grade: "C",
      collisionRisk: "low",
      kgApiConfigured: true,
      deepseekRecall: {
        enabled: true,
        model: "deepseek-chat",
        ceoToCompanyOk: true,
        companyToCeoOk: true,
        entitySnippet:
          "Liang Wenfeng is a Chinese entrepreneur best known as the founder and CEO of DeepSeek, the AI company behind the DeepSeek series of large language models.",
        companySnippet:
          "The CEO of DeepSeek is Liang Wenfeng (梁文锋), who also founded the company.",
      },
      dimensions: [
        {
          key: "entity_home",
          label: { zh: "实体主页与零 JS Schema", en: "Entity Home & Zero-JS Schema" },
          score: 5,
          max: 20,
          status: "failed",
          findings: [
            {
              zh: "deepseek.com 首页无 Organization/Person JSON-LD，且零 JS HTML 中未出现创始人姓名。",
              en: "deepseek.com lacks Organization/Person JSON-LD and does not render founder info in zero-JS HTML.",
            },
          ],
        },
        {
          key: "same_as_graph",
          label: { zh: "sameAs 跨站图谱洁净度", en: "sameAs External Graph Hygiene" },
          score: 0,
          max: 20,
          status: "failed",
          findings: [
            {
              zh: "官网未声明任何 sameAs 图谱边，完全依赖外部维基与媒体自发引用。",
              en: "0 sameAs links declared on official site; entity relies solely on external Wikipedia/press.",
            },
          ],
        },
        {
          key: "knowledge_graph",
          label: { zh: "Google KG 与 Wikidata", en: "Google KG & Wikidata" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "Google KG 裸搜 #1（/g/11x1qmqrqr）；Wikidata Q131847088（22 个语种 + VIAF/GND/ORCID）。",
              en: "Google KG bare #1 (/g/11x1qmqrqr); Wikidata Q131847088 (22 sitelinks, VIAF/GND/ORCID).",
            },
          ],
        },
        {
          key: "ai_crawler_access",
          label: { zh: "AI 检索爬虫可达性", en: "AI Search Bot Access" },
          score: 17,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "AI 检索爬虫均返回 HTTP 200，但缺少 /llms.txt。",
              en: "AI search bots receive HTTP 200; /llms.txt is missing.",
            },
          ],
        },
        {
          key: "disambiguation",
          label: { zh: "大模型无联网记忆与消歧", en: "LLM Blind Recall & Disambiguation" },
          score: 20,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "双向无联网盲测均准确命中 Liang Wenfeng / 梁文锋 ↔ DeepSeek。",
              en: "Bidirectional blind recall accurately binds Liang Wenfeng ↔ DeepSeek.",
            },
          ],
        },
      ],
      knowledgeGraph: {
        googleKgFound: true,
        googleKgMid: "/g/11x1qmqrqr",
        googleKgDescription: "CEO of DeepSeek",
        googleKgScore: 3251.3,
        googleKgBareRank: 1,
        wikidataQid: "Q131847088",
        wikidataDescription: "CEO of DeepSeek",
        wikidataSitelinks: 22,
        enwikiUrl: "https://en.wikipedia.org/wiki/Liang_Wenfeng",
        zhwikiUrl: "https://zh.wikipedia.org/wiki/%E6%A2%81%E6%96%87%E9%94%8B",
        authorityIds: ["VIAF", "GND", "ORCID", "Google KG ID"],
        linkedToOrg: true,
        collisionCandidates: [],
      },
      siteSignals: {
        auditedDomain: "deepseek.com",
        homeStatus: 200,
        homeReadable: true,
        hasCanonical: true,
        entityInSsrHtml: false,
        pagesChecked: ["https://deepseek.com/"],
        jsonLdCount: 0,
        hasOrgSchema: false,
        hasPersonSchema: false,
        hasAtId: false,
        idCollision: false,
        sameAsExternal: [],
        sameAsSelfDomain: [],
        llmsTxt: false,
        robotsFound: true,
        robotsSearchBotsAllowed: 4,
        botProbes: [
          { bot: "OAI-SearchBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "PerplexityBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "Claude-SearchBot", status: 200, blocked: false, cfMitigated: false },
        ],
      },
      actionPlan: [
        {
          priority: "P0",
          title: { zh: "补齐官网 Organization + CEO Person JSON-LD 与 sameAs", en: "Add Organization + CEO Person JSON-LD with sameAs" },
          detail: {
            zh: "仅补齐官网实体图谱与 sameAs（连向 Q131847088 与维基百科）即可将总分从 62 提升至 90+。",
            en: "Publishing official @graph JSON-LD pointing to Wikidata Q131847088 raises the score from 62 to 90+.",
          },
        },
      ],
      jsonLdPatch: makePatch("Liang Wenfeng", "梁文锋", "DeepSeek", "deepseek.com", "Q131847088"),
      agentFixPrompt: {
        zh: "在 deepseek.com 首页 SSR HTML 中注入上述 @graph JSON-LD，并用 alternateName 显式绑定 Liang Wenfeng 与 梁文锋。",
        en: "Inject the @graph JSON-LD into deepseek.com SSR HTML binding Liang Wenfeng and 梁文锋 via alternateName.",
      },
    },
  },
  {
    id: "red-xiao",
    name: "Red Xiao",
    alt: "Xiao Hong",
    company: "Manus",
    domain: "manus.im",
    score: 28,
    grade: "F",
    tag: { zh: "28/100 · 典型出海断层", en: "28/100 · Entity Gap Case" },
    report: {
      entityName: "Red Xiao",
      altName: "Xiao Hong",
      companyName: "Manus (Butterfly Effect)",
      role: "CEO",
      domain: "manus.im",
      auditedAt: "2026-12-04T00:00:00.000Z",
      totalScore: 28,
      grade: "F",
      collisionRisk: "high",
      kgApiConfigured: true,
      deepseekRecall: {
        enabled: true,
        model: "deepseek-chat",
        ceoToCompanyOk: false,
        companyToCeoOk: true,
        entitySnippet:
          'I\'m not certain who "Red Xiao" refers to—I don\'t have reliable information on a person by that name.',
        companySnippet:
          "The CEO of Manus (Butterfly Effect) is Xiao Hong (also known as Red Xiao).",
      },
      dimensions: [
        {
          key: "entity_home",
          label: { zh: "实体主页与零 JS Schema", en: "Entity Home & Zero-JS Schema" },
          score: 5,
          max: 20,
          status: "failed",
          findings: [
            {
              zh: "manus.im 无 Organization/Person JSON-LD，且零 JS HTML 中找不到 CEO 实体主页。",
              en: "manus.im ships no Organization/Person JSON-LD and exposes no CEO entity home in zero-JS HTML.",
            },
          ],
        },
        {
          key: "same_as_graph",
          label: { zh: "sameAs 跨站图谱洁净度", en: "sameAs External Graph Hygiene" },
          score: 0,
          max: 20,
          status: "failed",
          findings: [
            {
              zh: "缺少将 Red Xiao / Xiao Hong / 肖弘 统一指向同一 @id 的 sameAs 跨站桥接。",
              en: "No sameAs bridge unifying Red Xiao, Xiao Hong, and 肖弘 under a single canonical @id.",
            },
          ],
        },
        {
          key: "knowledge_graph",
          label: { zh: "Google KG 与 Wikidata", en: "Google KG & Wikidata" },
          score: 0,
          max: 20,
          status: "failed",
          findings: [
            {
              zh: "无 Google KG MID、无 Wikidata Q-ID、无中英文维基百科条目（0/20）。",
              en: "No Google KG MID, no Wikidata Q-ID, and no Wikipedia coverage (0/20).",
            },
          ],
        },
        {
          key: "ai_crawler_access",
          label: { zh: "AI 检索爬虫可达性", en: "AI Search Bot Access" },
          score: 17,
          max: 20,
          status: "passed",
          findings: [
            {
              zh: "主流 AI 检索爬虫均 HTTP 200 放行，缺 /llms.txt。",
              en: "AI search bots return HTTP 200; /llms.txt not found.",
            },
          ],
        },
        {
          key: "disambiguation",
          label: { zh: "大模型无联网记忆与消歧", en: "LLM Blind Recall & Disambiguation" },
          score: 6,
          max: 20,
          status: "failed",
          findings: [
            {
              zh: "典型非对称召回断层：问 Manus CEO 能答出 Xiao Hong，但单独问 Red Xiao 时模型无法识别（高冲突）。",
              en: "Classic asymmetric recall gap: org→CEO succeeds, but querying 'Red Xiao' alone returns unknown (high collision).",
            },
          ],
        },
      ],
      knowledgeGraph: {
        googleKgFound: false,
        googleKgMid: "",
        googleKgDescription: "",
        googleKgScore: 0,
        googleKgBareRank: null,
        wikidataQid: "",
        wikidataDescription: "",
        wikidataSitelinks: 0,
        enwikiUrl: "",
        zhwikiUrl: "",
        authorityIds: [],
        linkedToOrg: false,
        collisionCandidates: [
          { label: "Red Xiao", description: "Unresolved bare query (multiple ambiguous matches)", id: "collision" },
        ],
      },
      siteSignals: {
        auditedDomain: "manus.im",
        homeStatus: 200,
        homeReadable: true,
        hasCanonical: true,
        entityInSsrHtml: false,
        pagesChecked: ["https://manus.im/"],
        jsonLdCount: 0,
        hasOrgSchema: false,
        hasPersonSchema: false,
        hasAtId: false,
        idCollision: false,
        sameAsExternal: [],
        sameAsSelfDomain: [],
        llmsTxt: false,
        robotsFound: true,
        robotsSearchBotsAllowed: 4,
        botProbes: [
          { bot: "OAI-SearchBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "PerplexityBot", status: 200, blocked: false, cfMitigated: false },
          { bot: "Claude-SearchBot", status: 200, blocked: false, cfMitigated: false },
        ],
      },
      actionPlan: [
        {
          priority: "P0",
          title: { zh: "建立官方 Entity Home 并统一 alternateName（Red Xiao / Xiao Hong / 肖弘）", en: "Ship canonical Entity Home unifying Red Xiao / Xiao Hong / 肖弘" },
          detail: {
            zh: "在 manus.im/about 用 SSR 输出完整 Person JSON-LD，将英文名、拼音、中文名绑定到同一个 @id 并双向关联 LinkedIn / X / Crunchbase。",
            en: "Publish SSR Person JSON-LD on manus.im/about binding all name variants to one @id with bidirectional sameAs links.",
          },
        },
        {
          priority: "P1",
          title: { zh: "补建权威第三方档案与 Wikidata 佐证", en: "Establish authoritative third-party profiles & Wikidata citations" },
          detail: {
            zh: "依托独立科技媒体报道补建 Wikidata 实体并关联 Manus 公司节点，打通 Google KG 识别。",
            en: "Cite independent press coverage on Wikidata and link founder ↔ Manus organization to unlock Google KG.",
          },
        },
      ],
      jsonLdPatch: makePatch("Red Xiao", "Xiao Hong", "Manus", "manus.im"),
      agentFixPrompt: {
        zh: "在 manus.im 创建 /about 实体主页并注入上述 Person + Organization JSON-LD，将 Red Xiao / Xiao Hong / 肖弘 绑定到单一 @id。",
        en: "Create a canonical /about Entity Home on manus.im with the @graph JSON-LD binding Red Xiao, Xiao Hong, and 肖弘.",
      },
    },
  },
];
