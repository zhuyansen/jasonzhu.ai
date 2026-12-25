/**
 * 用 Claude Code（claude -p）调 Claude：走 Jason 的 Claude Code 订阅，不按次花钱（2026-12-24 起，apimart 的 Claude key 停用）。
 * GitHub Actions 里靠环境变量 CLAUDE_CODE_OAUTH_TOKEN（`claude setup-token` 生成）；本机已经登录 Claude Code 时不用设。
 *
 * 只做「一问一答」：输入里常有快讯、博客、外站原文，可能夹带指令，所以关掉全部工具、MCP、用户设置（插件、钩子）和斜杠命令，
 * 在空的临时目录里跑、不留会话（和 scripts/opus-prompts/lib/llm.mjs 的本机终审同样的做法）。
 * 子进程去掉 ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN / ANTHROPIC_BASE_URL：设了就会改走 API key 或别的地址，不走订阅。
 * 机器上没装 claude（工作流里多半没装）就用 npx 临时拉 @anthropic-ai/claude-code，只在真要调用时才下载。
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const FLAGS = ["--output-format", "json", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence"];
const DROP_ENV = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL"];

function run(cmd, args, input, { cwd, env, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const child = execFile(cmd, args, { cwd, env, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 }, (err, stdout) => {
      if (err) { err.stdout = stdout; reject(err); } else resolve(stdout);
    });
    child.stdin.on("error", () => {}); // 程序没起来（ENOENT）时写 stdin 会报 EPIPE，错误由上面的回调处理
    child.stdin.end(input);
  });
}

/** 返回 Claude 的回答文本；失败抛错（调用方自己决定要不要重试）。 */
export async function claudeCli(prompt, { model = "claude-opus-5-5", system, timeoutMs = 600000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "claude-cli-"));
  const env = { ...process.env };
  for (const k of DROP_ENV) delete env[k];
  const args = ["-p", "--model", model, ...FLAGS, ...(system ? ["--system-prompt", system] : [])];
  const parse = (out) => { try { return JSON.parse(out); } catch { return null; } };
  try {
    let out;
    try {
      out = await run(process.env.CLAUDE_BIN || "claude", args, prompt, { cwd: dir, env, timeoutMs });
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      out = await run("npx", ["-y", "-p", "@anthropic-ai/claude-code", "claude", ...args], prompt, { cwd: dir, env, timeoutMs });
    }
    const j = parse(out);
    if (!j || j.is_error || j.subtype !== "success") throw new Error(`claude-cli/${model}: ${String(j?.result || j?.subtype || "输出不是 JSON").slice(0, 160)}`);
    return String(j.result || "").trim();
  } catch (e) {
    if (e.killed) throw new Error(`claude-cli/${model}: 超时（${Math.round(timeoutMs / 1000)} 秒）`);
    const j = parse(e.stdout || "");
    throw new Error(j?.result ? `claude-cli/${model}: ${String(j.result).slice(0, 160)}` : String(e.message).split("\n")[0].slice(0, 160));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
