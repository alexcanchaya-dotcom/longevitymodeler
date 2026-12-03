'use strict';
// Every public root page should have a title, description, canonical, and
// share tags that point at the live og-image. Leaves /blog alone.
const fs = require('fs');
const path = require('path');

const OG_IMAGE = 'https://longevitymodeler.com/assets/og-image.png';
const pages = fs.readdirSync(__dirname).filter((f) => f.endsWith('.html'));
let passed = 0;
function test(name, fn) { fn(); passed += 1; console.log(`ok - ${name}`); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function attr(html, tagRe) {
  const m = html.match(tagRe);
  return m ? m[1] : '';
}

test('every root HTML page has title, description, canonical, viewport, and OG/Twitter image tags', () => {
  assert(pages.includes('biological-age-calculator.html'), 'biological-age-calculator.html missing from root');
  assert(pages.includes('index.html') && pages.length >= 10, `expected the public root pages, got ${pages.join()}`);
  pages.forEach((file) => {
    const html = fs.readFileSync(path.join(__dirname, file), 'utf8');
    const head = html.split('</head>')[0];
    const title = (head.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1];
    const desc = attr(head, /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);
    const canonical = attr(head, /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<link[^>]*href=["']([^"']*)["'][^>]*rel=["']canonical["'][^>]*>/i);
    const viewport = attr(head, /<meta[^>]*name=["']viewport["'][^>]*content=["']([^"']*)["'][^>]*>/i);
    const ogTitle = attr(head, /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:title["'][^>]*>/i);
    const ogUrl = attr(head, /<meta[^>]*property=["']og:url["'][^>]*content=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:url["'][^>]*>/i);
    const ogImage = attr(head, /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:image["'][^>]*>/i);
    const twCard = attr(head, /<meta[^>]*name=["']twitter:card["'][^>]*content=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']twitter:card["'][^>]*>/i);
    const twImage = attr(head, /<meta[^>]*name=["']twitter:image["'][^>]*content=["']([^"']*)["'][^>]*>/i)
      || attr(head, /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']twitter:image["'][^>]*>/i);
    const expectedCanon = file === 'index.html'
      ? 'https://longevitymodeler.com/'
      : `https://longevitymodeler.com/${file}`;
    assert(title && title.trim(), `${file}: missing title`);
    assert(desc && desc.trim(), `${file}: missing description`);
    assert(canonical === expectedCanon, `${file}: canonical ${canonical} != ${expectedCanon}`);
    assert(/width=device-width/.test(viewport), `${file}: missing viewport`);
    assert(ogTitle && ogTitle.trim(), `${file}: missing og:title`);
    assert(ogUrl === expectedCanon, `${file}: og:url ${ogUrl} != ${expectedCanon}`);
    assert(ogImage === OG_IMAGE, `${file}: og:image ${ogImage}`);
    assert(twCard === 'summary_large_image', `${file}: twitter:card ${twCard}`);
    assert(twImage === OG_IMAGE, `${file}: twitter:image ${twImage}`);
  });
});

console.log(`\n${passed} tests passed`);
