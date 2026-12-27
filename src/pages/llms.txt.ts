import type { APIRoute } from 'astro'
import { getPublishedPosts, getSeriesEpisodes, inSeries, SERIES, type Post } from '../lib/posts'

// llms.txt (https://llmstxt.org): a short map of the site for AI assistants. Built at build time so the guides and the
// series list only published posts (src/lib/posts.ts). Fixed text below: change it here, not in public/.

const intro = `# Vereino

> Vereino to aplikacja w przeglądarce dla klubów sportowych i stowarzyszeń w Polsce: terminy, obecności, składki i wiadomości klubu w telefonie trenera i rodzica. Pilotaż: 3 miesiące bez opłat, potem miesięcznie z VAT: 49 zł do 60 uczestników, 90 zł do 100, 119 zł do 150, 169 zł do 250 i 239 zł do 400 (cena pilotażowa, gwarantowana przez rok; ponad 400: wycena indywidualna). Kod źródłowy dostępny publicznie, dane na serwerach w UE.

Vereino (vereino.org) is a web app for sports clubs and associations in Poland: schedules, attendance, membership fees and club messages on the coach's and parent's phone, no installation. Pilot: first 3 months free, then per month incl. VAT: PLN 49 up to 60 participants, PLN 90 up to 100, PLN 119 up to 150, PLN 169 up to 250 and PLN 239 up to 400; above 400 priced individually. Source code publicly available, data hosted in the EU. Run by Władysław Kuć, vice-president of a club with a football academy.

## Najważniejsze strony

- [Czym jest Vereino](https://vereino.org/o-vereino/): fakty w punktach — dla kogo, co działa, cena, dane, kto za tym stoi
- [Strona główna](https://vereino.org/): funkcje dla rodzica, trenera, koordynatora, skarbnika i zarządu, a także dla szkoły i gminy, pytania i odpowiedzi
- [Pilotaż i cena](https://vereino.org/pilotaz/): jak klub dołącza do pilotażu i ile płaci po nim
- [Dane i RODO](https://vereino.org/bezpieczenstwo-danych/): gdzie są dane, kto za nie odpowiada, co zapisujemy o dzieciach
- [Demo](https://vereino.org/pokaz/): krótkie filmy i lista funkcji, które działają dziś; formularz zgłoszenia klubu testowego na przykładowych danych
- [Kontakt](https://vereino.org/kontakt/): umówienie 20-minutowej rozmowy, kontakt@vereino.org`

const outro = `## Inne

- [Kod źródłowy](https://github.com/wladku/Vereino)
- [YouTube](https://www.youtube.com/@Vereino), [Facebook](https://www.facebook.com/vereino), [TikTok](https://www.tiktok.com/@vereinoorg)`

// "Title: subtitle" becomes "[Title](url): subtitle"; a title without a colon gets the description instead.
function line(post: Post, site: URL, prefix = ''): string {
  const url = new URL(`/blog/${post.id}/`, site).href
  const cut = post.data.title.indexOf(': ')
  const [name, note] = cut > 0 ? [post.data.title.slice(0, cut), post.data.title.slice(cut + 2)] : [post.data.title, post.data.description]
  return `- [${prefix}${name}](${url}): ${note}`
}

export const GET: APIRoute = async ({ site }) => {
  const base = site!
  const guides = (await getPublishedPosts()).filter((p) => !inSeries(p))
  const episodes = await getSeriesEpisodes()
  const seriesLines = [
    `- [Wszystkie odcinki i zapis na newsletter](${new URL(SERIES.path, base).href}): ${SERIES.intro}`,
    ...episodes.map((p) => line(p, base, p.data.episode ? `Odcinek ${p.data.episode}. ` : '')),
  ]
  const body = [
    intro,
    `## Poradniki dla klubów\n\n${guides.map((p) => line(p, base)).join('\n')}`,
    `## Seria „${SERIES.name}”\n\n${seriesLines.join('\n')}`,
    outro,
  ].join('\n\n') + '\n'
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
