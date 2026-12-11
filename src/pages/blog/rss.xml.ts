import type { APIRoute } from 'astro'
import { getPublishedPosts } from '../../lib/posts'

// RSS 2.0 feed of published posts, written by hand (no extra dependency). Linked from every page's <head>.
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPublishedPosts()
  const self = new URL('/blog/rss.xml', site).href
  const blog = new URL('/blog/', site).href
  const items = posts.map((p) => {
    const link = new URL(`/blog/${p.id}/`, site).href
    return [
      '    <item>',
      `      <title>${esc(p.data.title)}</title>`,
      `      <link>${link}</link>`,
      `      <guid isPermaLink="true">${link}</guid>`,
      `      <pubDate>${p.data.date.toUTCString()}</pubDate>`,
      `      <description>${esc(p.data.description)}</description>`,
      ...(p.data.series ? [`      <category>${esc(p.data.series)}</category>`] : []),
      '      <dc:creator>Władysław Kuć</dc:creator>',
      '    </item>',
    ].join('\n')
  })
  const lastBuild = posts[0]?.data.date.toUTCString()
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    '    <title>Vereino: poradniki dla klubów</title>',
    `    <link>${blog}</link>`,
    '    <description>Praktyczne poradniki dla trenerów, koordynatorów i skarbników klubów i stowarzyszeń sportowych.</description>',
    '    <language>pl</language>',
    `    <atom:link href="${self}" rel="self" type="application/rss+xml" />`,
    ...(lastBuild ? [`    <lastBuildDate>${lastBuild}</lastBuildDate>`] : []),
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } })
}
