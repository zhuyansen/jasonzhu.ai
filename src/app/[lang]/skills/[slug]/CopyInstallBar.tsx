"use client";

import { useState } from "react";

interface Props {
  command: string;
  rawUrl?: string;
  githubUrl?: string;
  label?: string;
  isZh: boolean;
}

export default function CopyInstallBar({ command, rawUrl, githubUrl, label, isZh }: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return;
    } catch {
      // Fallback for restricted clipboard contexts
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = command;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore if copy is completely blocked
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-950 text-gray-100 p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
          {label ?? (isZh ? "一键安装到 .claude/skills" : "Install into .claude/skills (1 command)")}
        </span>
        <div className="flex items-center gap-2">
          {githubUrl && (
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-gray-700 bg-gray-900 px-2.5 py-1 text-xs font-medium text-gray-200 hover:border-emerald-500 hover:text-white transition-colors"
            >
              GitHub ↗
            </a>
          )}
          {rawUrl && (
            <a
              href={rawUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-gray-700 bg-gray-900 px-2.5 py-1 text-xs font-medium text-gray-200 hover:border-emerald-500 hover:text-white transition-colors"
            >
              {isZh ? "Raw skill.md ↗" : "Raw skill.md ↗"}
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            {copied ? (isZh ? "已复制 ✓" : "Copied ✓") : isZh ? "复制命令" : "Copy"}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto text-xs sm:text-sm font-mono text-gray-100 leading-relaxed whitespace-pre-wrap break-all">
        <code>{command}</code>
      </pre>
    </div>
  );
}
