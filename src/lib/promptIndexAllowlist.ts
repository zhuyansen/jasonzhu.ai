/**
 * Curated index allowlist for individual `/prompts/<series>/<id>` detail pages.
 *
 * Built from the 2026-12-03 Crawl Monitor CSV (28-day GSC clicks/impressions) and
 * known AI-cited items:
 * - Only these top 20 high-performing individual items + the 8 prompt hub/sub-hub
 *   pages (`STATIC_PATHS` in `src/app/sitemap.ts`) remain in `sitemap.xml` and
 *   indexable.
 * - All remaining thin tweet-level prompt detail pages are excluded from
 *   `sitemap.xml` and emit `robots: { index: false, follow: true }` so crawl
 *   budget concentrates on core B2B/GEO/research pages while link equity still
 *   flows up to prompt hubs and the homepage.
 * - Verified: none of these numeric item IDs are in `src/lib/frozen-pages.ts`
 *   (only the 5 English prompt hubs are frozen).
 */

export type PromptLibrary =
  | "claude-opus-5-5"
  | "chatgpt-images-2-6"
  | "gemini-4"
  | "claude-animation";

/** Curated named sub-hubs under `/prompts/claude-opus-5-5` (always indexable & in sitemap). */
export const PROMPT_NAMED_SUBHUBS: ReadonlySet<string> = new Set([
  "motion-graphics",
  "fable-5-5",
  "universe",
]);

/**
 * Top 20 individual prompt detail IDs kept indexable and in `sitemap.xml`:
 * - Top 11 existing `claude-opus-5-5` items with >= 4 clicks (28d en+zh)
 * - Top 8 existing `claude-opus-5-5` items with 3 clicks ranked by impressions
 * - Known AI-cited item `2102847543042343072` (Rocket League-style clone)
 *
 * `chatgpt-images-2-6` and `gemini-4` had 0 clicked individual detail pages in
 * the 28-day Crawl Monitor export; their hub pages remain indexed in sitemap.
 */
export const PROMPT_INDEX_ALLOWLIST: Record<
  Exclude<PromptLibrary, "claude-animation">,
  ReadonlySet<string>
> = {
  "claude-opus-5-5": new Set([
    // >= 4 clicks (28d en+zh)
    "2111501344750059978", // 6 clicks, 87 impr — 3D watermelon fur render comparison
    "2103174501345493197", // 6 clicks, 67 impr — 3D narrated IKEA assembly instructional video
    "2105927781678747965", // 5 clicks, 86 impr — Looping product launch motion template
    "2105955048018588084", // 5 clicks, 80 impr — Voxel Japanese garden in Three.js
    "2103392921559126157", // 5 clicks, 44 impr — Apple-style launch video made with the brag skill
    "2110722582689546297", // 5 clicks, 44 impr — Apple HomeView mock commercial
    "2105361031371383180", // 5 clicks, 41 impr — Browser destruction derby game with concept cars
    "2104520072014508316", // 4 clicks, 64 impr — Floor plan to 3D interior design tool
    "2107455583129313304", // 4 clicks, 52 impr — Jelly world Arctic island: Opus vs Astra
    "2110665495221268915", // 4 clicks, 41 impr — Interactive 3D jelly orange in browser
    "2116972762514207070", // 4 clicks, 30 impr — Cinematic 3D scrolling brand website
    // Top 8 items with 3 clicks (28d en+zh), sorted by impressions
    "2113687234448875770", // 3 clicks, 124 impr — Voxel pagoda island model comparison
    "2116914502390480919", // 3 clicks, 52 impr — Code-generated glass breaking game
    "2115173334031737112", // 3 clicks, 45 impr — Interactive jelly octopus soft-body study
    "2103423427939897781", // 3 clicks, 40 impr — Far Cry 3-style playable game prototype in Three.js
    "2109424502237016076", // 3 clicks, 31 impr — Jelly slice material test comparison
    "2103712991409774609", // 3 clicks, 26 impr — Pixel-art character rigged and animated by code
    "2114674922802782355", // 3 clicks, 25 impr — Interactive squishy jelly whale
    "2112240323560645092", // 3 clicks, 24 impr — Jelly peach specimen sheet
    // Known AI-cited showcase item
    "2102847543042343072", // Rocket League-style clone with cinematic
  ]),
  "chatgpt-images-2-6": new Set([]),
  "gemini-4": new Set([]),
};

/**
 * Returns true if an individual prompt detail item should be indexable and
 * included in `sitemap.xml`. `claude-animation` delegates to `claude-opus-5-5`
 * because animation detail pages canonicalize to the Claude 5.5 library item.
 */
export function isPromptIndexAllowlisted(
  library: PromptLibrary,
  id: string
): boolean {
  if (PROMPT_NAMED_SUBHUBS.has(id)) return true;
  const key = library === "claude-animation" ? "claude-opus-5-5" : library;
  return PROMPT_INDEX_ALLOWLIST[key].has(id);
}

export function isPromptNoindexed(library: PromptLibrary, id: string): boolean {
  return !isPromptIndexAllowlisted(library, id);
}

export const NOINDEX_ROBOTS = { index: false, follow: true } as const;
