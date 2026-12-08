"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import HeardFromField from "@/components/HeardFromField";
import { heardFromBody, heardFromTrackParam } from "@/lib/heard-from";
import { track } from "@/lib/track";
import { PROMPT_COPIED_EVENT } from "./CopyPrompt";
import { TOP50_PATH } from "./PromptsSubscribe";

type Library = "claude" | "images" | "gemini";

const EN_SOURCE: Record<Library, string> = {
  claude: "prompts-en",
  images: "prompts-en-images",
  gemini: "prompts-en-gemini",
};

const DISMISS_KEY = "jz_copy_sub_dismissed";
const DONE_KEY = "jz_copy_sub_done";

/**
 * 复制提示词后的轻量订阅浮层（仅挂载在非冻结提示词页）：
 * 承接 AI Assistant / 搜索访客完成 prompt_copy 后的高意向瞬间，不阻塞粘贴操作，同会话关闭后不再弹出。
 */
export default function PostCopySubscribeToast({
  lang,
  library = "claude",
  where,
}: {
  lang: "zh" | "en";
  library?: Library;
  where: string;
}) {
  const isZh = lang === "zh";
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [heardFrom, setHeardFrom] = useState("");
  const [heardFromNote, setHeardFromNote] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const mountedAt = useRef(0);
  const focusedRef = useRef(false);

  useEffect(() => {
    mountedAt.current = Date.now();
    const onCopied = () => {
      try {
        if (sessionStorage.getItem(DISMISS_KEY) || sessionStorage.getItem(DONE_KEY)) return;
      } catch {
        /* 隐私模式下 sessionStorage 不可用时照常展示 */
      }
      setOpen((prev) => {
        if (!prev) {
          track("cta_view", { where: `copy-toast-${where}`, lang });
        }
        return true;
      });
    };
    window.addEventListener(PROMPT_COPIED_EVENT, onCopied);
    return () => window.removeEventListener(PROMPT_COPIED_EVENT, onCopied);
  }, [lang, where]);

  if (!open) return null;

  const dismiss = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const handleFocus = () => {
    if (focusedRef.current) return;
    focusedRef.current = true;
    track("cta_focus", { where: `copy-toast-${where}`, lang });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    setError("");
    const source = isZh ? `prompts-zh-copy-toast-${library}` : EN_SOURCE[library];
    const body = isZh
      ? { email, source, magnet: "handbook", lang: "zh", website, ts: mountedAt.current, ...heardFromBody(heardFrom, heardFromNote) }
      : { email, source, lang: "en", website, ts: mountedAt.current, ...heardFromBody(heardFrom, heardFromNote) };

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setError(
          data.error ||
            (isZh
              ? res.status === 400
                ? "请输入有效邮箱"
                : "提交失败，请稍后重试"
              : res.status === 400
                ? "Please enter a valid email."
                : "Something went wrong. Please try again.")
        );
        return;
      }
      track("newsletter_subscribe", {
        source: isZh ? `${source}-${where}` : `${source}-copy-toast-${where}`,
        already: Boolean(data.alreadySubscribed),
        ...heardFromTrackParam(heardFrom),
      });
      try {
        sessionStorage.setItem(DONE_KEY, "1");
      } catch {
        /* ignore */
      }
      setStatus("done");
    } catch {
      setStatus("error");
      setError(isZh ? "网络错误，请稍后重试" : "Network error. Please try again.");
    }
  };

  return (
    <aside
      aria-label={isZh ? "订阅更多提示词" : "Subscribe for more prompts"}
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[390px] z-50 rounded-2xl border border-blue-200 bg-white/95 backdrop-blur shadow-xl p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            {isZh ? "✓ 提示词已复制" : "✓ Prompt copied"}
          </p>
          <p className="text-sm font-bold text-gray-900 mt-0.5">
            {isZh ? "顺手领高赞提示词合集 + 出海手册" : "Want the Top 50 prompts on one page?"}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={isZh ? "关闭" : "Close"}
          className="text-gray-400 hover:text-gray-700 text-lg leading-none px-1 cursor-pointer"
        >
          ×
        </button>
      </div>

      {status === "done" ? (
        <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3">
          <p className="text-xs font-semibold text-green-800">
            {isZh ? "订阅成功！手册下载链接已发至你的邮箱。" : "You're in! Here are the 50 most-viewed prompts:"}
          </p>
          {!isZh && (
            <Link
              href={`/en/${TOP50_PATH}`}
              className="mt-2 inline-block rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              Open the Top 50 prompts →
            </Link>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs text-gray-600 leading-relaxed mt-1">
            {isZh
              ? "输入邮箱即送《AIP 出海自媒体实战手册》PDF，新提示词上架时通知你，随时可退订。"
              : "Free instant access to the 50 most-viewed prompts (full text), plus occasional new gems worth trying."}
          </p>
          <form onSubmit={submit} className="mt-3 flex gap-2">
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />
            <input
              type="email"
              required
              value={email}
              onFocus={handleFocus}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isZh ? "your@email.com" : "you@example.com"}
              aria-label="Email"
              className="flex-1 min-w-0 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs focus:border-[var(--primary)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={status === "loading"}
              className="shrink-0 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {status === "loading" ? (isZh ? "提交中…" : "Sending…") : isZh ? "免费订阅" : "Unlock Top 50"}
            </button>
          </form>
          <HeardFromField
            lang={lang}
            value={heardFrom}
            note={heardFromNote}
            onValueChange={setHeardFrom}
            onNoteChange={setHeardFromNote}
            className="mt-2"
            controlClassName="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs focus:border-[var(--primary)] focus:outline-none"
          />
          {status === "error" && <p className="mt-1.5 text-xs text-red-500">{error}</p>}
        </>
      )}
    </aside>
  );
}
