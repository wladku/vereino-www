// Uploads dist/ to the cyber_Folks shared hosting over FTPS.
// Credentials come from .env.deploy (never committed), written by the person who deploys:
//   FTP_HOST=s180.cyber-folks.pl
//   FTP_USER=...
//   FTP_PASSWORD=...
//   FTP_ROOT=domains/vereino.org/public_html        (optional, this is the default)
//   FTP_ROOT_PL=domains/vereino.pl/public_html      (optional: uploads the redirect for vereino.pl)
// Usage: npm run deploy            (build first: npm run build)
//        npm run deploy -- --dry-run   lists what would be uploaded
//        npm run deploy -- --allow-todo  publishes even with yellow placeholders left on pages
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
const target = process.env.FTP_ROOT || 'domains/vereino.org/public_html'
if (!FTP_HOST || !FTP_USER || !FTP_PASSWORD) {
  console.error('W .env.deploy brakuje FTP_HOST, FTP_USER albo FTP_PASSWORD.')
  process.exit(1)
}

const client = new Client(30_000)
try {
  await client.access({ host: FTP_HOST, user: FTP_USER, password: FTP_PASSWORD, secure: true })
  await client.ensureDir(target)
  await client.cd('/')
  await client.uploadFromDir(dist, target)
  console.log(`Wgrano do ${target}`)
  if (process.env.FTP_ROOT_PL) {
    await client.ensureDir(process.env.FTP_ROOT_PL)
    await client.cd('/')
    await client.uploadFrom(join(root, 'deploy', 'vereino.pl.htaccess'), `${process.env.FTP_ROOT_PL}/.htaccess`)
    console.log(`Przekierowanie vereino.pl wgrane do ${process.env.FTP_ROOT_PL}`)
  }
} finally {
  client.close()
}
