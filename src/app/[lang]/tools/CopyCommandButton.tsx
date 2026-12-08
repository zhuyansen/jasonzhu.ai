"use client";

import { useState } from "react";

interface CopyCommandButtonProps {
  command: string;
  lang: "zh" | "en";
}

function fallbackCopy(text: string): boolean {
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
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

export default function CopyCommandButton({ command, lang }: CopyCommandButtonProps) {
  const [copied, setCopied] = useState(false);
  const isZh = lang === "zh";

  const handleCopy = () => {
    const onCopied = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(command)
        .then(onCopied)
        .catch(() => {
          if (fallbackCopy(command)) onCopied();
        });
    } else if (fallbackCopy(command)) {
      onCopied();
    }
  };

  return (
    <div className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-slate-900 px-3 py-2 text-slate-100">
      <button
        type="button"
        onClick={handleCopy}
        title={isZh ? "点击复制命令" : "Click to copy command"}
        className="min-w-0 flex-1 overflow-x-auto text-left font-mono text-xs text-slate-100 cursor-pointer focus:outline-none"
      >
        <code>{command}</code>
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
          copied
            ? "bg-emerald-500/20 text-emerald-300"
            : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
        }`}
      >
        {copied ? (isZh ? "已复制 ✓" : "Copied ✓") : isZh ? "复制" : "Copy"}
      </button>
    </div>
  );
}
