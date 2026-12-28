import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    // Publication day. A post with a later date is not built until that day (src/lib/posts.ts).
    date: z.coerce.date(),
    // Never built while true.
    draft: z.boolean().optional(),
    // Last real change of the content; shown on the page and used as dateModified and sitemap lastmod.
    updated: z.coerce.date().optional(),
    // Series name and episode number, e.g. series: "Postępy bez zgadywania", episode: 1 (SERIES in src/lib/posts.ts).
    series: z.string().optional(),
    episode: z.number().int().positive().optional(),
    // Older marker for the series „Postępy bez zgadywania”: the article ends with the newsletter sign-up.
    seria: z.literal('postepy').optional(),
    // Listed under "Źródła" at the end of the article and as citation in its JSON-LD.
    sources: z.array(z.object({ name: z.string(), url: z.url() })).optional(),
    // Expert who checked the article; shown only when set.
    reviewedBy: z.object({ name: z.string(), role: z.string() }).optional(),
  }),
})

export const collections = { blog }
