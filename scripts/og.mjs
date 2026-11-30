// Renders public/og.png (1200 x 630), the picture Facebook and messengers show for a shared link.
// Run: node scripts/og.mjs (uses sharp, which comes with Astro). Fonts fall back to the system's when rendering.
import sharp from 'sharp'

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#1e5b3a"/>
  <rect x="0" y="0" width="1200" height="630" fill="none"/>
  <line x1="600" y1="0" x2="600" y2="630" stroke="#f6f8f5" stroke-opacity=".12" stroke-width="3"/>
  <circle cx="600" cy="315" r="230" fill="none" stroke="#f6f8f5" stroke-opacity=".12" stroke-width="3"/>
  <g transform="translate(80 90)">
    <circle cx="24" cy="24" r="21" fill="none" stroke="#f6f8f5" stroke-width="3.5"/>
    <line x1="3" y1="24" x2="45" y2="24" stroke="#f6f8f5" stroke-width="3.5"/>
    <circle cx="24" cy="24" r="6" fill="#ff6a1f"/>
    <text x="64" y="38" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="40" fill="#f6f8f5" letter-spacing="2">VEREINO</text>
  </g>
  <text x="80" y="290" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="92" fill="#f6f8f5">SOBOTA, 8:30.</text>
  <text x="80" y="385" font-family="Arial Narrow, Arial, sans-serif" font-weight="700" font-size="92" fill="#f6f8f5">WSZYSCY WIEDZĄ GDZIE.</text>
  <text x="80" y="470" font-family="Arial, sans-serif" font-size="32" fill="#dce7df">Terminy, obecności i składki klubu w jednym miejscu.</text>
  <rect x="80" y="515" width="430" height="64" rx="10" fill="#ff6a1f"/>
  <text x="104" y="558" font-family="Arial, sans-serif" font-weight="700" font-size="28" fill="#10231a">Pilotaż: 3 miesiące bez opłat</text>
</svg>`

await sharp(Buffer.from(svg)).png().toFile(new URL('../public/og.png', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
console.log('public/og.png written')
