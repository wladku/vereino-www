import { defineCollection, z } from 'astro:content'
import { glob } from 'astro/loaders'

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    // Articles of the series „Postępy bez zgadywania” end with the newsletter sign-up for the series.
    seria: z.literal('postepy').optional(),
  }),
})

export const collections = { blog }
