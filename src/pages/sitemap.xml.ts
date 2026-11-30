import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'

const pages = ['/', '/pilotaz/', '/bezpieczenstwo-danych/', '/kontakt/', '/blog/', '/polityka-prywatnosci/']

export const GET: APIRoute = async ({ site }) => {
  const posts = (await getCollection('blog')).map((p) => `/blog/${p.id}/`)
  const urls = [...pages, ...posts].map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`).join('\n')
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
