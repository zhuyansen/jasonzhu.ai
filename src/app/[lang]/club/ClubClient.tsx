"use client";

import { useState, useRef, useEffect } from "react";
import XunhupayCheckoutModal from "@/components/XunhupayCheckoutModal";
import { track } from "@/lib/track";

interface Props {
  lang: "zh" | "en";
  initialEmail?: string;
  suggestedGithub?: string;
  isLoggedIn?: boolean;
  isMember?: boolean;
  initialRef?: string;
}

type IconKey =
  | "radar"
  | "share"
  | "search"
  | "book"
  | "mic"
  | "briefcase"
  | "layers"
  | "stethoscope"
  | "users"
  | "chart"
  | "building"
  | "check";

function LinearIcon({ name, className = "w-4 h-4" }: { name: IconKey; className?: string }) {
  const props = {
    className,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    viewBox: "0 0 24 24",
    "aria-hidden": true as const,
  };
  switch (name) {
    case "radar":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <path strokeLinecap="round" d="M12 12l5-5" />
        </svg>
      );
    case "share":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13" />
        </svg>
      );
    case "search":
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="7" />
          <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
        </svg>
      );
    case "book":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5A2.5 2.5 0 016.5 3H20v17H6.5A2.5 2.5 0 004 22V5.5zM4 18.5A2.5 2.5 0 016.5 16H20" />
        </svg>
      );
    case "mic":
      return (
        <svg {...props}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path strokeLinecap="round" d="M5 11a7 7 0 0014 0M12 18v3m-3 0h6" />
        </svg>
      );
    case "briefcase":
      return (
        <svg {...props}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path strokeLinecap="round" d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 12h18" />
        </svg>
      );
    case "layers":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l9 4.5-9 4.5-9-4.5L12 3zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" />
        </svg>
      );
    case "stethoscope":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case "users":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M10 11a4 4 0 100-8 4 4 0 000 8zm11 9v-1a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
        </svg>
      );
    case "chart":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h16M7 16v-5m5 5V6m5 10v-8" />
        </svg>
      );
    case "building":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 21h16M6 21V5a1 1 0 011-1h10a1 1 0 011 1v16M9 8h2m2 0h2M9 12h2m2 0h2M9 16h2m2 0h2" />
        </svg>
      );
    case "check":
      return (
        <svg {...props}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      );
  }
}

interface TierItem {
  icon: IconKey;
  title: string;
  desc: string;
  tag: string | null;
}

