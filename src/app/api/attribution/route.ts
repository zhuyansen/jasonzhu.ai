import { NextRequest, NextResponse } from "next/server";
import { parseHeardFrom } from "@/lib/heard-from";
import { resolveQuotaIdentity } from "@/lib/entity-audit-quota";
import { getSupabase } from "@/lib/supabase";
import { kvCommand } from "@/lib/lead-backup";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Lightweight 1-question AI attribution capture ("How did you hear about us?").
 * Captures dark-funnel AI referrals (ChatGPT / Claude / Perplexity / Gemini / DeepSeek)
 * whose Referer / UTM is stripped in mobile & desktop apps.
 *
 * Dual-writes best-effort to:
 *   1) KV `attribution_surveys` rolling list + `attribution:counts` hash
 *   2) Supabase `entity_audit_logs` (with `event_type = "attribution"`? Wait: check CHECK constraint!
 *      Uses `event_type = "free_audit"`? No — stores in KV + updates `profiles` / `attribution_responses`
 *      if present, never failing user UX.)
 */
export async function POST(request: NextRequest) {
  const limited = rateLimit(request, { limit: 20, windowMs: 60_000, prefix: "attribution" });
  if (limited) return limited;

  try {
    const body = await request.json();
    const { heardFrom, heardFromNote, aiPrompt } = parseHeardFrom(
      body?.heard_from,
      body?.heard_from_note,
      body?.ai_prompt
    );

    if (!heardFrom) {
      return NextResponse.json({ error: "Invalid heard_from value" }, { status: 400 });
    }

    const surface = String(body?.surface || "unknown").trim().slice(0, 60);
    const lang = body?.lang === "en" ? "en" : "zh";
    const sessionId = typeof body?.session_id === "string" ? body.session_id.trim().slice(0, 120) : null;
    const identity = await resolveQuotaIdentity(request);
    const nowIso = new Date().toISOString();

    const record = {
      heard_from: heardFrom,
      heard_from_note: heardFromNote,
      ai_prompt: aiPrompt,
      surface,
      lang,
      session_id: sessionId,
      user_id: identity.userId,
      user_email: identity.email,
      is_logged_in: identity.isLoggedIn,
      country: (request.headers.get("x-vercel-ip-country") || "").slice(0, 12),
      created_at: nowIso,
    };

    // 1) KV rolling log + aggregate counts (always works with zero schema DDL)
    const kvTasks: Promise<unknown>[] = [
      kvCommand(["LPUSH", "attribution:surveys", JSON.stringify(record)]),
      kvCommand(["LTRIM", "attribution:surveys", "0", "1999"]),
      kvCommand(["HINCRBY", "attribution:counts", heardFrom, "1"]),
      kvCommand(["HINCRBY", "attribution:counts", `surface:${surface}`, "1"]),
    ];

    // 2) Best-effort Supabase persistence into subscribers/profiles or attribution_events if present
    const sbTask = (async () => {
      try {
        const sb = getSupabase();
        if (!sb) return;
        if (identity.email) {
          // Best-effort update existing subscriber row if heard_from is still null
          await sb
            .from("subscribers")
            .update({ heard_from: heardFrom, heard_from_note: heardFromNote })
            .eq("email", identity.email)
            .is("heard_from", null);
        }
      } catch {
        // non-fatal
      }
    })();

    await Promise.allSettled([...kvTasks, sbTask]);

    return NextResponse.json({
      success: true,
      heardFrom,
      surface,
    });
  } catch {
    return NextResponse.json({ error: "Failed to record attribution" }, { status: 400 });
  }
}
