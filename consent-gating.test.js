'use strict';
// Every third-party script must be consent-gated: the page ships the cookie-consent library
// and marks the tag type="text/plain" with a data-category. Guards against ad or analytics
// tags firing before consent (ePrivacy / GDPR). Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const pages = [];
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === 'vendor' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.html')) pages.push(path.relative(ROOT, full));
  }
})(ROOT);

const SITE_HOSTS = new Set(['longevitymodeler.com', 'www.longevitymodeler.com']);

function externalScripts(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const attrs = m[1];
    const src = (attrs.match(/\bsrc=["']([^"']+)["']/i) || [])[1];
    if (!src || !/^(https?:)?\/\//i.test(src)) continue;
    const host = new URL(src.startsWith('//') ? 'https:' + src : src).hostname;
    if (SITE_HOSTS.has(host)) continue;
    out.push({
      host,
      gated: /\btype=["']text\/plain["']/i.test(attrs) && /\bdata-category=["'][a-z]+["']/i.test(attrs),
    });
  }
  return out;
}

test('found the site pages', () => {
  assert.ok(pages.length >= 12, 'expected the 12 site pages, found ' + pages.length);
  assert.ok(pages.includes(path.join('blog', 'biological-age-vs-chronological-age.html')));
});

for (const page of pages) {
  test(page + ': third-party scripts are consent-gated', () => {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const hasConsentLib = /cookieconsent\.umd\.js/.test(html);
    for (const s of externalScripts(html)) {
      assert.ok(s.gated, page + ' loads ' + s.host + ' without consent gating (needs type="text/plain" data-category)');
      assert.ok(hasConsentLib, page + ' gates ' + s.host + ' but does not load the cookie-consent library');
    }
  });
}

test('blog post carries no ad network script or ad container', () => {
  const html = fs.readFileSync(path.join(ROOT, 'blog', 'biological-age-vs-chronological-age.html'), 'utf8');
  assert.ok(!/effectgatecpm|adsterra|adsbygoogle|googletagmanager/i.test(html));
  assert.ok(!/id=["']container-[0-9a-f]{32}["']/.test(html));
});
