import type { APIRoute } from 'astro'
import { getPublishedPosts, getSeriesEpisodes, isoDay, lastModified, SERIES } from '../lib/posts'

// lastmod: posts use `updated` or their date, the series page its newest episode, other pages the day of the build
// (they change with almost every deploy). Only published posts are listed (src/lib/posts.ts).
const pages = ['/', '/o-vereino/', '/pokaz/', '/pilotaz/', '/bezpieczenstwo-danych/', '/kontakt/', '/blog/', '/newsletter/', '/polityka-prywatnosci/']

export const GET: APIRoute = async ({ site }) => {
  const today = new Date().toISOString().slice(0, 10)
  const posts = (await getPublishedPosts()).map((p) => ({ path: `/blog/${p.id}/`, lastmod: isoDay(lastModified(p)) }))
  const episodes = (await getSeriesEpisodes()).map((p) => isoDay(lastModified(p))).sort()
  const series = { path: SERIES.path, lastmod: episodes.at(-1) ?? today }
  const entries = [...pages.map((path) => ({ path, lastmod: today })), series, ...posts]
  const urls = entries.map((e) => `  <url><loc>${new URL(e.path, site).href}</loc><lastmod>${e.lastmod}</lastmod></url>`).join('\n')
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
