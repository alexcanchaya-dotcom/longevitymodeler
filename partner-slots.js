/*
 * Flag-gated partner / sponsor slots & optional Pro Deep-Dive Report hook
 * for Longevity Modeler (longevitymodeler.com).
 *
 * STRICTLY OFF BY DEFAULT:
 * - partnerSlotsEnabled: false
 * - proReportSlotEnabled: false
 * - approvedOffers: []
 * - proReportOffer: null
 *
 * Nothing renders in production until the site owner approves real commercial
 * partners or a paid report offer and explicitly enables the corresponding flag.
 *
 * Editorial independence rules:
 * - Free lifespan estimate and free 4-week habit plan stay free and ungated.
 * - Partner links never influence model calculations or habit lever rankings.
 * - Every partner card uses rel="sponsored noopener noreferrer", target="_blank",
 *   a clear "Sponsored partner" label, and an independence disclosure.
 * - Educational only — never medical advice, never clinician-endorsed.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.LongevityPartnerSlots = api;
  }
  if (typeof document !== 'undefined') {
    var run = function () {
      api.mountMonetizationSlots(document, root && root.LONGEVITY_MONETIZATION_CONFIG);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run);
    } else {
      run();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var PARTNER_VERTICALS = Object.freeze({
    'blood-biomarkers': 'Blood Biomarkers',
    'wearables-tracking': 'Wearables & Tracking',
    'preventive-checkup': 'Preventive Checkup'
  });

  var MAX_PARTNER_CARDS = 3;

  var DEFAULT_MONETIZATION_CONFIG = Object.freeze({
    partnerSlotsEnabled: false,
    proReportSlotEnabled: false,
    approvedOffers: Object.freeze([]),
    proReportOffer: null
  });

  var PARTNER_DISCLOSURE =
    'Sponsored — independent of model calculations. Partner links do not affect your estimate or habit rankings. Educational only, not medical advice.';

  var PRO_REPORT_DISCLOSURE =
    'Optional paid add-on — the longevity calculator and 4-week habit plan remain free with no account required.';

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function isValidHttpsUrl(url) {
    if (typeof url !== 'string') return false;
    var trimmed = url.trim();
    if (!trimmed) return false;
    try {
      var parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && Boolean(parsed.hostname);
    } catch (e) {
      return false;
    }
  }

  function readEnvFlag(env, key) {
    if (!env || typeof env !== 'object') return false;
    return env[key] === 'true';
  }

  function resolveConfig(configOverride, envOverride) {
    var env = envOverride !== undefined
      ? envOverride
      : (typeof process !== 'undefined' && process && process.env ? process.env : null);
    var cfg = (configOverride && typeof configOverride === 'object') ? configOverride : {};

    var partnerSlotsEnabled =
      cfg.partnerSlotsEnabled === true ||
      (cfg.partnerSlotsEnabled !== false && readEnvFlag(env, 'PARTNER_SLOTS_ENABLED'));

    var proReportSlotEnabled =
      cfg.proReportSlotEnabled === true ||
      (cfg.proReportSlotEnabled !== false && readEnvFlag(env, 'PRO_REPORT_SLOT_ENABLED'));

    var approvedOffers = Array.isArray(cfg.approvedOffers)
      ? cfg.approvedOffers
      : DEFAULT_MONETIZATION_CONFIG.approvedOffers;

    var proReportOffer = (cfg.proReportOffer && typeof cfg.proReportOffer === 'object')
      ? cfg.proReportOffer
      : DEFAULT_MONETIZATION_CONFIG.proReportOffer;

    return {
      partnerSlotsEnabled: partnerSlotsEnabled,
      proReportSlotEnabled: proReportSlotEnabled,
      approvedOffers: approvedOffers,
      proReportOffer: proReportOffer
    };
  }

  function isPartnerSlotsEnabled(configOverride, envOverride) {
    return resolveConfig(configOverride, envOverride).partnerSlotsEnabled;
  }

  function isProReportSlotEnabled(configOverride, envOverride) {
    return resolveConfig(configOverride, envOverride).proReportSlotEnabled;
  }

  function validatePartnerOffer(offer) {
    if (!offer || typeof offer !== 'object') return false;
    if (typeof offer.id !== 'string' || !offer.id.trim()) return false;
    if (typeof offer.vertical !== 'string' || !Object.prototype.hasOwnProperty.call(PARTNER_VERTICALS, offer.vertical)) {
      return false;
    }
    if (typeof offer.partnerName !== 'string' || !offer.partnerName.trim()) return false;
    if (typeof offer.headline !== 'string' || !offer.headline.trim()) return false;
    if (typeof offer.summary !== 'string' || !offer.summary.trim()) return false;
    if (typeof offer.ctaLabel !== 'string' || !offer.ctaLabel.trim()) return false;
    if (!isValidHttpsUrl(offer.url)) return false;
    return true;
  }

  function getApprovedOffers(configOverride, envOverride, options) {
    var resolved = resolveConfig(configOverride, envOverride);
    if (!resolved.partnerSlotsEnabled) return [];
    var verticalFilter = options && options.vertical ? options.vertical : null;
    var limit = options && typeof options.maxCards === 'number'
      ? Math.max(0, Math.min(options.maxCards, MAX_PARTNER_CARDS))
      : MAX_PARTNER_CARDS;

    var valid = [];
    for (var i = 0; i < resolved.approvedOffers.length; i += 1) {
      var offer = resolved.approvedOffers[i];
      if (!validatePartnerOffer(offer)) continue;
      if (verticalFilter && offer.vertical !== verticalFilter) continue;
      valid.push(offer);
      if (valid.length >= limit) break;
    }
    return valid;
  }

  function validateProReportOffer(offer) {
    if (!offer || typeof offer !== 'object') return false;
    if (typeof offer.headline !== 'string' || !offer.headline.trim()) return false;
    if (typeof offer.summary !== 'string' || !offer.summary.trim()) return false;
    if (typeof offer.ctaLabel !== 'string' || !offer.ctaLabel.trim()) return false;
    if (!isValidHttpsUrl(offer.ctaUrl)) return false;
    return true;
  }

  function buildPartnerSlotsHtml(configOverride, envOverride, options) {
    var offers = getApprovedOffers(configOverride, envOverride, options);
    if (!offers.length) return '';

    var cardsHtml = offers.map(function (offer) {
      var verticalLabel = PARTNER_VERTICALS[offer.vertical];
      var regionHtml = (typeof offer.region === 'string' && offer.region.trim())
        ? '<span class="lm-partner-region">' + escapeHtml(offer.region.trim()) + '</span>'
        : '';

      return (
        '<article class="lm-partner-card" data-partner-id="' + escapeHtml(offer.id.trim()) + '" data-partner-vertical="' + escapeHtml(offer.vertical) + '">' +
          '<div class="lm-partner-meta">' +
            '<span class="lm-partner-badge">Sponsored partner</span>' +
            '<span class="lm-partner-vertical">' + escapeHtml(verticalLabel) + '</span>' +
            regionHtml +
          '</div>' +
          '<h4 class="lm-partner-name">' + escapeHtml(offer.partnerName.trim()) + '</h4>' +
          '<p class="lm-partner-headline">' + escapeHtml(offer.headline.trim()) + '</p>' +
          '<p class="lm-partner-summary">' + escapeHtml(offer.summary.trim()) + '</p>' +
          '<a class="lm-partner-cta" href="' + escapeHtml(offer.url.trim()) + '" target="_blank" rel="sponsored noopener noreferrer">' +
            escapeHtml(offer.ctaLabel.trim()) +
          '</a>' +
        '</article>'
      );
    }).join('');

    return (
      '<div class="lm-partner-section" role="region" aria-label="Sponsored partner resources">' +
        '<div class="lm-partner-header">' +
          '<h3 class="lm-partner-title">Sponsored partner resources</h3>' +
          '<span class="lm-partner-pill">Sponsored</span>' +
        '</div>' +
        '<div class="lm-partner-grid">' + cardsHtml + '</div>' +
        '<p class="lm-partner-disclosure">' + escapeHtml(PARTNER_DISCLOSURE) + '</p>' +
      '</div>'
    );
  }

  function buildProReportSlotHtml(configOverride, envOverride) {
    var resolved = resolveConfig(configOverride, envOverride);
    if (!resolved.proReportSlotEnabled) return '';
    if (!validateProReportOffer(resolved.proReportOffer)) return '';

    var offer = resolved.proReportOffer;
    var features = Array.isArray(offer.features)
      ? offer.features.filter(function (f) { return typeof f === 'string' && f.trim(); }).slice(0, 5)
      : [];
    var featuresHtml = features.length
      ? '<ul class="lm-pro-features">' + features.map(function (f) {
          return '<li>' + escapeHtml(f.trim()) + '</li>';
        }).join('') + '</ul>'
      : '';
    var disclosureText = (typeof offer.disclosure === 'string' && offer.disclosure.trim())
      ? offer.disclosure.trim()
      : PRO_REPORT_DISCLOSURE;

    return (
      '<div class="lm-pro-report" role="region" aria-label="Optional Pro Deep-Dive Report">' +
        '<div class="lm-partner-meta">' +
          '<span class="lm-pro-badge">Optional add-on</span>' +
        '</div>' +
        '<h3 class="lm-pro-title">' + escapeHtml(offer.headline.trim()) + '</h3>' +
        '<p class="lm-pro-summary">' + escapeHtml(offer.summary.trim()) + '</p>' +
        featuresHtml +
        '<a class="lm-pro-cta" href="' + escapeHtml(offer.ctaUrl.trim()) + '" target="_blank" rel="noopener noreferrer">' +
          escapeHtml(offer.ctaLabel.trim()) +
        '</a>' +
        '<p class="lm-partner-disclosure">' + escapeHtml(disclosureText) + '</p>' +
      '</div>'
    );
  }

  var SCOPED_STYLES = [
    '.lm-partner-section,.lm-pro-report{margin:16px 0;padding:16px;border:1px solid rgba(255,255,255,0.16);border-radius:12px;background:rgba(255,255,255,0.04);}',
    '.lm-partner-header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;}',
    '.lm-partner-title,.lm-pro-title{margin:0 0 6px;font-size:15px;font-weight:600;}',
    '.lm-partner-pill,.lm-partner-badge,.lm-pro-badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;letter-spacing:0.02em;border:1px solid rgba(255,255,255,0.28);}',
    '.lm-partner-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;}',
    '.lm-partner-card{padding:12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.03);display:flex;flex-direction:column;gap:6px;}',
    '.lm-partner-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;opacity:0.88;}',
    '.lm-partner-name{margin:2px 0 0;font-size:15px;font-weight:600;}',
    '.lm-partner-headline{margin:0;font-size:13px;font-weight:500;}',
    '.lm-partner-summary,.lm-pro-summary{margin:0;font-size:13px;line-height:1.45;opacity:0.9;}',
    '.lm-pro-features{margin:8px 0 12px;padding-left:18px;font-size:13px;line-height:1.5;}',
    '.lm-partner-cta,.lm-pro-cta{display:inline-block;margin-top:auto;padding:8px 12px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none;border:1px solid currentColor;width:fit-content;}',
    '.lm-partner-disclosure{margin:10px 0 0;font-size:12px;line-height:1.4;opacity:0.82;}'
  ].join('');

  function ensureStyles(doc) {
    if (!doc || !doc.head || doc.getElementById('lm-monetization-styles')) return;
    var style = doc.createElement('style');
    style.id = 'lm-monetization-styles';
    style.textContent = SCOPED_STYLES;
    doc.head.appendChild(style);
  }

  function mountMonetizationSlots(doc, configOverride, envOverride) {
    if (!doc || typeof doc.getElementById !== 'function') {
      return { partnerRendered: false, proReportRendered: false };
    }

    var partnerEl = doc.getElementById('partnerSlots');
    var proEl = doc.getElementById('proReportSlot');
    var partnerHtml = buildPartnerSlotsHtml(configOverride, envOverride);
    var proHtml = buildProReportSlotHtml(configOverride, envOverride);

    var partnerRendered = false;
    var proReportRendered = false;

    if (partnerEl) {
      if (partnerHtml) {
        partnerEl.innerHTML = partnerHtml;
        partnerEl.hidden = false;
        partnerRendered = true;
      } else {
        partnerEl.innerHTML = '';
        partnerEl.hidden = true;
      }
    }

    if (proEl) {
      if (proHtml) {
        proEl.innerHTML = proHtml;
        proEl.hidden = false;
        proReportRendered = true;
      } else {
        proEl.innerHTML = '';
        proEl.hidden = true;
      }
    }

    if (partnerRendered || proReportRendered) {
      ensureStyles(doc);
    }

    return {
      partnerRendered: partnerRendered,
      proReportRendered: proReportRendered
    };
  }

  return {
    PARTNER_VERTICALS: PARTNER_VERTICALS,
    MAX_PARTNER_CARDS: MAX_PARTNER_CARDS,
    DEFAULT_MONETIZATION_CONFIG: DEFAULT_MONETIZATION_CONFIG,
    PARTNER_DISCLOSURE: PARTNER_DISCLOSURE,
    PRO_REPORT_DISCLOSURE: PRO_REPORT_DISCLOSURE,
    isPartnerSlotsEnabled: isPartnerSlotsEnabled,
    isProReportSlotEnabled: isProReportSlotEnabled,
    validatePartnerOffer: validatePartnerOffer,
    validateProReportOffer: validateProReportOffer,
    getApprovedOffers: getApprovedOffers,
    buildPartnerSlotsHtml: buildPartnerSlotsHtml,
    buildProReportSlotHtml: buildProReportSlotHtml,
    mountMonetizationSlots: mountMonetizationSlots
  };
});
