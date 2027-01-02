"use client";

import { useState } from "react";
import { track } from "@/lib/track";

interface Tool {
  name: string;
  description: string;
  category: string;
  url: string;
  tags: string[];
  xUrl?: string;
}

// 带邀请码、有返佣的推荐链接（网址里有 ?aff= / ?ref= / ?via= 这类参数）：渲染成 rel="sponsored"（Google 对推广链接的要求）。
// 按网址判断，不在字典里加标记：整份字典会进每个页面的 RSC 数据，改字典等于改所有页面（含 GEO 实验的冻结页）。
const REFERRAL_PARAM = /[?&](aff|aff_id|ref|via|invite|referral|fpr)=/i;

function partnerOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "tools";
  }
}

interface ToolsClientProps {
  tools: Tool[];
  categories: string[];
  lang: string;
}

export default function ToolsClient({ tools, categories, lang }: ToolsClientProps) {
  const isZh = lang === "zh";
  const allLabel = categories[0]; // "All" or "全部" is always first
  const [activeCategory, setActiveCategory] = useState(allLabel);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const filtered = tools.filter((t) => {
    if (activeCategory !== allLabel && t.category !== activeCategory) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });

  return (
    <>
      {/* Search & Category filter */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isZh ? "按名称、标签或用途搜索工具…" : "Search tools by name, tag, or use case…"
            }
            aria-label={isZh ? "搜索工具" : "Search tools"}
            className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[var(--primary)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={isZh ? "清空搜索" : "Clear search"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
        <p className="text-xs text-gray-400 tabular-nums">
          {isZh
            ? `共显示 ${filtered.length} / ${tools.length} 个工具`
            : `Showing ${filtered.length} of ${tools.length} tools`}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
              activeCategory === cat
                ? "bg-[var(--primary)] text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tools grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-8 text-center text-sm text-gray-500">
          {isZh ? "没有匹配的工具，" : "No matching tools. "}
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveCategory(allLabel);
            }}
            className="font-medium text-[var(--primary)] hover:underline cursor-pointer"
          >
            {isZh ? "重置筛选" : "Reset filters"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((tool) => (
            <div
              key={tool.name}
              className="group relative block bg-white rounded-xl border border-gray-100 p-6 hover:border-gray-300 hover:shadow-sm transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between mb-3">
                <a
                  href={tool.url}
                  target="_blank"
                  rel={REFERRAL_PARAM.test(tool.url) ? "sponsored noopener noreferrer" : "noopener noreferrer"}
                  onClick={() => {
                    if (REFERRAL_PARAM.test(tool.url)) {
                      track("referral_click", { partner: partnerOf(tool.url), slug: "tools" });
                    }
                  }}
                  onAuxClick={(e) => {
                    if (e.button === 1 && REFERRAL_PARAM.test(tool.url)) {
                      track("referral_click", { partner: partnerOf(tool.url), slug: "tools" });
                    }
                  }}
                  className="text-lg font-semibold text-gray-900 group-hover:text-[var(--primary)] transition-colors after:absolute after:inset-0 after:rounded-xl after:content-['']"
                >
                  {tool.name}
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block text-xs font-normal text-gray-300 group-hover:text-[var(--primary)] transition-colors"
                  >
                    ↗
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveCategory(tool.category)}
                  title={isZh ? `筛选「${tool.category}」` : `Filter by ${tool.category}`}
                  className="relative z-10 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-800 shrink-0 ml-2 transition-colors cursor-pointer"
                >
                  {tool.category}
                </button>
              </div>
              <p className="text-sm text-gray-500 leading-relaxed mb-3">
                {tool.description.replace(/\s*X:\s*@\w+\s*$/, "")}
              </p>
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap gap-1">
                  {tool.tags.map((tag) => (
                    <span key={tag} className="text-xs text-gray-400">
                      #{tag}
                    </span>
                  ))}
                </div>
                {tool.xUrl && (
                  <a
                    href={tool.xUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative z-10 text-gray-400 hover:text-gray-900 transition-colors shrink-0 ml-2"
                    title="X / Twitter"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
