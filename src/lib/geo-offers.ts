// GEO 服务三档的价格（2026-12-16 起英文服务页用）：页面上的三张卡（GeoSprintOffer variant="measured"）、
// 服务页的 JSON-LD（Service + Offer）和 FAQ 都读这里，改价只改这一处。
// 第 2 档 $199 是方案（2026-12-05 英文首页与 services 收口方案 2.1 第 2 条）建议的价，方向文件定的区间是 $99–$299，等 Jason 定。
// 客户端组件也引它，所以这里只放常量，不引任何别的模块。
export const GEO_OFFERS = {
  clinic: { price: 0 },
  diagnostic: { price: 199 },
  sprint: { min: 3500, max: 6000 },
} as const;

/** 199 → "$199"，3500 → "$3,500"（固定 en-US，服务端和浏览器出的字一样） */
export function usd(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

/** "$3,500 to $6,000" */
export const SPRINT_PRICE_TEXT = `${usd(GEO_OFFERS.sprint.min)} to ${usd(GEO_OFFERS.sprint.max)}`;
export const DIAGNOSTIC_PRICE_TEXT = usd(GEO_OFFERS.diagnostic.price);
