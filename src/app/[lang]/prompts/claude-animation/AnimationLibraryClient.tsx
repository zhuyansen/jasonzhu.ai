"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import CopyPrompt from "../claude-opus-5-5/CopyPrompt";
import CaseMedia from "../chatgpt-images-2-6/CaseMedia";
import CaseVideo from "../claude-opus-5-5/CaseVideo";
import {
  ANIMATION_CATEGORIES, ANIMATION_MODELS, MODEL_LABEL, MODEL_PREVIEW, animationCategoryLabel, animationCaseHref, formatCount,
  type AnimationCaseSlim, type ClaudeModel,
} from "@/lib/animation-prompts-shared";

// 结构和 Gemini 4 库的 GeminiLibraryClient 一样：题材 chips + 模型 pills + 工具筛选 + 只看有提示词 + 排序，挂载后拉全量索引本地筛

const PAGE = 24;
type Sort = "views" | "recent" | "added";

interface Props {
  lang: string;
  initial: AnimationCaseSlim[];
  total: number;
  withPrompt: number;
  categoryCounts: Record<string, number>;
  modelCounts: Record<string, number>;
  /** 收录日期 ≥ 这天的标 NEW（相对库的更新日期算，不看访客时钟） */
  recentStart: string;
}

export default function AnimationLibraryClient({ lang, initial, total, withPrompt, categoryCounts, modelCounts, recentStart }: Props) {
  const isZh = lang === "zh";
  const filterBarRef = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState<AnimationCaseSlim[]>(initial);
  const [category, setCategory] = useState<string>("all");
  const [model, setModel] = useState<string>("all");
  const [tool, setTool] = useState<string>("all");
  const [onlyPrompt, setOnlyPrompt] = useState(false);
  const [sort, setSort] = useState<Sort>("views");
  const [shown, setShown] = useState(PAGE);

  // 首屏 HTML 只带 24 条；挂载后再拉全量精简索引，筛选和排序都在本地做
  useEffect(() => {
    if (initial.length >= total) return;
    fetch("/data/animation-prompts/index.json").then((r) => (r.ok ? r.json() : null)).then((d) => d && setAll(d)).catch(() => {});
  }, [initial.length, total]);

  const list = useMemo(() => {
    const toolLower = tool.toLowerCase();
    const out = all.filter((c) =>
      (category === "all" || c.category === category)
      && (model === "all" || c.models.includes(model as ClaudeModel))
      && (tool === "all" || c.tools.some((t) => t.toLowerCase() === toolLower))
      && (!onlyPrompt || c.prompt));
    const key = sort === "views" ? (c: AnimationCaseSlim) => c.stats.views : sort === "recent" ? (c: AnimationCaseSlim) => Date.parse(c.postedAt) : (c: AnimationCaseSlim) => Date.parse(c.addedAt || c.postedAt);
    return out.sort((a, b) => key(b) - key(a));
  }, [all, category, model, tool, onlyPrompt, sort]);

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-sm border transition-colors cursor-pointer ${active ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`;
  const pill = (active: boolean) =>
    `px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer ${active ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`;
  const reset = () => setShown(PAGE);
  const hasFilter = category !== "all" || model !== "all" || tool !== "all" || onlyPrompt;
  const clearAllFilters = () => {
    setCategory("all");
    setModel("all");
    setTool("all");
    setOnlyPrompt(false);
    reset();
  };
  const scrollToFiltersIfOffscreen = () => {
    const el = filterBarRef.current;
    if (!el) return;
    if (el.getBoundingClientRect().top < 0) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  const toggleCategoryFromCard = (next: string) => {
    setCategory((cur) => (cur === next ? "all" : next));
    reset();
    scrollToFiltersIfOffscreen();
  };
  const toggleModelFromCard = (next: string) => {
    setModel((cur) => (cur === next ? "all" : next));
    reset();
    scrollToFiltersIfOffscreen();
  };
  const toggleToolFromCard = (next: string) => {
    setTool((cur) => (cur.toLowerCase() === next.toLowerCase() ? "all" : next));
    reset();
    scrollToFiltersIfOffscreen();
  };

  return (
    <div ref={filterBarRef} className="scroll-mt-20">
      {/* 动画类型 */}
      <div className="flex flex-wrap gap-2 mb-3">
        <button type="button" className={chip(category === "all")} onClick={() => { setCategory("all"); reset(); }}>
          {isZh ? "全部" : "All"} <span className="opacity-60">{total}</span>
        </button>
        {ANIMATION_CATEGORIES.filter((c) => categoryCounts[c.key]).map((c) => (
          <button type="button" key={c.key} className={chip(category === c.key)} onClick={() => { setCategory(c.key); reset(); }}>
            {c.icon} {isZh ? c.zh : c.en} <span className="opacity-60">{categoryCounts[c.key]}</span>
          </button>
        ))}
      </div>

      {/* 模型 + 当前工具筛选 */}
      <div className="flex flex-wrap items-center gap-1.5 mb-4 text-xs text-gray-500">
        <span className="mr-1">{isZh ? "模型" : "Model"}</span>
        <button type="button" className={pill(model === "all")} onClick={() => { setModel("all"); reset(); }}>{isZh ? "全部" : "All"}</button>
        {ANIMATION_MODELS.filter((m) => modelCounts[m]).map((m) => (
          <button type="button" key={m} className={pill(model === m)} onClick={() => { setModel(m); reset(); }}>
            {MODEL_LABEL[m]} <span className="opacity-70">{modelCounts[m]}</span>
          </button>
        ))}
        {tool !== "all" && (
          <button
            type="button"
            onClick={() => { setTool("all"); reset(); }}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-gray-900 text-white hover:bg-gray-700 transition-colors cursor-pointer"
            title={isZh ? "点击取消工具筛选" : "Clear tool filter"}
          >
            <span>{isZh ? `工具：${tool}` : `Tool: ${tool}`}</span>
            <span aria-hidden="true">×</span>
          </button>
        )}
        {hasFilter && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-1 px-2 py-1 text-xs text-gray-500 hover:text-gray-900 underline underline-offset-2 cursor-pointer"
          >
            {isZh ? "重置筛选" : "Reset"}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        {withPrompt > 0 ? (
          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
            <input type="checkbox" checked={onlyPrompt} onChange={(e) => { setOnlyPrompt(e.target.checked); reset(); }} className="rounded" />
            {isZh ? "只看有提示词的" : "Only with prompts"}
          </label>
        ) : <span />}
        <div className="flex items-center gap-2">
          {hasFilter && (
            <span className="text-xs text-gray-400 tabular-nums">
              {isZh ? `匹配 ${list.length} 个` : `${list.length} matching`}
            </span>
          )}
          <div className="flex gap-1 text-sm">
            {([["views", isZh ? "播放最多" : "Most viewed"], ["recent", isZh ? "最新发布" : "Newest"], ["added", isZh ? "最近收录" : "Recently added"]] as [Sort, string][]).map(([k, label]) => (
              <button type="button" key={k} onClick={() => setSort(k)} className={`px-3 py-1 rounded-lg cursor-pointer ${sort === k ? "bg-gray-100 text-gray-900 font-medium" : "text-gray-500 hover:text-gray-900"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="text-center text-gray-400 py-16">
          <p>{isZh ? "这个组合暂时还没有作品" : "Nothing here yet"}</p>
          {hasFilter && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-3 px-4 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              {isZh ? "清空全部筛选" : "Clear all filters"}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.slice(0, shown).map((c) => {
            const title = isZh ? c.title.zh : c.title.en;
            const href = animationCaseHref(c, lang);
            const isNew = (c.addedAt || "") >= recentStart;
            const isPhotoLead = c.media[0].type === "photo";
            return (
              <article key={c.id} className="rounded-2xl border border-gray-100 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col">
                <div className="relative">
                  {c.media[0].type === "video" ? (
                    <div className="relative aspect-video bg-black">
                      <CaseVideo poster={c.media[0].poster || ""} postUrl={c.url} label={title} isZh={isZh} />
                    </div>
                  ) : isPhotoLead ? (
                    c.prompt ? (
                      <Link href={href} className="block" aria-label={title}>
                        <CaseMedia media={c.media} postUrl={c.url} label={title} isZh={isZh} variant="card" />
                      </Link>
                    ) : (
                      <a href={href} target="_blank" rel="noopener noreferrer" className="block" aria-label={title}>
                        <CaseMedia media={c.media} postUrl={c.url} label={title} isZh={isZh} variant="card" />
                      </a>
                    )
                  ) : (
                    <CaseMedia media={c.media} postUrl={c.url} label={title} isZh={isZh} variant="card" />
                  )}
                  {isNew && <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px] font-bold pointer-events-none">NEW</span>}
                </div>
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <button
                      type="button"
                      onClick={() => toggleCategoryFromCard(c.category)}
                      title={isZh ? `按「${animationCategoryLabel(c.category, lang)}」筛选` : `Filter by ${animationCategoryLabel(c.category, lang)}`}
                      className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                        category === c.category
                          ? "bg-gray-900 text-white"
                          : "bg-gray-50 text-gray-600 hover:bg-gray-200 hover:text-gray-900"
                      }`}
                    >
                      {animationCategoryLabel(c.category, lang)}
                    </button>
                    <span>{formatCount(c.stats.views, lang)} {isZh ? "播放" : "views"}</span>
                    <span>♥ {formatCount(c.stats.likes, lang)}</span>
                    <span className="ml-auto shrink-0" title={isZh ? `发帖 ${c.postedAt.slice(0, 10)} · ${c.addedAt || ""} 收录` : `Posted ${c.postedAt.slice(0, 10)} · added ${c.addedAt || ""}`}>
                      {sort === "added" && c.addedAt ? (isZh ? `${c.addedAt.slice(5)} 收录` : `Added ${c.addedAt.slice(5)}`) : c.postedAt.slice(5, 10)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {c.models.map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => toggleModelFromCard(m)}
                        title={isZh ? `按 ${MODEL_LABEL[m]} 筛选` : `Filter by ${MODEL_LABEL[m]}`}
                        className={`px-2 py-0.5 rounded-full font-medium transition-colors cursor-pointer ${
                          model === m
                            ? "bg-blue-600 text-white"
                            : "bg-orange-50 text-orange-700 hover:bg-orange-100"
                        }`}
                      >
                        {MODEL_LABEL[m]}{MODEL_PREVIEW[m] ? ` · ${isZh ? MODEL_PREVIEW[m]!.zh : MODEL_PREVIEW[m]!.en}` : ""}
                      </button>
                    ))}
                    {/* 作者点名的工具（Remotion、Blender、Manim…），点击即可按工具筛选 */}
                    {c.tools.slice(0, 3).map((t) => {
                      const activeTool = tool.toLowerCase() === t.toLowerCase();
                      return (
                        <button
                          type="button"
                          key={t}
                          onClick={() => toggleToolFromCard(t)}
                          title={isZh ? `按工具「${t}」筛选` : `Filter by tool: ${t}`}
                          className={`px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                            activeTool
                              ? "bg-gray-900 text-white"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900"
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                  {c.prompt ? (
                    <Link href={href} className="font-semibold text-gray-900 leading-snug hover:text-[var(--primary)]">{title}</Link>
                  ) : (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-gray-900 leading-snug hover:text-[var(--primary)]">{title}</a>
                  )}
                  <a href={`https://x.com/${c.author.handle}`} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-500 hover:text-gray-900">
                    @{c.author.handle}
                  </a>
                  {c.prompt ? (
                    <>
                      <Link href={href} className="text-sm text-gray-600 hover:text-gray-900 line-clamp-3 whitespace-pre-line break-words transition-colors">
                        {c.prompt.excerpt}
                      </Link>
                      {(c.group || c.referenceAssets) && (
                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          {c.group && (
                            <Link href={href} className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors">
                              {isZh ? `同款提示词 · ${c.group.size} 个作品` : `Same prompt · ${c.group.size} works`}
                            </Link>
                          )}
                          {c.referenceAssets && (
                            <Link href={href} className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors">
                              {isZh ? "需自备素材" : "Needs your own assets"}
                            </Link>
                          )}
                        </div>
                      )}
                      <div className="mt-auto pt-2 flex items-center gap-2">
                        <CopyPrompt id={c.id} isZh={isZh} dataPath="/data/animation-prompts" />
                        <Link href={href} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50">
                          {isZh ? "看完整提示词" : "Full prompt"}
                        </Link>
                      </div>
                    </>
                  ) : (
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="mt-auto pt-2 text-xs text-gray-400 hover:text-gray-700">
                      {isZh ? "作者没公开提示词 · 去 X 看原帖 ↗" : "No prompt shared · view on X ↗"}
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {shown < list.length && (
        <div className="text-center mt-8">
          <button type="button" onClick={() => setShown((n) => n + PAGE)} className="px-6 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer">
            {isZh ? `加载更多（还有 ${list.length - shown} 个）` : `Load more (${list.length - shown} left)`}
          </button>
        </div>
      )}
    </div>
  );
}
