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

const parseChapterId = (id: string) => {
  const [articleSlug = "", fileName = ""] = id.split("/");
  return { articleSlug, fileName };
};

const toChapter = (chapterEntry: CollectionEntry<"chapters">): Chapter => {
  const { articleSlug, fileName } = parseChapterId(chapterEntry.id);
  const chapterName = fileName.replace(/^\d+-/u, "");
  const slug = `${articleSlug}/${chapterName}`;
  return {
    slug,
    path: `/articles/${slug}`,
    title: chapterEntry.data.title,
    entry: chapterEntry,
  };
};

export const getArticles = async (): Promise<Article[]> => {
  const [articleEntries, chapterEntries] = await Promise.all([
    getCollection("articles"),
    getCollection("chapters"),
  ]);
  const sortedChapterEntries = chapterEntries.toSorted((a, b) =>
    a.id.localeCompare(b.id)
  );
  const chapterEntriesByArticleSlug = Map.groupBy(
    sortedChapterEntries,
    (chapterEntry) => parseChapterId(chapterEntry.id).articleSlug
  );

  const articles = articleEntries.map(
    ({ id: articleSlug, data: metadata }): Article => {
      const chapters = (chapterEntriesByArticleSlug.get(articleSlug) ?? []).map(
        (chapterEntry) => toChapter(chapterEntry)
      );
      const [firstChapter] = chapters;
      if (!firstChapter) {
        throw new Error(`Article "${articleSlug}" has no chapters`);
      }
      return {
        slug: articleSlug,
        path: firstChapter.path,
        title: metadata.title,
        description: metadata.description,
        date: metadata.date,
        chapters,
      };
    }
  );

  return articles.toSorted((a, b) => b.date.getTime() - a.date.getTime());
};