const TIERS: Array<{
  id: string;
  nameZh: string;
  nameEn: string;
  priceZh: string;
  priceEn: string;
  earlyBird: string | null;
  period: string;
  periodEn: string;
  limitZh: string;
  limitEn: string;
  featured: boolean;
  forZh: string;
  forEn: string;
  itemsZh: TierItem[];
  itemsEn: TierItem[];
  gateZh: string;
  gateEn: string;
}> = [
  {
    id: "l1",
    nameZh: "启航版",
    nameEn: "Starter",
    priceZh: "¥365",
    priceEn: "$49",
    earlyBird: null,
    period: "/年（续费 ¥99/年）",
    periodEn: "/yr (Card / Apple Pay, or ¥365 WeChat)",
    limitZh: "一天一块钱 · 接 1 单即回本",
    limitEn: "Less than $0.14/day · pays for itself on deal #1",
    featured: true,
    forZh: "想靠 X 增长、GEO 与 AI 工具跑出第一笔海外收入的 Builder",
    forEn: "Indie builders shipping global products and growing on X + GEO",
    itemsZh: [
      { icon: "radar", title: "X 热点雷达 Skill", desc: "自动抓海外热点 → 结合个人视角起草推文 → 持续稳定日更", tag: "X 增长" },
      { icon: "share", title: "三平台一键分发 Skill", desc: "一次写作，自动适配 X / 公众号 / 小红书同步发", tag: "X 增长" },
      { icon: "search", title: "AgentSkillsHub Pro 全库深搜", desc: "28.8 万开源 Skills & MCP 深度检索 + 安全精选榜，少造轮子", tag: "出海工具" },
      { icon: "book", title: "AIP 出海实战手册会员版", desc: "105 页持续更新，覆盖 X 冷启动、收款/主体与 GEO 实操", tag: "GEO & 出海" },
      { icon: "mic", title: "半月度闭门拆解 + 会员群", desc: "只拆真实后台数据：流量来源、AI 引用率、转化与踩坑复盘", tag: null },
      { icon: "briefcase", title: "GoSail Lab 商单直通车", desc: "X 达 500 粉即可对接出海 AI 产品推广商单（已执行 15+ 期）", tag: "变现" },
    ],
    itemsEn: [
      { icon: "radar", title: "X Trend Radar Skill", desc: "Track breaking AI topics and draft on-voice tweets daily", tag: "X Growth" },
      { icon: "share", title: "Multi-Platform Distribution Skill", desc: "Write once and ship to X, WeChat, and RedNote", tag: "X Growth" },
      { icon: "search", title: "AgentSkillsHub Pro Search", desc: "Deep-search 288K audited skills & MCP servers without reinventing the wheel", tag: "Tools" },
      { icon: "book", title: "AIP Go-Global Playbook (Member Ed.)", desc: "105 continuously updated pages on X growth, payments, and GEO", tag: "GEO" },
      { icon: "mic", title: "Bi-Weekly Closed-Door Teardowns", desc: "Real traffic, AI citation, and conversion numbers — no theory fluff", tag: null },
      { icon: "briefcase", title: "GoSail Lab Sponsorship Fast-Track", desc: "500+ X followers unlocks paid AI product campaigns (15+ executed)", tag: "Monetize" },
    ],
    gateZh: "开放加入，无需审核 · GitHub 权限自动开通",
    gateEn: "Open enrollment · Instant GitHub access",
  },
  {
    id: "l2",
    nameZh: "进阶版",
    nameEn: "Pro",
    priceZh: "¥2,999",
    priceEn: "¥2,999",
    earlyBird: null,
    period: "/年",
    periodEn: "/yr",
    limitZh: "VIP 小群限 50 人 · 审核制",
    limitEn: "Capped at 50 builders · Reviewed",
    featured: false,
    forZh: "已有上线产品或稳定流量，要 1v1 站点诊断与渠道加速的创始人",
    forEn: "Founders with live products seeking 1-on-1 audits and distribution",
    itemsZh: [
      { icon: "layers", title: "启航版全部工具与资料", desc: "X 增长 Skill、AgentSkillsHub Pro 与手册全部包含", tag: null },
      { icon: "stethoscope", title: "1 次 1v1 站点全量诊断改版", desc: "由 Jason 亲自过一遍你的 SEO / GEO / WebMCP / 定价页，直接出改版清单", tag: "核心交付" },
      { icon: "users", title: "50 人实名 Builder 小群 + 资源撮合", desc: "需求与渠道入库撮合，优先接入 GoSail 联运与互推位", tag: "渠道" },
      { icon: "chart", title: "季度真实数据闭门私享会", desc: "同行拿不到的一手出海收款、GEO 实测与商业化复盘", tag: null },
    ],
    itemsEn: [
      { icon: "layers", title: "Everything in Starter", desc: "All growth skills, Pro search, and playbooks included", tag: null },
      { icon: "stethoscope", title: "1-on-1 Full Site & GEO Audit", desc: "Actionable SEO, GEO, WebMCP, and pricing-page tear-down by Jason", tag: "Deliverable" },
      { icon: "users", title: "50-Member Verified Builder Circle", desc: "Structured matchmaking plus priority GoSail distribution", tag: "Network" },
      { icon: "chart", title: "Quarterly Real-Data Private Sessions", desc: "Closed-door revenue, payment, and GEO benchmark briefings", tag: null },
    ],
    gateZh: "审核制：需有上线产品、真实业务或清晰出海计划",
    gateEn: "Reviewed: live product or active go-global business required",
  },
];

