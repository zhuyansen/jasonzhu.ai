// YouTube videos shown on jasonzhu.ai pages. One record per video feeds the on-page player, the VideoObject JSON-LD
// (with one Clip per chapter, for Google's key moments) and the video sitemap entry.
// Facts come from the episode's upload sheet and chapters (~/出海/youtube-evergreen/<episode>/publish/YOUTUBE.md and
// chapters.txt) and from the live watch page (upload time and length as YouTube reports them).
import { PERSON_ID } from "@/lib/profiles";

export type VideoChapter = { start: number; title: string };

export type SiteVideo = {
  id: string; // YouTube video id
  title: string;
  description: string;
  uploadDate: string; // ISO 8601 with offset, as the watch page reports it
  durationSeconds: number;
  inLanguage: string;
  chapters: VideoChapter[];
};

// Evergreen episode 1 (ep1-entity-audit), live since 2026-12-05.
export const ENTITY_AUDIT_VIDEO: SiteVideo = {
  id: "90Di0koiZgo",
  title: "How to Check If AI Knows Your Brand: Free GEO Entity Audit",
  description:
    "Does ChatGPT know your brand? A free GEO entity audit gave one AI CEO 88/100 (A) and another 28 (F). Then a live audit of my own name, and the JSON-LD, sameAs and Wikidata fixes.",
  uploadDate: "2026-12-05T04:27:30-08:00",
  durationSeconds: 449,
  inLanguage: "en",
  chapters: [
    { start: 0, title: "Why AI Gets Your Brand or Founder Wrong" },
    { start: 96, title: "Live Demo: A-Grade vs F-Grade AI CEO" },
    { start: 215, title: "Free GEO Entity Audit, Step by Step" },
    { start: 297, title: "Fix Your Entity Graph: JSON-LD, sameAs, Wikidata" },
    { start: 364, title: "a16z Top 50 AI CEOs: 3 Takeaways" },
    { start: 425, title: "Free GEO Entity Checker: Try It Yourself" },
  ],
};

// Page URL (with language prefix) → the video it shows. The sitemap reads this.
export const PAGE_VIDEOS: Record<string, SiteVideo> = {
  "/en/geo/entity-checker": ENTITY_AUDIT_VIDEO,
};

export const watchUrl = (id: string, startSeconds = 0) =>
  `https://www.youtube.com/watch?v=${id}${startSeconds > 0 ? `&t=${startSeconds}s` : ""}`;

export const thumbnailUrls = (id: string) => [
  `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
  `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
];

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const isoDuration = (seconds: number) => `PT${Math.floor(seconds / 60)}M${seconds % 60}S`;

export function videoObjectLd(video: SiteVideo, pageUrl: string) {
  return {
    "@type": "VideoObject",
    "@id": `${pageUrl}#video`,
    name: video.title,
    description: video.description,
    thumbnailUrl: thumbnailUrls(video.id),
    uploadDate: video.uploadDate,
    duration: isoDuration(video.durationSeconds),
    embedUrl: `https://www.youtube.com/embed/${video.id}`,
    url: watchUrl(video.id),
    inLanguage: video.inLanguage,
    author: { "@id": PERSON_ID },
    hasPart: video.chapters.map((chapter, i) => ({
      "@type": "Clip",
      name: chapter.title,
      startOffset: chapter.start,
      endOffset: video.chapters[i + 1]?.start ?? video.durationSeconds,
      url: watchUrl(video.id, chapter.start),
    })),
  };
}

// Next's sitemap writer puts these strings into the XML as they are, without escaping, so escape them here.
const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function sitemapVideo(video: SiteVideo) {
  return {
    title: xml(video.title),
    thumbnail_loc: xml(thumbnailUrls(video.id)[0]),
    description: xml(video.description),
    player_loc: xml(`https://www.youtube.com/embed/${video.id}`),
    duration: video.durationSeconds,
    publication_date: video.uploadDate,
  };
}
