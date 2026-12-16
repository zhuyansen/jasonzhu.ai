"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { track } from "@/lib/track";

interface Props {
  wechatId: string;
  isZh: boolean;
  /**
   * 换按钮本身的样式。英文服务页（2026-12-16 起）传深一档的绿：原来的 bg-green-600 配白字只有 3.2:1，不到 4.5:1。
   * 不传就是原来的样式；中文服务页不传，输出不变。
   */
  buttonClassName?: string;
}

/** 复制到剪贴板：先用 Clipboard API，不给用（微信内置浏览器、没权限）就退回 execCommand。返回用上的方法，都不行返回 null。 */
async function copyText(text: string): Promise<"clipboard" | "execCommand" | null> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return "clipboard";
    }
  } catch {
    /* 退回下面的办法 */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok ? "execCommand" : null;
  } catch {
    return null;
  }
}

/**
 * 服务页的「微信 GoSail_AI」按钮。点了复制微信号，并弹出一个小窗：复制结果、可手动选中的微信号、二维码、下一步怎么加。
 * 以前只把按钮字换成「✓ 已复制」两秒，复制失败时什么都不显示；2026-12 有访客在 /en/services 上连点了 10 次。
 * 小窗只在点击后渲染（portal 到 body），按钮本身的 HTML 和以前一字不差（当时 /en/services 是 GEO 冻结页，12-16 解冻）。
 */
export default function CopyWechatButton({ wechatId, isZh, buttonClassName }: Props) {
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<null | "copied" | "manual">(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const handleCopy = async () => {
    const method = await copyText(wechatId);
    if (method) {
      setCopied(true);
      track("wechat_copy", { method });
      setTimeout(() => setCopied(false), 2000);
    } else {
      track("wechat_copy_failed");
    }
    setDialog(method ? "copied" : "manual");
  };

  useEffect(() => {
    if (!dialog) return;
    const button = buttonRef.current;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDialog(null);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      button?.focus();
    };
  }, [dialog]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleCopy}
        className={
          buttonClassName ??
          "inline-flex items-center gap-1.5 px-3.5 py-2 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 transition-colors"
        }
        title={isZh ? "点击复制微信号" : "Click to copy WeChat ID"}
      >
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 01.213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 00.167-.054l1.903-1.114a.864.864 0 01.717-.098 10.16 10.16 0 002.837.403c.276 0 .543-.027.811-.05a6.127 6.127 0 01-.253-1.736c0-3.74 3.568-6.768 7.964-6.768.308 0 .608.019.908.044C17.701 4.648 13.558 2.188 8.691 2.188zm-2.15 4.03a1.12 1.12 0 110 2.24 1.12 1.12 0 010-2.24zm4.918 0a1.12 1.12 0 110 2.24 1.12 1.12 0 010-2.24zM16.213 8.78c-3.857 0-6.987 2.68-6.987 5.986 0 3.306 3.13 5.986 6.987 5.986.778 0 1.527-.118 2.228-.33a.716.716 0 01.592.08l1.486.872a.27.27 0 00.138.045c.133 0 .24-.108.24-.243 0-.06-.024-.118-.04-.176l-.305-1.158a.488.488 0 01.177-.55C22.337 18.147 23.2 16.48 23.2 14.766c0-3.306-3.13-5.986-6.987-5.986z" />
        </svg>
        {copied
          ? (isZh ? "✓ 已复制" : "✓ Copied")
          : (isZh ? `微信 ${wechatId}` : `WeChat: ${wechatId}`)}
      </button>
      {dialog &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/40 p-4"
            onClick={() => setDialog(null)}
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                ref={closeRef}
                type="button"
                onClick={() => setDialog(null)}
                aria-label={isZh ? "关闭" : "Close"}
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                ×
              </button>
              <p id={titleId} className="px-6 text-base font-semibold text-balance text-gray-900">
                {dialog === "copied"
                  ? (isZh ? "✓ 微信号已复制" : "✓ WeChat ID copied")
                  : (isZh ? "没能自动复制，请选中下面的微信号" : "Couldn't copy it for you. Select the ID below")}
              </p>
              <p className="mt-3 select-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-lg font-semibold text-gray-900">
                {wechatId}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element -- 静态二维码图，无需 next/image 优化 */}
              <img
                src="/wechat-qr.jpg"
                alt={isZh ? "Jason 的微信二维码" : "Jason's WeChat QR code"}
                width={176}
                className="mx-auto mt-4 rounded-xl border border-gray-100"
              />
              <p className="mt-2 text-xs text-gray-500">
                {isZh ? "用微信扫一扫，直接加好友" : "Scan with WeChat to add me"}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-balance text-gray-500">
                {isZh
                  ? "或者打开微信 → 右上角「+」→ 添加朋友 → 粘贴微信号"
                  : "Or in WeChat: tap + (top right) → Add Contacts → paste the ID"}
              </p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
