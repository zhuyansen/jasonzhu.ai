import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { GEO_SKILLS } from "@/lib/geo-skills";

const SITE_URL = "https://jasonzhu.ai";
const SCHEMA_URL = "https://schemas.agentskills.io/discovery/0.2.0/schema.json";

/**
 * Agent Skills Discovery Index (RFC v0.2.0) served at /.well-known/agent-skills/index.json.
 * Computes exact SHA-256 digests from the exact byte body served by /skills/[slug]/skill.md.
 */
export async function GET() {
  const skills = GEO_SKILLS.map((skill) => {
    const servedBytes = skill.skillMd.trimStart() + "\n";
    const hex = createHash("sha256").update(servedBytes, "utf8").digest("hex");
    return {
      name: skill.slug,
      type: "skill-md" as const,
      description: skill.summary.en,
      url: `${SITE_URL}${skill.rawPath}`,
      digest: `sha256:${hex}`,
    };
  });

  return NextResponse.json(
    {
      $schema: SCHEMA_URL,
      skills,
    },
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}
