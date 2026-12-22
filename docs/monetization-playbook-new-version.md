# Longevity Modeler — Monetisation Playbook (New Version)

**Site:** `longevitymodeler.com`  
**Status:** Draft architecture — **all new monetisation hooks are strictly OFF by default** pending owner approval.  
**Core Trust Rule:** The longevity calculator, full refine form, and free 4-week habit plan (`Get my plan`) remain **100% free, ungated, and without an email wall**.

---

## 1. Existing Baseline on `longevitymodeler.com`

- **Free core product:** Life-expectancy calculator (CSO Irish Life Tables baseline + lifestyle adjustments) and free printable/downloadable 4-week habit plan (`plan.js`).
- **Habit tools (`products.js`):** Amazon Associates catalog (`longevitymode-20`) restricted strictly to move, sleep, and BMI habit gaps (never smoking, diet, supplements, or medical chips).
- **Display ads:** Consent-gated Adsterra native banner (only loads after advertising consent).

---

## 2. Track 1 — High-Trust Partner & Sponsor Slots (Flag-Gated)

**Implementation:** `partner-slots.js` mounted into `#partnerSlots` (hidden by default).  
**Flag:** `window.LONGEVITY_MONETIZATION_CONFIG.partnerSlotsEnabled === true` (or `PARTNER_SLOTS_ENABLED=true` in build/test environments) **and** a non-empty `approvedOffers` array.

### Approved High-Relevance Verticals
1. **`blood-biomarkers` — At-Home Blood Biomarker & Metabolic Labs**
   - Relevance: Visitors who complete the refine form and see metabolic/cardiovascular levers often want baseline blood markers (lipids, HbA1c, hs-CRP, vitamin D) to discuss with their own doctor.
2. **`wearables-tracking` — Sleep, HRV & Activity Wearables**
   - Relevance: Visitors whose top levers are sleep consistency, cardio, or daily steps often look for objective habit tracking.
3. **`preventive-checkup` — Preventive VO2 Max, DEXA & Health Checkup Clinics**
   - Relevance: High-intent longevity readers interested in body composition (DEXA) or cardiorespiratory fitness (VO2 max) testing.

### Non-Negotiable Editorial Independence & Compliance Rules
- **Clear labelling:** Every card carries a visible `Sponsored partner` badge and section-level `Sponsored` pill.
- **Link attributes:** Every outbound partner link enforces `target="_blank"` and `rel="sponsored noopener noreferrer"`.
- **Independence disclosure:** Every rendered partner section displays:  
  *"Sponsored — independent of model calculations. Partner links do not affect your estimate or habit rankings. Educational only, not medical advice."*
- **Hard exclusions:**
  - Never promote smoking/nicotine products, prescription drugs, or supplements with unverified longevity claims.
  - Never claim a doctor, clinician, or medical board reviewed, built, or endorsed the calculator or any partner.
  - Never use personal names or personal contact details in site copy or disclosures.
  - Maximum of 3 partner cards rendered so the results page stays calm and uncluttered.

---

## 3. Track 2 — Optional Paid Digital Product ("Pro Deep-Dive Longevity Report")

**Implementation:** `partner-slots.js` mounted into `#proReportSlot` (hidden by default).  
**Flag:** `window.LONGEVITY_MONETIZATION_CONFIG.proReportSlotEnabled === true` (or `PRO_REPORT_SLOT_ENABLED=true`) **and** an owner-approved `proReportOffer` object with a valid `https://` checkout or waitlist URL.

### Product Concept (Trust-Preserving)
- **What stays free forever:** The instant lifespan estimate, refine form, top 3 levers, and the existing `Get my plan` 4-week printable/downloadable summary (`plan.js`).
- **What an optional one-off paid add-on could offer:**
  - Formatted multi-page printable PDF Longevity Action Plan.
  - Side-by-side multi-scenario comparison (e.g., Baseline vs Scenario A vs Scenario B across sleep, cardio, strength, and smoking/alcohol changes).
  - 12-week habit tracker worksheet and quarterly re-test log (educational self-tracking only, not medical advice).
- **Checkout path (only after owner approval):** Hosted checkout link (e.g. Stripe Checkout, Paddle, or Lemon Squeezy) with clear one-off pricing, EU/Irish VAT handling, and refund policy. No payment processor or price is configured in this draft PR.

---

## 4. Owner-Approval Checklist (Required Before Enabling Anything)

Nothing goes live until the owner signs off on every item below:

- [ ] **Commercial partner vetted & agreement signed** (affiliate terms or direct sponsor terms confirmed in writing).
- [ ] **Partner offer entries verified:** Real `https://` destination URLs, accurate regional availability (e.g. IE/EU/UK/US), plain-English copy with zero lifespan promises or medical claims.
- [ ] **Privacy & disclosure check:** Confirm `privacy.html` and `terms.html` cover any affiliate/sponsor disclosure and confirm whether consent gating is needed for any partner tracking parameters.
- [ ] **Paid report terms approved (if enabling Track 2):** Final one-off price, payment provider, VAT/tax handling, delivery mechanism, and refund policy confirmed by owner.
- [ ] **Brand-only check:** Confirm zero personal names, zero personal phone numbers, and zero doctor/clinician/accountant endorsement claims.
- [ ] **Controlled rollout:** Flip `partnerSlotsEnabled` or `proReportSlotEnabled` in a separate owner-approved PR, verify live HTTPS 200 and visual layout on desktop and mobile, and monitor bounce/plan-usage metrics to confirm zero trust erosion.
