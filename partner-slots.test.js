'use strict';

const fs = require('fs');
const path = require('path');
const {
  PARTNER_VERTICALS,
  DEFAULT_MONETIZATION_CONFIG,
  PARTNER_DISCLOSURE,
  PRO_REPORT_DISCLOSURE,
  isPartnerSlotsEnabled,
  isProReportSlotEnabled,
  validatePartnerOffer,
  validateProReportOffer,
  getApprovedOffers,
  buildPartnerSlotsHtml,
  buildProReportSlotHtml,
  mountMonetizationSlots
} = require('./partner-slots');

let passed = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function test(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

function createFakeDocument() {
  const elements = {
    partnerSlots: { id: 'partnerSlots', hidden: true, innerHTML: '' },
    proReportSlot: { id: 'proReportSlot', hidden: true, innerHTML: '' }
  };
  const headChildren = [];
  return {
    elements: elements,
    headChildren: headChildren,
    head: {
      appendChild: function (node) {
        headChildren.push(node);
        if (node.id) elements[node.id] = node;
      }
    },
    createElement: function (tag) {
      return { tagName: tag.toUpperCase(), id: '', textContent: '' };
    },
    getElementById: function (id) {
      return elements[id] || null;
    }
  };
}

const sampleApprovedOffers = [
  {
    id: 'biomarker-panel-sample',
    vertical: 'blood-biomarkers',
    partnerName: 'Sample Biomarker Lab',
    headline: 'Baseline at-home blood biomarker panel',
    summary: 'Track standard metabolic and lipid markers to discuss with your healthcare provider.',
    ctaLabel: 'View lab options',
    url: 'https://partner-one.invalid/biomarkers',
    region: 'EU / UK'
  },
  {
    id: 'wearable-sample',
    vertical: 'wearables-tracking',
    partnerName: 'Sample Wearable Co',
    headline: 'Sleep consistency & HRV tracker',
    summary: 'Monitor nightly sleep duration, resting heart rate, and daily movement trends.',
    ctaLabel: 'Explore tracker',
    url: 'https://partner-two.invalid/wearable',
    region: 'Global'
  },
  {
    id: 'preventive-clinic-sample',
    vertical: 'preventive-checkup',
    partnerName: 'Sample Preventive Clinic',
    headline: 'DEXA & VO2 max assessment',
    summary: 'Book an objective body-composition and cardiorespiratory fitness baseline.',
    ctaLabel: 'See clinic locations',
    url: 'https://partner-three.invalid/checkup',
    region: 'IE / UK'
  }
];

const sampleProReportOffer = {
  headline: 'Pro Deep-Dive Longevity Report (PDF)',
  summary: 'Compare up to three custom habit scenarios side-by-side in a formatted printable PDF.',
  features: [
    'Multi-scenario lifespan & lever comparison table',
    '12-week printable habit progress worksheet',
    'Quarterly re-test baseline log'
  ],
  ctaLabel: 'Preview Pro Report',
  ctaUrl: 'https://checkout.invalid/pro-report'
};

test('default config is strictly OFF with empty approved offers', () => {
  assert(DEFAULT_MONETIZATION_CONFIG.partnerSlotsEnabled === false, 'partnerSlotsEnabled must default to false');
  assert(DEFAULT_MONETIZATION_CONFIG.proReportSlotEnabled === false, 'proReportSlotEnabled must default to false');
  assert(Array.isArray(DEFAULT_MONETIZATION_CONFIG.approvedOffers) && DEFAULT_MONETIZATION_CONFIG.approvedOffers.length === 0, 'approvedOffers must default to empty array');
  assert(DEFAULT_MONETIZATION_CONFIG.proReportOffer === null, 'proReportOffer must default to null');
  assert(isPartnerSlotsEnabled(undefined, {}) === false, 'isPartnerSlotsEnabled must be false by default');
  assert(isProReportSlotEnabled(undefined, {}) === false, 'isProReportSlotEnabled must be false by default');
});

test('flag OFF renders nothing and leaves DOM hidden with zero style injection', () => {
  assert(buildPartnerSlotsHtml(undefined, {}) === '', 'partner HTML must be empty when flag is OFF');
  assert(buildPartnerSlotsHtml({ partnerSlotsEnabled: false, approvedOffers: sampleApprovedOffers }, {}) === '', 'partner HTML must stay empty when flag is explicitly false');
  assert(buildProReportSlotHtml(undefined, {}) === '', 'pro report HTML must be empty when flag is OFF');
  assert(buildProReportSlotHtml({ proReportSlotEnabled: false, proReportOffer: sampleProReportOffer }, {}) === '', 'pro report HTML must stay empty when flag is explicitly false');

  const doc = createFakeDocument();
  const result = mountMonetizationSlots(doc, undefined, {});
  assert(result.partnerRendered === false, 'partnerRendered must be false');
  assert(result.proReportRendered === false, 'proReportRendered must be false');
  assert(doc.elements.partnerSlots.hidden === true, 'partnerSlots must remain hidden');
  assert(doc.elements.partnerSlots.innerHTML === '', 'partnerSlots innerHTML must remain empty');
  assert(doc.elements.proReportSlot.hidden === true, 'proReportSlot must remain hidden');
  assert(doc.headChildren.length === 0, 'no style tag injected when slots are OFF');
});

test('flag ON with empty approved offers still renders nothing', () => {
  assert(buildPartnerSlotsHtml({ partnerSlotsEnabled: true, approvedOffers: [] }, {}) === '', 'empty offers must render nothing');
  assert(getApprovedOffers({ partnerSlotsEnabled: true, approvedOffers: [] }, {}).length === 0, 'getApprovedOffers must return empty array');
});

test('flag ON with approved offers renders Sponsored partner badge, rel="sponsored noopener noreferrer", and disclosure', () => {
  const html = buildPartnerSlotsHtml({
    partnerSlotsEnabled: true,
    approvedOffers: sampleApprovedOffers
  }, {});

  assert(html.includes('Sponsored partner'), 'must include Sponsored partner label');
  assert(html.includes('Sponsored'), 'must include Sponsored label');
  assert(html.includes('rel="sponsored noopener noreferrer"'), 'must enforce rel="sponsored noopener noreferrer"');
  assert(html.includes('target="_blank"'), 'must open in new tab');
  assert(html.includes('Sponsored — independent of model calculations'), 'must include independence disclosure');
  assert(html.includes(PARTNER_DISCLOSURE), 'must include full partner disclosure');
  assert(html.includes(PARTNER_VERTICALS['blood-biomarkers']), 'must render blood-biomarkers vertical');
  assert(html.includes('Wearables &amp; Tracking'), 'must render wearables-tracking vertical (HTML-escaped)');
  assert(html.includes(PARTNER_VERTICALS['preventive-checkup']), 'must render preventive-checkup vertical');

  const doc = createFakeDocument();
  const mounted = mountMonetizationSlots(doc, {
    partnerSlotsEnabled: true,
    approvedOffers: sampleApprovedOffers
  }, {});
  assert(mounted.partnerRendered === true, 'partnerRendered must be true when enabled with valid offers');
  assert(doc.elements.partnerSlots.hidden === false, 'partnerSlots must become visible');
  assert(doc.headChildren.length === 1, 'scoped style tag injected once');
});

test('env flag PARTNER_SLOTS_ENABLED="true" enables slots when approved offers are supplied', () => {
  assert(isPartnerSlotsEnabled({}, { PARTNER_SLOTS_ENABLED: 'true' }) === true, 'env flag should enable partner slots');
  const html = buildPartnerSlotsHtml({ approvedOffers: [sampleApprovedOffers[0]] }, { PARTNER_SLOTS_ENABLED: 'true' });
  assert(html.includes('Sample Biomarker Lab'), 'should render offer when env flag is true');
});

test('invalid offers (bad vertical, non-HTTPS URL, XSS payload) are rejected or escaped safely', () => {
  assert(validatePartnerOffer({ ...sampleApprovedOffers[0], vertical: 'supplements' }) === false, 'unknown vertical must be rejected');
  assert(validatePartnerOffer({ ...sampleApprovedOffers[0], url: 'javascript:alert(1)' }) === false, 'javascript URL must be rejected');
  assert(validatePartnerOffer({ ...sampleApprovedOffers[0], url: 'http://insecure.invalid' }) === false, 'http URL must be rejected');
  assert(validatePartnerOffer({ ...sampleApprovedOffers[0], headline: '' }) === false, 'empty headline must be rejected');

  const xssOffer = {
    ...sampleApprovedOffers[0],
    partnerName: '<script>alert(1)</script>Lab'
  };
  const html = buildPartnerSlotsHtml({ partnerSlotsEnabled: true, approvedOffers: [xssOffer] }, {});
  assert(!html.includes('<script>'), 'script tags must be escaped');
  assert(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;Lab'), 'HTML entities must be escaped');
});

test('max 3 partner cards cap is enforced', () => {
  const fourOffers = [
    sampleApprovedOffers[0],
    sampleApprovedOffers[1],
    sampleApprovedOffers[2],
    { ...sampleApprovedOffers[0], id: 'fourth-offer' }
  ];
  const offers = getApprovedOffers({ partnerSlotsEnabled: true, approvedOffers: fourOffers }, {});
  assert(offers.length === 3, 'should cap rendered partner offers at 3');
});

test('gated Pro Deep-Dive Report renders cleanly only when enabled with valid offer', () => {
  assert(validateProReportOffer({ ...sampleProReportOffer, ctaUrl: 'javascript:void(0)' }) === false, 'invalid pro CTA URL rejected');
  const html = buildProReportSlotHtml({
    proReportSlotEnabled: true,
    proReportOffer: sampleProReportOffer
  }, {});
  assert(html.includes('Pro Deep-Dive Longevity Report (PDF)'), 'must include headline');
  assert(html.includes('rel="noopener noreferrer"'), 'must include rel="noopener noreferrer"');
  assert(html.includes(PRO_REPORT_DISCLOSURE), 'must include free-tier preservation disclosure');
});

test('static index.html mounts hidden containers and loads partner-slots.js without enabling flags', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(indexHtml.includes('id="partnerSlots" hidden'), 'index.html must include hidden #partnerSlots container');
  assert(indexHtml.includes('id="proReportSlot" hidden'), 'index.html must include hidden #proReportSlot container');
  assert(indexHtml.includes('<script src="partner-slots.js" defer></script>'), 'index.html must defer-load partner-slots.js');
  assert(!indexHtml.includes('partnerSlotsEnabled: true'), 'index.html must never enable partnerSlotsEnabled');
  assert(!indexHtml.includes('proReportSlotEnabled: true'), 'index.html must never enable proReportSlotEnabled');
});

test('guardrails: zero personal names, zero personal phone numbers, zero medical/accountant endorsement claims', () => {
  const filesToCheck = [
    path.join(__dirname, 'partner-slots.js'),
    path.join(__dirname, 'partner-slots.test.js'),
    path.join(__dirname, 'docs', 'monetization-playbook-new-version.md')
  ];
  const nameTokens = ["YWxla3NhbmRlcg==","YWxla3M=","Y2FuY2hheWE=","bWNhbGxlbg=="].map((b) => Buffer.from(b, 'base64').toString('utf8'));
  const forbiddenNames = new RegExp('\\b(' + nameTokens.join('|') + ')\\b', 'i');
  const phoneDigits = Buffer.from("ODU3NjA0OTg1", 'base64').toString('utf8');
  const forbiddenClaims = /(doctor[-\s]reviewed|clinician[-\s]reviewed|clinician[-\s]approved|medically[-\s]reviewed|doctor[-\s]built|\bA\x43\x43A\b|accountant[-\s]checked)/i;

  filesToCheck.forEach((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    const digitsOnly = content.replace(/\D+/g, '');
    assert(!forbiddenNames.test(content), 'Personal name found in ' + path.basename(filePath));
    assert(!digitsOnly.includes(phoneDigits), 'Personal phone number found in ' + path.basename(filePath));
    assert(!forbiddenClaims.test(content), 'Forbidden endorsement claim found in ' + path.basename(filePath));
  });
});

console.log('\n' + passed + ' tests passed');
