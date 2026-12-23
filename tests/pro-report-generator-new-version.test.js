'use strict';

// Tests for pro-report-generator-new-version.js (new version).
// Checks: flag OFF by default, exact parity with the calculator engine in index.html,
// print CSS, semantic accessibility, XSS escaping, disclaimer and content guardrails.
// Run: node tests/pro-report-generator-new-version.test.js  (no dependencies)

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const MODULE_PATH = path.join(ROOT, 'pro-report-generator-new-version.js');
const report = require(MODULE_PATH);
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// --- Reference engine: extracted from index.html exactly as lifespan-monotonic.test.js does. ---
function grab(name) {
  const fnAt = html.indexOf(`function ${name}(`);
  const constAt = html.indexOf(`const ${name} =`);
  const start = fnAt !== -1 ? fnAt : constAt;
  if (start === -1) throw new Error(`could not find ${name} in index.html`);
  if (fnAt === -1 && /^const \w+ = [^{[]*;/.test(html.slice(start, start + 200))) {
    return html.slice(start, html.indexOf(';', start) + 1);
  }
  let i = html.indexOf(fnAt !== -1 ? '{' : html.slice(start).match(/[{[]/)[0], start);
  const open = html[i];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  for (; i < html.length; i += 1) {
    if (html[i] === open) depth += 1;
    else if (html[i] === close) { depth -= 1; if (depth === 0) break; }
  }
  let end = i + 1;
  if (fnAt === -1 && html[end] === ')') end += 1;
  if (fnAt === -1 && html[end] === ';') end += 1;
  return html.slice(start, end);
}
const names = [
  'LIFE_TABLE_MIN_AGE', 'LIFE_TABLE_EX', 'BONUS_SCALING', 'optionValues', 'ACTIVITY_PRESETS', 'DEFAULT_INPUTS',
  'clamp', 'remainingLifeExpectancy', 'rawAgeEffectScale', 'ageEffectScale', 'sleepHoursYears',
  'calculateHoursScore', 'applyBonusScaling', 'sumAdjustment', 'buildDiagnosis', 'clampLifespan',
  'calculateRemainingYears', 'bmiAdjustmentYears', 'buildBaseLifespan', 'LI_2018_E50_ALL_LOW_RISK',
  'positiveAdjustmentCap', 'capPositiveAdjustment', 'buildCategoryImpacts', 'computeLifespan'
];
const REF = new Function(names.map(grab).join('\n') +
  '\nconst NEUTRAL_UNTIL_ANSWERED = Object.keys(DEFAULT_INPUTS.selects).filter((k) => ![\'smoking\', \'cardio\', \'strength\', \'steps\'].includes(k));' +
  '\nreturn { optionValues, ACTIVITY_PRESETS, NEUTRAL_UNTIL_ANSWERED, calculateHoursScore, sleepHoursYears, computeLifespan, calculateRemainingYears, buildBaseLifespan, bmiAdjustmentYears, sumAdjustment, remainingLifeExpectancy };')();

// Reference scoring that mirrors collectInputs() + neutralizeUnanswered() from index.html.
function referenceScored(p) {
  const ov = REF.optionValues;
  const refine = p.refine || {};
  const answered = (k) => refine[k] !== undefined && refine[k] !== null && refine[k] !== '';
  const score = (k, v) => (v !== undefined && v !== null && v !== '' && ov[k][v] !== undefined ? ov[k][v] : 0);
  const preset = REF.ACTIVITY_PRESETS[p.activityLevel];
  const sleep = p.sleepHours === undefined || p.sleepHours === '' ? 0 : parseFloat(p.sleepHours);
  const v = {
    age: p.age === undefined || p.age === '' ? 0 : parseFloat(p.age),
    sex: p.sex === 'female' ? 'female' : 'male',
    height: p.height ? parseFloat(p.height) : 0,
    weight: p.weight ? parseFloat(p.weight) : 0,
    sleepHours: sleep,
    sleepHoursScore: REF.calculateHoursScore(sleep),
    sleepHoursYears: REF.sleepHoursYears(sleep),
    smoking: score('smoking', p.smoking),
    heart: p.heart === 'yes' ? -3 : 0,
    cancer: p.cancer === 'yes' ? -2 : 0
  };
  ['cardio', 'strength', 'steps'].forEach((k) => { v[k] = answered(k) ? score(k, refine[k]) : (preset ? score(k, preset[k]) : 0); });
  REF.NEUTRAL_UNTIL_ANSWERED.forEach((k) => { v[k] = answered(k) ? score(k, refine[k]) : 0; });
  v.bmiAnswered = Boolean(p.height) || Boolean(p.weight);
  return v;
}
function referenceResult(p) {
  const scored = referenceScored(p);
  const { lifespan, impacts } = REF.computeLifespan(scored);
  return { lifespan, impacts, remaining: REF.calculateRemainingYears(lifespan, scored.age) };
}

let passed = 0;
function test(name, fn) {
  const g = globalThis.LONGEVITY_PRO_REPORT_ENABLED;
  try { fn(); } finally {
    if (g === undefined) delete globalThis.LONGEVITY_PRO_REPORT_ENABLED; else globalThis.LONGEVITY_PRO_REPORT_ENABLED = g;
  }
  passed += 1;
  console.log('ok - ' + name);
}
const near = (a, b) => Math.abs(a - b) < 1e-9;
const ON = { enabled: true };

const PROFILES = {
  youngManFirstScreenOnly: { label: 'Sample profile A', age: 24, sex: 'male', smoking: 'never', sleepHours: 7.5, activityLevel: 'regular' },
  middleWomanSmoker: { label: 'Sample profile B', age: 52, sex: 'female', smoking: 'current', sleepHours: 5.5, activityLevel: 'low',
    refine: { diet: 'standard', processed: 'daily', stress: 'high', alcohol: 'moderate', social: 'few', bp: 'stage1' }, height: 162, weight: 84, heart: 'no', cancer: 'no' },
  olderManHealthy: { label: 'Sample profile C', age: 71, sex: 'male', smoking: 'former5', sleepHours: 7, activityLevel: 'high',
    refine: { sauna: '2-3', diet: 'mediterranean', vegetables: '6plus', processed: 'rarely', fish: '2-3', sleepQuality: 'good',
      sleepConsistency: 'mostly', alcohol: 'light', stress: 'low', social: 'very', family: 'good', education: 'bachelor', marital: 'married', income: 'upperMiddle' },
    height: 178, weight: 74 },
  youngest: { age: 18, sex: 'female', smoking: 'never', sleepHours: 8, activityLevel: 'some' },
  oldest: { age: 100, sex: 'male', smoking: 'formerRecent', sleepHours: 9.5, activityLevel: 'low', refine: { conditions: 'twoThree', diabetes: 'type2controlled' } },
  missingOptional: { age: 40, sex: 'female', smoking: 'never', sleepHours: 7 },
  empty: {},
  refineOverridesSteps: { age: 36, sex: 'male', smoking: 'never', sleepHours: 6.5, activityLevel: 'regular', refine: { steps: 'lt5k', cardio: '5plus' } }
};

// --- Flag ---
test('DEFAULT_CONFIG is OFF with display price 9', () => {
  assert.strictEqual(report.DEFAULT_CONFIG.proReportGeneratorEnabled, false);
  assert.strictEqual(report.DEFAULT_CONFIG.displayPriceEur, 9);
});
test('flag is OFF by default', () => {
  delete globalThis.LONGEVITY_PRO_REPORT_ENABLED;
  assert.strictEqual(report.isProReportGeneratorEnabled(), false);
  assert.strictEqual(report.isProReportGeneratorEnabled({}), false);
  assert.strictEqual(report.isProReportGeneratorEnabled({ enabled: 'true' }), false);
  assert.strictEqual(report.isProReportGeneratorEnabled({ config: { proReportGeneratorEnabled: 1 } }), false);
});
test('flag turns ON only via explicit true override or window.LONGEVITY_PRO_REPORT_ENABLED === true', () => {
  assert.strictEqual(report.isProReportGeneratorEnabled({ enabled: true }), true);
  globalThis.LONGEVITY_PRO_REPORT_ENABLED = true;
  assert.strictEqual(report.isProReportGeneratorEnabled(), true);
  assert.strictEqual(report.isProReportGeneratorEnabled({ enabled: false }), false);
  globalThis.LONGEVITY_PRO_REPORT_ENABLED = 'yes';
  assert.strictEqual(report.isProReportGeneratorEnabled(), false);
});
test('UI hook renders nothing (null) when OFF and a button when ON', () => {
  delete globalThis.LONGEVITY_PRO_REPORT_ENABLED;
  assert.strictEqual(report.renderProReportAction(), null);
  const btn = report.renderProReportAction(ON);
  assert.ok(typeof btn === 'string' && btn.includes('<button') && btn.includes('€9'));
});
test('buildPersonalisedReportHtml returns null when OFF', () => {
  delete globalThis.LONGEVITY_PRO_REPORT_ENABLED;
  assert.strictEqual(report.buildPersonalisedReportHtml(PROFILES.middleWomanSmoker, null, {}), null);
});
test('openPrintableReport is blocked when OFF and never opens a window', () => {
  delete globalThis.LONGEVITY_PRO_REPORT_ENABLED;
  let opened = 0;
  const fakeWin = { open() { opened += 1; return null; } };
  assert.strictEqual(report.openPrintableReport('<html></html>', fakeWin), false);
  assert.strictEqual(opened, 0);
});
test('openPrintableReport writes the report and calls print when ON', () => {
  const calls = [];
  const popup = { document: { open() { calls.push('open'); }, write(h) { calls.push('write:' + h.length); }, close() { calls.push('close'); } }, focus() { calls.push('focus'); }, print() { calls.push('print'); } };
  const fakeWin = { open() { return popup; } };
  const out = report.buildPersonalisedReportHtml(PROFILES.youngManFirstScreenOnly, null, ON);
  assert.ok(report.openPrintableReport(out, fakeWin, ON));
  assert.deepStrictEqual(calls, ['open', 'write:' + out.length, 'close', 'focus', 'print']);
  assert.strictEqual(report.openPrintableReport('', fakeWin, ON), false);
});

// --- Parity with index.html engine ---
test('embedded engine source matches index.html (verbatim constants and functions)', () => {
  const src = fs.readFileSync(MODULE_PATH, 'utf8');
  names.forEach((n) => {
    const ref = grab(n).trim().split('\n').map((l) => l.trim()).join('\n');
    const ours = src.split('\n').map((l) => l.trim()).join('\n');
    assert.ok(ours.includes(ref), 'engine piece differs from index.html: ' + n);
  });
});

Object.entries(PROFILES).forEach(([name, p]) => {
  test('parity with index.html engine: ' + name, () => {
    const ref = referenceResult(p);
    const got = report.computeModelResult(p);
    assert.ok(near(got.lifespan, ref.lifespan), `lifespan ${got.lifespan} vs ${ref.lifespan}`);
    assert.ok(near(got.remaining, ref.remaining), `remaining ${got.remaining} vs ${ref.remaining}`);
    Object.keys(ref.impacts).forEach((k) => assert.ok(near(got.impacts[k], ref.impacts[k]), 'impact ' + k));
  });
});

test('parity across an age x sex x smoking x activity grid (first screen only)', () => {
  let n = 0;
  for (let age = 18; age <= 100; age += 1) {
    ['male', 'female'].forEach((sex) => {
      ['never', 'former5', 'formerRecent', 'current'].forEach((smoking) => {
        ['low', 'some', 'regular', 'high'].forEach((activityLevel) => {
          [5, 6.5, 7.5, 10].forEach((sleepHours) => {
            const p = { age, sex, smoking, activityLevel, sleepHours };
            assert.ok(near(report.computeModelResult(p).lifespan, referenceResult(p).lifespan), JSON.stringify(p));
            n += 1;
          });
        });
      });
    });
  }
  assert.strictEqual(n, 83 * 2 * 4 * 4 * 4);
});

test('report shows the engine figure to 1 decimal (same as the site display)', () => {
  Object.values(PROFILES).forEach((p) => {
    const ref = referenceResult(p);
    const out = report.buildPersonalisedReportHtml(p, ref, ON);
    assert.ok(out.includes('<span class="headline">' + ref.lifespan.toFixed(1) + ' years</span>'), 'headline ' + ref.lifespan);
    assert.ok(out.includes('<td class="num">' + ref.remaining.toFixed(1) + '</td>'), 'remaining');
  });
});

test('improved scenario is computed by the same engine and never lowers the estimate', () => {
  Object.values(PROFILES).forEach((p) => {
    const cur = report.computeModelResult(p).lifespan;
    const imp = report.computeImprovedResult(p);
    const rescored = REF.computeLifespan(imp.scored).lifespan;
    assert.ok(near(imp.lifespan, rescored), 'improved uses engine');
    assert.ok(imp.lifespan >= cur - 1e-9, 'improved >= current');
  });
  assert.ok(report.computeImprovedResult(PROFILES.middleWomanSmoker).lifespan > report.computeModelResult(PROFILES.middleWomanSmoker).lifespan);
});

test('caller-supplied modelResult from the site engine is used as-is', () => {
  const p = PROFILES.olderManHealthy;
  const ref = referenceResult(p);
  const out = report.buildPersonalisedReportHtml(p, { lifespan: ref.lifespan, remaining: ref.remaining, impacts: ref.impacts }, ON);
  assert.ok(out.includes(ref.lifespan.toFixed(1) + ' years</span>'));
});

// --- Print CSS, semantics, escaping, disclaimer ---
const SAMPLE_HTML = report.buildPersonalisedReportHtml(PROFILES.middleWomanSmoker, null, Object.assign({ sample: true }, ON));

test('print CSS: @media print and A4 @page rules present', () => {
  assert.ok(SAMPLE_HTML.includes('@media print'));
  assert.ok(/@page\s*\{\s*size:\s*A4/.test(SAMPLE_HTML));
  assert.ok(/break-before:\s*page/.test(SAMPLE_HTML));
});
test('semantic accessibility: lang, single h1, main, header cells with scope', () => {
  assert.ok(/<html lang="en">/.test(SAMPLE_HTML));
  assert.strictEqual((SAMPLE_HTML.match(/<h1[\s>]/g) || []).length, 1);
  assert.strictEqual((SAMPLE_HTML.match(/<main[\s>]/g) || []).length, 1);
  assert.ok(SAMPLE_HTML.includes('<meta charset="utf-8">'));
  const ths = SAMPLE_HTML.match(/<th\b[^>]*>/g) || [];
  assert.ok(ths.length > 10);
  ths.forEach((th) => assert.ok(/scope="(col|row)"/.test(th), 'th without scope: ' + th));
  assert.ok(SAMPLE_HTML.includes('<th scope="col">'));
  const ids = (SAMPLE_HTML.match(/aria-labelledby="([^"]+)"/g) || []).map((s) => s.slice(17, -1));
  ids.forEach((id) => assert.ok(SAMPLE_HTML.includes('id="' + id + '"'), 'missing id ' + id));
  assert.ok(!/<img\b/.test(SAMPLE_HTML), 'no images needing alt text');
});
test('sections present: inputs, estimate, breakdown, scenario comparison, methodology, disclaimer', () => {
  ['Your estimate', 'Your inputs', 'Lifestyle factor breakdown', 'Scenario comparison', 'How this estimate is calculated', 'Disclaimer',
    'Current profile', 'Improved scenario', 'Sample profile'].forEach((s) => assert.ok(SAMPLE_HTML.includes(s), 'missing ' + s));
});
test('XSS escaping on custom labels and titles', () => {
  const evil = '<script>alert(1)</script>"\'&';
  const out = report.buildPersonalisedReportHtml(Object.assign({}, PROFILES.youngest, { label: evil }), null, Object.assign({ title: evil }, ON));
  assert.ok(!out.includes('<script'), 'no raw script tag');
  assert.ok(out.includes('&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#39;&amp;'));
  assert.strictEqual(report.escapeHtml('<b>&"\''), '&lt;b&gt;&amp;&quot;&#39;');
});
test('educational non-medical disclaimer present', () => {
  assert.ok(SAMPLE_HTML.includes('Educational estimate only — not medical advice'));
  assert.strictEqual(report.DISCLAIMER, 'Educational estimate only — not medical advice');
});
test('missing optional fields are listed as neutral', () => {
  const out = report.buildPersonalisedReportHtml(PROFILES.missingOptional, null, ON);
  assert.ok(out.includes('Counted as neutral'));
});

// --- Guardrails ---
test('guardrails: no personal names, phone numbers, reviewer claims, payment keys or checkout', () => {
  const moduleSrc = fs.readFileSync(MODULE_PATH, 'utf8');
  const testSrc = fs.readFileSync(__filename, 'utf8');
  const outputs = Object.values(PROFILES).map((p) => report.buildPersonalisedReportHtml(p, null, Object.assign({ sample: true }, ON)));
  const banned = [
    new RegExp('ale' + 'ks', 'i'), new RegExp('canc' + 'haya', 'i'), new RegExp('mca' + 'llen', 'i'),
    /\+?353[\s.-]*85[\s.-]*760[\s.-]*4985/,
    new RegExp('\\bAC' + 'CA\\b'), new RegExp('clinic' + 'ian', 'i'), new RegExp('doctor[- ]rev' + 'iewed', 'i'),
    new RegExp('medical(ly)?[- ]rev' + 'iewed', 'i'), new RegExp('rev' + 'iewed by', 'i'),
    new RegExp('str' + 'ipe', 'i'), /\b(sk|pk|rk)_(live|test)_/, /checkout\.session/i
  ];
  [moduleSrc, testSrc].concat(outputs).forEach((text, i) => {
    banned.forEach((re) => assert.ok(!re.test(text), 'banned pattern ' + re + ' in source #' + i));
  });
});
test('module is not wired into index.html (site unchanged, feature stays OFF)', () => {
  assert.ok(!html.includes('pro-report-generator-new-version'));
});

console.log('\n' + passed + ' tests passed');
