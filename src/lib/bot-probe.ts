/**
 * AI 爬虫测试请求的判定和计分（实体检查器用）。
 * 我们是带着爬虫的 UA 从自己的服务器去请求，不是真爬虫，所以只说「拒绝了测试请求」，不说「拦截了 AI 爬虫」。
 * 超时、连不上（status 0）是「没测出来」，不算拒绝：2026-12 的 Top 50 榜就是把 9 个超时算成了拦截（PR #71 更正）。
 */
export interface BotProbe {
  bot: string;
  /** HTTP 状态码；0 = 超时或连不上 */
  status: number;
  /** 对方回了话，但拒绝了这次测试请求（非 200 或人机验证页） */
  blocked: boolean;
  /** 重试后仍然超时或连不上，没测出来 */
  untested?: boolean;
  cfMitigated: boolean;
}

export function toBotProbe(bot: string, res: { status: number; challenge: boolean; cfMitigated: boolean }): BotProbe {
  const untested = res.status === 0;
  return {
    bot,
    status: res.status,
    blocked: !untested && (res.status !== 200 || res.challenge),
    ...(untested ? { untested: true } : {}),
    cfMitigated: res.cfMitigated,
  };
}

const PROBE_POINTS: Record<string, number> = { "OAI-SearchBot": 4, PerplexityBot: 4, "Claude-SearchBot": 3 };

/**
 * 第 4 项（满分 20）：robots.txt 6 分 + 三个爬虫 4/4/3 分 + llms.txt 3 分。
 * 有的爬虫没测出来：不算它的分，按测出来的部分折算到 20 分。
 * 三个都没测出来：站可能整个打不开，不折算，这 11 分就是没拿到。
 */
export function scoreCrawlerAccess(p: { robotsAllowed: number; llmsTxt: boolean; probes: BotProbe[] }): number {
  const robots = p.robotsAllowed === 4 ? 6 : p.robotsAllowed >= 2 ? 3 : p.robotsAllowed >= 1 ? 1 : 0;
  let earned = robots + (p.llmsTxt ? 3 : 0);
  let untested = 0;
  for (const probe of p.probes) {
    const pts = PROBE_POINTS[probe.bot] ?? 0;
    if (probe.untested) untested += pts;
    else if (!probe.blocked) earned += pts;
  }
  const allUntested = p.probes.length > 0 && p.probes.every((x) => x.untested);
  const max = allUntested ? 20 : 20 - untested;
  return Math.min(20, Math.round((earned * 20) / max));
}

export function crawlerFindings(probes: BotProbe[], robotsAllowed: number): { zh: string; en: string }[] {
  const out: { zh: string; en: string }[] = [];
  const names = (list: BotProbe[]) => list.map((b) => `${b.bot} (HTTP ${b.status}${b.cfMitigated ? ", Cloudflare" : ""})`);
  const refused = probes.filter((b) => b.blocked);
  const untested = probes.filter((b) => b.untested);
  const ok = probes.filter((b) => !b.blocked && !b.untested);
  if (ok.length === probes.length) {
    out.push({
      zh: `OAI-SearchBot、PerplexityBot、Claude-SearchBot 的测试请求全部返回 HTTP 200；robots.txt 允许 ${robotsAllowed}/4 个搜索爬虫`,
      en: `Test requests as OAI-SearchBot, PerplexityBot & Claude-SearchBot all returned HTTP 200; robots.txt allows ${robotsAllowed}/4 search bots`,
    });
  }
  if (refused.length > 0) {
    out.push({
      zh: `拒绝了测试请求：${names(refused).join("、")}。这是从我们的服务器带爬虫 UA 发的请求，真爬虫来自官方公布的 IP，可能照样放行；请到防火墙日志里核对`,
      en: `Refused our test request: ${names(refused).join(", ")}. We send the bot's user agent from our own server; the real bots use published IPs and may still get through, so check your firewall logs`,
    });
  }
  if (untested.length > 0) {
    const list = untested.map((b) => b.bot);
    const all = untested.length === probes.length;
    out.push({
      zh: `没测出来（重试后仍超时或连不上）：${list.join("、")}。这不等于被拦截${all ? "，建议过一会儿再测" : "，没有计入得分"}`,
      en: `Could not be tested (no response after a retry): ${list.join(", ")}. This does not mean they are blocked${all ? "; try again later" : ", and it is left out of the score"}`,
    });
  }
  return out;
}
