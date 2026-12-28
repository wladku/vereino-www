import { defineConfig } from 'astro/config'

// Static site for the shared hosting at cyber_Folks: every page is a folder with index.html.
export default defineConfig({
  site: 'https://vereino.org',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Astro 7 defaults to 'jsx', which drops the spaces between adjacent inline elements.
  compressHTML: true,
  // Same browsers as under Astro 5: without this the CSS minifier writes shorthands older Safari ignores
  // (e.g. text-decoration with a colour and thickness, which would drop link underlines).
  vite: { build: { cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14'] } },
})
