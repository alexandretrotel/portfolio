import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";

export interface Chapter {
  /** Route param, e.g. "understanding-postgres-internals/locks". */
  slug: string;
  /** Full URL path, e.g. "/articles/understanding-postgres-internals/locks". */
  path: string;
  /** Label in the contents and chapter navigation: "Introduction" for the first chapter. */
  label: string;
  /** Page title: the article title for the first chapter. */
  title: string;
  entry: CollectionEntry<"articles">;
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
  articleTitle: string,
  entry: CollectionEntry<"articles">,
  index: number
): Chapter => {
  const file = entry.id.split("/")[1] ?? "";
  const slug =
    index === 0 ? articleSlug : `${articleSlug}/${file.replace(/^\d+-/u, "")}`;
  return {
    slug,
    path: `/articles/${slug}`,
    label: index === 0 ? "Introduction" : entry.data.title,
    title: index === 0 ? articleTitle : entry.data.title,
    entry,
  };
};

/** All articles, newest first, each with its chapters in file order. */
export const getArticles = async (): Promise<Article[]> => {
  const all = await getCollection("articles");
  const sorted = all.toSorted((a, b) => a.id.localeCompare(b.id));
  const groups = Map.groupBy(sorted, (entry) => entry.id.split("/")[0] ?? "");

  const articles = [...groups].map(([slug, entries]): Article => {
    const { title, description, date } = entries[0]?.data ?? {};
    if (
      title === undefined ||
      description === undefined ||
      date === undefined
    ) {
      throw new Error(
        `Article "${slug}" needs title, description and date on its first chapter`
      );
    }
    return {
      slug,
      path: `/articles/${slug}`,
      title,
      description,
      date,
      chapters: entries.map((entry, index) =>
        toChapter(slug, title, entry, index)
      ),
    };
  });

  return articles.toSorted((a, b) => b.date.getTime() - a.date.getTime());
};
