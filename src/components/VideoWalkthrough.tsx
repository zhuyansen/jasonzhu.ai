import YouTubeFacade from "@/components/YouTubeFacade";
import { type SiteVideo, clock, watchUrl } from "@/lib/videos";

// "Video walkthrough" block for an English page: label with the length, title, one-paragraph summary, the click-to-load
// player and the chapter list (each chapter opens YouTube at that time). The page adds the matching VideoObject
// (videoObjectLd) to its own JSON-LD.
export default function VideoWalkthrough({
  video,
  headingId,
  className = "",
}: {
  video: SiteVideo;
  headingId: string;
  className?: string;
}) {
  return (
    <section aria-labelledby={headingId} className={`space-y-4 ${className}`}>
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
          Video walkthrough · {clock(video.durationSeconds)}
        </p>
        <h2 id={headingId} className="text-xl md:text-2xl font-bold text-gray-900">
          {video.title}
        </h2>
        <p className="text-sm text-gray-600 leading-relaxed max-w-3xl">{video.description}</p>
      </div>
      <YouTubeFacade id={video.id} title={video.title} lang="en" />
      <ol className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 text-sm">
        {video.chapters.map((chapter) => (
          <li key={chapter.start}>
            <a
              href={watchUrl(video.id, chapter.start)}
              target="_blank"
              rel="noopener"
              className="text-gray-700 hover:text-emerald-700"
            >
              <span className="font-mono text-gray-500 mr-2">{clock(chapter.start)}</span>
              {chapter.title}
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
