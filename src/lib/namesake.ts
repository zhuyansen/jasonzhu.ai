/**
 * 判断一条 Google Knowledge Graph / Wikidata 词条是不是要查的那个人。
 * 起因（2026-12-23）：查 Genspark 的 Eric Jing，「CEO of Ant Financial Services Group」因为带 CEO 就被当成他本人，还加了分。
 */
export type EntryMatch = "confirmed" | "generic" | "unconfirmed";

const GENERIC =
  /\b(ceo|chief executive|founder|co-?founder|entrepreneur|executive|software|tech(?:nology)?|billionaire|investor|business(?:man|person|woman| magnate)?|industrialist|ai researcher|(?:computer|data) scientist)\b|企业家|创始人|首席执行官|商人/i;

/** 「CEO of X」「X 的创始人」：词条点名了某家公司。president / head / director 不算，会误伤「President of the United States」 */
const NAMES_AN_ORG =
  /\b(?:ceo|chief executive(?: officer)?|(?:co-?)?founder|chair(?:man|woman|person)?)\b(?:[\s,/&-]+(?:and|ceo|chief executive(?: officer)?|(?:co-?)?founder|chair(?:man|woman|person)?|president|director))*\s+(?:of|at)\s+(?!(?:an?|several|multiple|various|the (?:company|firm|startup))\b)\S|\S(?:公司|集团|科技)?(?:的)?(?:联合)?(?:创始人|首席执行官|董事长)/i;

/** 公司名拆成可比对的词：「MainFunc (Genspark)」→ mainfunc、genspark；域名主体也算 */
export function companyTerms(...names: (string | null | undefined)[]): string[] {
  const out = names
    .flatMap((n) => (n || "").toLowerCase().split(/[()/|,（）、]+/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  return Array.from(new Set(out));
}

const mentions = (text: string, term: string) => {
  if (/[^\x00-\x7f]/.test(term)) return text.includes(term);
  const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}($|[^a-z0-9])`, "i").test(text);
};

/**
 * confirmed：词条提到了这家公司。
 * generic：没提公司，只写了「American entrepreneur」这类，和要查的人不冲突，沿用原规则算命中。
 * unconfirmed：点名了别的公司，或者不是商业、技术领域的人。可能是同名的另一个人（蚂蚁的 Eric Jing），
 *   也可能是本人但词条旧了（OpenRouter 的 Alex Atallah 被写成 Co-Founder of OpenSea），分不出来，所以不计分、照实说。
 * 没填公司、域名时没法区分，只要像商业、技术人物就算 generic。
 */
export function matchEntry(description: string, detail: string, companies: string[]): EntryMatch {
  const all = `${description} ${detail}`.toLowerCase();
  if (companies.some((c) => mentions(all, c))) return "confirmed";
  if (!GENERIC.test(all)) return "unconfirmed";
  if (companies.length > 0 && NAMES_AN_ORG.test(description)) return "unconfirmed";
  return "generic";
}

export interface UnconfirmedEntry {
  source: "Google Knowledge Graph" | "Wikidata";
  name: string;
  description: string;
}

export function unconfirmedFinding(e: UnconfirmedEntry, company: string): { zh: string; en: string } {
  return {
    zh: `${e.source} 里这个名字的词条是「${e.name}：${e.description}」，没提到${company ? ` ${company}` : "你填的公司"}，没法确认是不是同一个人，所以不计分。是本人，说明词条该更新；不是，就是撞名`,
    en: `${e.source} has an entry under this name: "${e.name}: ${e.description}". It does not mention ${company || "the company you entered"}, so we cannot confirm it is the same person and did not count it. If it is, the entry needs updating; if not, it is a namesake`,
  };
}
