"use client";

import { useState, useEffect, useCallback } from "react";

interface AuditRow {
  id: string;
  event_type: "free_audit" | "quota_hit" | "pro_checkout" | "pro_audit" | "email_unlock";
  tier: "anon_free" | "auth_free" | "pro_paid";
  entity_name: string;
  company_name: string;
  domain: string;
  total_score: number | null;
  grade: string | null;
  collision_risk: string | null;
  google_kg_found: boolean | null;
  wikidata_qid: string;
  deepseek_ceo_ok: boolean | null;
  pro_serp_top10_hits: number | null;
  pro_chatgpt_web_ok: boolean | null;
  pro_chatgpt_param_ok: boolean | null;
  gaps: string[] | null;
  amount_cents: number | null;
  quota_code: string | null;
  user_email: string | null;
  is_logged_in: boolean | null;
  lang: string | null;
  source: string | null;
  country: string | null;
  created_at: string;
}

interface Summary {
  totalEvents: number;
  uniqueVisitors: number;
  uniqueEntities: number;
  freeTotal: number;
  freeAnon: number;
  freeAuth: number;
  quotaLoginWall: number;
  quotaPaywall: number;
  proCheckout: number;
  proPaid: number;
  revenueUsd: number;
  avgScore: number;
  gradeCounts: Record<string, number>;
  topEntities: { name: string; count: number }[];
  topDomains: { name: string; count: number }[];
  topGaps: { name: string; count: number }[];
  countries: { name: string; count: number }[];
  sources: { name: string; count: number }[];
}

const EVENT_LABELS: Record<string, { label: string; cls: string }> = {
  free_audit: { label: "免费体检", cls: "bg-blue-100 text-blue-800" },
  quota_hit: { label: "触发限额", cls: "bg-amber-100 text-amber-800" },
  email_unlock: { label: "留邮箱换 3 次", cls: "bg-teal-100 text-teal-800" },
  pro_checkout: { label: "发起$1结账", cls: "bg-purple-100 text-purple-800" },
  pro_audit: { label: "已付$1 Pro", cls: "bg-emerald-100 text-emerald-800" },
};

const TIER_LABELS: Record<string, string> = {
  anon_free: "未登录免费",
  auth_free: "已登录免费",
  pro_paid: "$1 Pro",
};

function authHeaders() {
  return { Authorization: `Bearer ${sessionStorage.getItem("admin_token") || ""}` };
}

