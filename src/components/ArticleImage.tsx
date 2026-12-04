"use client";

import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { createPortal } from "react-dom";

interface ArticleImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  lang: "zh" | "en";
}

/**
 * 非冻结博客正文配图（点击放大 Lightbox）：
 * - 默认内联仅输出 <img>（符合 Markdown <p><img /></p> 规范，不引入块级嵌套水合报错）；
 * - 点击或键盘 Enter/Space 弹出全屏灯箱（createPortal 挂到 document.body），解决多截图长文（如美国公司教程）DeadClick/RageClick。
 * - 冻结页不挂载此组件（见 src/app/[lang]/blog/[slug]/page.tsx）。
 */
export default function ArticleImage({ src, alt, lang, className, ...rest }: ArticleImageProps) {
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

  const handleOpen = () => {
    if (!src) return;
    setOpen(true);
  };

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- 正文图原图直出，懒加载 */}
      <img
        {...rest}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        role="button"
        tabIndex={0}
        title={hint}
        aria-label={alt ? `${alt} (${hint})` : hint}
        onClick={handleOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpen();
          }
        }}
        className={`cursor-zoom-in transition-shadow hover:shadow-md hover:ring-2 hover:ring-blue-200 ${className ?? ""}`.trim()}
      />
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={alt || (isZh ? "放大预览图片" : "Zoomed image preview")}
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
            {alt && !/\.(png|jpe?g|webp|gif|svg)$/i.test(alt.trim()) && (
              <p
                onClick={(e) => e.stopPropagation()}
                className="mt-3 max-w-2xl text-center text-sm text-gray-200 leading-relaxed"
              >
                {alt}
              </p>
            )}
            <p className="mt-2 text-xs text-gray-400">
              {isZh ? "点击空白处或按 Esc 关闭" : "Click backdrop or press Esc to close"}
            </p>
          </div>,
          document.body
        )}
    </>
  );
}
