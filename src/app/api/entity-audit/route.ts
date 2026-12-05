import { NextRequest, NextResponse } from "next/server";
import { runLiveEntityAudit } from "@/lib/geo-entity-auditor";
import {
  consumeQuota,
  getQuotaStatus,
  resolveQuotaIdentity,
} from "@/lib/entity-audit-quota";
import { recordEntityAuditEvent } from "@/lib/entity-audit-analytics";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const identity = await resolveQuotaIdentity(request);
  const quota = await getQuotaStatus(identity);
  return NextResponse.json({ success: true, quota });
}

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 15, windowMs: 60_000, prefix: "entity-audit" });
  if (limited) return limited;

  try {
    const body = await request.json();
    const lang = body?.lang === "en" ? "en" : "zh";
    const entityName = String(body?.entityName || "").trim();
    const companyName = String(body?.companyName || "").trim();
    const domain = String(body?.domain || "").trim();
    const altName = String(body?.altName || "").trim();
    const role = String(body?.role || "").trim();
    const source = String(body?.source || "entity-checker").trim().slice(0, 60);

    if (!entityName || entityName.length < 2 || entityName.length > 80) {
      return NextResponse.json(
        {
          error:
            lang === "en"
              ? "Please enter a valid founder or brand entity name (2–80 characters)."
              : "请输入有效的创始人或品牌实体名称（2–80 字）",
        },
        { status: 400 }
      );
    }

    const identity = await resolveQuotaIdentity(request);
    const quotaResult = await consumeQuota(identity);
    const tier = identity.isLoggedIn ? "auth_free" : "anon_free";

    if (!quotaResult.allowed) {
      const code = identity.isLoggedIn ? "UPGRADE_REQUIRED" : "LOGIN_REQUIRED";
      await recordEntityAuditEvent({
        eventType: "quota_hit",
        tier,
        entityName,
        companyName: companyName.slice(0, 80),
        domain: domain.slice(0, 120),
        altName: altName.slice(0, 80),
        role: role.slice(0, 80),
        quotaCode: code,
        userId: identity.userId,
        userEmail: identity.email,
        isLoggedIn: identity.isLoggedIn,
        lang,
        source,
        request,
      });
      return NextResponse.json(
        {
          success: false,
          code,
          quota: quotaResult.status,
          error: identity.isLoggedIn
            ? lang === "en"
              ? "You've used all 3 free DeepSeek entity audits. Upgrade for $1 to unlock Live Google SERP + ChatGPT Web vs Parametric Memory probes."
              : "你的 3 次免费 DeepSeek 实体体检额度已用完。升级 $1 高级版即可解锁实时 Google SERP + ChatGPT 联网 vs 参数记忆实测。"
            : lang === "en"
              ? "Your 1 free anonymous audit has been used. Sign in free to unlock 3 free audits, or upgrade for $1 to unlock Live SERP + ChatGPT."
              : "未登录用户的 1 次免费体验已用完：免费登录立享 3 次免费版额度，或 $1 直接解锁高级版（含实时 Google SERP + ChatGPT 联网实测）。",
        },
        { status: 429 }
      );
    }

    const report = await runLiveEntityAudit({
      entityName,
      companyName: companyName.slice(0, 80),
      domain: domain.slice(0, 120),
      altName: altName.slice(0, 80),
      role: role.slice(0, 80),
    });

    await recordEntityAuditEvent({
      eventType: "free_audit",
      tier,
      entityName,
      companyName: companyName.slice(0, 80),
      domain: domain.slice(0, 120),
      altName: altName.slice(0, 80),
      role: role.slice(0, 80),
      report,
      userId: identity.userId,
      userEmail: identity.email,
      isLoggedIn: identity.isLoggedIn,
      lang,
      source,
      request,
    });

    return NextResponse.json({
      success: true,
      report,
      quota: quotaResult.status,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Entity audit failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
