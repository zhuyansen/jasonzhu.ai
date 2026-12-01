import { permanentRedirect, notFound } from "next/navigation";
import { getGeoSkill } from "@/lib/geo-skills";

export default async function SkillSlugRootRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const skill = getGeoSkill(slug);
  if (!skill) notFound();
  permanentRedirect(`/en/skills/${skill.slug}`);
}
