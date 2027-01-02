import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") || "";
  // 只允许站内相对路径，防开放重定向
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/zh/dashboard";
  const loginLang = next === "/en" || next.startsWith("/en/") ? "en" : "zh";

  let errorCode = searchParams.get("error_code") || searchParams.get("error") || "";
  let errorDescription = searchParams.get("error_description") || "";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    errorCode = errorCode || error.code || "exchange_failed";
    errorDescription = errorDescription || error.message || "";
  }

  const loginUrl = new URL(`/${loginLang}/login`, origin);
  loginUrl.searchParams.set("error", "auth_failed");
  if (errorCode) loginUrl.searchParams.set("error_code", errorCode);
  if (errorDescription) loginUrl.searchParams.set("error_description", errorDescription.slice(0, 200));
  if (rawNext && next !== `/${loginLang}/dashboard`) {
    loginUrl.searchParams.set("next", next);
  }
  return NextResponse.redirect(loginUrl);
}
