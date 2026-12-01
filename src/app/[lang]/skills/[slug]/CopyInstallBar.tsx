"use client";

import { useState } from "react";

interface Props {
  command: string;
  rawUrl: string;
  isZh: boolean;
}

export default function CopyInstallBar({ command, rawUrl, isZh }: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored in restricted contexts
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-950 text-gray-100 p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
          {isZh ? "一键安装到 .claude/skills" : "Install into .claude/skills (1 command)"}
        </span>
        <div className="flex items-center gap-2">
          <a
            href={rawUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-gray-700 bg-gray-900 px-2.5 py-1 text-xs font-medium text-gray-200 hover:border-emerald-500 hover:text-white transition-colors"
          >
            {isZh ? "查看 Raw skill.md ↗" : "Raw skill.md ↗"}
          </a>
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