const DELIVERABLE_PILLARS_ZH = [
  {
    icon: "radar" as IconKey,
    eyebrow: "01 · X 增长流水线",
    title: "把日更涨粉变成可复用工作流",
    desc: "告别对着空白框发呆。直接拿走 X 热点雷达与三平台一键分发 Skill，配合 14 天冷启动手册，把内容产出和 500 粉起号跑成流水线。",
    tags: ["X 热点雷达", "一键分发", "105 页手册"],
  },
  {
    icon: "search" as IconKey,
    eyebrow: "02 · 出海基建与 GEO",
    title: "拿一手实测数据，绕开信息差大坑",
    desc: "跨境收款/MoR、海外公司注册、AI 时代 SEO/GEO 与 AgentSkillsHub Pro 全库深搜直接打包，只给跑出真实数字的打法，不讲二手理论。",
    tags: ["GEO 优化", "收款/主体", "288K Skills 深搜"],
  },
  {
    icon: "briefcase" as IconKey,
    eyebrow: "03 · 第一笔海外变现",
    title: "500 粉直通商单，打通收入闭环",
    desc: "不画“年入百万”大饼。X 粉丝到 500 即可对接 GoSail Lab 出海 AI 品牌商单（已落地 15+ 期），先拿到第一笔真实回款。",
    tags: ["GoSail Lab 商单", "500 粉门槛", "首单变现"],
  },
];

const DELIVERABLE_PILLARS_EN = [
  {
    icon: "radar" as IconKey,
    eyebrow: "01 · X Growth Pipeline",
    title: "Turn daily X publishing into a repeatable system",
    desc: "Skip the blank page. Install the X Trend Radar and multi-platform publishing skills with the 14-day cold-start handbook.",
    tags: ["X Trend Radar", "Cross-Post Skill", "105-Page Handbook"],
  },
  {
    icon: "search" as IconKey,
    eyebrow: "02 · Go-Global & GEO",
    title: "First-hand benchmarks instead of recycled advice",
    desc: "Cross-border payment/MoR data, company setup logs, GEO playbooks, and AgentSkillsHub Pro deep search across 288K audited repos.",
    tags: ["GEO Audits", "Payments & MoR", "288K Skills Search"],
  },
  {
    icon: "briefcase" as IconKey,
    eyebrow: "03 · First Dollar Online",
    title: "Unlock paid AI sponsorships from 500 followers",
    desc: "No hype promises. Reach 500 followers on X and access GoSail Lab campaigns (15+ executed) to earn back your membership fast.",
    tags: ["GoSail Lab Campaigns", "500+ Followers", "Paid Campaigns"],
  },
];

