'use strict';
// Site quality guards: structure/accessibility basics on every static page (index.html is covered by
// index-quality.test.js), working internal links, blog Related Articles, ads.txt format and the
// "Cookie settings" re-open path on pages that show the consent banner. Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE_HOSTS = new Set(['longevitymodeler.com', 'www.longevitymodeler.com']);
const BLOG = path.join('blog', 'biological-age-vs-chronological-age.html');

function listHtml(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === 'vendor' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) listHtml(full, out);
    else if (name.endsWith('.html')) out.push(path.relative(ROOT, full));
  }
  return out;
}
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const allPages = listHtml(ROOT);
const pages = allPages.filter((p) => p !== 'index.html');

test('found the 11 non-home pages', () => {
  assert.strictEqual(pages.length, 11, pages.join(', '));
});

for (const page of pages) {
  test(page + ': <html lang>, <meta charset>, viewport and exactly one <main>', () => {
    const html = read(page);
    assert.ok(/<html[^>]*\blang="[a-z]{2}(-[A-Za-z]+)?"/i.test(html), 'missing <html lang>');
    const m = html.match(/<meta\s+charset="utf-8"\s*\/?>/i);
    assert.ok(m, 'missing <meta charset="UTF-8">');
    assert.ok(m.index < 1024, 'charset must be within the first 1024 bytes (found at ' + m.index + ')');
    assert.ok(/<meta[^>]+name="viewport"/i.test(html), 'missing viewport');
    assert.strictEqual((html.match(/<main[\s>]/gi) || []).length, 1, 'needs exactly one <main> landmark');
    assert.strictEqual((html.match(/<\/main>/gi) || []).length, 1, '</main> not balanced');
  });

  test(page + ': no placeholder links and every internal link and asset exists', () => {
    const html = read(page);
    assert.ok(!/<a\b[^>]*\bhref=["']#["']/i.test(html), 'placeholder href="#" found');
    for (const m of html.matchAll(/<(?:a|link|img|script)\b[^>]*\b(?:href|src)=["']([^"']+)["']/gi)) {
      let ref = m[1];
      if (/^(mailto:|tel:|javascript:|data:|#)/i.test(ref)) continue;
      let url;
      try { url = new URL(ref, 'https://longevitymodeler.com/' + page.split(path.sep).join('/')); } catch (e) { continue; }
      if (!SITE_HOSTS.has(url.hostname)) continue;
      let p = decodeURIComponent(url.pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(ROOT, p);
      assert.ok(fs.existsSync(file), page + ' links to missing ' + ref);
    }
  });

  test(page + ': text and button colours meet AA (old #667eea accent is not used as text colour)', () => {
    const html = read(page);
    assert.ok(!/(^|[;{\s"'])color:\s*#667eea/i.test(html), 'colour #667eea (3.66:1 on white) used as text colour');
  });
}

test('blog Related Articles: real pages only, all resolve', () => {
  const html = read(BLOG);
  const block = html.match(/Related Articles:[\s\S]*?<\/ul>/);
  assert.ok(block, 'Related Articles list not found');
  const hrefs = [...block[0].matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length >= 3, 'expected at least 3 related links');
  for (const h of hrefs) {
    assert.ok(h && h !== '#' && !h.startsWith('#'), 'placeholder related link: ' + h);
    assert.ok(fs.existsSync(path.join(ROOT, 'blog', h)), 'related link target missing: ' + h);
  }
  assert.strictEqual(new Set(hrefs).size, hrefs.length, 'duplicate related links');
});

test('every sitemap URL maps to a file in the repo', () => {
  const xml = read('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
  assert.ok(locs.length >= 12);
  for (const u of locs) {
    assert.ok(SITE_HOSTS.has(u.hostname) && u.protocol === 'https:', 'bad sitemap URL ' + u);
    const p = u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname;
    assert.ok(fs.existsSync(path.join(ROOT, p)), 'sitemap URL has no file: ' + u);
  }
});

test('ads.txt: valid IAB format and the publisher ID matches the AdSense tag on the site', () => {
  const lines = read('ads.txt').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  assert.ok(lines.length >= 1, 'ads.txt has no records');
  const seen = new Set();
  const publishers = [];
  for (const line of lines) {
    if (/^[A-Za-z]+=/.test(line)) continue; // variables such as CONTACT=
    const parts = line.split(',').map((x) => x.trim());
    assert.ok(parts.length === 3 || parts.length === 4, 'record needs 3 or 4 fields: ' + line);
    const [domain, id, rel, cert] = parts;
    assert.ok(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(domain), 'bad advertising system domain: ' + domain);
    assert.ok(/^[A-Za-z0-9_.:-]+$/.test(id), 'bad account id: ' + id);
    assert.ok(/^(DIRECT|RESELLER)$/.test(rel), 'relationship must be DIRECT or RESELLER: ' + rel);
    if (cert !== undefined) assert.ok(/^[0-9a-f]{16}$/.test(cert), 'certification authority id must be 16 hex chars: ' + cert);
    assert.ok(!seen.has(line.toLowerCase()), 'duplicate record: ' + line);
    seen.add(line.toLowerCase());
    publishers.push({ domain, id });
  }
  assert.ok(fs.readFileSync(path.join(ROOT, 'ads.txt'), 'utf8').endsWith('\n'), 'ads.txt should end with a newline');
  // The AdSense client ID in every page's tag must be listed in ads.txt as google.com, pub-XXXX.
  const clients = new Set();
  for (const page of allPages) {
    for (const m of read(page).matchAll(/adsbygoogle\.js\?client=ca-(pub-\d{10,20})/g)) clients.add(m[1]);
  }
  assert.ok(clients.size >= 1, 'no AdSense client id found on any page');
  assert.strictEqual(clients.size, 1, 'pages use different AdSense client ids: ' + [...clients]);
  for (const c of clients) {
    assert.ok(publishers.some((p) => p.domain === 'google.com' && p.id === c), 'ads.txt has no google.com record for ' + c);
  }
});

test('robots.txt allows crawling, lists the sitemap and does not block ads.txt', () => {
  const robots = read('robots.txt');
  assert.ok(/^Sitemap:\s*https:\/\/longevitymodeler\.com\/sitemap\.xml\s*$/m.test(robots));
  assert.ok(!/^Disallow:\s*\/\s*$/m.test(robots));
  assert.ok(!/ads\.txt/i.test(robots.replace(/^Sitemap.*$/m, '')) || !/Disallow:.*ads\.txt/i.test(robots));
});

test('pages that show the cookie banner offer a "Cookie settings" control to reopen it', () => {
  const withBanner = pages.filter((p) => /CookieConsent\.run\(/.test(read(p)));
  assert.ok(withBanner.length >= 5, 'expected the banner on at least 5 pages, found ' + withBanner.length);
  for (const p of withBanner) {
    assert.ok(/data-cc="show-preferencesModal"/.test(read(p)), p + ' shows the banner but has no Cookie settings control');
  }
});

test('privacy page names every ad network the site loads', () => {
  const privacy = read('privacy.html');
  assert.ok(/AdSense/.test(privacy));
  const index = read('index.html');
  if (/effectgatecpm\.com/.test(index)) assert.ok(/Adsterra/.test(privacy), 'index loads Adsterra but privacy.html does not name it');
});
