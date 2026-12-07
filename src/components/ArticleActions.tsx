/**
 * 文章标题下面的一排按钮，照 Similarweb 博客的做法：
 * 1. 「添加到 Google 收藏夹」：读者点开后在 Google 的收藏夹工具里添加本站，之后本站在他的
 *    Top Stories、AI Mode、AI 概览和 Discover 里更容易出现，并带「收藏夹」标记。用 Google 官方的链接做法，不加第三方脚本。
 *    2026-12-01 之前这个功能叫「首选来源」（Preferred Sources），Google 把它和 Discover 的「关注」合并成
 *    「收藏夹」（Favorites），文档要求自己设计的按钮把文案改成「添加到收藏夹 / Add to favorites」。
 * 2. 「用 AI 总结」：传了 url 才显示。下拉里每一项打开对应助手的对话页，问题已经填好。
 *    下拉用 <details>，不用客户端脚本。
 *    菜单收起时用 display:none：只靠 <details> 收起的话，它在窄屏上仍会把页面撑宽。
 *    手机上菜单贴着这一排的左边展开（按钮可能折到第二行、靠左，菜单比它宽），宽屏上贴着按钮。
 * 冻结页不要渲染这个组件，也别传 prop（见 src/lib/frozen-pages.ts）。
 */
const FAVORITES_URL = "https://www.google.com/preferences/favorites?q=jasonzhu.ai";

const ICONS = {
  chatgpt: "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z",
  perplexity: "M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z",
  grok: "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z",
  claude: "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z",
};

const ASSISTANTS = [
  { name: "ChatGPT", icon: "chatgpt", color: "#111827", href: (q: string) => `https://chatgpt.com/?q=${q}` },
  { name: "Google AI", icon: "google", color: "", href: (q: string) => `https://www.google.com/search?udm=50&aep=11&q=${q}` },
  { name: "Perplexity", icon: "perplexity", color: "#1FB8CD", href: (q: string) => `https://www.perplexity.ai/search/new?q=${q}` },
  { name: "Grok", icon: "grok", color: "#111827", href: (q: string) => `https://x.com/i/grok?text=${q}` },
  { name: "Claude", icon: "claude", color: "#D97757", href: (q: string) => `https://claude.ai/new?q=${q}` },
] as const;

function GoogleG({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
      <path fill="#4285F4" d="M19.6 10.23c0-.68-.06-1.36-.17-2.05H10v3.87h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.89-1.74 2.98-4.3 2.98-7.34Z" />
      <path fill="#34A853" d="M10 20c2.7 0 4.96-.9 6.62-2.43l-3.24-2.5c-.9.6-2.04.95-3.38.95-2.6 0-4.8-1.76-5.6-4.12H1.07v2.58A10 10 0 0 0 10 20Z" />
      <path fill="#FBBC05" d="M4.4 11.9a6 6 0 0 1 0-3.8V5.52H1.07a10 10 0 0 0 0 8.96L4.4 11.9Z" />
      <path fill="#EA4335" d="M10 3.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A10 10 0 0 0 1.07 5.52L4.4 8.1C5.2 5.74 7.4 3.98 10 3.98Z" />
    </svg>
  );
}

/** 所有按钮同一个高度，放在一排里才齐 */
export const ACTION_PILL = "inline-flex h-11 items-center rounded-full text-sm font-medium transition-colors";

export function GoogleFavoritesLink({ lang }: { lang: string }) {
  const [first, second] =
    lang === "zh" ? ["把 JasonZhu.AI", "添加到 Google 收藏夹"] : ["Add JasonZhu.AI", "to favorites on Google"];
  return (
    <a
      href={FAVORITES_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`${ACTION_PILL} gap-2.5 border border-gray-300 bg-white pl-3.5 pr-4 text-gray-900 shadow-sm hover:border-gray-400 hover:bg-gray-50`}
    >
      <GoogleG className="h-5 w-5 shrink-0" />
      <span className="text-left text-[12.5px] leading-[1.25]">
        <span className="block whitespace-nowrap">{first}</span>
        <span className="block whitespace-nowrap text-gray-600">{second}</span>
      </span>
    </a>
  );
}

function SummarizeWithAi({ lang, url }: { lang: string; url: string }) {
  const zh = lang === "zh";
  const prompt = encodeURIComponent(
    zh
      ? `访问这个网址，总结并分析这篇文章，列出要点：${url}`
      : `Visit this URL, summarize and analyze it, and highlight the key insights: ${url}`,
  );
  return (
    <details className="group sm:relative">
      <summary
        className={`${ACTION_PILL} cursor-pointer list-none gap-2 bg-blue-600 px-5 font-semibold text-white hover:bg-blue-700 [&::-webkit-details-marker]:hidden`}
      >
        {zh ? "用 AI 总结" : "Summarize with AI"}
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2zm7 12l.9 2.6L22.5 17l-2.6.9L19 20.5l-.9-2.6-2.6-.9 2.6-.4L19 14z" />
        </svg>
      </summary>
      <ul className="absolute left-0 top-full z-20 mt-2 hidden w-48 group-open:block rounded-xl border border-gray-200 bg-white py-1.5 shadow-lg">
        {ASSISTANTS.map((a) => (
          <li key={a.name}>
            <a
              href={a.href(prompt)}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="flex items-center gap-3 px-4 py-2 text-sm text-gray-800 hover:bg-gray-50"
            >
              {a.icon === "google" ? (
                <GoogleG className="h-4 w-4 shrink-0" />
              ) : (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill={a.color} aria-hidden="true">
                  <path d={ICONS[a.icon]} />
                </svg>
              )}
              {a.name}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function ArticleActions({ lang, url }: { lang: string; url?: string }) {
  return (
    <div className="relative flex flex-wrap items-center gap-2.5">
      <GoogleFavoritesLink lang={lang} />
      {url && <SummarizeWithAi lang={lang} url={url} />}
    </div>
  );
}
