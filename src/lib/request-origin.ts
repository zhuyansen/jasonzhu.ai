import type { NextRequest } from "next/server";

/**
 * 请求是不是从本站页面发出来的（看 Origin，没有就看 Referer）。本地开发、这次部署自己的预览域名也算。
 * 留邮箱这类会写线索、会发信的接口用它挡掉别的网站让访客浏览器悄悄提交的请求（急诊室、实体检查器共用）。
 * 用 curl 能伪造这两个头，所以它只挡跨站提交和不讲究的脚本，真正的防刷还是 KV 计数。
 */
export function fromOwnPage(request: NextRequest): boolean {
  const origin = request.headers.get("origin") || "";
  const referer = request.headers.get("referer") || "";
  const allowed = ["https://jasonzhu.ai", "https://www.jasonzhu.ai"];
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]) if (host) allowed.push(`https://${host}`);
  if (/^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/localhost(:\d+)?\//.test(referer)) return true;
  return allowed.some((o) => origin === o || referer.startsWith(o + "/"));
}
