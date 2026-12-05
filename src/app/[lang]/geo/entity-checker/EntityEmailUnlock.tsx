"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";

export interface EntityUnlockResult {
  token: string;
  email: string;
  quota: { isLoggedIn: boolean; via?: "login" | "email" | "anon"; email: string | null; used: number; limit: number; remaining: number };
  emailType: "work" | "free";
  domainMatch: boolean;
  message: string;
}

interface Props {
  lang: "zh" | "en";
  /** 当前表单里填的内容，随邮箱一起记进线索（Jason 看得到对方在查谁） */
  fields: { entityName: string; companyName: string; domain: string; altName: string };
  source: string;
  defaultEmail?: string;
  loginUrl: string;
  onUnlocked: (result: EntityUnlockResult) => void;
  onPro: () => void;
}

/**
 * 实体检查器游客额度用完时的留邮箱表单：留邮箱换 3 次免费体检，不用注册（规则见 src/lib/entity-audit-quota.ts）。
 * 反 bot 同急诊室：看不见的 website 输入框 + 表单出现了多少毫秒（页面自己算，不传时间戳），服务端校验。
 */
export default function EntityEmailUnlock({ lang, fields, source, defaultEmail = "", loginUrl, onUnlocked, onPro }: Props) {
  const isZh = lang === "zh";
  const [email, setEmail] = useState(defaultEmail);
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedAt = useRef<number>(0);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const addr = email.trim();
    if (!addr || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/entity-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "email_unlock",
          email: addr,
          lang,
          source,
          website,
          elapsed: mountedAt.current ? Date.now() - mountedAt.current : 0,
          ...fields,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || typeof data?.token !== "string") {
        setError(data?.error || (isZh ? "没解锁成功，请再试一次" : "That did not work. Please try again."));
        return;
      }
      onUnlocked({
        token: data.token,
        email: addr.toLowerCase(),
        quota: data.quota,
        emailType: data.emailType === "free" ? "free" : "work",
        domainMatch: Boolean(data.domainMatch),
        message: String(data.message || ""),
      });
    } catch {
      setError(isZh ? "网络错误，请稍后重试" : "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <form onSubmit={handleSubmit} className="relative flex flex-col sm:flex-row gap-2">
        {/* Honeypot：真人看不见 */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
        />
        <label htmlFor="entity-unlock-email" className="sr-only">
          {isZh ? "邮箱" : "Email"}
        </label>
        <input
          id="entity-unlock-email"
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          placeholder={isZh ? "你的邮箱（工作邮箱更好）" : "Your email (work email preferred)"}
          disabled={submitting}
          className="flex-1 min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
        />
        <button
          type="submit"
          disabled={submitting || !email.trim()}
          className="inline-flex items-center justify-center rounded-lg bg-gray-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {submitting ? (isZh ? "解锁中…" : "Unlocking…") : isZh ? "留邮箱，再查 3 次" : "Get 3 more free audits"}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
      <p className="text-[11px] text-gray-600 leading-relaxed">
        {isZh
          ? "邮箱只用来开通次数，Jason 可能就体检结果给你回一封邮件。不会把你加进任何邮件列表。"
          : "Your email only unlocks the free audits, and Jason may follow up personally about your results. You will not be added to any mailing list."}{" "}
        <Link href={`/${lang}/privacy`} className="underline underline-offset-2 hover:text-gray-800">
          {isZh ? "隐私政策" : "Privacy policy"}
        </Link>
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-600">
        <span>{isZh ? "也可以：" : "Or:"}</span>
        <Link href={loginUrl} className="font-semibold text-gray-800 underline underline-offset-2 hover:text-gray-950">
          {isZh ? "免费登录（同样 3 次）" : "Sign in free (also 3 audits)"}
        </Link>
        <button type="button" onClick={onPro} className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800 cursor-pointer">
          {isZh ? "$1 解锁高级版" : "Unlock $1 Pro"}
        </button>
      </div>
    </div>
  );
}
