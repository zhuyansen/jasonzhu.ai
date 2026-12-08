"use client";

// /research/ai-crawlers 的图：纯 HTML/CSS + 轻量客户端交互（不加图表库）。
// 规格照 dataviz：柱子不超过 24px、相邻柱子和堆叠段之间 2px 白缝、柱顶 4px 圆角（底部方角）、细灰网格线；
// 两个以上系列一定有图例；点击柱子可直接看当天明细、点击图例可按类型筛选，下面仍保留完整表格视图。
import { useState } from "react";
import {
  AI_TYPES,
  TYPE_COLOR,
  TYPE_LABEL,
  fmt,
  fmtDay,
  share,
  type Cell,
  type DayRow,
  type Lang,
} from "@/lib/ai-crawler-stats";

const PLOT_H = 200; // 柱区高度（px），桌面和手机一样，x 轴标签在柱区外面
const GAP = 2;

type AiType = (typeof AI_TYPES)[number];

function niceStep(raw: number): number {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= raw) return m * pow;
  return 10 * pow;
}

async function copyWithFallback(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      /* 退回 textarea 降级方案 */
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const el = document.createElement("textarea");
    el.value = value;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.top = "-9999px";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function TypeLegend({
  lang,
  totals,
  activeType = null,
  onSelectType,
}: {
  lang: Lang;
  totals?: Record<string, number>;
  activeType?: AiType | null;
  onSelectType?: (type: AiType | null) => void;
}) {
  const interactive = Boolean(onSelectType);
  return (
    <ul className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-gray-700 mb-3">
      {AI_TYPES.map((t) => {
        const isActive = activeType === t;
        const isDimmed = activeType !== null && !isActive;
        const inner = (
          <>
            <span aria-hidden className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: TYPE_COLOR[t] }} />
            <span>{TYPE_LABEL[t][lang]}</span>
            {totals && <span className="text-gray-500 tabular-nums">{fmt(totals[t])}</span>}
          </>
        );
        return (
          <li key={t}>
            {interactive ? (
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectType?.(isActive ? null : t)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs sm:text-sm cursor-pointer transition-colors ${
                  isActive
                    ? "border-gray-900 bg-gray-900/5 text-gray-900 font-medium"
                    : isDimmed
                      ? "border-gray-200 text-gray-400 opacity-60 hover:opacity-100 hover:border-gray-300"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                {inner}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 mr-2.5">{inner}</span>
            )}
          </li>
        );
      })}
      {interactive && activeType !== null && (
        <li>
          <button
            type="button"
            onClick={() => onSelectType?.(null)}
            className="px-2.5 py-1 rounded-full text-xs text-blue-700 hover:bg-blue-50 cursor-pointer transition-colors"
          >
            {lang === "en" ? "Show all" : "显示全部"}
          </button>
        </li>
      )}
    </ul>
  );
}

