// 英文服务页 /en/services（2026-12-16 起）：实测 GEO 的 B2B 服务页，照《英文首页与 services 收口方案》（2026-12-05，Jason 12-05 批、12-16 定）第 2.1 节。
// 中文页 /zh/services 还是 page.tsx 里原来那一版，一个字没动。
//
// 规矩：
// - 页面主体只链 /en/geo/*、/en/research/* 和急诊室 /en/go-global/ai-readiness（方案第 3.3 节）。
//   不链冻结页（src/lib/frozen-pages.ts）、任何实验的处理组或对照组页（收款文章、出海指南、提示词库都算），/en/about 和 /en 首页也不链。
// - 数字一律从数据文件读，不手抄：面板读数 src/generated/ai-crawler-stats.json（ops/geo/crawler_stats.py 每月生成），
//   月榜 src/data/indexes/*，论文和数据集 src/lib/research.ts，价格 src/lib/geo-offers.ts。
// - FAQ 页面上的字和 FAQPage JSON-LD 是同一份 FAQ 数组，改一处两边一起变。
// - 不在这里加新的面板题（方案第 3.4 节，加题要 Jason 点头）。
import Link from "@/components/Link";
import CopyWechatButton from "@/components/CopyWechatButton";
import GeoSprintOffer from "@/components/GeoSprintOffer";
import TrackedLink from "@/components/TrackedLink";
import { stats as crawlerStats, fmtDay, type Cell, type PanelRun } from "@/lib/ai-crawler-stats";
import { personBio } from "@/lib/bio";
import { DIAGNOSTIC_PRICE_TEXT, GEO_OFFERS, SPRINT_PRICE_TEXT, usd } from "@/lib/geo-offers";
import { PERSON_REF, SITE_URL } from "@/lib/profiles";
import { getWorkingPaper } from "@/lib/research";
// 和 /geo 总览页、各榜单页 import 同一份文件，月榜更新这里跟着变
import paymentsIndex from "@/data/indexes/payments-mor-latest.json";
import readinessIndex from "@/data/indexes/ai-readiness-100-latest.json";
import ceoIndex from "@/data/indexes/top50-ai-ceos-entity-2026-12.json";

const PAGE_URL = `${SITE_URL}/en/services`;
const CLINIC_PATH = "/en/go-global/ai-readiness";
const ENTITY_CHECKER_PATH = "/en/geo/entity-checker";
const EMAIL = "jason@jasonzhu.ai";

export const EN_TITLE = "Measured GEO Audits and 30-Day Sprints";
// 不超过 160 个字符（超了 fitDescription 会截断）
export const EN_DESCRIPTION = `I measure how ChatGPT, Perplexity, Gemini and AI Mode answer your buyers, fix, and re-measure. Free scan, ${DIAGNOSTIC_PRICE_TEXT} diagnostic, or a ${SPRINT_PRICE_TEXT} 30-day sprint.`;

const H1 = "GEO audits and sprints for brands selling into English-speaking markets";
const LEAD =
  "I measure how ChatGPT, Perplexity, Gemini and Google AI Mode answer your buyers' questions, fix what stops them from citing you, and measure again. Every number comes with its sample size and interval.";

// ---- 怎么量（方案 2.1 第 3 条） ----
const METHOD: { title: string; body: string }[] = [
  {
    title: "1. Fix the questions first",
    body: "Before anything changes, we agree on 10 to 20 questions your buyers ask when they choose a product like yours. Most don't name your brand; a few do. The list stays the same for the whole sprint, so day 1 and day 30 compare like with like.",
  },
  {
    title: "2. Ask every assistant 3 times",
    body: "Each question goes to ChatGPT and Gemini (logged-out web interface, US English), Google AI Mode (the results page) and Perplexity (API with web search on), 3 times each. Answers change from run to run, so one screenshot proves nothing.",
  },
  {
    title: "3. Count what the answers do",
    body: "For every answer I record whether it names you, whether it cites a page on your site, and which competitors it names or cites. Results are reported as hits over answers, for example 7/60, with the percentage next to it.",
  },
  {
    title: "4. Put an interval on every rate",
    body: "The 3 answers to one question are nearly identical, so the real sample size is the number of questions, not the number of answers. Each rate gets a 95% interval from resampling questions (2,000 resamples, fixed seed).",
  },
  {
    title: "5. Agree on what counts as a change",
    body: "A change counts only when the before and after intervals don't overlap. With 10 to 20 questions that usually takes a move of about 10 to 15 percentage points or more; anything smaller is reported as noise.",
  },
];

