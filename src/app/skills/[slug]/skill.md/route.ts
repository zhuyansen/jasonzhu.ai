import { NextResponse } from "next/server";
import { GEO_SKILLS, getGeoSkill } from "@/lib/geo-skills";

export async function generateStaticParams() {
  return GEO_SKILLS.map((s) => ({ slug: s.slug }));
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const skill = getGeoSkill(slug);
  if (!skill) {
    return new NextResponse("Skill not found\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new NextResponse(skill.skillMd.trimStart() + "\n", {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "Access-Control-Allow-Origin": "*",
      "X-Robots-Tag": "index, follow",
    },
  });
}
