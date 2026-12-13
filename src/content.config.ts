import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";

const base = "./src/content/articles";

const articles = defineCollection({
  loader: glob({
    pattern: "*/article.yaml",
    base,
    generateId: ({ entry }) => entry.split("/")[0] ?? entry,
  }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.boolean().default(false),
  }),
});

const chapters = defineCollection({
  loader: glob({ pattern: "*/*.md", base }),
  schema: z.object({
    title: z.string(),
  }),
});

export const collections = { articles, chapters };