// ---- 适合谁（方案 2.1 第 6 条） ----
const FIT = [
  "SaaS, developer tool and DTC brands going global into English-speaking markets, at roughly $30K to $300K in monthly revenue.",
  "Someone on your team can change the website, or you can bring in a developer for the fixes.",
];
const NOT_FIT = [
  "You need guaranteed rankings or guaranteed AI recommendations. No one can honestly promise either.",
  "You want to buy backlinks.",
  "Nobody on your side can change the website.",
];

// ---- FAQ（方案 2.1 第 7 条）：写成单独拿出来也能读懂的句子，AI 能直接引用；页面和 FAQPage JSON-LD 共用这一份 ----
const FAQ: { q: string; a: string }[] = [
  {
    q: "How long does GEO take to show results?",
    a: "The technical score (the 28-check AI website clinic) and the entity score move within the 30 days, because they measure fixes made during the sprint. How often ChatGPT, Perplexity, Gemini or Google AI Mode recommend the brand may not change significantly in 30 days, since each assistant updates on its own schedule. JasonZhu.AI re-tests on day 30 and reports what moved, with sample sizes and intervals.",
  },
  {
    q: "How is GEO different from SEO?",
    a: "SEO is about where your pages rank in search results. GEO (generative engine optimization) is about whether AI assistants such as ChatGPT, Perplexity, Gemini and Google AI Mode can read your site, recognize your brand as an entity, and name or cite it in their answers. The two overlap: Google AI Mode and Perplexity build answers from web search results, so pages that are easy to crawl and rank help both.",
  },
  {
    q: "How do you know which brands an AI assistant recommends?",
    a: "Jason Zhu puts a fixed list of 10 to 20 buyer questions to ChatGPT, Perplexity, Gemini and Google AI Mode, 3 times each, and records for every answer which brands it names and which sites it cites. Results are reported as counts, such as 12 of 12 answers, with a 95% interval computed by question, because repeated answers to the same question are nearly identical.",
  },
  {
    q: "Can a Chinese team work with you in Chinese?",
    a: "Yes. Jason Zhu works in Chinese and English. Calls, documents and the fix list can be in Chinese; the test questions and the page fixes stay in English, the language your buyers ask in.",
  },
  {
    q: "What do you deliver?",
    a: `The ${DIAGNOSTIC_PRICE_TEXT} GEO diagnostic is a PDF report plus a prioritized 14-day fix list, written by hand. The 30-day GEO sprint delivers a pre-test of 10 to 20 buyer questions (each asked 3 times in 4 AI assistants), technical fixes against the clinic's 28 checks, entity work covering consistent brand and founder records, on-site structured data and Google Knowledge Graph disambiguation (Wikidata is only included when a brand already has at least three independent third-party sources), and a day-30 re-test with the same questions.`,
  },
  {
    q: "How much does GEO with JasonZhu.AI cost?",
    a: `The 28-check AI website clinic is free. The one-time GEO diagnostic is ${DIAGNOSTIC_PRICE_TEXT}. The 30-day GEO sprint costs ${SPRINT_PRICE_TEXT} for a fixed scope; it is not a monthly retainer.`,
  },
];

// ---- 案例：本站自己（方案 2.1 第 4 条），读面板数据 ----
/** 案例表只放导语里那四家（Claude 每月才问一次，不放） */
const CASE_ENGINES = ["chatgpt", "perplexity", "gemini_app", "ai_mode"] as const;

/**
 * 案例用哪一次面板：最近一次四家都基本问全的（每家有效回答不少于应问的 90%）。
 * 12-07 那次 Gemini App 只回了 114/312，不拿它当案例。一次都不合格就用最近一次，分母照印。
 */
