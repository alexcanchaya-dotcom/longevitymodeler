'use strict';
// Every blog post must have a canonical URL matching its path, plus Open Graph and Twitter tags.
// Run: node blog-meta.test.js  (no dependencies)
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const dir = path.join(__dirname, 'blog');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.html'));
assert(files.length > 0, 'no blog posts found');
const need = ['og:type', 'og:url', 'og:title', 'og:description', 'og:image', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'];
for (const f of files) {
  const html = fs.readFileSync(path.join(dir, f), 'utf8');
  const head = html.split('</head>')[0];
  const url = `https://longevitymodeler.com/blog/${f}`;
  const canon = head.match(/<link rel="canonical" href="([^"]+)">/);
  assert(canon, `${f}: missing canonical`);
  assert.strictEqual(canon[1], url, `${f}: canonical should be ${url}`);
  for (const k of need) {
    const m = head.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]+)">`));
    assert(m && m[1].trim(), `${f}: missing ${k}`);
  }
  assert(head.includes(`property="og:url" content="${url}"`), `${f}: og:url should match canonical`);
  assert(head.includes('content="https://longevitymodeler.com/assets/og-image.png"'), `${f}: og:image should use the site share image`);
  assert(fs.existsSync(path.join(__dirname, 'assets', 'og-image.png')), 'assets/og-image.png missing');
}
console.log(`blog meta check passed (${files.length} post${files.length === 1 ? '' : 's'})`);
