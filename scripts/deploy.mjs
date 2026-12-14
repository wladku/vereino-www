// Uploads dist/ to the cyber_Folks shared hosting over FTPS.
// Credentials come from .env.deploy (never committed), written by the person who deploys:
//   FTP_HOST=s180.cyber-folks.pl
//   FTP_USER=...
//   FTP_PASSWORD=...
//   FTP_ROOT=public_html                            (optional: found by itself, see below)
//   FTP_ROOT_PL=domains/vereino.pl/public_html      (optional: uploads the redirect for vereino.pl)
// Usage: npm run deploy            (build first: npm run build)
//        npm run deploy -- --dry-run   lists what would be uploaded
//        npm run deploy -- --allow-todo  publishes even with yellow placeholders left on pages
//        npm run deploy -- --config-only uploads only the form and Slack config next to public_html, not the site
//        npm run deploy -- --no-indexnow  skips telling Bing and others about the pages (IndexNow) after the upload
import { readdir, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from 'basic-ftp'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const args = new Set(process.argv.slice(2))
const dryRun = args.has('--dry-run')
// IndexNow (https://www.indexnow.org): after an upload we send the sitemap URLs to Bing and the other engines that
// share it (Bing feeds ChatGPT search and Copilot). The key is public by design: public/<key>.txt holds it, so the
// engines can check the request comes from the owner of vereino.org. A new key needs only a new file and this line.
const INDEXNOW_KEY = 'fe06418f18f8d25384696d912bc22bc1'

async function files(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await files(path)))
    else out.push(path)
  }
  return out
}

if (!existsSync(dist)) {
  console.error('Brak dist/. Najpierw: npm run build')
  process.exit(1)
}

const all = await files(dist)
const pages = all.filter((f) => f.endsWith('.html'))
const withTodo = []
for (const page of pages) {
  if ((await readFile(page, 'utf8')).includes('class="todo"')) withTodo.push(relative(dist, page))
}
// Pages built with PUBLISH_NOW show posts before their date (test only, src/lib/posts.ts): never upload them.
const withPublishNow = []
for (const page of pages) {
  if ((await readFile(page, 'utf8')).includes('name="vereino-publish-now"')) withPublishNow.push(relative(dist, page))
}
if (withPublishNow.length) {
  console.error(`dist/ zbudowano z PUBLISH_NOW (test przyszłych wpisów), np. ${withPublishNow[0]}.`)
  console.error('Zbuduj jeszcze raz bez tej zmiennej: npm run build')
  process.exit(1)
}
if (withTodo.length && !args.has('--allow-todo')) {
  console.error('Na stronach zostały żółte miejsca do uzupełnienia (class="todo"):')
  for (const p of withTodo) console.error('  ' + p)
  console.error('Uzupełnij je albo świadomie dodaj --allow-todo.')
  process.exit(1)
}

let size = 0
for (const f of all) size += (await stat(f)).size
console.log(`Do wgrania: ${all.length} plików, ${(size / 1024).toFixed(0)} KB`)
if (dryRun) {
  for (const f of all) console.log('  ' + relative(dist, f).replaceAll('\\', '/'))
  process.exit(0)
}

const envFile = join(root, '.env.deploy')
if (!existsSync(envFile)) {
  console.error('Brak .env.deploy z danymi FTP (opis na początku tego pliku).')
  process.exit(1)
}
process.loadEnvFile(envFile)
const { FTP_HOST, FTP_USER, FTP_PASSWORD } = process.env
if (!FTP_HOST || !FTP_USER || !FTP_PASSWORD) {
  console.error('W .env.deploy brakuje FTP_HOST, FTP_USER albo FTP_PASSWORD.')
  process.exit(1)
}

// An FTP account of the domain starts in the domain folder (public_html is right there); the main hosting
// account starts in the home folder (domains/vereino.org/public_html). Never create the web root: if neither
// exists, the account is not the one we think it is.
async function findTarget(client) {
  if (process.env.FTP_ROOT) return process.env.FTP_ROOT
  for (const candidate of ['public_html', 'domains/vereino.org/public_html']) {
    try {
      await client.list(candidate)
      return candidate
    } catch {
      // not here, try the next one
    }
  }
  throw new Error('Nie znaleziono public_html na koncie FTP. Ustaw FTP_ROOT w .env.deploy.')
}

const client = new Client(30_000)
let siteUploaded = false
try {
  await client.access({ host: FTP_HOST, user: FTP_USER, password: FTP_PASSWORD, secure: true })
  const target = await findTarget(client)
  await client.cd('/')
  if (args.has('--config-only')) {
    console.log('Tylko konfiguracja: strona bez zmian')
  } else {
    await client.uploadFromDir(dist, target)
    siteUploaded = true
    console.log(`Wgrano do ${target}`)
  }
  // The form's mailbox password goes next to public_html, never inside it.
  const formConfig = join(root, 'form-config.local.php')
  if (existsSync(formConfig)) {
    const parent = target.includes('/') ? target.slice(0, target.lastIndexOf('/')) : '.'
    await client.cd('/')
    await client.uploadFrom(formConfig, `${parent}/vereino-form-config.php`)
    console.log(`Konfiguracja formularza wgrana obok ${target} (poza katalogiem strony)`)
  }
  // Optional Slack webhook for new-request alerts, also next to public_html.
  const slackConfig = join(root, 'slack.local.php')
  if (existsSync(slackConfig)) {
    const parent = target.includes('/') ? target.slice(0, target.lastIndexOf('/')) : '.'
    await client.cd('/')
    await client.uploadFrom(slackConfig, `${parent}/vereino-slack.php`)
    console.log(`Konfiguracja Slacka wgrana obok ${target}`)
  }
  if (process.env.FTP_ROOT_PL) {
    await client.ensureDir(process.env.FTP_ROOT_PL)
    await client.cd('/')
    await client.uploadFrom(join(root, 'deploy', 'vereino.pl.htaccess'), `${process.env.FTP_ROOT_PL}/.htaccess`)
    console.log(`Przekierowanie vereino.pl wgrane do ${process.env.FTP_ROOT_PL}`)
  }
} finally {
  client.close()
}

// Runs only after the whole upload above went through; a failure here only warns, the site is already live.
async function pingIndexNow() {
  const site = 'https://vereino.org'
  if (!existsSync(join(dist, `${INDEXNOW_KEY}.txt`))) {
    console.warn(`IndexNow pominięte: brak dist/${INDEXNOW_KEY}.txt (plik klucza w public/).`)
    return
  }
  const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8')
  const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  if (!urlList.length) {
    console.warn('IndexNow pominięte: brak adresów w dist/sitemap.xml.')
    return
  }
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'vereino.org', key: INDEXNOW_KEY, keyLocation: `${site}/${INDEXNOW_KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(20_000),
    })
    if (res.ok) console.log(`IndexNow: zgłoszono ${urlList.length} adresów (HTTP ${res.status})`)
    else console.warn(`IndexNow: odpowiedź HTTP ${res.status} ${await res.text().catch(() => '')}`.trim())
  } catch (err) {
    console.warn(`IndexNow nie powiodło się: ${err.message}`)
  }
}

if (siteUploaded && !args.has('--no-indexnow')) await pingIndexNow().catch((err) => console.warn(`IndexNow nie powiodło się: ${err.message}`))
