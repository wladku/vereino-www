import { getCollection, type CollectionEntry } from 'astro:content'

// Posts are merged ahead of time and go live on their date: a post is built only when it is not a draft and its
// date is today or earlier (the day in Warsaw at build time). Any deploy on or after the date publishes it.
// Every list of posts (blog, post pages, sitemap, RSS, llms.txt, series page) must come from here.

export type Post = CollectionEntry<'blog'>

/** The series with its own page. `series` in a post's front matter must match `name` to be linked to it. */
export const SERIES = {
  name: 'Postępy bez zgadywania',
  slug: 'postepy-bez-zgadywania',
  path: '/blog/seria/postepy-bez-zgadywania/',
  intro:
    'Co dwa tygodnie opisujemy jeden temat o tym, jak oceniać i pokazywać rozwój dzieci na zajęciach. Do każdego odcinka dodajemy wzór do wydruku i ćwiczenie albo zadanie na najbliższy tydzień. Metodyki opisujemy własnymi słowami i podajemy źródła.',
}

const warsawDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' })

/**
 * For testing only: PUBLISH_NOW=2026-12-15 npm run build shows the site as it will look on that day.
 * Pages built this way carry a marker and scripts/deploy.mjs refuses to upload them.
 */
export const publishOverride: string | undefined = (() => {
  const value = process.env.PUBLISH_NOW
  if (!value) return undefined
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`PUBLISH_NOW must be YYYY-MM-DD, got "${value}"`)
  return value
})()

/** Today as YYYY-MM-DD in Warsaw, or PUBLISH_NOW when set. */
export function publishDay(): string {
  return publishOverride ?? warsawDay.format(new Date())
}

/** A front-matter date (UTC midnight of the written day) as YYYY-MM-DD. */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10)

export function isPublished(post: Post, day = publishDay()): boolean {
  return !post.data.draft && isoDay(post.data.date) <= day
}

export function inSeries(post: Post): boolean {
  return post.data.series === SERIES.name || post.data.seria === 'postepy'
}

/** Last change of a post: `updated` when set, otherwise its date. */
export const lastModified = (post: Post) => post.data.updated ?? post.data.date

/** Published posts, newest first; equal dates by title. */
export async function getPublishedPosts(): Promise<Post[]> {
  const day = publishDay()
  return (await getCollection('blog', (post) => isPublished(post, day))).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf() || a.data.title.localeCompare(b.data.title, 'pl'),
  )
}

/** Published episodes of the series, in episode order. */
export async function getSeriesEpisodes(): Promise<Post[]> {
  return (await getPublishedPosts())
    .filter(inSeries)
    .sort((a, b) => (a.data.episode ?? Infinity) - (b.data.episode ?? Infinity) || a.data.date.valueOf() - b.data.date.valueOf())
}
