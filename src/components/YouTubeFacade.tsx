"use client";

import { useState } from "react";

// A YouTube player that loads nothing from YouTube until it's clicked: a thumbnail link with a play button, swapped for the
// youtube-nocookie iframe on click. The box keeps its 16:9 size either way, so the page doesn't shift. Without JavaScript the
// link opens the video on YouTube.
export default function YouTubeFacade({ id, title, lang = "en" }: { id: string; title: string; lang?: "en" | "zh" }) {
  const [playing, setPlaying] = useState(false);
  const label = lang === "zh" ? `播放视频：${title}` : `Play video: ${title}`;

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-gray-200 bg-black" style={{ aspectRatio: "16 / 9" }}>
      {playing ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          onClick={(e) => {
            e.preventDefault();
            setPlaying(true);
          }}
          aria-label={label}
          className="group absolute inset-0 block"
        >
          {/* The 1280×720 thumbnail: every video here has a custom thumbnail, so maxresdefault exists (hqdefault is 480 px, blurry at this width). */}
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail from i.ytimg.com, not on next/image's allowed hosts */}
          <img
            src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
            alt={title}
            width={1280}
            height={720}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-14 w-20 items-center justify-center rounded-2xl bg-red-600/90 shadow-lg transition group-hover:bg-red-600">
              <svg viewBox="0 0 24 24" className="h-7 w-7 fill-white">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        </a>
      )}
    </div>
  );
}