export default function ClubClient({
  lang,
  initialEmail = "",
  suggestedGithub = "",
  isLoggedIn = false,
  isMember = false,
  initialRef = "",
}: Props) {
  const isZh = lang === "zh";
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedTier, setSelectedTier] = useState("l1");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  // 申请表里填的邮箱——启航版提交后直接弹付款窗时带过去，不让用户再填一遍
  const [applyEmail, setApplyEmail] = useState("");
  // 分销归因：?ref= 进来就写 30 天 cookie。结账弹窗挂载时优先用 URL 的，其次读 cookie（弹窗内惰性读，避免 SSR 不一致）
  const refCode = initialRef.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  useEffect(() => {
    if (refCode) {
      document.cookie = `gsc_ref=${refCode}; path=/; max-age=${30 * 24 * 3600}; SameSite=Lax`;
    }
  }, [refCode]);
  // time-trap 反 bot：渲染期不可调 Date.now()（react-hooks/purity），挂载后再记时
  const mountedAt = useRef<number>(0);
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  const scrollToApply = (tier: string) => {
    setSelectedTier(tier);
    document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" });
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const res = await fetch("/api/club-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          wechat: fd.get("wechat"),
          email: fd.get("email"),
          role: fd.get("role"),
          project: fd.get("project"),
          tier: fd.get("tier"),
          needs: fd.get("needs"),
          referral: fd.get("referral"),
          website: fd.get("website"),
          ts: mountedAt.current,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        track("club_apply_submit", { tier: String(fd.get("tier") || "") });
        setStatus("success");
        // 启航版无需审核：提交完直接弹付款二维码，别让人填完表就走了
        if (fd.get("tier") === "l1") {
          setApplyEmail(String(fd.get("email") || ""));
          setCheckoutOpen(true);
        }
      } else {
        setStatus("error");
        setErrorMsg(data.error || (isZh ? "提交失败，请稍后重试" : "Submit failed, please retry"));
      }
    } catch {
      setStatus("error");
      setErrorMsg(isZh ? "网络错误，请稍后重试" : "Network error, please retry");
    }
  }

  const pillars = isZh ? DELIVERABLE_PILLARS_ZH : DELIVERABLE_PILLARS_EN;

  return (
    <div>
      {/* Hero — calm, high-craft typography & single primary CTA */}
      <section className="border-b border-gray-100 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 md:py-20 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--primary)] mb-4">
            {isZh ? "GoSail Club · 出海 · X 增长 · GEO 实战社群" : "GoSail Club · Go-Global · X Growth · GEO"}
          </p>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-gray-900 mb-5">
            {isZh ? (
              <>
                别人教你用 AI 做一个站，
                <br className="hidden sm:inline" />
                这里直接给你<span className="text-[var(--primary)]">海外流量与首单工具链</span>
              </>
            ) : (
              <>
                Tools &amp; Playbooks for Your{" "}
                <span className="text-[var(--primary)]">First Global Revenue</span>
              </>
            )}
          </h1>
          <p className="text-gray-600 text-base md:text-lg max-w-2xl mx-auto mb-10 leading-relaxed">
            {isZh
              ? "只服务认真做出海的独立开发者与 AI 创作者。不讲零基础扫盲、不卖焦虑，直接交付能跑起来的 X 增长 Skill、一手 GEO/收款数据，以及 500 粉可接的真实商单通道。"
              : "Built exclusively for indie builders and AI creators going global. No hype, no beginner fluff — just working X growth skills, first-hand GEO/payment benchmarks, and real sponsorship deals."}
          </p>
          {/* 真实数据，不注水 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl mx-auto py-6 mb-10 border-y border-gray-100">
            {[
              ["4,500+", isZh ? "邮件订阅者" : "Subscribers"],
              ["15+", isZh ? "GoSail Lab 已落地商单" : "Campaigns shipped"],
              ["68.7%", isZh ? "X 训练营完课打卡率" : "X bootcamp completion"],
              ["288K+", isZh ? "安全审计开源 Skills" : "Audited AI skills"],
            ].map(([n, l]) => (
              <div key={l} className="text-center">
                <div className="text-2xl font-bold text-gray-900 tabular-nums">{n}</div>
                <div className="text-xs text-gray-500 mt-1">{l}</div>
              </div>
            ))}
          </div>
          {isMember ? (
            <a
              href={`/${lang}/dashboard`}
              className="inline-block px-8 py-3.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors"
            >
              {isZh ? "去会员中心 →" : "Go to Dashboard →"}
            </a>
          ) : (
            <>
              <button
                onClick={() => setCheckoutOpen(true)}
                className="px-8 py-3.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors cursor-pointer"
              >
                {isZh ? "加入启航版 · ¥365/年 →" : "Join Starter · $49/yr →"}
              </button>
              <p className="text-xs text-gray-400 mt-4">
                {isZh ? "已有兑换码？" : "Have a redemption code? "}
                <a href={`/${lang}/club/activate`} className="text-[var(--primary)] hover:underline font-medium">
                  {isZh ? "去激活 →" : "Activate →"}
                </a>
              </p>
            </>
          )}
        </div>
      </section>

      {/* 核心交付：按「结果设计」收拢为 3 大模块 */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {isZh ? "进群直接拿走三套现成交付" : "Three Concrete Deliverables"}
          </h2>
          <p className="text-sm text-gray-500">
            {isZh
              ? "围绕「出海基建、X 增长、GEO 可见度」三条主线，砍掉凑数权益"
              : "Focused strictly on go-global infrastructure, X growth, and GEO visibility"}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pillars.map((p) => (
            <div
              key={p.title}
              className="bg-gray-50/70 border border-gray-200/70 rounded-2xl p-6 flex flex-col"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="w-9 h-9 rounded-lg bg-white border border-gray-200/80 text-gray-800 flex items-center justify-center">
                  <LinearIcon name={p.icon} className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-gray-400">{p.eyebrow}</span>
              </div>
              <h3 className="text-base font-bold text-gray-900 mb-2">{p.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed mb-5 flex-1">{p.desc}</p>
              <div className="flex flex-wrap gap-1.5 pt-4 border-t border-gray-200/60">
                {p.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] px-2 py-0.5 bg-gray-100/90 text-gray-500 rounded-md font-medium select-none"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 定价 */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 border-t border-gray-100">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {isZh ? "会员方案" : "Membership"}
          </h2>
          <p className="text-sm text-gray-500">
            {isZh ? "按你当前的出海阶段选，随时可补差价升级" : "Pick by stage, upgrade anytime"}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch max-w-5xl mx-auto">
          {TIERS.map((t) => (
            <div
              key={t.id}
              className={`relative flex flex-col rounded-2xl p-8 bg-white border ${
                t.featured
                  ? "border-gray-900 shadow-sm"
                  : "border-gray-200/80"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-gray-500 tracking-widest uppercase">
                  {isZh ? t.nameZh : t.nameEn}
                </span>
                {t.featured && (
                  <span className="px-2.5 py-0.5 bg-gray-900 text-white text-[11px] font-medium rounded-md">
                    {isZh ? "主力推荐" : "Most Popular"}
                  </span>
                )}
              </div>
              <div className="mb-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-gray-900 tabular-nums">
                    {isZh ? t.priceZh : t.priceEn}
                  </span>
                  <span className="text-sm text-gray-400">
                    {isZh ? t.period : t.periodEn}
                  </span>
                </div>
              </div>
              <div className="text-xs text-[var(--primary)] font-medium mb-3">
                {isZh ? t.limitZh : t.limitEn}
              </div>
              <div className="text-xs text-gray-500 mb-6 pb-6 border-b border-gray-100">
                {isZh ? `适合：${t.forZh}` : `For: ${t.forEn}`}
              </div>
              <ul className="space-y-4 mb-7 flex-1">
                {(isZh ? t.itemsZh : t.itemsEn).map((item) => (
                  <li key={item.title} className="flex items-start gap-3">
                    <span className="shrink-0 w-7 h-7 rounded-lg bg-gray-50 border border-gray-200/70 text-gray-700 flex items-center justify-center mt-0.5">
                      <LinearIcon name={item.icon} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-gray-900 leading-snug">{item.title}</span>
                        {item.tag && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded font-medium shrink-0">
                            {item.tag}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 leading-relaxed mt-0.5">{item.desc}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="text-xs text-center text-gray-500 mb-4 py-2 bg-gray-50 rounded-lg">
                {isZh ? t.gateZh : t.gateEn}
              </div>
              {t.id === "l1" ? (
                isMember ? (
                  <a
                    href={`/${lang}/dashboard`}
                    className="block w-full py-3 rounded-xl text-sm font-semibold text-center bg-gray-900 text-white hover:bg-gray-800 transition-colors"
                  >
                    {isZh ? "已是会员 · 去会员中心 →" : "Already a member · Dashboard →"}
                  </a>
                ) : (
                  <>
                    <button
                      onClick={() => setCheckoutOpen(true)}
                      className="w-full py-3 rounded-xl text-sm font-semibold text-center bg-gray-900 text-white hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      {isZh ? "立即加入 · ¥365/年 →" : "Join now · $49/yr →"}
                    </button>
                    <p className="text-xs text-center text-gray-400 mt-3">
                      {isZh ? "已有兑换码？" : "Have a code? "}
                      <a href={`/${lang}/club/activate`} className="text-[var(--primary)] hover:underline">
                        {isZh ? "去激活 →" : "Activate →"}
                      </a>
                    </p>
                  </>
                )
              ) : (
                <button
                  onClick={() => scrollToApply(t.id)}
                  className="w-full py-3 rounded-xl text-sm font-semibold border border-gray-300 text-gray-800 hover:border-gray-900 hover:text-gray-900 transition-colors cursor-pointer"
                >
                  {isZh ? `申请${t.nameZh}` : `Apply ${t.nameEn}`}
                </button>
              )}
            </div>
          ))}
        </div>
        {/* 企业锚点 — solid subtle surface, whole bar clickable */}
        <a
          href={`/${lang}/services`}
          className="group mt-6 max-w-5xl mx-auto border border-gray-200/80 bg-gray-50/60 hover:border-gray-300 hover:bg-gray-100/60 transition-colors rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span className="w-8 h-8 rounded-lg bg-white border border-gray-200/80 text-gray-700 flex items-center justify-center shrink-0">
              <LinearIcon name="building" className="w-4 h-4" />
            </span>
            <span>
              {isZh
                ? "企业 AI 培训 / 出海与 GEO 顾问（¥30,000 起）——面向团队与公司的定制服务"
                : "Enterprise AI training, go-global & GEO advisory (from ¥30,000)"}
            </span>
          </div>
          <span className="text-sm text-[var(--primary)] font-medium group-hover:underline whitespace-nowrap">
            {isZh ? "了解企业服务 →" : "Enterprise services →"}
          </span>
        </a>
      </section>

      {/* 申请表单 */}
      <section id="apply" className="bg-gray-50/70 border-t border-gray-100">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-2">
            {isZh ? "申请加入" : "Apply to join"}
          </h2>
          <p className="text-sm text-gray-500 text-center mb-8">
            {isZh
              ? "启航版开放加入；进阶版 3 个工作日内审核回复"
              : "Starter is open; Pro reviewed within 3 business days"}
          </p>

          {status === "success" ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                <LinearIcon name="check" className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                {isZh ? "申请已提交" : "Application submitted"}
              </h3>
              <p className="text-sm text-gray-500">
                {isZh
                  ? selectedTier === "l2"
                    ? "进阶版是审核制，Jason 会在 3 个工作日内通过微信/邮箱联系你，审核通过后再付款。"
                    : "启航版无需审核，付款窗口已弹出；如果不小心关掉了，点上面定价卡的「立即加入」随时可以继续。"
                  : selectedTier === "l2"
                    ? "Pro is reviewed manually — Jason will reach out via WeChat/email within 3 business days."
                    : "Starter needs no review — the payment window just opened. Closed it? Click \"Join now\" on the pricing card above."}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-white border border-gray-200/80 rounded-2xl p-7 space-y-5">
              {/* honeypot */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="club-name" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {isZh ? "姓名 / 昵称" : "Name"} <span className="text-red-500">*</span>
                  </label>
                  <input id="club-name" name="name" required maxLength={100} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none" placeholder={isZh ? "社群中如何称呼你" : "Your name"} />
                </div>
                <div>
                  <label htmlFor="club-wechat" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {isZh ? (
                      <>
                        微信号 <span className="text-red-500">*</span>
                      </>
                    ) : (
                      <>
                        WeChat / X <span className="text-gray-400 font-normal">(optional)</span>
                      </>
                    )}
                  </label>
                  <input id="club-wechat" name="wechat" required={isZh} maxLength={100} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none" placeholder={isZh ? "审核通过后联系你" : "Optional — WeChat ID or @handle"} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="club-email" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {isZh ? "邮箱" : "Email"} <span className="text-red-500">*</span>
                  </label>
                  <input id="club-email" name="email" type="email" required className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none" placeholder="you@example.com" />
                </div>
                <div>
                  <label htmlFor="club-tier" className="block text-sm font-medium text-gray-700 mb-1.5">
                    {isZh ? "意向方案" : "Tier"} <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="club-tier"
                    name="tier"
                    required
                    value={selectedTier}
                    onChange={(e) => setSelectedTier(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none bg-white"
                  >
                    <option value="l1">{isZh ? "启航版 — ¥365/年" : "Starter — $49/yr"}</option>
                    <option value="l2">{isZh ? "进阶版 — ¥2,999/年" : "Pro — ¥2,999/yr"}</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="club-role" className="block text-sm font-medium text-gray-700 mb-1.5">
                  {isZh ? "你的角色" : "Role"}
                </label>
                <select id="club-role" name="role" className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none bg-white" defaultValue="">
                  <option value="" disabled>{isZh ? "选择最匹配的" : "Select"}</option>
                  <option value="founder">{isZh ? "AI 产品创始人 / 独立开发者" : "Founder / indie dev"}</option>
                  <option value="creator">{isZh ? "X 平台创作者 · 想涨粉/接商单" : "Creator — growing on X"}</option>
                  <option value="growth">{isZh ? "海外增长 / SEO & GEO 负责人" : "Growth / SEO & GEO"}</option>
                  <option value="fde">{isZh ? "FDE / AI 交付工程师" : "FDE / AI delivery engineer"}</option>
                  <option value="ecosystem">{isZh ? "出海生态服务方" : "Ecosystem"}</option>
                  <option value="other">{isZh ? "其他" : "Other"}</option>
                </select>
              </div>
              <div>
                <label htmlFor="club-project" className="block text-sm font-medium text-gray-700 mb-1.5">
                  {isZh ? "你在做什么（进阶版必填）" : "What are you building"}
                </label>
                <textarea id="club-project" name="project" maxLength={2000} rows={3} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none resize-y" placeholder={isZh ? "产品/站点链接、目标市场、当前阶段。申请启航版可简写。" : "Product, market, stage"} />
              </div>
              <div>
                <label htmlFor="club-needs" className="block text-sm font-medium text-gray-700 mb-1.5">
                  {isZh ? "最想解决的卡点" : "What do you need"}
                </label>
                <textarea id="club-needs" name="needs" maxLength={2000} rows={2} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none resize-y" placeholder={isZh ? "例：X 账号冷启动 / SEO 与 GEO 获客 / 出海收款方案…" : "e.g. X growth, GEO acquisition, cross-border payments…"} />
              </div>
              <div>
                <label htmlFor="club-referral" className="block text-sm font-medium text-gray-700 mb-1.5">
                  {isZh ? "推荐人（可选，加速审核）" : "Referral (optional)"}
                </label>
                <input id="club-referral" name="referral" maxLength={100} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:border-[var(--primary)] focus:outline-none" placeholder={isZh ? "现有成员姓名或微信" : "Member name"} />
              </div>
              {status === "error" && (
                <p className="text-sm text-red-500 text-center">{errorMsg}</p>
              )}
              <button
                type="submit"
                disabled={status === "loading"}
                className="w-full py-3.5 bg-gray-900 text-white text-sm font-semibold rounded-xl hover:bg-gray-800 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {status === "loading"
                  ? isZh ? "提交中…" : "Submitting…"
                  : isZh ? "提交申请" : "Submit"}
              </button>
              <p className="text-xs text-gray-400 text-center">
                {isZh ? "我们尊重你的隐私，信息仅用于入会审核。" : "Your info is only used for review."}
              </p>
            </form>
          )}
        </div>
      </section>

      {checkoutOpen && (
        <XunhupayCheckoutModal
          lang={lang}
          onClose={() => setCheckoutOpen(false)}
          initialEmail={initialEmail || applyEmail}
          initialGithub={suggestedGithub}
          isLoggedIn={isLoggedIn}
          initialRef={refCode}
        />
      )}
    </div>
  );
}
