import type { Metadata } from "next";
import CourseClient from "./CourseClient";
import { createClient } from "@/lib/supabase-server";
import { isPaidRole } from "@/lib/membership";
import { getCourseEpisodes } from "@/lib/members-content";
import { withSocialCards } from "@/lib/social";

const SITE_URL = "https://jasonzhu.ai";
const COURSE_TITLE = "GoSail Club 增长视频课";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isZh = lang !== "en";
  return withSocialCards({
    title: `${COURSE_TITLE} — GoSail Club`,
    description: isZh
      ? "GoSail Club 会员专属：X/Twitter 增长实战视频课，配中文逐字稿。"
      : "GoSail Club members-only growth video course.",
    robots: { index: false, follow: false },
    alternates: {
      canonical: `${SITE_URL}/${lang}/club/course`,
      languages: {
        zh: `${SITE_URL}/zh/club/course`,
        "x-default": `${SITE_URL}/zh/club/course`,
      },
    },
  }, lang);
}

export default async function CoursePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let role: string | null = null;
  if (user) {
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    role = data?.role ?? null;
  }

  const isMember = Boolean(user) && isPaidRole(role);

  return (
    <CourseClient
      lang={lang === "en" ? "en" : "zh"}
      isLoggedIn={Boolean(user)}
      isMember={isMember}
      // 逐字稿和限时播放链接只发给会员
      course={{ title: COURSE_TITLE, episodes: isMember ? await getCourseEpisodes() : [] }}
    />
  );
}