function caseRun(): PanelRun {
  const runs = crawlerStats.citations.runs.filter((r) => !r.baseline);
  const complete = (r: PanelRun) =>
    CASE_ENGINES.every((id) => {
      const e = r.engines.find((x) => x.engine === id);
      if (!e?.branded || !e.unbranded) return false;
      return e.branded.answers + e.unbranded.answers >= 0.9 * (r.brand_questions + r.unbranded_questions) * e.samples;
    });
  const pick = [...runs].reverse().find(complete) ?? runs[runs.length - 1];
  if (!pick) throw new Error("ai-crawler-stats.json 里没有面板读数，/en/services 的案例没法出");
  return pick;
}

function CaseCell({ cell }: { cell?: Cell }) {
  if (!cell) return <span className="text-gray-600">not asked</span>;
  return (
    <>
      <span className="block font-semibold text-gray-900 tabular-nums">{`${cell.hits}/${cell.answers}`}</span>
      <span className="block text-xs text-gray-600 tabular-nums">
        {`${cell.pct}% `}
        <span className="whitespace-nowrap">{`(${cell.ci_pct[0]} to ${cell.ci_pct[1]}%)`}</span>
      </span>
    </>
  );
}

// ---- 证据（方案 2.1 第 5 条）：数据集和榜单，数字读数据文件 ----
const SKILLS_PAPER = getWorkingPaper("ai-agent-skills-mcp-supply-chain-security-2026");
if (!SKILLS_PAPER) throw new Error("src/lib/research.ts 里找不到 Agent Skills 安全那篇论文，/en/services 的证据卡没法出");

function payTop() {
  return [...paymentsIndex.rankings].sort((a, b) => b.presence_count - a.presence_count)[0];
}

const h2 = "text-2xl sm:text-3xl font-bold tracking-tight text-gray-900";
const intro = "mt-3 max-w-3xl text-base text-gray-700 leading-relaxed";
const section = "mt-20 scroll-mt-20";
const textLink = "font-medium text-[var(--primary-dark)] underline underline-offset-2 hover:text-[var(--primary)]";

const ON_THIS_PAGE = [
  ["#pricing", "Prices"],
  ["#sprint", "The sprint"],
  ["#method", "How I measure"],
  ["#case", "Case"],
  ["#evidence", "Evidence"],
  ["#fit", "Who it's for"],
  ["#faq", "FAQ"],
] as const;

