import rss from "@astrojs/rss";
import { SITE } from "@data/site";
import { getSortedArticles } from "@lib/articles";
import type { APIRoute } from "astro";

export const GET: APIRoute = async (context) => {
  const articles = await getSortedArticles();
  return await rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site ?? SITE.url,
    trailingSlash: false,
    items: articles.map((article) => ({
      title: article.title,
      description: article.description,
      pubDate: article.date,
      link: `/articles/${article.slug}`,
    })),
  });
};
