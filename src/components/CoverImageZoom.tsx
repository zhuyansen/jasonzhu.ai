"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface CoverImageZoomProps {
  src: string;
  alt: string;
  lang: "zh" | "en";
  children: ReactNode;
}

/**
 * 非冻结博客顶部的封面图放大包装器：
 * - 内层仍由服务端渲染 next/image（priority + AVIF/WebP + srcset，保 LCP）；
 * - 点击或按 Enter/Space 弹出全屏灯箱，避免信息图式封面被点击时产生 Clarity DeadClick。
 * - 冻结页不挂载此组件。
 */
export default function CoverImageZoom({ src, alt, lang, children }: CoverImageZoomProps) {
  const [open, setOpen] = useState(false);
  const isZh = lang === "zh";
  const hint = isZh ? "点击查看大图" : "Click to zoom";

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        title={hint}
        aria-label={alt ? `${alt} (${hint})` : hint}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="mb-8 rounded-2xl overflow-hidden border border-gray-100 bg-gray-50 cursor-zoom-in transition-shadow hover:shadow-md hover:ring-2 hover:ring-blue-200"
      >
        {children}
      </div>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={alt || (isZh ? "放大预览封面图" : "Zoomed cover preview")}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/85 p-4 sm:p-8 backdrop-blur-xs cursor-zoom-out"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              aria-label={isZh ? "关闭大图" : "Close preview"}
              className="fixed top-4 right-4 z-[101] flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-2xl leading-none text-white hover:bg-white/25 transition-colors cursor-pointer"
            >
              ×
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[94vw] rounded-lg object-contain shadow-2xl cursor-default"
            />
            <p className="mt-2 text-xs text-gray-400">
              {isZh ? "点击空白处或按 Esc 关闭" : "Click backdrop or press Esc to close"}
            </p>
          </div>,
          document.body
        )}
    </>
  );
}
