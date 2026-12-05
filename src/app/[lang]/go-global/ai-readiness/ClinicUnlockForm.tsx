"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import type { ScanReport } from "@/lib/ai-readiness-scanner";
import type { GateInfo } from "@/lib/clinic-gate";

/** 接口返回的门禁状态：enabled = 门禁开着，unlocked = 这次请求带了有效的解锁令牌 */
export type GateState = GateInfo & { enabled: boolean; unlocked: boolean };

export interface UnlockResult {
  token: string | null;
  report: ScanReport;
  gate: GateState;
  email: string;
  emailed: boolean;
  emailType: "work" | "free";
  domainMatch: boolean;
  message: string;
}

interface Props {
  lang: "zh" | "en";
  domain: string;
  /** 页面上这份报告的扫描时间：服务端按它找到同一份报告来解锁（不传就取这个域名一小时内最近的一份，再没有就现扫） */
  scannedAt?: string;
  /** 留邮箱的位置，记进线索：matrix（明细上方的解锁卡）/ recheck（页底 14 天复测） */
  source: string;
  /** 访客进站时的来源域名和 utm_source，页面加载时记下的 */
  attribution: { ref: string | null; utmSource: string | null };
  /** card = 带标题和说明的解锁卡；inline = 只有一行输入框 */
  variant: "card" | "inline";
  lockedCount?: number;
  lockedPoints?: number;
  /** 以前留过邮箱的访客，输入框里先填上那个邮箱 */
  defaultEmail?: string;
  onUnlocked: (result: UnlockResult) => void;
}

/**
 * 急诊室的留邮箱表单：解锁完整报告，同时把报告发到邮箱。规则见 src/lib/clinic-gate.ts。
 * 反 bot：看不见的 website 输入框 + 表单出现了多久（页面自己算经过的毫秒数，不传时间戳：访客电脑时钟不准会被误拦），服务端校验。
 */
export default function ClinicUnlockForm({
  lang,
  domain,
  scannedAt,
  source,
  attribution,
  variant,
  lockedCount = 0,
  lockedPoints = 0,
  defaultEmail = "",
  onUnlocked,
}: Props) {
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
      const res = await fetch("/api/ai-readiness", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unlock",
          domain,
          scannedAt,
          email: addr,
          lang,
          source,
          website,
          elapsed: mountedAt.current ? Date.now() - mountedAt.current : 0,
          ref: attribution.ref,
          utm_source: attribution.utmSource,
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.error || !data?.report) {
        setError(data?.error || (isZh ? "没解锁成功，请再试一次" : "That did not work. Please try again."));
        return;
      }
      onUnlocked({
        token: typeof data.token === "string" ? data.token : null,
        report: data.report as ScanReport,
        gate: data.gate as GateState,
        email: addr.toLowerCase(),
        emailed: Boolean(data.emailed),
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

  const inputId = `clinic-unlock-email-${source}`;
  const fields = (
    <>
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
      <label htmlFor={inputId} className="sr-only">
        {isZh ? "接收完整报告的邮箱" : "Email for the full report"}
      </label>
      <input
        id={inputId}
        type="email"
        name="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (error) setError(null);
        }}
        placeholder={isZh ? "工作邮箱，用来收完整报告" : "Work email for the full report"}
        disabled={submitting}
        className="flex-1 min-w-0 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
      />
      <button
        type="submit"
        disabled={submitting || !email.trim()}
        className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
      >
        {submitting
          ? isZh
            ? "解锁中…"
            : "Unlocking…"
          : variant === "inline"
          ? isZh
            ? "记录基线并发报告"
            : "Save baseline & email report"
          : isZh
          ? "解锁完整报告"
          : "Unlock full report"}
      </button>
    </>
  );

  const consent = (
    <p className="text-xs text-gray-500 leading-relaxed">
      {isZh
        ? "邮箱只用来发这份报告，Jason 可能就体检结果给你回一封邮件。不会把你加进任何邮件列表。"
        : "Your email is used to send this report, and Jason may follow up personally about your results. You will not be added to any mailing list."}{" "}
      <Link href={`/${lang}/privacy`} className="underline underline-offset-2 hover:text-gray-700">
        {isZh ? "隐私政策" : "Privacy policy"}
      </Link>
    </p>
  );

  const errorLine = error && (
    <p role="alert" className="text-xs text-rose-600">
      {error}
    </p>
  );

  if (variant === "inline") {
    return (
      <div className="space-y-2">
        <form onSubmit={handleSubmit} className="relative flex flex-col sm:flex-row gap-2.5">
          {fields}
        </form>
        {errorLine}
        {consent}
      </div>
    );
  }

  return (
    <section id="clinic-unlock" className="scroll-mt-24 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 md:p-7 space-y-4">
      <div>
        <p className="text-xs font-medium text-emerald-700 mb-1">{isZh ? "完整整改清单" : "Full fix list"}</p>
        <h3 className="text-lg md:text-xl font-bold text-gray-900">
          {isZh
            ? `还有 ${lockedCount} 项的修法没展开，合计能补回 ${lockedPoints} 分`
            : `${lockedCount} more ${lockedCount === 1 ? "fix is" : "fixes are"} in the full report (+${lockedPoints} pts)`}
        </h3>
        <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">
          {isZh
            ? "最该先修的 5 项已经在上面给全了。填邮箱可以解锁其余每一项的实测证据和修复指令、合并好的一键修复 Prompt，并把完整报告发到你的邮箱，方便转给开发同事。"
            : "Your 5 highest-priority fixes are open above. Enter your email to unlock the evidence and fix prompt for every other check, the combined one-click fix prompt, and a copy of the full report to forward to your developer."}
        </p>
      </div>
      <form onSubmit={handleSubmit} className="relative flex flex-col sm:flex-row gap-2.5">
        {fields}
      </form>
      {errorLine}
      {consent}
    </section>
  );
}