export default function EntityAuditsTab() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sp = new URLSearchParams({
        page: String(page),
        size: String(pageSize),
      });
      if (q.trim()) sp.set("q", q.trim());
      if (eventFilter) sp.set("event", eventFilter);
      if (tierFilter) sp.set("tier", tierFilter);

      const res = await fetch(`/api/admin/entity-audits?${sp.toString()}`, {
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to load entity audit logs");
        return;
      }
      setRows(data.rows || []);
      setSummary(data.summary || null);
      setTotalCount(data.count || 0);
    } catch {
      setError("Network error loading entity audit logs");
    } finally {
      setLoading(false);
    }
  }, [page, q, eventFilter, tierFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleExportCsv() {
    const sp = new URLSearchParams({ export: "csv" });
    if (q.trim()) sp.set("q", q.trim());
    if (eventFilter) sp.set("event", eventFilter);
    if (tierFilter) sp.set("tier", tierFilter);
    const res = await fetch(`/api/admin/entity-audits?${sp.toString()}`, {
      headers: authHeaders(),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `entity-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Funnel KPI Cards */}
      {summary && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">独立访客 / 实体</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {summary.uniqueVisitors}
                <span className="text-sm font-normal text-gray-400"> / {summary.uniqueEntities}</span>
              </p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">免费体检 (未登/已登)</p>
              <p className="text-2xl font-bold text-blue-700 mt-1">
                {summary.freeTotal}
                <span className="text-xs font-normal text-gray-500 ml-1">
                  ({summary.freeAnon}/{summary.freeAuth})
                </span>
              </p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">触发登录墙</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{summary.quotaLoginWall}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">触发付费墙</p>
              <p className="text-2xl font-bold text-orange-600 mt-1">{summary.quotaPaywall}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">发起 $1 结账</p>
              <p className="text-2xl font-bold text-purple-700 mt-1">{summary.proCheckout}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">已付 $1 Pro / 收入</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {summary.proPaid}
                <span className="text-sm font-semibold text-emerald-600 ml-1">
                  (${summary.revenueUsd.toFixed(2)})
                </span>
              </p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500">用户实测均分</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {summary.avgScore}
                <span className="text-xs font-normal text-gray-400"> / 100</span>
              </p>
            </div>
          </div>

          {/* Breakdown Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                热门被检实体 Top 10
              </h3>
              {summary.topEntities.length === 0 ? (
                <p className="text-xs text-gray-400">暂无数据</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {summary.topEntities.map((x) => (
                    <li key={x.name} className="flex justify-between">
                      <span className="text-gray-800 truncate">{x.name}</span>
                      <span className="font-mono text-gray-500">{x.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                高频实体缺口 Top 10
              </h3>
              {summary.topGaps.length === 0 ? (
                <p className="text-xs text-gray-400">暂无数据</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {summary.topGaps.map((x) => (
                    <li key={x.name} className="flex justify-between">
                      <span className="text-gray-800 truncate">{x.name}</span>
                      <span className="font-mono text-rose-600">{x.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                来源页 &amp; 国家/地区分布
              </h3>
              <div className="space-y-2 text-sm">
                <div>
                  <p className="text-xs text-gray-400 mb-1">入口页面</p>
                  <div className="flex flex-wrap gap-1.5">
                    {summary.sources.map((s) => (
                      <span
                        key={s.name}
                        className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-xs font-mono"
                      >
                        {s.name}: {s.count}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1">国家/地区</p>
                  <div className="flex flex-wrap gap-1.5">
                    {summary.countries.map((c) => (
                      <span
                        key={c.name}
                        className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-mono"
                      >
                        {c.name}: {c.count}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Filter & Export Bar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          placeholder="搜索实体名 / 公司 / 域名 / 邮箱..."
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-md w-64"
        />
        <select
          value={eventFilter}
          onChange={(e) => {
            setEventFilter(e.target.value);
            setPage(0);
          }}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white"
        >
          <option value="">全部事件</option>
          <option value="free_audit">免费体检</option>
          <option value="quota_hit">触发限额</option>
          <option value="email_unlock">留邮箱换 3 次</option>
          <option value="pro_checkout">发起 $1 结账</option>
          <option value="pro_audit">已付 $1 Pro</option>
        </select>
        <select
          value={tierFilter}
          onChange={(e) => {
            setTierFilter(e.target.value);
            setPage(0);
          }}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-md bg-white"
        >
          <option value="">全部分层</option>
          <option value="anon_free">未登录免费</option>
          <option value="auth_free">已登录免费</option>
          <option value="pro_paid">$1 Pro</option>
        </select>
        <button
          onClick={fetchData}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-100"
        >
          刷新
        </button>
        <button
          onClick={handleExportCsv}
          className="ml-auto px-4 py-1.5 text-sm font-medium bg-gray-900 text-white rounded-md hover:bg-gray-800"
        >
          导出全量 CSV ({totalCount})
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Detail Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200 text-left text-xs text-gray-500 uppercase">
            <tr>
              <th className="px-3 py-2.5">时间</th>
              <th className="px-3 py-2.5">事件 / 分层</th>
              <th className="px-3 py-2.5">实体 / 公司 / 域名</th>
              <th className="px-3 py-2.5">得分</th>
              <th className="px-3 py-2.5">图谱 / DeepSeek / Pro</th>
              <th className="px-3 py-2.5">用户 / 国家 / 来源</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  加载中...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  暂无匹配记录
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const ev = EVENT_LABELS[r.event_type] || {
                  label: r.event_type,
                  cls: "bg-gray-100 text-gray-700",
                };
                return (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2.5 whitespace-nowrap text-xs text-gray-500 font-mono">
                      {new Date(r.created_at).toLocaleString("zh-CN", {
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${ev.cls}`}>
                        {ev.label}
                      </span>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {TIER_LABELS[r.tier] || r.tier}
                        {r.quota_code ? ` · ${r.quota_code}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-gray-900">{r.entity_name}</div>
                      <div className="text-xs text-gray-500">
                        {[r.company_name, r.domain].filter(Boolean).join(" · ") || "—"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {r.total_score !== null ? (
                        <span className="font-mono font-bold text-gray-900">
                          {r.total_score} <span className="text-xs text-gray-500">({r.grade})</span>
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-gray-600 space-y-0.5">
                      {r.event_type === "free_audit" || r.event_type === "pro_audit" ? (
                        <>
                          <div>
                            KG:{r.google_kg_found ? "✓" : "✗"} · WD:{r.wikidata_qid || "✗"} · DS:
                            {r.deepseek_ceo_ok === null ? "—" : r.deepseek_ceo_ok ? "✓" : "✗"}
                          </div>
                          {r.event_type === "pro_audit" && (
                            <div className="text-emerald-700 font-medium">
                              SERP:{r.pro_serp_top10_hits ?? "—"}/10 · ChatGPT(网/盲):
                              {r.pro_chatgpt_web_ok ? "✓" : "✗"}/{r.pro_chatgpt_param_ok ? "✓" : "✗"} · $
                              {((r.amount_cents || 0) / 100).toFixed(2)}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-gray-600">
                      <div className="truncate max-w-[180px]">{r.user_email || "匿名访客"}</div>
                      <div className="text-[11px] text-gray-400">
                        {[r.country || "?", r.lang, r.source].filter(Boolean).join(" · ")}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalCount > pageSize && (
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>
            共 {totalCount} 条，当前第 {page + 1} / {Math.ceil(totalCount / pageSize)} 页
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1 border rounded disabled:opacity-40"
            >
              上一页
            </button>
            <button
              disabled={(page + 1) * pageSize >= totalCount}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 border rounded disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
