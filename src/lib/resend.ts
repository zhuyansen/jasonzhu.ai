const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM = "GoSail Club <gosail_club@jasonzhu.ai>";
const SITE_URL = "https://jasonzhu.ai";
// 进阶版申请审核通知收件人——目前站内唯一管理员邮箱，跟"📊 数据日报"用的是同一个
export const ADMIN_EMAIL = "m17551076169@gmail.com";

async function sendEmail(params: {
  to: string[];
  subject: string;
  html: string;
}): Promise<{ ok: boolean; error?: string; resendId?: string }> {
  if (!RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY 未配置" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: params.to, subject: params.subject, html: params.html }),
      signal: AbortSignal.timeout(10000),
    });
    const bodyText = await res.text();
    if (!res.ok) {
      console.error("[resend] sendEmail failed:", res.status, bodyText.slice(0, 300));
      return { ok: false, error: `Resend ${res.status}: ${bodyText.slice(0, 200)}` };
    }
    let resendId: string | undefined;
    try {
      resendId = JSON.parse(bodyText).id;
    } catch {
      /* 拿不到 id 不影响主流程，只是少一个可追溯的凭证 */
    }
    return { ok: true, resendId };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[resend] sendEmail network error:", msg);
    return { ok: false, error: msg };
  }
}

/**
 * 发送激活确认邮件（兑换码 + Hub Key + GitHub 邀请链接）。
 * 邮件失败不阻塞激活流程（调用方不因此报错），但返回结果供调用方记录诊断信息——
 * 之前这里只 catch 网络层异常，Resend 返回 4xx/5xx 时 fetch 不会 throw，
 * 导致"发信失败"永远看起来像"成功"，只能靠 Resend 后台记录才能发现。
 */
