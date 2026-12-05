"use client";

import React, { useEffect, useState } from "react";
import { HEARD_FROM_NOTE_MAX, isAiHeardFrom } from "@/lib/heard-from";
import { track } from "@/lib/track";

const QUICK_OPTIONS = [
  { value: "chatgpt", zh: "ChatGPT", en: "ChatGPT" },
  { value: "claude", zh: "Claude", en: "Claude" },
  { value: "perplexity", zh: "Perplexity", en: "Perplexity" },
  { value: "gemini", zh: "Google AI / Gemini", en: "Google AI / Gemini" },
  { value: "deepseek", zh: "DeepSeek", en: "DeepSeek" },
  { value: "x", zh: "X (Twitter)", en: "X (Twitter)" },
  { value: "google", zh: "Google 搜索", en: "Google Search" },
  { value: "friend", zh: "朋友 / 社群", en: "Friend / Community" },
  { value: "other", zh: "其他", en: "Other" },
] as const;

const STORAGE_KEY = "jz_attribution_answered_v1";

interface Props {
  lang: "zh" | "en";
  surface: "entity_pro_success" | "entity_free_welcome" | "dashboard_welcome";
  sessionId?: string;
  compact?: boolean;
}

/**
 * 1-question AI attribution micro-survey ("How did you hear about us?").
 * Surfaces on Pro checkout success and signed-in welcome views to capture
 * dark-funnel AI recommendations that lose Referer/UTM in GA4.
 */
export default function QuickAttributionBanner({
  lang,
  surface,
  sessionId,
  compact = false,
}: Props) {
  const isZh = lang === "zh";
  const [hidden, setHidden] = useState(true);
  const [selected, setSelected] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      const done = window.localStorage.getItem(STORAGE_KEY);
      if (!done) setHidden(false);
    } catch {
      setHidden(false);
    }
  }, []);

  if (hidden) return null;

  const isAi = isAiHeardFrom(selected);
  const isOther = selected === "other";

  async function submitChoice(choice: string, extraNote = "") {
    setSubmitting(true);
    try {
      await fetch("/api/attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heard_from: choice,
          heard_from_note: extraNote || undefined,
          ai_prompt: isAiHeardFrom(choice) && extraNote ? extraNote : undefined,
          surface,
          lang,
          session_id: sessionId,
        }),
      });
      track("ai_attribution_submitted", {
        heard_from: choice,
        surface,
        has_prompt: Boolean(extraNote.trim()),
      });
    } catch {
      // non-fatal
    } finally {
      setSubmitting(false);
      setSubmitted(true);
      try {
        window.localStorage.setItem(STORAGE_KEY, choice);
      } catch {
        // ignore
      }
    }
  }

  function handleDismiss() {
    setHidden(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, "dismissed");
    } catch {
      // ignore
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-800 flex items-center justify-between gap-2">
        <span>
          {isZh
            ? "感谢反馈！这帮我们持续追踪来自 ChatGPT / Claude / Perplexity 等渠道的真实体验。"
            : "Thanks for sharing! This helps us measure real AI search referrals accurately."}
        </span>
        <button
          type="button"
          onClick={() => setHidden(true)}
          className="text-emerald-700 hover:text-emerald-900 font-medium cursor-pointer shrink-0"
        >
          {isZh ? "收起" : "Close"}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50/70 via-white to-emerald-50/50 ${
        compact ? "p-3.5" : "p-4"
      } space-y-2.5`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-gray-900">
            {isZh
              ? "顺手帮我们点一下（1 秒）：你是从哪里知道 JasonZhu.AI 的？"
              : "Quick 1-click question: How did you first hear about JasonZhu.AI?"}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {isZh
              ? "AI 工具 App 跳转经常丢失来源统计，你的 1 次点击对我们非常重要。"
              : "AI apps often strip referral tags — your click helps us see where readers actually come from."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={isZh ? "关闭" : "Dismiss"}
          className="text-xs text-gray-400 hover:text-gray-700 px-1.5 py-0.5 cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_OPTIONS.map((opt) => {
          const active = selected === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={submitting}
              onClick={() => {
                setSelected(opt.value);
                if (!isAiHeardFrom(opt.value) && opt.value !== "other") {
                  submitChoice(opt.value);
                }
              }}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "border-emerald-600 bg-emerald-600 text-white"
                  : "border-gray-200 bg-white text-gray-700 hover:border-emerald-300 hover:bg-emerald-50"
              }`}
            >
              {isZh ? opt.zh : opt.en}
            </button>
          );
        })}
      </div>

      {(isAi || isOther) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitChoice(selected, note);
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
        >
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={HEARD_FROM_NOTE_MAX}
            placeholder={
              isAi
                ? isZh
                  ? "选填：你当时问 AI 的原话是什么？（例如：怎么测品牌 GEO 实体得分）"
                  : "Optional: What prompt did you ask AI? (e.g. best GEO entity checker)"
                : isZh
                  ? "选填：在哪里看到的？"
                  : "Optional: Where did you hear about us?"
            }
            className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-gray-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-gray-800 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {submitting ? (isZh ? "提交中…" : "Saving…") : isZh ? "确认提交" : "Submit"}
          </button>
        </form>
      )}
    </div>
  );
}