/** 每天三类 AI 爬虫的请求数，堆叠柱（下 → 上：AI 搜索、训练、用户触发）。不完整的天半透明，注在图下。 */
export function DailyChart({
  days,
  lang,
  activeType = null,
  selectedIndex,
  onSelectDay,
}: {
  days: DayRow[];
  lang: Lang;
  activeType?: AiType | null;
  selectedIndex?: number | null;
  onSelectDay?: (index: number) => void;
}) {
  const isEn = lang === "en";
  const visibleTypes: readonly AiType[] = activeType ? [activeType] : AI_TYPES;
  const totals = days.map((d) => visibleTypes.reduce((s, t) => s + d[t], 0));
  const max = Math.max(...totals, 1);
  const step = niceStep(max / 3);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const peak = totals.indexOf(max);
  const px = (v: number) => (v / top) * PLOT_H;
  const label = isEn
    ? `Daily AI crawler requests, ${fmtDay(days[0].date, "en")} to ${fmtDay(days[days.length - 1].date, "en")}. Peak ${fmt(max)} on ${fmtDay(days[peak].date, "en")}.`
    : `每天 AI 爬虫请求数，${fmtDay(days[0].date, "zh")}至${fmtDay(days[days.length - 1].date, "zh", false)}，最多一天 ${fmt(max)} 次（${fmtDay(days[peak].date, "zh", false)}）。`;

  return (
    <figure role="img" aria-label={label} className="m-0">
      <div className="flex">
        {/* y 轴刻度 */}
        <div className="relative w-11 shrink-0 text-[11px] text-gray-500 tabular-nums" style={{ height: PLOT_H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-1.5 leading-none" style={{ bottom: px(t), transform: "translateY(50%)" }}>
              {fmt(t)}
            </span>
          ))}
        </div>
        {/* 柱区 */}
        <div className="relative flex-1 min-w-0" style={{ height: PLOT_H }}>
          {ticks.map((t) => (
            <div
              key={t}
              aria-hidden
              className={`absolute inset-x-0 ${t === 0 ? "border-t border-gray-300" : "border-t border-gray-100"}`}
              style={{ bottom: px(t) }}
            />
          ))}
          <div className="absolute inset-0 flex items-end" style={{ gap: GAP }}>
            {days.map((d, i) => {
              const partial = d.coverage !== "full";
              const segs: { t: AiType; v: number }[] = visibleTypes.map((t) => ({ t, v: d[t] })).filter((s) => s.v > 0);
              let bottom = 0;
              const isSelected = selectedIndex === i;
              const tip = `${fmtDay(d.date, lang)}${partial ? (isEn ? " (partial day)" : "（不完整的一天）") : ""}: ${fmt(totals[i])} ${
                isEn ? "AI crawler requests" : "次 AI 爬虫请求"
              } · ${AI_TYPES.map((t) => `${TYPE_LABEL[t][lang]} ${fmt(d[t])}`).join(" · ")}`;
              return (
                <button
                  key={d.date}
                  type="button"
                  title={tip}
                  aria-label={tip}
                  aria-pressed={isSelected}
                  onClick={() => onSelectDay?.(i)}
                  className={`group relative flex-1 h-full min-w-0 p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-t transition-colors ${
                    isSelected ? "bg-blue-50/80" : "hover:bg-gray-100/70"
                  }`}
                >
                  <span className="relative block h-full mx-auto w-full max-w-[24px]">
                    {segs.map((s, j) => {
                      const h = px(s.v);
                      const isTop = j === segs.length - 1;
                      const el = (
                        <span
                          key={s.t}
                          className={`absolute inset-x-0 block transition-opacity ${
                            isSelected ? "ring-1 ring-gray-900/40" : ""
                          }`}
                          style={{
                            bottom,
                            height: Math.max(isTop || h <= GAP * 2 ? h : h - GAP, 0.5),
                            background: TYPE_COLOR[s.t],
                            opacity: partial ? 0.45 : selectedIndex != null && !isSelected ? 0.72 : 1,
                            borderTopLeftRadius: isTop ? 4 : 0,
                            borderTopRightRadius: isTop ? 4 : 0,
                          }}
                        />
                      );
                      bottom += h;
                      return el;
                    })}
                    {(i === peak || isSelected) && totals[i] > 0 && (
                      <span
                        className={`absolute left-1/2 -translate-x-1/2 text-[11px] tabular-nums whitespace-nowrap pointer-events-none ${
                          isSelected ? "font-semibold text-blue-700" : "text-gray-700"
                        }`}
                        style={{ bottom: px(totals[i]) + 4 }}
                      >
                        {fmt(totals[i])}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {/* x 轴：每 7 天标一次 */}
      <div className="flex mt-1.5">
        <div className="w-11 shrink-0" />
        <div className="flex flex-1 min-w-0" style={{ gap: GAP }}>
          {days.map((d, i) => (
            <div key={d.date} className="relative flex-1 min-w-0 h-4">
              {i % 7 === 0 && (
                <span className="absolute left-1/2 -translate-x-1/2 text-[11px] text-gray-500 whitespace-nowrap">
                  {fmtDay(d.date, lang, false)}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

/** 交互式每日图：图例点击筛选类型 + 点击柱子展开当天明细卡片（含前一天/后一天切换）。 */
export function InteractiveDailySection({
  days,
  lang,
  totals,
}: {
  days: DayRow[];
  lang: Lang;
  totals: Record<string, number>;
}) {
  const isEn = lang === "en";
  const allDayTotals = days.map((d) => AI_TYPES.reduce((s, t) => s + d[t], 0));
  const peakIdx = allDayTotals.indexOf(Math.max(...allDayTotals, 0));
  const [activeType, setActiveType] = useState<AiType | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(peakIdx >= 0 ? peakIdx : days.length - 1);

  const day = days[selectedIndex] ?? days[days.length - 1];
  const dayTotal = day ? AI_TYPES.reduce((s, t) => s + day[t], 0) : 0;

  return (
    <div>
      <TypeLegend lang={lang} totals={totals} activeType={activeType} onSelectType={setActiveType} />
      <DailyChart
        days={days}
        lang={lang}
        activeType={activeType}
        selectedIndex={selectedIndex}
        onSelectDay={setSelectedIndex}
      />
      {day && (
        <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-gray-700">
            <span className="font-semibold text-gray-900">
              {fmtDay(day.date, lang)}
              {day.coverage !== "full" ? (isEn ? " (partial)" : "（不完整）") : ""}
            </span>
            <span className="font-semibold text-gray-900 tabular-nums">
              {isEn ? `${fmt(dayTotal)} total` : `合计 ${fmt(dayTotal)} 次`}
            </span>
            {AI_TYPES.map((t) => (
              <span
                key={t}
                className={`inline-flex items-center gap-1 tabular-nums ${
                  activeType && activeType !== t ? "opacity-45" : ""
                }`}
              >
                <span aria-hidden className="inline-block w-2 h-2 rounded-sm" style={{ background: TYPE_COLOR[t] }} />
                <span>{TYPE_LABEL[t][lang]}</span>
                <strong className="font-medium text-gray-900">{fmt(day[t])}</strong>
                <span className="text-gray-400">({share(day[t], dayTotal)})</span>
              </span>
            ))}
          </div>
          <div className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => setSelectedIndex((idx) => Math.max(0, idx - 1))}
              aria-label={isEn ? "Previous day" : "前一天"}
              className="px-2 py-0.5 rounded border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              ←
            </button>
            <button
              type="button"
              disabled={selectedIndex >= days.length - 1}
              onClick={() => setSelectedIndex((idx) => Math.min(days.length - 1, idx + 1))}
              aria-label={isEn ? "Next day" : "后一天"}
              className="px-2 py-0.5 rounded border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 引用格式 / BibTeX 一键复制代码块 */
export function CopySnippet({
  text,
  lang,
  preClassName,
}: {
  text: string;
  lang: Lang;
  preClassName: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  const isEn = lang === "en";

  async function handleCopy() {
    const ok = await copyWithFallback(text);
    setState(ok ? "copied" : "error");
    setTimeout(() => setState("idle"), 2000);
  }

  return (
    <div className="relative group">
      <pre
        onClick={() => {
          const sel = typeof window !== "undefined" ? window.getSelection()?.toString().trim() : "";
          if (!sel) void handleCopy();
        }}
        title={isEn ? "Click to copy" : "点击复制"}
        className={`${preClassName} pr-20 cursor-pointer hover:border-gray-300 transition-colors`}
      >
        {text}
      </pre>
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-2 right-2 px-2.5 py-1 rounded-md border border-gray-200 bg-white/95 text-[11px] font-medium text-gray-700 hover:bg-gray-100 cursor-pointer transition-colors"
      >
        {state === "copied"
          ? isEn ? "Copied ✓" : "已复制 ✓"
          : state === "error"
            ? isEn ? "Failed" : "复制失败"
            : isEn ? "Copy" : "复制"}
      </button>
    </div>
  );
}

/** 表格里的横条：长度按本列最大值，颜色是这一行的类型色（类型另有文字列，不只靠颜色）。数据端 4px 圆角。 */
export function InlineBar({ value, max, color }: { value: number; max: number; color: string }) {
  const w = max ? (value / max) * 100 : 0;
  return (
    <div aria-hidden className="h-2 w-full min-w-[64px]">
      {value > 0 && (
        <div className="h-2 rounded-r-[4px]" style={{ width: `max(${w}%, 2px)`, background: color }} />
      )}
    </div>
  );
}

/** 引用率和 95% 区间：0–100% 的灰轨，浅蓝是区间，深蓝点是命中率（带 2px 白圈） */
export function CiBar({ cell }: { cell: Cell }) {
  const [lo, hi] = cell.ci_pct;
  const p = (cell.hits / cell.answers) * 100;
  return (
    <div aria-hidden className="relative h-3 w-full min-w-[96px]">
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 rounded-full bg-gray-100" />
      <div
        className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full"
        style={{ left: `${lo}%`, width: `max(${hi - lo}%, 2px)`, background: "#9ec5f4" }}
      />
      <div
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-white"
        style={{ left: `${p}%`, background: "#2a78d6" }}
      />
    </div>
  );
}
