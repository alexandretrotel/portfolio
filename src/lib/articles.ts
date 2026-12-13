import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";

export interface Chapter {
  slug: string;
  path: string;
  title: string;
  entry: CollectionEntry<"chapters">;
}

export interface Article {
  slug: string;
  path: string;
  title: string;
  description: string;
  date: Date;
  chapters: Chapter[];
}

const toChapter = (
  articleSlug: string,
  entry: CollectionEntry<"chapters">,
  index: number
): Chapter => {
  const file = entry.id.split("/")[1] ?? "";
  const slug =
    index === 0 ? articleSlug : `${articleSlug}/${file.replace(/^\d+-/u, "")}`;
  return { slug, path: `/articles/${slug}`, title: entry.data.title, entry };
};

export const getArticles = async (): Promise<Article[]> => {
  const [metadata, entries] = await Promise.all([
    getCollection("articles"),
    getCollection("chapters"),
  ]);
  const sorted = entries.toSorted((a, b) => a.id.localeCompare(b.id));
  const chaptersByArticle = Map.groupBy(
    sorted,
    (entry) => entry.id.split("/")[0] ?? ""
  );

  const articles = metadata.map(({ id: slug, data }): Article => {
    const chapterEntries = chaptersByArticle.get(slug) ?? [];
    if (chapterEntries.length === 0) {
      throw new Error(`Article "${slug}" has no chapters`);
    }
    return {
      slug,
      path: `/articles/${slug}`,
      title: data.title,
      description: data.description,
      date: data.date,
      chapters: chapterEntries.map((entry, index) =>
        toChapter(slug, entry, index)
      ),
    };
  });

  return articles.toSorted((a, b) => b.date.getTime() - a.date.getTime());
};
