"use client";

import Link from "@/components/Link";
import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/dictionaries";
import AccountMenu from "@/components/AccountMenu";
import { isFrozenPath } from "@/lib/frozen-pages";

interface HeaderProps {
  lang: Locale;
  dict: Dictionary;
}

export default function Header({ lang, dict }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  // 中间件把 / rewrite 到 /en、把没有语言前缀的旧链接 rewrite 到 /zh/…：服务端渲染时 pathname 是 rewrite 之后的路径，
  // 浏览器里 usePathname() 拿到的却是地址栏上的原路径。冻结判断按 rewrite 之后的路径算，两边才一致；
  // 以前 / 在服务端按冻结页出旧导航、到浏览器又换成新导航，React 报 #418，导航闪一下。
  const servedPath =
    pathname === `/${lang}` || pathname.startsWith(`/${lang}/`)
      ? pathname
      : `/${lang}${pathname === "/" ? "" : pathname}`;
  const frozen = isFrozenPath(servedPath);

  const allNavItems: { href: string; label: string; match?: string; matchAlso?: string[] }[] = frozen
    ? [
        { href: `/${lang}/blog`, label: dict.nav.blog },
        { href: `/${lang}/news`, label: dict.nav.news },
        { href: `/${lang}/go-global`, label: dict.nav.goGlobal },
        { href: `/${lang}/research`, label: dict.nav.research },
        { href: `/${lang}/tools`, label: dict.nav.tools },
        { href: `/${lang}/prompts`, match: `/${lang}/prompts`, label: dict.nav.prompts },
        { href: `/${lang}/services`, label: dict.nav.services },
        { href: `/${lang}/club`, label: "GoSail Club" },
        { href: `/${lang}/about`, label: dict.nav.about },
      ]
    : [
        { href: `/${lang}/blog`, label: dict.nav.blog },
        { href: `/${lang}/news`, label: dict.nav.news },
        { href: `/${lang}/go-global`, label: dict.nav.goGlobal },
        { href: `/${lang}/research`, label: lang === "zh" ? "GEO研究" : "GEO Research" },
        { href: `/${lang}/skills`, label: "GEO Skills" },
        { href: `/${lang}/tools`, label: dict.nav.tools },
        { href: `/${lang}/prompts`, match: `/${lang}/prompts`, label: dict.nav.prompts },
        { href: `/${lang}/club`, label: "GoSail Club" },
        { href: `/${lang}/about`, label: dict.nav.about, matchAlso: [`/${lang}/services`] },
      ];
  // 服务页的顶部导航不放 Prompts（2026-12-11 Jason 定）：12 月初 /en/services 约四分之一的访客点 Prompts 离开了服务页。
  // 只在 /en/services、/zh/services 生效，别的页不变。/en/services 是冻结页，这次改动经 Jason 同意，记在 ops/geo/experiments.json。
  const onServices = servedPath === `/${lang}/services` || servedPath.startsWith(`/${lang}/services/`);
  const navItems = onServices ? allNavItems.filter((item) => item.href !== `/${lang}/prompts`) : allNavItems;

  const isNavActive = (item: { href: string; match?: string; matchAlso?: string[] }) =>
    pathname.startsWith(item.match ?? item.href) ||
    Boolean(item.matchAlso?.some((p) => pathname.startsWith(p)));

  // Build the alternate language URL
  const otherLang = lang === "zh" ? "en" : "zh";
  const switchPath =
    pathname === "/"
      ? `/${otherLang}`
      : pathname.startsWith(`/${lang}`)
        ? pathname.replace(`/${lang}`, `/${otherLang}`)
        : `/${otherLang}${pathname}`;

  return (
    <header className="border-b border-gray-100 bg-white/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          <Link href={`/${lang}`} className="flex items-center gap-2.5 shrink-0">
            <Image
              src="/avatar.jpg"
              alt="Jason Zhu"
              width={32}
              height={32}
              className="rounded-full"
            />
            <span className="text-lg font-bold text-gray-900">
              Jason<span className="text-[var(--primary)]">Zhu</span>.AI
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-2.5 xl:px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors relative ${
                  isNavActive(item)
                    ? "text-[var(--primary)] bg-blue-50"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                {item.label}
              </Link>
            ))}
            {/* 语言切换（放前面、样式弱化，跟登录按钮拉开视觉层级，防误点） */}
            <Link
              href={switchPath}
              className="ml-3 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap text-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors"
            >
              {lang === "zh" ? "EN" : "中"}
            </Link>
            {/* 会员登录/账号入口：未登录是主色按钮，登录后换成头像，参照 Vercel/Linear/GitHub 的通行模式 */}
            <div className="ml-1">
              <AccountMenu lang={lang} />
            </div>
          </nav>

          {/* Mobile: lang switch + login + menu button */}
          <div className="lg:hidden flex items-center gap-2">
            <Link
              href={switchPath}
              className="px-2 py-1 rounded text-xs font-medium text-gray-400"
            >
              {lang === "zh" ? "EN" : "中"}
            </Link>
            <AccountMenu lang={lang} compact />
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-2 rounded-lg text-gray-600 hover:bg-gray-50"
              aria-label="Toggle menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile nav */}
        {menuOpen && (
          <nav className="lg:hidden pb-4 border-t border-gray-100 pt-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                  isNavActive(item)
                    ? "text-[var(--primary)] bg-blue-50"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
