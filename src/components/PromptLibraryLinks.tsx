import Link from "@/components/Link";
import type { Locale } from "@/lib/dictionaries";
import { isFrozenPath } from "@/lib/frozen-pages";
import { otherPromptLibraries, type PromptLibraryKey } from "@/lib/prompt-libraries";

/**
 * 提示词详情页底部的「其他提示词库」：五个库的详情页互相链到别的库的列表页（2026-12-24 起）。
 * 起因：GPT-6.3 Astra 库上线 8 天，全站只有 /prompts 总览页链到它，Google 一次都没抓。
 * 只放在详情页。冻结中的列表页（GEO 实验的目标页）不出现在链接里，免得实验期间给它们加站内入链；解冻后自动出现。
 */
export default function PromptLibraryLinks({ lang, current }: { lang: Locale; current: PromptLibraryKey }) {
  const links = otherPromptLibraries(current, lang, isFrozenPath);
  if (!links.length) return null;
  const isZh = lang === "zh";
  return (
    <section className="mt-12" aria-label={isZh ? "其他提示词库" : "More prompt libraries"}>
      <h2 className="text-lg font-bold text-gray-900 mb-4">{isZh ? "其他提示词库" : "More prompt libraries"}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="group block rounded-xl border border-gray-200/70 px-4 py-3 hover:border-gray-300 transition-colors">
              <span className="text-sm font-medium text-gray-900 group-hover:text-[var(--primary)]">{l.name}</span>
              <span className="mt-0.5 block text-xs text-gray-500 leading-relaxed">{l.desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
