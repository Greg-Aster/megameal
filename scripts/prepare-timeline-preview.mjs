// Run only on the Pages artifact, never on the production deploy.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dist = 'apps/megameal/dist'
const base = process.env.SITE_BASE
assert.equal(base, '/megameal/')
const timeline = join(dist, 'timeline/index.html')
assert.ok(readFileSync(timeline, 'utf8').includes(base + '_astro/'),
  'Build with SITE_BASE=/megameal/ first')

// Astro handles its own bundles. The site also has root-relative URLs in
// static CSS, Svelte client code and HTML-encoded island props. Scope these
// to actual output directories so external URLs and other origins stay intact.
const roots = new Set(readdirSync(dist))
const localPath = /(["'`]|url\(|\b(?:href|src|poster|data-src|;url)=|&quot;|&#34;|&#x22;)\/([\w.-]+)(?=[/?#"'\x60)&\s>]|$)/g
for (const file of readdirSync(dist, { recursive: true })) {
  if (!/\.(html|js|css)$/.test(file)) continue
  const path = join(dist, file)
  const original = readFileSync(path, 'utf8')
  let output = original.replace(localPath, (match, start, root, offset) => {
    // Both sprite loaders call url() themselves, including for the home intro.
    if (file.endsWith('.js') && original.startsWith('/assets/sprites/', offset + start.length)) {
      return match
    }
    return roots.has(root) ? start + base + root : match
  })
  if (file.endsWith('.html')) {
    // Some templates pass a URL that already includes the base to url().
    output = output.replaceAll(base + base.slice(1), base)
      .replace(/;url=\/(?=")/g, ';url=' + base)
      .replace(/\bhref=(?:"\/"|\/(?=[\s>]))/g, 'href="' + base + '"')
      .replace(/<head>(?!<meta name="robots")/i, '<head><meta name="robots" content="noindex,nofollow">')
  }
  if (output !== original) writeFileSync(path, output)
}

const html = readFileSync(timeline, 'utf8')
assert.ok(html.includes('megameal-timeline-route-marker'))
assert.ok(html.includes(base + 'posts/'), 'Missing preview story URLs')
assert.ok(readFileSync(join(dist, 'timeline/2d/index.html'), 'utf8').includes('url=' + base + 'timeline/'),
  'Legacy Timeline redirect leaves the preview')
assert.ok(!html.includes(base + base.slice(1)), 'Double project prefix')
for (const file of ['index.html', 'styles/routes/timeline.css',
  'assets/sprites/timeline/player-ship.webp', 'videos/big-bang-lofi.webm']) {
  assert.ok(existsSync(join(dist, file)), 'Missing preview file ' + file)
}
