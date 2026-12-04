"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import HeardFromField from "@/components/HeardFromField";
import { heardFromBody, heardFromTrackParam } from "@/lib/heard-from";
import { track } from "@/lib/track";

/**
 * 英文提示词库的订阅入口（2026-10-27）。这批访客是英语和韩国用户（韩国 YouTube 引流），中文手册对他们没用，
 * 所以订阅奖励换成「Top 50 提示词」合集页，订阅后立刻解锁。现在还没有英文邮件，文案只承诺「有值得一试的新提示词才发」，不承诺每周。
 * 2026-11-06 起 ChatGPT Images 2.6 图片库的英文页也用它（library="images"）：图片库作品还少，没有自己的奖励页，
 * Top 50 当作附赠，文案以「新的图片提示词」为主。
 * 2026-11-16 起 Gemini 4 库的英文页也用它（library="gemini"），和 Claude 库同类作品，Top 50 直接相关。
 * 来源都以 prompts-en 开头（Claude 库 prompts-en，图片库 prompts-en-images，Gemini 库 prompts-en-gemini），以后做英文邮件按这个前缀挑人。
 * 中文快讯和周报的发信脚本会剔除这个前缀的订阅者，别让他们收到中文邮件。
 */
export const TOP50_PATH = "prompts/claude-opus-5-5/top-50";

type Library = "claude" | "images" | "gemini";

const SOURCE: Record<Library, string> = { claude: "prompts-en", images: "prompts-en-images", gemini: "prompts-en-gemini" };

const COPY: Record<Library, { pitch: React.ReactNode; title: string; body: React.ReactNode; button: string; done: string }> = {
  claude: {
    pitch: (
      <>
        <span className="font-semibold text-gray-900">The 50 most-viewed prompts, full text, one page.</span> Free with your email.
      </>
    ),
    title: "Want more prompts like this one?",
    body: (
      <>
        Get the 50 most-viewed Claude 5.5 video prompts on one page: the full original text, the creator and the post it came from. We&apos;ll only
        email you when there&apos;s a new prompt worth trying. Unsubscribe anytime.
      </>
    ),
    button: "Get the 50 prompts",
    done: "You're in. Here are the 50 prompts:",
  },
  images: {
    pitch: (
      <>
        <span className="font-semibold text-gray-900">New image prompts by email</span>, only when one is worth trying. Free bonus: the 50 most-viewed
        Claude 5.5 video prompts.
      </>
    ),
    title: "Get new image prompts by email",
    body: (
      <>
        We&apos;ll only email you when there&apos;s a new ChatGPT Images 2.6 prompt worth trying. Free right away: the 50 most-viewed Claude 5.5
        video prompts on one page, with the full text, the creator and the post each one came from.
      </>
    ),
    button: "Subscribe",
    done: "You're in. Here's your bonus, the 50 most-viewed Claude 5.5 video prompts:",
  },
  gemini: {
    pitch: (
      <>
        <span className="font-semibold text-gray-900">New Gemini 4 prompts by email</span>, only when one is worth trying. Free bonus: the 50
        most-viewed Claude 5.5 video prompts.
      </>
    ),
    title: "Get new Gemini 4 prompts by email",
    body: (
      <>
        We&apos;ll only email you when there&apos;s a new Gemini 4 prompt worth trying. Free right away: the 50 most-viewed Claude 5.5 video
        prompts on one page, the same kind of 3D, physics and game builds, with the full text, the creator and the post each one came from.
      </>
    ),
    button: "Subscribe",
    done: "You're in. Here's your bonus, the 50 most-viewed Claude 5.5 video prompts:",
  },
};

