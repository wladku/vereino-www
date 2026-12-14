import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'

// lastmod: posts use their date, pages the day of the build (they change with almost every deploy).
const pages = ['/', '/o-vereino/', '/pokaz/', '/pilotaz/', '/bezpieczenstwo-danych/', '/kontakt/', '/blog/', '/newsletter/', '/polityka-prywatnosci/']

export const GET: APIRoute = async ({ site }) => {
  const today = new Date().toISOString().slice(0, 10)
  const posts = (await getCollection('blog')).map((p) => ({ path: `/blog/${p.id}/`, lastmod: p.data.date.toISOString().slice(0, 10) }))
  const entries = [...pages.map((path) => ({ path, lastmod: today })), ...posts]
  const urls = entries.map((e) => `  <url><loc>${new URL(e.path, site).href}</loc><lastmod>${e.lastmod}</lastmod></url>`).join('\n')
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
