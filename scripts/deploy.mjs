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
import { readdir, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from 'basic-ftp'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const args = new Set(process.argv.slice(2))
const dryRun = args.has('--dry-run')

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
try {
  await client.access({ host: FTP_HOST, user: FTP_USER, password: FTP_PASSWORD, secure: true })
  const target = await findTarget(client)
  await client.cd('/')
  if (args.has('--config-only')) {
    console.log('Tylko konfiguracja: strona bez zmian')
  } else {
    await client.uploadFromDir(dist, target)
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
