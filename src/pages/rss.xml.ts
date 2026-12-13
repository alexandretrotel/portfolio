import rss from "@astrojs/rss";
import { SITE } from "@data/site";
import { getArticles } from "@lib/articles";
import type { APIRoute } from "astro";

export const GET: APIRoute = async (context) => {
  const articles = await getArticles();
  return await rss({
    title: SITE.name,
    description: SITE.description,
    site: context.site ?? SITE.url,
    trailingSlash: false,
    items: articles.map((article) => ({
      title: article.title,
      description: article.description,
      pubDate: article.date,
      link: article.path,
    })),
  });
};
