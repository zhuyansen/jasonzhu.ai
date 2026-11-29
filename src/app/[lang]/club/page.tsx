import type { Metadata } from "next";
import ClubClient from "./ClubClient";
import { createClient } from "@/lib/supabase-server";
import { isPaidRole } from "@/lib/membership";
import { withSocialCards } from "@/lib/social";

const SITE_URL = "https://jasonzhu.ai";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isZh = lang !== "en";
  return withSocialCards({
    title: isZh
      ? "GoSail Club 启航会 — AI 出海、X 增长与 GEO 实战社群"
      : "GoSail Club — Go-Global, X Growth & GEO Community",
    description: isZh
      ? "Jason Zhu 发起的 AI 出海实战社群：X 增长与一键分发 Skill、288K AgentSkillsHub Pro 深搜、GEO 与出海收款一手数据、500 粉直通 GoSail Lab 商单。"
      : "Jason Zhu's hands-on community for AI builders going global: X growth skills, 288K AgentSkillsHub Pro search, first-hand GEO/payment benchmarks, and GoSail Lab sponsorships.",
    alternates: {
      canonical: `${SITE_URL}/${lang}/club`,
      languages: {
        zh: `${SITE_URL}/zh/club`,
        en: `${SITE_URL}/en/club`,
        "x-default": `${SITE_URL}/zh/club`,
      },
    },
  }, lang);
}

export default async function ClubPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { lang } = await params;
  const { ref } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isMember = false;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    isMember = isPaidRole(profile?.role);
  }

  return (
    <ClubClient
      lang={lang === "en" ? "en" : "zh"}
      initialEmail={user?.email ?? ""}
      suggestedGithub={typeof user?.user_metadata?.user_name === "string" ? user.user_metadata.user_name : ""}
      isLoggedIn={Boolean(user)}
      isMember={isMember}
      initialRef={typeof ref === "string" ? ref : ""}
    />
  );
}
