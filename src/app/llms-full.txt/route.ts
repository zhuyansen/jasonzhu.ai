import { getAllPosts } from "@/lib/mdx";

const SITE_URL = "https://jasonzhu.ai";

function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(" ", max);
  return `${text.slice(0, cut > 0 ? cut : max)}…`;
}

/**
 * Complete archive index of all Chinese & English articles with explicit `.md` URLs.
 * Keeps /llms.txt lean and high-signal while exposing 100% of posts to crawlers that want full coverage.
 */
export async function GET() {
  const all = getAllPosts();
  const english = all.filter((p) => p.hasEnglish && p.titleEn);

  const lines = [
    "# JasonZhu.AI — Full Markdown Article Index",
    "",
    `> Complete catalog of ${all.length} Chinese articles and ${english.length} English articles with direct \`.md\` URLs.`,
    `> For the curated high-signal entry index, see ${SITE_URL}/llms.txt.`,
    "",
    "## All Chinese Articles (.md)",
    "",
    ...all.map(
      (p) =>
        `- [${p.title}](${SITE_URL}/zh/blog/${p.slug}.md) (${p.date}): ${(p.excerpt || "").slice(0, 100)}`
    ),
    "",
    "## All English Articles (.md)",
    "",
    ...english.map(
      (p) =>
        `- [${p.titleEn}](${SITE_URL}/en/blog/${p.slug}.md) (${p.date}): ${clip(p.excerptEn || "", 150)}`
    ),
    "",
  ];

  const body = lines.join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "X-Markdown-Tokens": String(Math.max(1, Math.ceil(body.length / 4))),
      "X-Robots-Tag": "noindex",
    },
  });
}