export async function sendActivationEmail(params: {
  to: string;
  code: string;
  github: string | null;
  hubKey: string;
  org: string;
  expiresAt: string;
  lang?: "zh" | "en";
}): Promise<{ ok: boolean; error?: string; resendId?: string }> {
  if (!RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY 未配置" };
  const { to, code, github, hubKey, org, expiresAt, lang = "zh" } = params;

  if (lang === "en") {
    const htmlEn = `
      <div style="font-family:-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#111;line-height:1.6">
        <p>🎉 Welcome to <b>GoSail Club</b>! Your membership is active${github ? ` and <b>@${github}</b> has been invited to the <b>${org}</b> GitHub organization` : ""} through <b>${expiresAt}</b>.</p>

        <h3 style="margin:24px 0 8px;font-size:14px">1. Your Member Code</h3>
        <code style="display:inline-block;padding:6px 10px;background:#f3f4f6;color:#374151;border-radius:6px;font-size:13px">${code}</code>
        <p style="color:#888;font-size:12px;margin-top:4px">Keep this code handy if you ever reach out for support.</p>

        <h3 style="margin:24px 0 8px;font-size:14px">2. Your Agent Skills Hub Pro Key</h3>
        <code style="display:inline-block;padding:8px 12px;background:#111;color:#4ade80;border-radius:6px;font-size:13px">${hubKey}</code>
        <p style="color:#374151;font-size:13px;margin:12px 0 6px">How to activate:</p>
        <ol style="line-height:1.85;padding-left:20px;margin:0;color:#374151;font-size:13px">
          <li><b>Web</b>: Open <a href="https://agentskillshub.top/pro/">agentskillshub.top/pro/</a> and paste this key to unlock deep search, curated rankings & weekly Top 3.</li>
          <li><b>CLI</b>: <code style="background:#f3f4f6;padding:1px 4px;border-radius:3px;font-size:12px">ASH_PRO_KEY=${hubKey} npx @agentskillshub/cli search "keyword"</code></li>
          <li><b>MCP (Claude Code)</b>: <code style="background:#f3f4f6;padding:1px 4px;border-radius:3px;font-size:12px">claude mcp add agentskillshub -e ASH_PRO_KEY=${hubKey} -- npx -y @agentskillshub/mcp</code></li>
        </ol>
        <p style="color:#888;font-size:12px;margin-top:10px">This email is the only plaintext backup of your Pro key — please keep it safe.</p>
        <a href="https://jasonzhu.ai/en/login?mode=signup&email=${encodeURIComponent(to)}" style="display:inline-block;margin-top:12px;padding:10px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600">Open Member Dashboard →</a>
        <p style="color:#888;font-size:12px;margin-top:6px">First time here? Sign up with this exact email address (or sign in with Google/GitHub using the same email) and your membership will link automatically.</p>

        <h3 style="margin:24px 0 8px;font-size:14px">3. Next Steps</h3>
        <ol style="line-height:1.8;padding-left:20px;margin:0;font-size:13px;color:#374151">
          ${github
            ? `<li>Accept your GitHub organization invite at <a href="https://github.com/orgs/${org}/invitation">github.com/orgs/${org}/invitation</a> to access the AIP Handbook & private skill repos.</li>`
            : `<li>Want access to the private GitHub repos & AIP Handbook? Add your GitHub username anytime inside your <a href="https://jasonzhu.ai/en/dashboard">Dashboard</a>.</li>`}
          <li>Questions or billing requests? Reply directly to this email.</li>
        </ol>
      </div>`;

    return sendEmail({
      to: [to],
      subject: "🎉 Welcome to GoSail Club — Your Member Code & SkillsHub Pro Key",
      html: htmlEn,
    });
  }

  const html = `
    <div style="font-family:-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#111">
      <p>🎉 恭喜，GoSail Club 会员开通成功${github ? `，<b>@${github}</b> 已加入 <b>${org}</b> GitHub 组织` : ""}，有效期至 <b>${expiresAt}</b>。</p>

      <h3 style="margin:24px 0 8px;font-size:14px">① 你的会员凭证码</h3>
      <code style="display:inline-block;padding:6px 10px;background:#f3f4f6;color:#374151;border-radius:6px;font-size:13px">${code}</code>
      <p style="color:#888;font-size:12px;margin-top:4px">遇到问题联系 Jason 时报这个码，方便核对你的开通记录。</p>

      <h3 style="margin:24px 0 8px;font-size:14px">② 你的 Agent Skills Hub Pro Key</h3>
      <code style="display:inline-block;padding:8px 12px;background:#111;color:#4ade80;border-radius:6px;font-size:13px">${hubKey}</code>
      <p style="color:#374151;font-size:13px;margin-top:12px 0 6px">怎么用：</p>
      <ol style="line-height:1.9;padding-left:20px;margin:0;color:#374151;font-size:13px">
        <li>网页端：打开 <a href="https://agentskillshub.top/pro/">agentskillshub.top/pro/</a>，粘贴这串 key 即可解锁全库深度搜索、社区精选榜、Top3 解读——不用注册、不用登录。</li>
        <li>CLI：<code style="background:#f3f4f6;padding:1px 4px;border-radius:3px;font-size:12px">ASH_PRO_KEY=${hubKey} npx @agentskillshub/cli search "关键词"</code></li>
        <li>MCP（Claude Code）：<code style="background:#f3f4f6;padding:1px 4px;border-radius:3px;font-size:12px">claude mcp add agentskillshub -e ASH_PRO_KEY=${hubKey} -- npx -y @agentskillshub/mcp</code>，配好后 agent 会自动用 pro_search 工具做深度检索。</li>
      </ol>
      <p style="color:#888;font-size:12px;margin-top:10px">这封邮件是唯一明文备份，请自行保存。</p>
      <a href="https://jasonzhu.ai/zh/login?mode=signup&email=${encodeURIComponent(to)}" style="display:inline-block;margin-top:12px;padding:10px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600">去会员中心 →</a>
      <p style="color:#888;font-size:12px;margin-top:6px">第一次去？用这个邮箱设个密码注册一下就能登录、自动关联这次开通记录（如果已经有账号了，直接登录就行）。</p>

      <h3 style="margin:24px 0 8px;font-size:14px">③ 接下来</h3>
      <ol style="line-height:1.8;padding-left:20px;margin:0">
        ${github
          ? `<li>接受 GitHub 组织邀请：<a href="https://github.com/orgs/${org}/invitation">github.com/orgs/${org}/invitation</a>，自动获得 AIP 出海手册 + 两个 skill 仓库权限。</li>`
          : `<li>还没有 GitHub 账号？没关系，先不影响其他权益。以后想要 AIP 出海手册 + 两个 skill 仓库权限，去 <a href="https://jasonzhu.ai/zh/dashboard">会员中心</a> 补填 GitHub 用户名就行。</li>`}
        <li>扫码进 GoSail Club 会员群，参加半月度讨论会：</li>
      </ol>
      <img src="${SITE_URL}/club-wechat-group-qr.jpg" alt="GoSail Club 会员群二维码" width="180" style="display:block;margin:12px 0;border-radius:8px" />
      <p style="color:#888;font-size:12px;margin:4px 0 12px">群二维码有效期较短，过期了扫下面这个加 Jason 个人微信，手动拉你进群：</p>
      <img src="${SITE_URL}/wechat-qr.jpg" alt="Jason Zhu 微信二维码" width="140" style="display:block;border-radius:8px" />
    </div>`;

  return sendEmail({
    to: [to],
    subject: "🎉 GoSail Club 会员开通成功 — 兑换码 + Hub Key 在这里",
    html,
  });
}

/** 有人提交入会申请（主要是进阶版审核制）时通知 Jason——之前这里完全没通知，申请全靠人工翻 Supabase 表才能看到。 */
export async function sendClubApplicationNotification(params: {
  name: string;
  wechat: string;
  email: string;
  role: string;
  tier: string;
  project: string;
  needs: string;
  referral: string;
}): Promise<{ ok: boolean; error?: string; resendId?: string }> {
  const { name, wechat, email, role, tier, project, needs, referral } = params;
  const tierLabel = tier === "l2" ? "进阶版（审核制）" : tier === "l1" ? "启航版" : tier;

  const html = `
    <div style="font-family:-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#111">
      <p>📥 新的 GoSail Club 入会申请 —— <b>${tierLabel}</b></p>
      <table style="border-collapse:collapse;font-size:13px;color:#374151;margin-top:12px">
        <tr><td style="padding:4px 12px 4px 0;color:#888">姓名</td><td>${name}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#888">微信</td><td>${wechat}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#888">邮箱</td><td>${email}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#888">角色</td><td>${role || "—"}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#888">在做什么</td><td>${project || "—"}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#888">想对接的资源</td><td>${needs || "—"}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#888">推荐人</td><td>${referral || "—"}</td></tr>
      </table>
      <p style="color:#888;font-size:12px;margin-top:16px">去 Supabase club_applications 表可以看到完整记录。</p>
    </div>`;

  return sendEmail({
    to: [ADMIN_EMAIL],
    subject: `📥 新入会申请 · ${tierLabel} · ${name}`,
    html,
  });
}

/**
 * 给 Jason 的运维告警（付了钱没发货这类必须有人知道的事）。lines 是纯文本，这里转义。
 * 返回发没发出去：调用方靠它决定要不要让上游再重试一次。
 */
export async function sendOpsAlert(params: {
  subject: string;
  lines: string[];
}): Promise<{ ok: boolean; error?: string; resendId?: string }> {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const html = `
    <div style="font-family:-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#111;font-size:14px;line-height:1.7">
      ${params.lines.map((l) => `<p style="margin:0 0 8px">${esc(l)}</p>`).join("")}
    </div>`;
  return sendEmail({ to: [ADMIN_EMAIL], subject: params.subject, html });
}
