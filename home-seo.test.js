'use strict';
// Home page SEO checks: hreflang links (if any) must be absolute URLs, the title and
// description must carry the "Longevity Modeler" brand, og:site_name must be the brand,
// and every JSON-LD block must parse. Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const BRAND = 'Longevity Modeler';

test('home: every hreflang href is an absolute https URL', () => {
  for (const m of html.matchAll(/<link\b[^>]*\bhreflang=["'][^"']+["'][^>]*>/gi)) {
    const href = (m[0].match(/\bhref=["']([^"']*)["']/i) || [])[1];
    assert.ok(href && /^https:\/\//.test(href), 'hreflang href is not absolute: ' + m[0]);
  }
});

test('home: static <title> contains the brand', () => {
  const title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
  assert.ok(title.includes(BRAND), 'title lacks brand: ' + title);
  assert.ok(title.length <= 65, 'title too long: ' + title.length);
});

test('home: meta description contains the brand and is a sensible length', () => {
  const d = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || '';
  assert.ok(d.includes(BRAND), 'description lacks brand: ' + d);
  assert.ok(d.length >= 70 && d.length <= 160, 'description length ' + d.length);
});

test('home: og:site_name is the brand, statically and after language switching', () => {
  const sn = (html.match(/<meta\s+property="og:site_name"\s+content="([^"]*)"/i) || [])[1];
  assert.strictEqual(sn, BRAND);
  assert.ok(!/'meta\[property="og:site_name"\]':\s*t\.pageTitle/.test(html), 'JS overwrites og:site_name with the page title');
});

test('home: JSON-LD parses and declares WebSite + WebApplication under the brand', () => {
  const blocks = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(blocks.length >= 1, 'no JSON-LD block');
  const nodes = [];
  for (const b of blocks) {
    const data = JSON.parse(b[1]);
    nodes.push(...(data['@graph'] || [data]));
  }
  const types = nodes.map((n) => n['@type']);
  assert.ok(types.includes('WebSite'), 'missing WebSite');
  assert.ok(types.includes('WebApplication') || types.includes('SoftwareApplication'), 'missing WebApplication');
  const site = nodes.find((n) => n['@type'] === 'WebSite');
  assert.strictEqual(site.name, BRAND);
  const all = JSON.stringify(nodes);
  assert.ok(!/aggregateRating|"review"/i.test(all), 'no ratings or reviews allowed');
  assert.ok(!/"@type":\s*"Person"/.test(all), 'no person entities allowed');
});
