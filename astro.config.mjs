import { defineConfig } from 'astro/config'

// Static site for the shared hosting at cyber_Folks: every page is a folder with index.html.
export default defineConfig({
  site: 'https://vereino.org',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
})
