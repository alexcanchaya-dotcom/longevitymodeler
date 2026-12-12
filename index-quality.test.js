'use strict';
// Home page quality guards: main landmark, footer accessibility, consent re-open control,
// deferred non-critical scripts, non-blocking consent CSS, and no third-party image/iframe
// in the static HTML or in road100.js before a click. Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const road = fs.readFileSync(path.join(__dirname, 'road100.js'), 'utf8');

test('index: <html lang>, charset and viewport', () => {
  assert.ok(/<html[^>]*\blang="[a-z]{2}/i.test(html));
  assert.ok(/<meta\s+charset="utf-8"/i.test(html));
  assert.ok(/name="viewport"/i.test(html));
});

test('index: exactly one <main> landmark', () => {
  assert.strictEqual((html.match(/<main[\s>]/gi) || []).length, 1);
  assert.strictEqual((html.match(/<\/main>/gi) || []).length, 1);
});

test('index: footer is a <footer> with a Cookie settings control that reopens preferences', () => {
  assert.ok(/<footer class="site-footer">/.test(html));
  assert.ok(/<button[^>]*class="site-footer-cookie"[^>]*data-cc="show-preferencesModal"/.test(html));
});

test('index: footer link colour is the AA colour, not #667eea', () => {
  const foot = html.slice(html.indexOf('<footer class="site-footer">'), html.indexOf('</footer>'));
  assert.ok(!/#667eea/i.test(foot), 'old low-contrast colour in footer');
  assert.ok(/\.site-footer > a[\s\S]{0,200}#4d5fd6/.test(html), 'footer AA colour rule missing');
});

test('index: footer links and cookie button have a 44px minimum tap target', () => {
  assert.ok(/min-height:\s*44px/.test(html) && /min-width:\s*44px/.test(html));
});

test('index: cookie-consent stylesheet does not block rendering', () => {
  const link = html.match(/<link[^>]*cookieconsent\.css[^>]*>/g) || [];
  assert.ok(link.some((l) => /media="print"/.test(l) && /onload=/.test(l)), 'consent CSS is render-blocking');
  assert.ok(/<noscript><link rel="stylesheet" href="vendor\/vanilla-cookieconsent\/cookieconsent\.css">/.test(html), 'noscript fallback missing');
});

test('index: road100.js and products.js are deferred', () => {
  assert.ok(/<script src="road100\.js" defer><\/script>/.test(html));
  assert.ok(/<script src="products\.js" defer><\/script>/.test(html));
});

test('index: no third-party image, iframe, video or preconnect in the static HTML', () => {
  for (const m of html.matchAll(/<(img|iframe|video|source|embed)\b[^>]*\b(?:src|srcset|poster|data-src)=["']([^"']+)["']/gi)) {
    assert.ok(!/^(https?:)?\/\//i.test(m[2]) || /^https?:\/\/(www\.)?longevitymodeler\.com\//i.test(m[2]), 'external ' + m[1] + ': ' + m[2]);
  }
  assert.ok(!/<link[^>]+rel=["'](preconnect|dns-prefetch|preload)["'][^>]+href=["']https?:\/\/(?!(www\.)?longevitymodeler\.com)/i.test(html), 'third-party preconnect/preload');
  assert.ok(!/i\.ytimg\.com|ytimg|youtube\.com\/embed/i.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'YouTube reference in static HTML');
});

test('road100.js: facade loads nothing from YouTube before the click', () => {
  const code = road.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/i\.ytimg\.com|createElement\('img'\)/.test(code), 'road100.js still builds a YouTube thumbnail');
  const clickAt = road.indexOf("addEventListener('click'");
  assert.ok(clickAt > 0);
  const before = road.slice(0, clickAt);
  assert.ok(!/youtube/i.test(before.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), 'YouTube request before click handler');
  assert.ok(/youtube-nocookie\.com\/embed\//.test(road.slice(clickAt)), 'click should load the nocookie embed');
});

test('index: third-party scripts stay consent-gated', () => {
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const src = (m[1].match(/\bsrc=["']([^"']+)["']/i) || [])[1];
    if (!src || !/^(https?:)?\/\//i.test(src)) continue;
    assert.ok(/type=["']text\/plain["']/i.test(m[1]) && /data-category=/i.test(m[1]), 'ungated third-party script: ' + src);
  }
});