export default function PromptsSubscribe({
  lang,
  compact = false,
  where,
  library = "claude",
  askHeardFrom = false,
}: {
  lang: string;
  compact?: boolean;
  where: string;
  library?: Library;
  /** 显示「从哪知道这里」：页面用 heardFromProps(路径) 传，冻结页不传（src/lib/frozen-pages.ts） */
  askHeardFrom?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [emailed, setEmailed] = useState(false);
  const [error, setError] = useState("");
  const [heardFrom, setHeardFrom] = useState("");
  const [heardFromNote, setHeardFromNote] = useState("");
  const mountedAt = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef(false);
  const focusedRef = useRef(false);
  const href = `/${lang}/${TOP50_PATH}`;
  const source = SOURCE[library];
  const t = COPY[library];

  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  useEffect(() => {
    // 仅在非冻结页（askHeardFrom=true）追踪 CTA 曝光，避免冻结页产生任何额外行为
    if (!askHeardFrom || viewedRef.current || typeof IntersectionObserver === "undefined") return;
    const node = boxRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !viewedRef.current) {
          viewedRef.current = true;
          track("cta_view", { where: `${source}-${where}`, lang });
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [askHeardFrom, lang, source, where]);

  const handleFocus = () => {
    if (!askHeardFrom || focusedRef.current) return;
    focusedRef.current = true;
    track("cta_focus", { where: `${source}-${where}`, lang });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source, lang: "en", website, ts: mountedAt.current, ...heardFromBody(heardFrom, heardFromNote) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus("error");
        setError(res.status === 400 ? "Please enter a valid email." : "Something went wrong. Please try again.");
        return;
      }
      setEmailed(Boolean(data.emailed));
      track("newsletter_subscribe", { source: `${source}-${where}`, already: Boolean(data.alreadySubscribed), ...heardFromTrackParam(heardFrom) });
      setStatus("done");
    } catch {
      setStatus("error");
      setError("Network error. Please try again.");
    }
  };

  if (status === "done") {
    return (
      <div className={`rounded-xl border border-green-200 bg-green-50 ${compact ? "px-4 py-3" : "p-5"}`}>
        <p className="text-sm font-semibold text-green-800">
          {t.done}
          {emailed && <span className="ml-1 font-normal text-green-700">(Bookmark also sent to your inbox.)</span>}
        </p>
        <Link href={href} className="mt-2 inline-block rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
          Open the Top 50 prompts →
        </Link>
      </div>
    );
  }

  const form = (
    <form onSubmit={submit} className={`flex gap-2 ${compact ? "flex-col sm:flex-row sm:items-center" : "flex-col sm:flex-row mt-4"}`}>
      {/* honeypot：真人看不见 */}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <input
        type="email"
        required
        value={email}
        onFocus={handleFocus}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        aria-label="Email"
        className="flex-1 min-w-0 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[var(--primary)] focus:outline-none"
      />
      <button
        type="submit"
        disabled={status === "loading"}
        className="shrink-0 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
      >
        {status === "loading" ? "Sending…" : t.button}
      </button>
    </form>
  );

  // 放在 form 外面、紧跟着它：form 本身是一行 flex，塞进去会挤在同一行；不显示时页面 HTML 和以前一模一样
  const heardFromField = askHeardFrom && (
    <HeardFromField
      lang="en"
      value={heardFrom}
      note={heardFromNote}
      onValueChange={setHeardFrom}
      onNoteChange={setHeardFromNote}
      className="mt-2"
      controlClassName="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[var(--primary)] focus:outline-none"
    />
  );

  if (compact) {
    return (
      <div ref={boxRef} className="rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm text-gray-700">{t.pitch}</p>
          <div className="lg:w-[26rem] lg:shrink-0">
            {form}
            {heardFromField}
          </div>
        </div>
        {status === "error" && <p className="mt-2 text-xs text-red-500">{error}</p>}
      </div>
    );
  }

  return (
    <div ref={boxRef} className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
      <h2 className="text-base font-bold text-gray-900">{t.title}</h2>
      <p className="mt-1 text-sm text-gray-600 leading-relaxed">{t.body}</p>
      {form}
      {heardFromField}
      {status === "error" && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  );
}
