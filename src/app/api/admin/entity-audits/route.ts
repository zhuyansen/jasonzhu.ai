import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "private, no-store" };

interface AuditLogRow {
  id: string;
  event_type: string;
  tier: string;
  entity_name: string;
  company_name: string;
  alt_name: string;
  role: string;
  domain: string;
  total_score: number | null;
  grade: string | null;
  collision_risk: string | null;
  google_kg_found: boolean | null;
  google_kg_mid: string;
  wikidata_qid: string;
  has_person_schema: boolean | null;
  ai_bots_blocked: boolean | null;
  deepseek_ceo_ok: boolean | null;
  deepseek_co_ok: boolean | null;
  pro_serp_top10_hits: number | null;
  pro_chatgpt_web_ok: boolean | null;
  pro_chatgpt_param_ok: boolean | null;
  gaps: string[] | null;
  stripe_session_id: string | null;
  amount_cents: number | null;
  quota_code: string | null;
  user_email: string | null;
  is_logged_in: boolean | null;
  lang: string | null;
  source: string | null;
  ip_hash: string | null;
  country: string | null;
  referrer: string | null;
  created_at: string;
}

const SELECT_COLS = [
  "id",
  "event_type",
  "tier",
  "entity_name",
  "company_name",
  "alt_name",
  "role",
  "domain",
  "total_score",
  "grade",
  "collision_risk",
  "google_kg_found",
  "google_kg_mid",
  "wikidata_qid",
  "has_person_schema",
  "ai_bots_blocked",
  "deepseek_ceo_ok",
  "deepseek_co_ok",
  "pro_serp_top10_hits",
  "pro_chatgpt_web_ok",
  "pro_chatgpt_param_ok",
  "gaps",
  "stripe_session_id",
  "amount_cents",
  "quota_code",
  "user_email",
  "is_logged_in",
  "lang",
  "source",
  "ip_hash",
  "country",
  "referrer",
  "created_at",
].join(", ");

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function buildCsv(rows: AuditLogRow[]): string {
  const cols: (keyof AuditLogRow)[] = [
    "created_at",
    "event_type",
    "tier",
    "entity_name",
    "company_name",
    "domain",
    "total_score",
    "grade",
    "collision_risk",
    "google_kg_found",
    "google_kg_mid",
    "wikidata_qid",
    "has_person_schema",
    "ai_bots_blocked",
    "deepseek_ceo_ok",
    "deepseek_co_ok",
    "pro_serp_top10_hits",
    "pro_chatgpt_web_ok",
    "pro_chatgpt_param_ok",
    "gaps",
    "quota_code",
    "amount_cents",
    "stripe_session_id",
    "user_email",
    "is_logged_in",
    "lang",
    "source",
    "country",
    "ip_hash",
    "referrer",
  ];
  const header = cols.join(",");
  const lines = rows.map((r) =>
    cols
      .map((c) => {
        const val = r[c];
        if (Array.isArray(val)) return csvEscape(val.join("; "));
        return csvEscape(val);
      })
      .join(",")
  );
  return "\uFEFF" + [header, ...lines].join("\n");
}

