import type { Metadata } from "next";
import { getAllPosts, getCategories } from "@/lib/mdx";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import BlogListClient from "./BlogListClient";
import GeoCoreLinksCard from "@/components/GeoCoreLinksCard";
import { withSocialCards } from "@/lib/social";



export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const dict = await getDictionary(lang);
  return withSocialCards({
    title: dict.blog.title,
    description: dict.blog.desc,
    alternates: {
      canonical: `https://jasonzhu.ai/${lang}/blog`,
      languages: { zh: "https://jasonzhu.ai/zh/blog", en: "https://jasonzhu.ai/en/blog", "x-default": "https://jasonzhu.ai/en/blog" },
    },
  }, rawLang);
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = (rawLang === "en" ? "en" : "zh") as Locale;
  const dict = await getDictionary(lang);
  const posts = getAllPosts();
  const categories = getCategories();

  return (
    <>
      <BlogListClient
        posts={posts}
        categories={categories}
        lang={lang}
        dict={dict.blog}
      />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
        <GeoCoreLinksCard lang={lang} compact />
      </div>
    </>
  );
}
