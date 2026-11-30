/**
 * 「把本站设为 Google 首选来源」的按钮。读者点开后，在 Google 的来源偏好工具里勾选本站，
 * 之后本站在他的 Top Stories、AI Mode 和 AI 概览里优先出现。
 * 用的是 Google 官方的链接做法（Search Central: preferred-sources），不加第三方脚本。
 * 冻结页不要渲染它，也别传 prop（见 src/lib/frozen-pages.ts）。
 */
const HREF = "https://www.google.com/preferences/source?q=jasonzhu.ai";

export default function PreferredSourceLink({ lang }: { lang: string }) {
  const [first, second] =
    lang === "zh" ? ["把 JasonZhu.AI", "设为 Google 首选来源"] : ["Add JasonZhu.AI", "as preferred source on Google"];
  return (
    <a
      href={HREF}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-3 rounded-full border-2 border-blue-500 bg-white py-2 pl-4 pr-5 text-left text-sm font-medium leading-tight text-gray-900 transition-colors hover:bg-blue-50"
    >
      <svg className="h-6 w-6 shrink-0" viewBox="0 0 20 20" aria-hidden="true">
        <path fill="#4285F4" d="M19.6 10.23c0-.68-.06-1.36-.17-2.05H10v3.87h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.89-1.74 2.98-4.3 2.98-7.34Z" />
        <path fill="#34A853" d="M10 20c2.7 0 4.96-.9 6.62-2.43l-3.24-2.5c-.9.6-2.04.95-3.38.95-2.6 0-4.8-1.76-5.6-4.12H1.07v2.58A10 10 0 0 0 10 20Z" />
        <path fill="#FBBC05" d="M4.4 11.9a6 6 0 0 1 0-3.8V5.52H1.07a10 10 0 0 0 0 8.96L4.4 11.9Z" />
        <path fill="#EA4335" d="M10 3.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A10 10 0 0 0 1.07 5.52L4.4 8.1C5.2 5.74 7.4 3.98 10 3.98Z" />
      </svg>
      <span>
        <span className="block whitespace-nowrap">{first}</span>
        <span className="block whitespace-nowrap">{second}</span>
      </span>
    </a>
  );
}