function topCounts(map: Map<string, number>, limit = 10) {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export async function GET(request: NextRequest) {
  const authError = checkAuth(request);
  if (authError) return authError;

  const sp = request.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim();
  const eventType = (sp.get("event") || "").trim();
  const tier = (sp.get("tier") || "").trim();
  const exportFmt = (sp.get("export") || "").trim();

  const supabase = getSupabase();

  const buildQuery = (columns: string, opts?: { count: "exact"; head: true }) => {
    let query = supabase.from("entity_audit_logs").select(columns, opts);
    if (eventType) query = query.eq("event_type", eventType);
    if (tier) query = query.eq("tier", tier);
    if (q) {
      const safe = q.replace(/[%_,]/g, "");
      query = query.or(
        `entity_name.ilike.%${safe}%,company_name.ilike.%${safe}%,domain.ilike.%${safe}%,user_email.ilike.%${safe}%`
      );
    }
    return query;
  };

  if (exportFmt === "csv" || exportFmt === "json") {
    const allRows: AuditLogRow[] = [];
    for (let from = 0; from < 10000; from += 1000) {
      const { data, error } = await buildQuery(SELECT_COLS)
        .order("created_at", { ascending: false })
        .range(from, from + 999);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500, headers: HEADERS });
      }
      const batch = (data ?? []) as unknown as AuditLogRow[];
      allRows.push(...batch);
      if (batch.length < 1000) break;
    }
    if (exportFmt === "csv") {
      const csv = buildCsv(allRows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          ...HEADERS,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="entity-audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }
    return NextResponse.json({ count: allRows.length, rows: allRows }, { headers: HEADERS });
  }

  const page = Math.max(0, Number(sp.get("page") || 0));
  const size = Math.min(200, Math.max(1, Number(sp.get("size") || 50)));

  const [
    { count, error: countError },
    { data: pageRows, error: rowsError },
    { data: aggRows, error: aggError },
  ] = await Promise.all([
    buildQuery("*", { count: "exact", head: true }),
    buildQuery(SELECT_COLS)
      .order("created_at", { ascending: false })
      .range(page * size, page * size + size - 1),
    supabase
      .from("entity_audit_logs")
      .select(
        "event_type, tier, entity_name, domain, total_score, grade, gaps, amount_cents, quota_code, ip_hash, country, source, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5000),
  ]);

  if (countError || rowsError || aggError) {
    return NextResponse.json(
      { error: (countError || rowsError || aggError)?.message || "Query failed" },
      { status: 500, headers: HEADERS }
    );
  }

  const statsRows = (aggRows ?? []) as unknown as AuditLogRow[];
  let freeAnon = 0;
  let freeAuth = 0;
  let quotaLoginWall = 0;
  let quotaPaywall = 0;
  let proCheckout = 0;
  let proPaid = 0;
  let revenueCents = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  const gradeCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const entityMap = new Map<string, number>();
  const domainMap = new Map<string, number>();
  const gapMap = new Map<string, number>();
  const countryMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const uniqueIps = new Set<string>();
  const uniqueEntities = new Set<string>();

  for (const r of statsRows) {
    if (r.ip_hash) uniqueIps.add(r.ip_hash);
    const eName = (r.entity_name || "").trim();
    if (eName) uniqueEntities.add(eName.toLowerCase());

    if (r.event_type === "free_audit") {
      if (r.tier === "auth_free") freeAuth++;
      else freeAnon++;
    } else if (r.event_type === "quota_hit") {
      if (r.quota_code === "UPGRADE_REQUIRED") quotaPaywall++;
      else quotaLoginWall++;
    } else if (r.event_type === "pro_checkout") {
      proCheckout++;
    } else if (r.event_type === "pro_audit") {
      proPaid++;
      revenueCents += Number(r.amount_cents || 0);
    }

    if (r.event_type === "free_audit" || r.event_type === "pro_audit") {
      if (typeof r.total_score === "number") {
        scoreSum += r.total_score;
        scoreCount++;
      }
      if (r.grade && r.grade in gradeCounts) {
        gradeCounts[r.grade]++;
      }
      if (eName) entityMap.set(eName, (entityMap.get(eName) || 0) + 1);
      if (r.domain) domainMap.set(r.domain, (domainMap.get(r.domain) || 0) + 1);
      if (Array.isArray(r.gaps)) {
        for (const g of r.gaps) {
          if (g) gapMap.set(g, (gapMap.get(g) || 0) + 1);
        }
      }
    }

    if (r.country) countryMap.set(r.country, (countryMap.get(r.country) || 0) + 1);
    if (r.source) sourceMap.set(r.source, (sourceMap.get(r.source) || 0) + 1);
  }

  return NextResponse.json(
    {
      count: count ?? 0,
      rows: pageRows ?? [],
      summary: {
        totalEvents: statsRows.length,
        uniqueVisitors: uniqueIps.size,
        uniqueEntities: uniqueEntities.size,
        freeTotal: freeAnon + freeAuth,
        freeAnon,
        freeAuth,
        quotaLoginWall,
        quotaPaywall,
        proCheckout,
        proPaid,
        revenueUsd: Number((revenueCents / 100).toFixed(2)),
        avgScore: scoreCount > 0 ? Number((scoreSum / scoreCount).toFixed(1)) : 0,
        gradeCounts,
        topEntities: topCounts(entityMap, 10),
        topDomains: topCounts(domainMap, 10),
        topGaps: topCounts(gapMap, 10),
        countries: topCounts(countryMap, 8),
        sources: topCounts(sourceMap, 6),
      },
    },
    { headers: HEADERS }
  );
}