function jsonLd() {
  const audience = {
    "@type": "BusinessAudience",
    audienceType: "SaaS, developer tool and DTC brands selling into English-speaking markets",
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${PAGE_URL}#clinic`,
        name: "AI website clinic (28-check scan)",
        serviceType: "AI search readiness audit",
        description:
          "A free live scan of a website's AI crawler access, JSON-LD entity graph, /llms.txt and server response, scored against 28 checks.",
        url: `${SITE_URL}${CLINIC_PATH}`,
        provider: PERSON_REF,
        offers: {
          "@type": "Offer",
          price: String(GEO_OFFERS.clinic.price),
          priceCurrency: "USD",
          url: `${SITE_URL}${CLINIC_PATH}`,
        },
      },
      {
        "@type": "Service",
        "@id": `${PAGE_URL}#diagnostic`,
        name: "One-time GEO diagnostic",
        serviceType: "Generative engine optimization (GEO) audit",
        description:
          "A hand-written PDF report and prioritized 14-day fix list covering AI crawler access, sitemaps, the Knowledge Graph entity and the buyer questions the client picks. One payment, no retainer.",
        url: `${PAGE_URL}#pricing`,
        provider: PERSON_REF,
        audience,
        offers: {
          "@type": "Offer",
          price: String(GEO_OFFERS.diagnostic.price),
          priceCurrency: "USD",
          url: `${PAGE_URL}#pricing`,
        },
      },
      {
        "@type": "Service",
        "@id": `${PAGE_URL}#sprint`,
        name: "30-day GEO sprint",
        serviceType: "Generative engine optimization (GEO)",
        description:
          "A fixed-scope 30-day project: a pre-test of 10 to 20 buyer questions asked 3 times each in ChatGPT, Perplexity, Gemini and Google AI Mode; technical fixes against 28 checks; entity work on on-site structured data, consistent brand and founder records, and Google Knowledge Graph disambiguation (Wikidata only when the client already has at least three independent third-party sources); and a day-30 re-test with the same questions.",
        url: `${PAGE_URL}#sprint`,
        provider: PERSON_REF,
        audience,
        offers: {
          "@type": "Offer",
          url: `${PAGE_URL}#sprint`,
          priceSpecification: {
            "@type": "PriceSpecification",
            minPrice: GEO_OFFERS.sprint.min,
            maxPrice: GEO_OFFERS.sprint.max,
            priceCurrency: "USD",
          },
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${PAGE_URL}#faq`,
        mainEntity: FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

export default function EnServices() {
  const run = caseRun();
  const rows = CASE_ENGINES.map((id) => run.engines.find((e) => e.engine === id)).filter(
    (e): e is NonNullable<typeof e> => Boolean(e),
  );
  const gpt = rows.find((e) => e.engine === "chatgpt");
  const samples = [...new Set(rows.map((e) => e.samples))];
  const samplesText = samples.length === 1 ? `${samples[0]} times` : "several times";

  const pay = paymentsIndex.methodology;
  const top = payTop();
  const ceo = ceoIndex.summary;
  const ready = readinessIndex;
  const paper = SKILLS_PAPER!;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()) }} />

      {/* Hero */}
      <header className="max-w-4xl">
        <p className="text-sm font-semibold text-[var(--primary-dark)]">Services</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 leading-tight">{H1}</h1>
        <p className="mt-4 max-w-3xl text-lg text-gray-700 leading-relaxed">{LEAD}</p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2">
          {ON_THIS_PAGE.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="rounded-full border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 transition-colors"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* 三档 + 冲刺 + 表单（GeoSprintOffer，英文用 measured 写法） */}
      <section id="pricing" className="mt-14 scroll-mt-20" aria-labelledby="pricing-title">
        <h2 id="pricing-title" className={h2}>
          Three ways to start
        </h2>
        <p className={`${intro} mb-6`}>
          {`Run the free scan yourself, order the ${DIAGNOSTIC_PRICE_TEXT} diagnostic, or book the 30-day sprint. None of them is a monthly retainer.`}
        </p>
        <GeoSprintOffer lang="en" variant="measured" />
      </section>

      {/* 怎么量 */}
      <section id="method" className={section} aria-labelledby="method-title">
        <h2 id="method-title" className={h2}>
          How I measure
        </h2>
        <p className={intro}>
          The same method runs on this site every week and on every client sprint. Here it is in full, so you can check
          the numbers instead of trusting them.
        </p>
        <ol className="mt-8 max-w-3xl space-y-6">
          {METHOD.map((m) => (
            <li key={m.title}>
              <h3 className="text-lg font-semibold text-gray-900">{m.title}</h3>
              <p className="mt-1 text-gray-700 leading-relaxed">{m.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 max-w-3xl rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900">What 30 days can and can&apos;t show</h3>
          <p className="mt-2 text-gray-800 leading-relaxed">
            Your recommendation rate may not change significantly in 30 days: each AI assistant updates on its own
            schedule, and a small question set needs a large move before it counts. Your technical score (the{" "}
            <Link href={CLINIC_PATH} className={textLink}>
              28-check clinic
            </Link>
            ) and your entity score (the{" "}
            <Link href={ENTITY_CHECKER_PATH} className={textLink}>
              entity checker
            </Link>
            ) will move, because they measure the fixes made during the sprint.
          </p>
        </div>
      </section>

      {/* 案例：本站自己 */}
      <section id="case" className={section} aria-labelledby="case-title">
        <h2 id="case-title" className={h2}>
          Case: this site
        </h2>
        <p className={intro}>
          {`Until the first client case studies are published, the only case here is jasonzhu.ai itself, measured with the same weekly panel. ${run.brand_questions} of its questions name the site; ${run.unbranded_questions} don't.`}
        </p>

        <div className="mt-6 max-w-3xl overflow-x-auto rounded-2xl border border-gray-200">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              {`Answers that cite jasonzhu.ai, panel run of ${fmtDay(run.date, "en")}`}
            </caption>
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Assistant
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {`Questions that name JasonZhu.AI (${run.brand_questions})`}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {`Questions that don't (${run.unbranded_questions})`}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.engine} className="border-t border-gray-100 align-top">
                  <th scope="row" className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">
                    {e.label}
                  </th>
                  <td className="px-4 py-3">
                    <CaseCell cell={e.branded} />
                  </td>
                  <td className="px-4 py-3">
                    <CaseCell cell={e.unbranded} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-3xl text-sm text-gray-600 leading-relaxed">
          {`Cells: answers that cite any jasonzhu.ai page / valid answers, then the rate and its 95% interval. Panel run of ${fmtDay(run.date, "en")}: ${run.brand_questions} questions that name the site and ${run.unbranded_questions} that don't, each asked ${samplesText} per assistant. Intervals come from resampling questions. `}
          <Link href="/en/research/ai-crawlers#citations" className={textLink}>
            Every run and the full method
          </Link>
        </p>

        {gpt?.branded && gpt.unbranded && (
          <p className="mt-6 max-w-3xl text-gray-800 leading-relaxed">
            {`When a question names JasonZhu.AI, ChatGPT cites the site in ${gpt.branded.hits} of ${gpt.branded.answers} answers. When it doesn't, ${gpt.unbranded.hits} of ${gpt.unbranded.answers}. Being known and being recommended are two different things, and the gap only shows up when you measure both. That gap is what a sprint works on.`}
          </p>
        )}

        <p className="mt-6 max-w-3xl rounded-xl bg-gray-50 border border-gray-200 px-4 py-3 text-sm text-gray-700 leading-relaxed">
          <span className="font-semibold text-gray-900">Founding case studies:</span>
          {` until the first three client case studies are published, I run the sprint at cost (${usd(500)} to ${usd(1000)}) for brands that agree to a named public case study. Anonymous work is at the regular price, from ${usd(GEO_OFFERS.sprint.min)}.`}
        </p>
      </section>

      {/* 证据 */}
      <section id="evidence" className={section} aria-labelledby="evidence-title">
        <h2 id="evidence-title" className={h2}>
          Evidence: indexes and datasets I publish
        </h2>
        <p className={intro}>
          Public work built with the same methods. Each page states its sample, its method and the date it was run.
        </p>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <article className="rounded-2xl border border-gray-200 bg-white p-6 flex flex-col">
            <p className="text-sm font-medium text-gray-600">{`Monthly AI answer index, ${paymentsIndex.issue}`}</p>
            <h3 className="mt-1 text-lg font-semibold text-gray-900">{paymentsIndex.title.en}</h3>
            <p className="mt-2 text-gray-700 leading-relaxed">
              {`${pay.total_valid_answers} answers from ${pay.engines.length} AI assistants on ${pay.questions_count} buyer questions. Most named: ${top.name}, in ${top.presence_count} of ${pay.total_valid_answers} answers.`}
            </p>
            <Link href="/en/geo/payments-mor" className={`${textLink} mt-auto pt-4`}>
              See the index
            </Link>
          </article>

          <article className="rounded-2xl border border-gray-200 bg-white p-6 flex flex-col">
            <p className="text-sm font-medium text-gray-600">{`Entity index, ${ceoIndex.issue}`}</p>
            <h3 className="mt-1 text-lg font-semibold text-gray-900">{ceoIndex.title.en}</h3>
            <p className="mt-2 text-gray-700 leading-relaxed">
              {`${ceo.total_products} products and ${ceo.unique_ceos} CEOs. ${ceo.kg_mid_ceos} of the ${ceo.unique_ceos} CEOs have a Google Knowledge Graph entry; ${ceo.person_schema_products} of the ${ceo.total_products} product sites declare their CEO in structured data.`}
            </p>
            <Link href="/en/geo/top50-ai-ceos" className={`${textLink} mt-auto pt-4`}>
              See the index
            </Link>
          </article>

          <article className="rounded-2xl border border-gray-200 bg-white p-6 flex flex-col">
            <p className="text-sm font-medium text-gray-600">{`Monthly readiness index, ${ready.issue}`}</p>
            <h3 className="mt-1 text-lg font-semibold text-gray-900">{ready.title.en}</h3>
            <p className="mt-2 text-gray-700 leading-relaxed">
              {`${ready.methodology.total_sites_ok} sites, ${ready.methodology.checks_total} live checks each. Average score ${ready.summary.avg_score} out of 100; ${ready.summary.counts.ai_crawlers_blocked_count} of the ${ready.methodology.total_sites_ok} block AI crawlers.`}
            </p>
            <Link href="/en/geo/ai-readiness-100" className={`${textLink} mt-auto pt-4`}>
              See the index
            </Link>
          </article>

          <article className="rounded-2xl border border-gray-200 bg-white p-6 flex flex-col">
            <p className="text-sm font-medium text-gray-600">{`Working paper and open datasets, ${paper.date.slice(0, 7)}`}</p>
            <h3 className="mt-1 text-lg font-semibold text-gray-900">AI agent skills security grades</h3>
            <p className="mt-2 text-gray-700 leading-relaxed">{paper.title}</p>
            <ul className="mt-3 space-y-1 text-sm text-gray-700">
              {paper.datasetDois.map((d) => (
                <li key={d.doi}>
                  {`${d.label}: `}
                  <a href={d.url} target="_blank" rel="noopener noreferrer" className={textLink}>
                    {`DOI ${d.doi}`}
                  </a>
                </li>
              ))}
            </ul>
            <Link href={`/en/research/${paper.slug}`} className={`${textLink} mt-auto pt-4`}>
              Read the working paper
            </Link>
          </article>
        </div>
      </section>

      {/* 适合谁 */}
      <section id="fit" className={section} aria-labelledby="fit-title">
        <h2 id="fit-title" className={h2}>
          Who this is for
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
            <h3 className="text-lg font-semibold text-gray-900">A good fit</h3>
            <ul className="mt-3 space-y-2 text-gray-800 leading-relaxed">
              {FIT.map((t) => (
                <li key={t} className="flex gap-2">
                  <span aria-hidden="true" className="text-emerald-700 font-bold">
                    ✓
                  </span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
            <h3 className="text-lg font-semibold text-gray-900">Not a fit</h3>
            <ul className="mt-3 space-y-2 text-gray-800 leading-relaxed">
              {NOT_FIT.map((t) => (
                <li key={t} className="flex gap-2">
                  <span aria-hidden="true" className="text-gray-600 font-bold">
                    ✕
                  </span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ（和 JSON-LD 同一份） */}
      <section id="faq" className={section} aria-labelledby="faq-title">
        <h2 id="faq-title" className={h2}>
          FAQ
        </h2>
        <div className="mt-6 max-w-3xl divide-y divide-gray-200 border-y border-gray-200">
          {FAQ.map((f) => (
            <div key={f.q} className="py-5">
              <h3 className="text-lg font-semibold text-gray-900">{f.q}</h3>
              <p className="mt-2 text-gray-700 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 联系 */}
      <section id="contact" className={section} aria-labelledby="contact-title">
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 sm:p-8">
          <h2 id="contact-title" className={h2}>
            Questions first?
          </h2>
          <p className="mt-3 max-w-3xl text-gray-700 leading-relaxed">
            Email, X or WeChat. I usually reply within one business day, in English or Chinese.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <TrackedLink
              href={`mailto:${EMAIL}`}
              event="contact_click"
              params={{ method: "email" }}
              className="inline-flex items-center px-3.5 py-2 rounded-lg bg-[var(--primary)] text-white text-sm font-medium hover:bg-[var(--primary-dark)] transition-colors"
            >
              {`Email ${EMAIL}`}
            </TrackedLink>
            <TrackedLink
              href="https://x.com/GoSailGlobal"
              event="contact_click"
              params={{ method: "x" }}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-3.5 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              DM @GoSailGlobal on X
            </TrackedLink>
            <CopyWechatButton
              wechatId="GoSail_AI"
              isZh={false}
              buttonClassName="inline-flex items-center gap-1.5 px-3.5 py-2 bg-green-700 text-white rounded-lg text-sm font-medium hover:bg-green-800 transition-colors"
            />
          </div>
          <p className="mt-6 max-w-3xl text-sm text-gray-700 leading-relaxed">
            <span className="font-semibold text-gray-900">Who you work with: </span>
            {personBio("en")}
          </p>
        </div>
        <p className="mt-6 max-w-3xl text-sm text-gray-700 leading-relaxed">
          <span className="font-semibold text-gray-900">Other work: </span>
          enterprise AI training, AI app and agent builds, and an AI creator network (MCN) that runs KOL partnerships. If
          that is what you need, email me.
        </p>
      </section>
    </div>
  );
}
