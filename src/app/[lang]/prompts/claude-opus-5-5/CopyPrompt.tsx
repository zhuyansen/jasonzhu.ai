"use client";

import { useState } from "react";
import { track } from "@/lib/track";

interface Props {
  /** 已有全文就直接传；否则传 id，点击时从静态 JSON 拉 */
  text?: string;
  id?: string;
  isZh: boolean;
  className?: string;
  /** 全文所在目录：Claude 库 /data/opus-prompts，ChatGPT Images 2.6 合集 /data/image-prompts */
  dataPath?: string;
}

export async function loadPrompt(id: string, dataPath = "/data/opus-prompts"): Promise<string> {
  const res = await fetch(`${dataPath}/${id}.json`);
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()).prompt as string;
}

/** 优先用 Clipboard API；在禁用剪贴板、非安全上下文或异步拉取失去手势时退回隐藏 textarea + execCommand */
export async function copyText(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      /* 降级到 textarea */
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
    el.focus();
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/** 复制成功后通知同页的非冻结订阅浮层（仅浏览器事件，不改动任何 SSR/RSC 输出） */
export const PROMPT_COPIED_EVENT = "jasonzhu:prompt-copied";
function emitPromptCopied(id?: string) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(PROMPT_COPIED_EVENT, { detail: { id } }));
  } catch {
    /* 忽略非关键事件异常 */
  }
}

export default function CopyPrompt({ text, id, isZh, className, dataPath }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      const full = text ?? (id ? await loadPrompt(id, dataPath) : "");
      const ok = await copyText(full);
      if (!ok) throw new Error("copy_failed");
      setState("copied");
      track("prompt_copy", { id });
      emitPromptCopied(id);
    } catch {
      setState("error");
    }
    setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={
        className ??
        "px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--primary)] text-white hover:bg-[var(--primary-dark)] transition-colors cursor-pointer"
      }
    >
      {state === "copied"
        ? isZh ? "已复制 ✓" : "Copied ✓"
        : state === "error"
          ? isZh ? "复制失败" : "Copy failed"
          : isZh ? "复制提示词" : "Copy prompt"}
    </button>
  );
}

/** 详情页提示词框：点击任意空白处即可复制（拖选局部文字时不误触发），减少访客点击灰框无反应的 DeadClick */
export function PromptTextBox({ prompt, id, isZh }: { prompt: string; id?: string; isZh: boolean }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function handleBoxClick() {
    const selected = typeof window !== "undefined" ? window.getSelection()?.toString().trim() : "";
    if (selected) return;
    const ok = await copyText(prompt);
    setState(ok ? "copied" : "error");
    if (ok) {
      track("prompt_copy", { id, via: "box" });
      emitPromptCopied(id);
    }
    setTimeout(() => setState("idle"), 2000);
  }

  return (
    <div className="relative group">
      <pre
        role="button"
        tabIndex={0}
        onClick={handleBoxClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleBoxClick();
          }
        }}
        title={isZh ? "点击提示词框直接复制全文" : "Click anywhere in the prompt box to copy"}
        className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap break-words font-sans bg-gray-50 border border-gray-200/80 hover:border-blue-300 rounded-xl p-5 pt-9 max-h-[70vh] overflow-y-auto cursor-pointer transition-colors"
      >
        {prompt}
      </pre>
      <button
        type="button"
        onClick={async (e) => {
          e.stopPropagation();
          const ok = await copyText(prompt);
          setState(ok ? "copied" : "error");
          if (ok) {
            track("prompt_copy", { id, via: "box_badge" });
            emitPromptCopied(id);
          }
          setTimeout(() => setState("idle"), 2000);
        }}
        className={`absolute top-2.5 right-3 px-2.5 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors ${
          state === "copied"
            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
            : state === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-white/90 border-gray-200 text-gray-500 group-hover:text-gray-800 group-hover:border-gray-300"
        }`}
      >
        {state === "copied"
          ? isZh ? "已复制全文 ✓" : "Copied ✓"
          : state === "error"
            ? isZh ? "复制失败，请手动选中" : "Copy failed — select manually"
            : isZh ? "点击框内复制" : "Click to copy"}
      </button>
    </div>
  );
}

/** claude.ai 的 ?q= 预填太长会被截断或打不开：超过这个长度只复制、打开空白对话让用户粘贴 */
const MAX_PREFILL = 3000;

/**
 * 「在 Claude 里试试」：拉全文 → 先复制到剪贴板（预填失败也能直接粘贴）→ 新标签打开 claude.ai，短提示词用 ?q= 预填。
 * 对应 revid 的「Use as prompt」，但导向 Claude 本身。
 */
export function TryInClaude({ text, id, isZh, className }: Props) {
  const [state, setState] = useState<"idle" | "opened" | "pasteHint" | "error">("idle");

  async function open() {
    // 先同步打开新标签，避免拉取全文的 await 之后被浏览器当成弹窗拦截
    let win: Window | null = null;
    try {
      win = window.open("about:blank", "_blank");
    } catch {
      win = null;
    }
    try {
      const full = text ?? (id ? await loadPrompt(id) : "");
      await copyText(full);
      const long = full.length > MAX_PREFILL;
      const url = long ? "https://claude.ai/new" : `https://claude.ai/new?q=${encodeURIComponent(full)}`;
      if (win && !win.closed) win.location.href = url;
      else window.open(url, "_blank");
      setState(long ? "pasteHint" : "opened");
      track("prompt_try_claude", { id, long });
    } catch {
      try {
        win?.close();
      } catch {
        /* 忽略跨窗口关闭限制 */
      }
      setState("error");
    }
    setTimeout(() => setState("idle"), 4000);
  }

  return (
    <button
      type="button"
      onClick={open}
      className={
        className ??
        "px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d97757]/40 text-[#c2410c] hover:bg-orange-50 transition-colors cursor-pointer"
      }
      title={isZh ? "复制提示词并在 claude.ai 打开" : "Copy the prompt and open it in claude.ai"}
    >
      {state === "opened"
        ? isZh ? "已在 Claude 打开 ✓" : "Opened in Claude ✓"
        : state === "pasteHint"
          ? isZh ? "已复制，粘贴到 Claude" : "Copied: paste in Claude"
          : state === "error"
            ? isZh ? "打开失败" : "Couldn't open"
            : isZh ? "在 Claude 里试试 ↗" : "Try in Claude ↗"}
    </button>
  );
}
