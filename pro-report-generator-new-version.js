/*!
 * Longevity Modeler - Personalised Report generator (new version).
 *
 * Offline / draft prototype for an optional EUR 9 printable personalised report.
 * - Strictly flag-gated OFF by default (DEFAULT_CONFIG.proReportGeneratorEnabled = false).
 * - Zero payment keys, zero payment SDK, zero checkout. The price is display text only.
 * - Educational estimate only - not medical advice.
 * - The scoring engine below is copied verbatim from index.html on main, so every figure
 *   matches the live calculator 1:1 (checked by tests/pro-report-generator-new-version.test.js).
 * - Self-contained: no external dependencies. UMD: CommonJS, AMD or browser global.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    root.LongevityProReport = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_CONFIG = { proReportGeneratorEnabled: false, displayPriceEur: 9 };

  var DISCLAIMER = 'Educational estimate only — not medical advice';

  // ---------------------------------------------------------------------------
  // Calculation engine - copied verbatim from index.html (main b139996).
  // ---------------------------------------------------------------------------
  const LIFE_TABLE_MIN_AGE = 18;

  const LIFE_TABLE_EX = {
    male: [62.05, 61.07, 60.1, 59.13, 58.16, 57.19, 56.22, 55.25, 54.28, 53.31, 52.35, 51.38, 50.41, 49.45, 48.48, 47.52, 46.55, 45.59, 44.63, 43.67, 42.72, 41.76, 40.81, 39.85, 38.9, 37.96, 37.01, 36.07, 35.13, 34.19, 33.26, 32.33, 31.41, 30.49, 29.57, 28.66, 27.75, 26.85, 25.96, 25.07, 24.19, 23.32, 22.46, 21.6, 20.75, 19.92, 19.09, 18.28, 17.48, 16.69, 15.91, 15.15, 14.4, 13.67, 12.96, 12.26, 11.58, 10.92, 10.28, 9.66, 9.07, 8.49, 7.94, 7.41, 6.91, 6.43, 5.97, 5.55, 5.15, 4.77, 4.43, 4.13, 3.86, 3.63, 3.45, 3.32, 3.23, 3.15, 3.08, 3.0, 2.9, 2.77, 2.59, 2.36, 2.07, 1.7, 1.22, 0.5],
    female: [65.78, 64.8, 63.81, 62.82, 61.83, 60.84, 59.85, 58.86, 57.87, 56.89, 55.9, 54.91, 53.93, 52.95, 51.96, 50.98, 50.0, 49.02, 48.04, 47.06, 46.08, 45.11, 44.13, 43.16, 42.19, 41.22, 40.25, 39.29, 38.33, 37.37, 36.41, 35.46, 34.52, 33.57, 32.64, 31.71, 30.78, 29.86, 28.94, 28.03, 27.13, 26.23, 25.33, 24.45, 23.57, 22.7, 21.83, 20.97, 20.12, 19.28, 18.45, 17.63, 16.81, 16.01, 15.22, 14.44, 13.67, 12.92, 12.18, 11.46, 10.77, 10.09, 9.43, 8.8, 8.19, 7.62, 7.07, 6.54, 6.05, 5.6, 5.17, 4.77, 4.4, 4.07, 3.76, 3.49, 3.24, 3.01, 2.81, 2.63, 2.47, 2.32, 2.17, 2.01, 1.81, 1.54, 1.15, 0.5]
  };

  const BONUS_SCALING = 0.45;

  const optionValues = {
    cardio: { never: 0, '1-2': 1, '3-4': 2, '5plus': 3 },
    strength: { never: 0, '1-2': 1, '3-4': 2, '5plus': 3 },
    // Years, applied directly (not bonus-scaled). Paluch et al. 2022, Lancet Public Health
    // (15 cohorts, n=47,471): vs ~3,500 steps/day, HR 0.60 / 0.55 / 0.47 at ~5,800 / 7,800 / 10,900.
    // Converted with years ≈ ln(HR)/0.10 (Gompertz slope of CSO ILT 17) and taken at ~40%
    // because cardio/strength already credit exercise and step cohorts are observational.
    steps: { lt5k: -2, '5-8k': 0, '8-10k': 0.4, '10kplus': 1 },
    // Sauna: one Finnish cohort of 2,315 men (Laukkanen et al. 2015, JAMA Intern Med; 4-7/week vs 1/week
    // all-cause HR 0.60) and no meta-analysis, so it is taken at half its old points (max 1.5 -> 0.7 years).
    sauna: { never: 0, '1x': 0.5, '2-3': 1, '4plus': 1.5 },
    diet: { standard: 0, balanced: 1, mediterranean: 1.2, plant: 1, keto: 0.5 },
    vegetables: { lt2: 0, '2-3': 0.3, '4-5': 0.6, '6plus': 0.8 },
    processed: { daily: -1, several: -0.5, rarely: 0.35, never: 0.5 },
    water: { lt4: -0.4, '4-6': 0, '6-8': 0.2, '8plus': 0.35 },
    fish: { never: 0, '1x': 0.25, '2-3': 0.4, '4plus': 0.5 },
    sleepQuality: { poor: 0, fair: 0.4, good: 0.8, excellent: 0.8 },
    sleepConsistency: { veryIrregular: 0, somewhatIrregular: 0.4, mostly: 0.8, veryConsistent: 0.8 },
    // Years, applied directly (not bonus-scaled). Current smokers lose ~10 years vs never
    // smokers (Doll et al. 2004 BMJ; Jha et al. 2013 NEJM). Former-smoker values unchanged.
    smoking: { current: -10, former5: -2.5, formerRecent: -4.5, never: 0 },
    alcohol: { none: 0.8, light: 0.8, moderate: -0.4, heavy: -1.8 },
    stress: { veryHigh: -3, high: -2, moderate: 0, low: 0.8, veryLow: 1.5 },
    social: { isolated: -1, few: 0, moderate: 1, very: 2 },
    // Meditation, time in nature and moderate sun: no meta-analysis or large cohort with an all-cause
    // mortality estimate we could use, so the positive points are halved (conservative).
    meditation: { never: 0, occasionally: 0.1, weekly: 0.2, daily: 0.3 },
    nature: { rarely: 0, monthly: 0.1, weekly: 0.2, daily: 0.2 },
    sun: { minimal: 0, moderateScreen: 0.2, moderateNoScreen: 0.2, excessive: -0.5 },
    // General health checks: no effect on all-cause mortality (Krogsbøll et al. 2019, Cochrane CD009009:
    // 11 trials, 233,298 people, RR 1.00, 95% CI 0.97-1.03, high certainty).
    checkups: { never: 0, twoYears: 0, annual: 0, sixMonths: 0 },
    conditions: { none: 0, one: -1, twoThree: -1.5, fourPlus: -2 },
    // family, education, marital and income are in YEARS, applied directly (not bonus-scaled), with
    // years ~= ln(HR)/0.10 (Gompertz slope of CSO ILT 17), as for smoking and steps.
    // Parents' average age at death: Atkins et al. 2016, JACC (UK Biobank, n=186,151): all-cause HR 0.84
    // (mother) / 0.83 (father) per decade of survival beyond 70, adjusted for education, income, smoking,
    // alcohol, activity and BMI -> ~1.9 years per decade, centred on ~75 (UK Biobank parents' mean).
    // Taken at half: much of the benefit runs through blood pressure, cholesterol and heart disease, which
    // are scored separately, and pedigree heritability of lifespan is under 10% (Ruby et al. 2018, Genetics).
    family: { poor: -0.9, fair: 0, good: 0.7, excellent: 1.2 },
    // Education and income share one socioeconomic budget so they are not counted twice: low vs high SES
    // all-cause HR 1.26 after adjusting for the 25x25 risk factors (Stringhini et al. 2017, Lancet; 48 cohorts,
    // 1.7 million) -> ~2.3 years, split evenly. Education is linear in years of schooling (Balaj et al. 2024,
    // Lancet Public Health: 1.9% lower mortality per year), ~10/12/14/16/18 years.
    education: { lessHS: -0.3, highSchool: 0, someCollege: 0.3, bachelor: 0.6, graduate: 0.9 },
    // Wang et al. 2020, Global Health Research and Policy (21 cohorts, 7.9 million): vs married, never married
    // RR 1.67 men / 1.46 women, divorced 1.59 / 1.27, widowed 1.30 / 1.14. Those would be 1.3-5 years; kept at
    // the old effective values (married +0.7) because of health selection into marriage and overlap with
    // the social-connection question.
    marital: { single: -0.8, married: 0.7, divorced: -0.4, widowed: 0 },
    income: { poverty: -0.6, lowerMiddle: -0.3, middle: 0, upperMiddle: 0.3, high: 0.6 },
    diabetes: { none: 0, prediabetic: -1, type1: -2, type2controlled: -1.5, type2uncontrolled: -4 },
    bp: { normal: 0, elevated: -0.5, stage1: -1.5, stage2: -3 },
    cholesterol: { optimal: 0, borderline: -1, high: -3, medication: -1.5 },
    mentalHealth: { none: 0, mild: -0.5, moderate: -1.5, severe: -3 }
  };

  const ACTIVITY_PRESETS = {
    low: { cardio: 'never', strength: 'never', steps: 'lt5k' },
    some: { cardio: '1-2', strength: '1-2', steps: '5-8k' },
    regular: { cardio: '3-4', strength: '3-4', steps: '8-10k' },
    high: { cardio: '5plus', strength: '5plus', steps: '10kplus' }
  };

  const DEFAULT_INPUTS = {
    age: 35,
    gender: 'male',
    height: 175,
    weight: 72,
    sleepHours: 7.5,
    heart: 'no',
    cancer: 'no',
    selects: {
      cardio: '3-4',
      strength: '3-4',
      steps: '8-10k',
      sauna: '2-3',
      diet: 'balanced',
      vegetables: '4-5',
      processed: 'rarely',
      water: '8plus',
      fish: '1x',
      sleepQuality: 'good',
      sleepConsistency: 'mostly',
      smoking: 'never',
      alcohol: 'light',
      stress: 'moderate',
      social: 'moderate',
      meditation: 'daily',
      nature: 'weekly',
      sun: 'moderateScreen',
      checkups: 'annual',
      conditions: 'none',
      family: 'excellent',
      education: 'graduate',
      marital: 'married',
      income: 'middle',
      diabetes: 'none',
      bp: 'normal',
      cholesterol: 'optimal',
      mentalHealth: 'none'
    }
  };

  const DIRECT_YEAR_FACTORS = new Set(['smoking', 'steps', 'sleepHoursScore', 'family', 'education', 'marital', 'income']);

  const CHANGEABLE_FACTORS = new Set([
    'cardio', 'strength', 'steps', 'sauna',
    'diet', 'vegetables', 'processed', 'water', 'fish',
    'sleepHoursScore', 'sleepQuality', 'sleepConsistency',
    'smoking', 'alcohol', 'stress', 'social',
    'meditation', 'nature', 'sun',
    'checkups', 'conditions',
    'diabetes', 'bp', 'cholesterol', 'mentalHealth'
  ]);

  const categoryWeights = {
    activity: { max: 2.7, keys: ['cardio', 'strength', 'steps', 'sauna'] },
    nutrition: { max: 2.25, keys: ['diet', 'vegetables', 'processed', 'water', 'fish'] },
    sleep: { max: 1.35, keys: ['sleepHoursScore', 'sleepQuality', 'sleepConsistency'] },
    lifestyle: { max: 2.7, keys: ['smoking', 'alcohol', 'stress', 'social'] },
    wellness: { max: 0.9, keys: ['meditation', 'nature', 'sun'] },
    management: { max: 1.35, keys: ['checkups', 'conditions', 'family'] },
    socioeconomic: { max: 2.25, keys: ['education', 'marital', 'income'] },
    medical: { max: 10, keys: ['heart', 'cancer', 'diabetes', 'bp', 'cholesterol', 'mentalHealth'] }
  };

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function remainingLifeExpectancy(age, sex) {
    const table = LIFE_TABLE_EX[sex === 'female' ? 'female' : 'male'];
    const x = clamp(isFinite(age) ? age : 50, LIFE_TABLE_MIN_AGE, LIFE_TABLE_MIN_AGE + table.length - 1);
    const i = Math.floor(x) - LIFE_TABLE_MIN_AGE;
    const frac = x - Math.floor(x);
    const next = table[Math.min(i + 1, table.length - 1)];
    return table[i] + (next - table[i]) * frac;
  }

  function rawAgeEffectScale(age, sex) {
    return Math.min(1, remainingLifeExpectancy(age, sex) / remainingLifeExpectancy(50, sex));
  }

  function ageEffectScale(age, sex, totalAdjustment = 0) {
    const scale = rawAgeEffectScale(age, sex);
    if (!(totalAdjustment > 0) || !(age > 50)) return scale;
    const tableAge = (x) => x + remainingLifeExpectancy(x, sex);
    const here = tableAge(age);
    let best = here + scale * totalAdjustment;
    // Between whole ages the table is linear, so checking whole ages from 50 is enough.
    for (let y = 50; y < age; y += 1) {
      best = Math.max(best, tableAge(y) + rawAgeEffectScale(y, sex) * totalAdjustment);
    }
    return (best - here) / totalAdjustment;
  }

  function sleepHoursYears(hours) {
    if (!isFinite(hours) || hours <= 0) return 0;
    const shortPenalty = Math.max(0, 7 - hours) * 0.6;
    const longPenalty = Math.max(0, hours - 8) * 0.6;
    return -Math.min(2.5, shortPenalty + longPenalty);
  }

  function calculateHoursScore(hours) {
    if (!isFinite(hours)) return 0;
    if (hours >= 7 && hours <= 9) return 1;
    if (hours >= 6 && hours < 7) return 0.5;
    if (hours > 9 && hours <= 10) return 0.25;
    return 0;
  }

  function applyBonusScaling(impacts) {
    const scaled = {};
    Object.entries(impacts).forEach(([key, value]) => {
      scaled[key] = value > 0 ? value * BONUS_SCALING : value;
    });
    return scaled;
  }

  function sumAdjustment(impacts) {
    return Object.values(impacts).reduce((a, b) => a + b, 0);
  }

  function buildDiagnosis(values) {
    return {
      activity: values.cardio + values.strength + values.steps + values.sauna,
      nutrition: values.diet + values.vegetables + values.processed + values.water + values.fish,
      sleep: values.sleepHoursScore + values.sleepQuality + values.sleepConsistency,
      lifestyle: values.smoking + values.alcohol + values.stress + values.social,
      wellness: values.meditation + values.nature + values.sun,
      management: values.checkups + values.conditions + values.family,
      socioeconomic: values.education + values.marital + values.income,
      medical: values.heart + values.cancer + values.diabetes + values.bp + values.cholesterol + values.mentalHealth
    };
  }

  function clampLifespan(value) {
    return clamp(value, 40, 110);
  }

  function calculateRemainingYears(lifespan, currentAge) {
    return clamp(lifespan - currentAge, -10, 90);
  }

  function bmiAdjustmentYears(values) {
    if (values.bmiAnswered === false || !(values.height > 0) || !(values.weight > 0)) return 0;
    const bmi = values.weight / Math.pow(values.height / 100, 2);
    return bmi > 18.5 && bmi < 25 ? 1 : bmi >= 30 ? -2 : 0;
  }

  function buildBaseLifespan(values) {
    return values.age + remainingLifeExpectancy(values.age, values.sex) + bmiAdjustmentYears(values);
  }

  const LI_2018_E50_ALL_LOW_RISK = { female: 43.1, male: 37.6 };

  function positiveAdjustmentCap(sex) {
    const key = sex === 'female' ? 'female' : 'male';
    return LI_2018_E50_ALL_LOW_RISK[key] - remainingLifeExpectancy(50, key);
  }

  function capPositiveAdjustment(impacts, cap, otherYears = 0) {
    const total = sumAdjustment(impacts) + otherYears;
    if (!(total > cap)) return impacts;
    const keys = Object.keys(impacts);
    const positive = keys.reduce((acc, k) => acc + Math.max(0, impacts[k]), 0);
    if (!(positive > 0)) return impacts;
    const factor = Math.max(0, (positive - (total - cap)) / positive);
    const capped = {};
    keys.forEach((k) => { capped[k] = impacts[k] > 0 ? impacts[k] * factor : impacts[k]; });
    return capped;
  }

  function buildCategoryImpacts(values) {
    // Smoking, steps, sleep hours, family history, education, marital status and income are already
    // in years: keep them out of the bonus scaling.
    const impacts = applyBonusScaling(buildDiagnosis({
      ...values, smoking: 0, steps: 0, sleepHoursScore: 0, family: 0, education: 0, marital: 0, income: 0
    }));
    impacts.lifestyle += values.smoking;
    impacts.activity += values.steps;
    impacts.sleep += values.sleepHoursYears || 0;
    impacts.management += values.family || 0;
    impacts.socioeconomic += (values.education || 0) + (values.marital || 0) + (values.income || 0);
    // Li et al. 2018 cap (see positiveAdjustmentCap), applied after the habit sum and before the age
    // taper, floor and clamp. BMI counts towards it because Li's five factors include normal weight.
    const capped = capPositiveAdjustment(impacts, positiveAdjustmentCap(values.sex), bmiAdjustmentYears(values));
    const scale = ageEffectScale(values.age, values.sex, sumAdjustment(capped));
    Object.keys(capped).forEach((key) => { capped[key] *= scale; });
    return capped;
  }

  function computeLifespan(scored) {
    const impacts = buildCategoryImpacts(scored);
    const base = buildBaseLifespan(scored);
    // Never predict less than a quarter of the table's remaining years for this age.
    const floor = scored.age + 0.25 * remainingLifeExpectancy(scored.age, scored.sex);
    const lifespan = clampLifespan(Math.max(floor, base + sumAdjustment(impacts)));
    return { lifespan, impacts };
  }

  const NEUTRAL_UNTIL_ANSWERED = Object.keys(DEFAULT_INPUTS.selects)
    .filter((key) => !['smoking', 'cardio', 'strength', 'steps'].includes(key));

  // ---------------------------------------------------------------------------
  // Profile -> scored inputs. Mirrors collectInputs() + neutralizeUnanswered() in index.html:
  //   - activityLevel (first screen) sets cardio / strength / steps via ACTIVITY_PRESETS;
  //   - a refine answer for cardio / strength / steps overrides the preset value;
  //   - refine questions that were not answered score 0 (neutral);
  //   - BMI counts only when height or weight was answered in the refine form;
  //   - heart / cancer radios default to "no" (0).
  // Profile shape:
  //   { label, age, sex: 'male'|'female', smoking, sleepHours, activityLevel,
  //     refine: { <selectId>: <optionValue>, ... }, height, weight, heart: 'yes'|'no', cancer: 'yes'|'no' }
  // ---------------------------------------------------------------------------
  var FIRST_SCREEN_KEYS = ['smoking', 'cardio', 'strength', 'steps'];

  function num(v) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function optionScore(id, value) {
    if (value === undefined || value === null || value === '') return 0;
    var table = optionValues[id];
    return table && Object.prototype.hasOwnProperty.call(table, value) ? table[value] : 0;
  }

  function scoreProfile(profile) {
    var p = profile || {};
    var refine = p.refine && typeof p.refine === 'object' ? p.refine : {};
    var answered = function (key) {
      return Object.prototype.hasOwnProperty.call(refine, key) && refine[key] !== undefined && refine[key] !== null && refine[key] !== '';
    };
    var preset = Object.prototype.hasOwnProperty.call(ACTIVITY_PRESETS, p.activityLevel) ? ACTIVITY_PRESETS[p.activityLevel] : null;
    var sleepHours = num(p.sleepHours);
    var values = {
      age: num(p.age),
      sex: p.sex === 'female' ? 'female' : 'male',
      height: num(p.height),
      weight: num(p.weight),
      sleepHours: sleepHours,
      sleepHoursScore: calculateHoursScore(sleepHours),
      sleepHoursYears: sleepHoursYears(sleepHours),
      smoking: optionScore('smoking', p.smoking),
      heart: p.heart === 'yes' ? -3 : 0,
      cancer: p.cancer === 'yes' ? -2 : 0
    };
    ['cardio', 'strength', 'steps'].forEach(function (key) {
      values[key] = answered(key) ? optionScore(key, refine[key]) : (preset ? optionScore(key, preset[key]) : 0);
    });
    NEUTRAL_UNTIL_ANSWERED.forEach(function (key) {
      values[key] = answered(key) ? optionScore(key, refine[key]) : 0;
    });
    var heightAnswered = p.height !== undefined && p.height !== null && p.height !== '';
    var weightAnswered = p.weight !== undefined && p.weight !== null && p.weight !== '';
    values.bmiAnswered = heightAnswered || weightAnswered;
    return values;
  }

  function runEngine(scored) {
    var out = computeLifespan(scored);
    return {
      lifespan: out.lifespan,
      remaining: calculateRemainingYears(out.lifespan, scored.age),
      impacts: out.impacts,
      base: buildBaseLifespan(scored),
      tableBaseline: scored.age + remainingLifeExpectancy(scored.age, scored.sex),
      bmiYears: bmiAdjustmentYears(scored),
      totalAdjustment: sumAdjustment(out.impacts),
      scored: scored
    };
  }

  // Compute the model result for a profile with the embedded engine (same as the live site).
  function computeModelResult(profile) {
    return runEngine(scoreProfile(profile));
  }

  // "Improved scenario": move the changeable lifestyle levers the calculator itself ranks in
  // buildImprovements() to that function's own target values, then re-run the same engine.
  // Non-changeable answers (family, education, marital status, income), age, sex and BMI stay as entered.
  var IMPROVED_TARGETS = {
    cardio: { value: '5plus' }, strength: { value: '5plus' }, steps: { value: '10kplus' }, sauna: { value: '4plus' },
    diet: { value: 'mediterranean' }, vegetables: { value: '6plus' }, processed: { value: 'never' },
    water: { value: '8plus' }, fish: { value: '4plus' },
    sleepQuality: { value: 'excellent' }, sleepConsistency: { value: 'veryConsistent' },
    alcohol: { value: 'light' }, stress: { value: 'veryLow' }, social: { value: 'very' },
    meditation: { value: 'daily' }, nature: { value: 'daily' }, sun: { value: 'moderateScreen' },
    conditions: { value: 'none' }, diabetes: { value: 'none' }, bp: { value: 'normal' },
    cholesterol: { value: 'optimal' }, mentalHealth: { value: 'none' }
  };

  function buildImprovedScored(scored) {
    var s = Object.assign({}, scored);
    Object.keys(IMPROVED_TARGETS).forEach(function (key) {
      if (!CHANGEABLE_FACTORS.has(key)) return;
      var target = optionScore(key, IMPROVED_TARGETS[key].value);
      // Only move a lever towards the target; never make an answer worse.
      if (target > (s[key] || 0)) s[key] = target;
    });
    // Smoking: current smoker -> former (5+ years), as buildImprovements() models the quit lever.
    if (s.smoking === optionValues.smoking.current) s.smoking = optionValues.smoking.former5;
    // Sleep hours: 7-8h carries no penalty in sleepHoursYears().
    if ((s.sleepHoursYears || 0) < 0) {
      s.sleepHours = 7.5;
      s.sleepHoursScore = calculateHoursScore(7.5);
      s.sleepHoursYears = sleepHoursYears(7.5);
    }
    return s;
  }

  function computeImprovedResult(profile) {
    return runEngine(buildImprovedScored(scoreProfile(profile)));
  }

  // ---------------------------------------------------------------------------
  // Feature flag
  // ---------------------------------------------------------------------------
  function isProReportGeneratorEnabled(options) {
    var o = options || {};
    if (o.enabled === true) return true;
    if (o.enabled === false) return false;
    if (o.config && o.config.proReportGeneratorEnabled === true) return true;
    var g = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : null);
    if (g && g.LONGEVITY_PRO_REPORT_ENABLED === true) return true;
    return DEFAULT_CONFIG.proReportGeneratorEnabled === true;
  }

  // ---------------------------------------------------------------------------
  // HTML helpers
  // ---------------------------------------------------------------------------
  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt1(n) { return isFinite(n) ? Number(n).toFixed(1) : '—'; }
  function fmtSigned(n) {
    if (!isFinite(n)) return '—';
    var v = Number(n);
    if (Math.abs(v) < 0.05) return '0.0';
    return (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1);
  }

  var LABELS = {
    age: 'Age', sex: 'Sex', smoking: 'Smoking status', sleepHours: 'Sleep hours', activityLevel: 'Exercise / activity',
    cardio: 'Cardio exercise', strength: 'Strength training', steps: 'Daily steps', sauna: 'Sauna', diet: 'Diet',
    vegetables: 'Vegetables', processed: 'Processed food', water: 'Water', fish: 'Fish', sleepQuality: 'Sleep quality',
    sleepConsistency: 'Sleep consistency', alcohol: 'Alcohol', stress: 'Stress', social: 'Social connections',
    meditation: 'Meditation', nature: 'Time in nature', sun: 'Sun exposure', checkups: 'Health check-ups',
    conditions: 'Chronic conditions', family: 'Family longevity', education: 'Education', marital: 'Marital status',
    income: 'Income', diabetes: 'Diabetes', bp: 'Blood pressure', cholesterol: 'Cholesterol', mentalHealth: 'Mental health',
    height: 'Height (cm)', weight: 'Weight (kg)', heart: 'Heart disease history', cancer: 'Cancer history'
  };
  var VALUE_LABELS = {
    male: 'Male', female: 'Female', never: 'Never', former5: 'Former (5+ years)', formerRecent: 'Former (under 5 years)',
    current: 'Current', low: 'Little or none', some: 'Some (1-2 days / week)', regular: 'Regular (3-4 days / week)',
    high: 'Frequent (5+ days / week)', yes: 'Yes', no: 'No'
  };
  var CATEGORY_LABELS = {
    activity: 'Activity', nutrition: 'Nutrition', sleep: 'Sleep', lifestyle: 'Smoking, alcohol, stress & social',
    wellness: 'Wellness habits', management: 'Health management & family', socioeconomic: 'Socioeconomic',
    medical: 'Medical history'
  };

  var FIELD_VALUE_LABELS = {
    stress: { veryHigh: 'Very high', high: 'High', moderate: 'Moderate', low: 'Low', veryLow: 'Very low' },
    bp: { normal: 'Normal', elevated: 'Elevated', stage1: 'Stage 1', stage2: 'Stage 2' },
    conditions: { none: 'None', one: 'One', twoThree: 'Two or three', fourPlus: 'Four or more' },
    steps: { lt5k: 'Under 5,000', '5-8k': '5,000-8,000', '8-10k': '8,000-10,000', '10kplus': '10,000+' },
    vegetables: { lt2: 'Under 2 servings', '2-3': '2-3 servings', '4-5': '4-5 servings', '6plus': '6+ servings' }
  };

  function pretty(v, key) {
    if (v === undefined || v === null || v === '') return 'Not answered';
    var field = key && FIELD_VALUE_LABELS[key];
    if (field && Object.prototype.hasOwnProperty.call(field, v)) return field[v];
    if (Object.prototype.hasOwnProperty.call(VALUE_LABELS, v)) return VALUE_LABELS[v];
    var s = String(v).replace(/([a-z])([A-Z])/g, '$1 $2');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function inputRows(profile) {
    var p = profile || {};
    var refine = p.refine && typeof p.refine === 'object' ? p.refine : {};
    var rows = [];
    var add = function (key, value, note) {
      rows.push('<tr><th scope="row">' + escapeHtml(LABELS[key] || key) + '</th><td>' + escapeHtml(value) + '</td><td>' + escapeHtml(note || '') + '</td></tr>');
    };
    add('age', isFinite(num(p.age)) && p.age !== undefined && p.age !== '' ? String(num(p.age)) : 'Not answered', '');
    add('sex', p.sex === 'female' ? 'Female' : (p.sex === 'male' ? 'Male' : 'Not answered (male table used)'), '');
    add('smoking', pretty(p.smoking), '');
    add('sleepHours', p.sleepHours === undefined || p.sleepHours === '' ? 'Not answered' : String(num(p.sleepHours)), '');
    add('activityLevel', pretty(p.activityLevel), '');
    Object.keys(DEFAULT_INPUTS.selects).forEach(function (key) {
      if (key === 'smoking') return;
      var has = Object.prototype.hasOwnProperty.call(refine, key) && refine[key] !== undefined && refine[key] !== null && refine[key] !== '';
      if (FIRST_SCREEN_KEYS.indexOf(key) !== -1 && !has) return;
      add(key, has ? pretty(refine[key], key) : 'Not answered', has ? '' : 'Counted as neutral');
    });
    var hA = p.height !== undefined && p.height !== null && p.height !== '';
    var wA = p.weight !== undefined && p.weight !== null && p.weight !== '';
    add('height', hA ? String(num(p.height)) : 'Not answered', hA ? '' : 'BMI counted as neutral');
    add('weight', wA ? String(num(p.weight)) : 'Not answered', wA ? '' : 'BMI counted as neutral');
    ['heart', 'cancer'].forEach(function (key) {
      add(key, p[key] === 'yes' ? 'Yes' : 'No', '');
    });
    return rows.join('\n');
  }

  var PRINT_CSS = [
    '@page { size: A4; margin: 16mm 15mm; }',
    'html { color-scheme: light; }',
    'body { margin: 0; background: #fff; color: #111; font: 11pt/1.45 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }',
    'main { max-width: 180mm; margin: 0 auto; padding: 8mm 0; }',
    'h1 { font-size: 20pt; margin: 0 0 4pt; color: #0b2545; }',
    'h2 { font-size: 14pt; margin: 18pt 0 6pt; color: #0b2545; border-bottom: 1px solid #0b2545; padding-bottom: 2pt; }',
    'p { margin: 4pt 0 8pt; }',
    '.muted { color: #333; font-size: 9.5pt; }',
    '.sample { border: 2px solid #0b2545; padding: 4pt 8pt; display: inline-block; font-weight: 700; }',
    '.disclaimer { border: 2px solid #111; padding: 6pt 8pt; font-weight: 700; margin: 8pt 0; }',
    '.headline { font-size: 26pt; font-weight: 700; color: #0b2545; }',
    'table { width: 100%; border-collapse: collapse; margin: 6pt 0 10pt; font-size: 10pt; }',
    'caption { text-align: left; font-weight: 700; margin-bottom: 3pt; }',
    'th, td { border: 1px solid #555; padding: 3pt 5pt; text-align: left; vertical-align: top; }',
    'thead th { background: #e6ecf5; color: #0b2545; }',
    'tbody th { font-weight: 600; }',
    'td.num, th.num { text-align: right; white-space: nowrap; }',
    'section { break-inside: avoid; page-break-inside: avoid; }',
    '.page-break { break-before: page; page-break-before: always; }',
    'a { color: #0b2545; }',
    '.print-hint { margin: 8pt 0; }',
    '@media print {',
    '  body { background: #fff; color: #000; }',
    '  main { max-width: none; padding: 0; }',
    '  .print-hint, .no-print { display: none !important; }',
    '  thead { display: table-header-group; }',
    '  tr { break-inside: avoid; page-break-inside: avoid; }',
    '  h1, h2 { break-after: avoid; page-break-after: avoid; }',
    '}'
  ].join('\n');

  function categoryRows(result) {
    return Object.keys(CATEGORY_LABELS).map(function (key) {
      var v = result.impacts && isFinite(result.impacts[key]) ? result.impacts[key] : 0;
      return '<tr><th scope="row">' + escapeHtml(CATEGORY_LABELS[key]) + '</th><td class="num">' + fmtSigned(v) + '</td></tr>';
    }).join('\n');
  }

  /**
   * Build the printable A4 report HTML.
   * @param {object} profile   user inputs (see scoreProfile)
   * @param {object} modelResult optional result from the site engine ({ lifespan, remaining, impacts });
   *                             when omitted, the embedded copy of the engine computes it.
   * @param {object} options   { enabled, config, title, sample, improvedResult }
   * @returns {string|null}    full HTML document, or null when the feature flag is OFF.
   */
  function buildPersonalisedReportHtml(profile, modelResult, options) {
    var o = options || {};
    if (!isProReportGeneratorEnabled(o)) return null;
    var p = profile || {};
    var current = modelResult && isFinite(modelResult.lifespan) ? normaliseResult(modelResult, p) : computeModelResult(p);
    var improved = o.improvedResult && isFinite(o.improvedResult.lifespan) ? normaliseResult(o.improvedResult, p) : computeImprovedResult(p);
    var title = o.title ? String(o.title) : 'Personalised Longevity Report';
    var label = p.label ? String(p.label) : 'Your profile';
    var diff = improved.lifespan - current.lifespan;

    var html = [];
    html.push('<!DOCTYPE html>');
    html.push('<html lang="en">');
    html.push('<head>');
    html.push('<meta charset="utf-8">');
    html.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
    html.push('<meta name="robots" content="noindex, nofollow">');
    html.push('<title>' + escapeHtml(title) + ' | Longevity Modeler</title>');
    html.push('<style>');
    html.push(PRINT_CSS);
    html.push('</style>');
    html.push('</head>');
    html.push('<body>');
    html.push('<main>');
    html.push('<h1>' + escapeHtml(title) + '</h1>');
    if (o.sample) html.push('<p class="sample">Sample profile — for demonstration only</p>');
    html.push('<p class="muted">Profile: ' + escapeHtml(label) + ' · Longevity Modeler · Display price €' + escapeHtml(DEFAULT_CONFIG.displayPriceEur) + ' (prototype: no checkout, no payment)</p>');
    html.push('<p class="disclaimer" role="note">' + escapeHtml(DISCLAIMER) + '. Figures are model estimates from the answers entered and population life tables; they are not a diagnosis, prognosis or prediction for any individual.</p>');
    html.push('<p class="print-hint no-print">Use your browser\'s Print command and choose "Save as PDF" to keep a copy.</p>');

    html.push('<section aria-labelledby="summary-h">');
    html.push('<h2 id="summary-h">Your estimate</h2>');
    html.push('<p><span class="headline">' + fmt1(current.lifespan) + ' years</span> estimated lifespan</p>');
    html.push('<table>');
    html.push('<caption>Estimate summary</caption>');
    html.push('<thead><tr><th scope="col">Measure</th><th scope="col" class="num">Years</th></tr></thead>');
    html.push('<tbody>');
    html.push('<tr><th scope="row">Estimated lifespan (Longevity Modeler)</th><td class="num">' + fmt1(current.lifespan) + '</td></tr>');
    html.push('<tr><th scope="row">Estimated years remaining</th><td class="num">' + fmt1(current.remaining) + '</td></tr>');
    html.push('<tr><th scope="row">Life-table baseline for this age and sex (age + remaining life expectancy)</th><td class="num">' + fmt1(current.tableBaseline) + '</td></tr>');
    html.push('<tr><th scope="row">BMI adjustment</th><td class="num">' + fmtSigned(current.bmiYears) + '</td></tr>');
    html.push('<tr><th scope="row">Total lifestyle and health adjustment (after caps and age taper)</th><td class="num">' + fmtSigned(current.totalAdjustment) + '</td></tr>');
    html.push('</tbody>');
    html.push('</table>');
    html.push('</section>');

    html.push('<section aria-labelledby="inputs-h">');
    html.push('<h2 id="inputs-h">Your inputs</h2>');
    html.push('<table>');
    html.push('<caption>Answers used for this report</caption>');
    html.push('<thead><tr><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">Note</th></tr></thead>');
    html.push('<tbody>');
    html.push(inputRows(p));
    html.push('</tbody>');
    html.push('</table>');
    html.push('</section>');

    html.push('<section aria-labelledby="factors-h" class="page-break">');
    html.push('<h2 id="factors-h">Lifestyle factor breakdown</h2>');
    html.push('<p>Each category\'s effect in years, exactly as the Longevity Modeler calculator scores it (positive points scaled, capped, then tapered for age).</p>');
    html.push('<table>');
    html.push('<caption>Category impacts on the estimate</caption>');
    html.push('<thead><tr><th scope="col">Category</th><th scope="col" class="num">Effect (years)</th></tr></thead>');
    html.push('<tbody>');
    html.push(categoryRows(current));
    html.push('<tr><th scope="row">Total</th><td class="num">' + fmtSigned(current.totalAdjustment) + '</td></tr>');
    html.push('</tbody>');
    html.push('</table>');
    html.push('</section>');

    html.push('<section aria-labelledby="scenario-h">');
    html.push('<h2 id="scenario-h">Scenario comparison</h2>');
    html.push('<p>The improved scenario moves the changeable lifestyle answers to the calculator\'s own best target values and re-runs the same engine. Age, sex, BMI and non-changeable answers stay as entered.</p>');
    html.push('<table>');
    html.push('<caption>Current profile vs improved scenario</caption>');
    html.push('<thead><tr><th scope="col">Measure</th><th scope="col" class="num">Current profile</th><th scope="col" class="num">Improved scenario</th><th scope="col" class="num">Difference</th></tr></thead>');
    html.push('<tbody>');
    html.push('<tr><th scope="row">Estimated lifespan (years)</th><td class="num">' + fmt1(current.lifespan) + '</td><td class="num">' + fmt1(improved.lifespan) + '</td><td class="num">' + fmtSigned(diff) + '</td></tr>');
    html.push('<tr><th scope="row">Estimated years remaining</th><td class="num">' + fmt1(current.remaining) + '</td><td class="num">' + fmt1(improved.remaining) + '</td><td class="num">' + fmtSigned(improved.remaining - current.remaining) + '</td></tr>');
    Object.keys(CATEGORY_LABELS).forEach(function (key) {
      var a = current.impacts[key] || 0, b = improved.impacts[key] || 0;
      html.push('<tr><th scope="row">' + escapeHtml(CATEGORY_LABELS[key]) + ' (years)</th><td class="num">' + fmtSigned(a) + '</td><td class="num">' + fmtSigned(b) + '</td><td class="num">' + fmtSigned(b - a) + '</td></tr>');
    });
    html.push('</tbody>');
    html.push('</table>');
    html.push('</section>');

    html.push('<section aria-labelledby="method-h">');
    html.push('<h2 id="method-h">How this estimate is calculated</h2>');
    html.push('<p>The starting point is your current age plus the remaining life expectancy for that age and sex from the CSO Irish Life Tables No. 17 (2015–2017). Each lifestyle and health answer adds or subtracts years using the same scoring as the free Longevity Modeler calculator: some factors are scored directly in years, positive habit points are scaled down, the total positive adjustment is capped, and effects shrink with age in proportion to remaining life expectancy. Optional questions left unanswered count as neutral. The result is limited to the calculator\'s 40–110 year range.</p>');
    html.push('<p class="muted">Life tables describe averages for a population, not individuals. Study links behind the scoring are listed on longevitymodeler.com.</p>');
    html.push('</section>');

    html.push('<section aria-labelledby="disclaimer-h">');
    html.push('<h2 id="disclaimer-h">Disclaimer</h2>');
    html.push('<p class="disclaimer" role="note">' + escapeHtml(DISCLAIMER) + '. This report is for general information only. It does not replace advice from a qualified health professional.</p>');
    html.push('</section>');
    html.push('</main>');
    html.push('</body>');
    html.push('</html>');
    return html.join('\n');
  }

  function normaliseResult(r, profile) {
    var scored = r.scored || scoreProfile(profile);
    var impacts = r.impacts || {};
    var age = isFinite(r.age) ? r.age : scored.age;
    return {
      lifespan: r.lifespan,
      remaining: isFinite(r.remaining) ? r.remaining : calculateRemainingYears(r.lifespan, age),
      impacts: impacts,
      tableBaseline: isFinite(r.tableBaseline) ? r.tableBaseline : age + remainingLifeExpectancy(age, scored.sex),
      bmiYears: isFinite(r.bmiYears) ? r.bmiYears : bmiAdjustmentYears(scored),
      totalAdjustment: isFinite(r.totalAdjustment) ? r.totalAdjustment : sumAdjustment(impacts),
      scored: scored
    };
  }

  // UI hook: returns the action button HTML only when the flag is ON, otherwise null.
  function renderProReportAction(options) {
    if (!isProReportGeneratorEnabled(options)) return null;
    return '<button type="button" class="pro-report-action" data-pro-report-action>Print personalised report (€' +
      escapeHtml(DEFAULT_CONFIG.displayPriceEur) + ', prototype)</button>';
  }

  /**
   * Open the report in a clean print-ready window and trigger print. Blocked (returns false) when OFF.
   * @param {string} html report HTML from buildPersonalisedReportHtml
   * @param {Window} win  optional host window (defaults to global window)
   * @param {object} options flag options
   */
  function openPrintableReport(html, win, options) {
    if (!isProReportGeneratorEnabled(options)) return false;
    if (typeof html !== 'string' || !html) return false;
    var host = win || (typeof window !== 'undefined' ? window : null);
    if (!host || typeof host.open !== 'function') return false;
    var w = host.open('', '_blank');
    if (!w) return false;
    w.document.open();
    w.document.write(html);
    w.document.close();
    if (typeof w.focus === 'function') w.focus();
    if (typeof w.print === 'function') w.print();
    return w;
  }

  return {
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    DISCLAIMER: DISCLAIMER,
    isProReportGeneratorEnabled: isProReportGeneratorEnabled,
    renderProReportAction: renderProReportAction,
    openPrintableReport: openPrintableReport,
    buildPersonalisedReportHtml: buildPersonalisedReportHtml,
    computeModelResult: computeModelResult,
    computeImprovedResult: computeImprovedResult,
    scoreProfile: scoreProfile,
    escapeHtml: escapeHtml,
    engine: {
      optionValues: optionValues,
      ACTIVITY_PRESETS: ACTIVITY_PRESETS,
      computeLifespan: computeLifespan,
      calculateRemainingYears: calculateRemainingYears,
      remainingLifeExpectancy: remainingLifeExpectancy
    }
  };
});
