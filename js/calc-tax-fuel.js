/* 자동차세(연납) · 내연기관 vs 전기차 유류비 비교 로직 (순수 함수) */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  else { root.CarCost = root.CarCost || {}; for (var k in api) { root.CarCost[k] = api[k]; } }
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function num(v, d) {
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(/,/g, ''));
    return isFinite(n) ? n : (d || 0);
  }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  var MONTH_START = [0, 1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];

  /**
   * 비영업용 승용차 자동차세(지방교육세 포함) 연세액.
   * @param {Object} p cc, regYear, taxYear, isEV
   */
  function carTax(p) {
    p = p || {};
    var taxYear = Math.round(num(p.taxYear, 2026));
    var regYear = Math.round(num(p.regYear, taxYear));
    var cc = Math.max(0, num(p.cc));
    var isEV = !!p.isEV;

    if (isEV) {
      return {
        ok: true,
        isEV: true,
        cc: 0,
        rate: 0,
        base: 100000,
        ageYears: 0,
        ageDiscountPct: 0,
        edu: 30000,
        annual: 130000,
        half: 65000,
        taxYear: taxYear,
        regYear: regYear
      };
    }
    if (cc <= 0) { return { ok: false, error: 'cc' }; }

    var rate = cc <= 1000 ? 80 : (cc <= 1600 ? 140 : 200);
    var ageYears = Math.max(1, taxYear - regYear + 1);
    var pct = ageYears < 3 ? 0 : Math.min((ageYears - 2) * 5, 50);
    var baseRaw = cc * rate;
    var base = Math.floor(baseRaw * (1 - pct / 100));
    var edu = Math.floor(base * 0.3);
    var annual = base + edu;

    return {
      ok: true,
      isEV: false,
      cc: cc,
      rate: rate,
      baseRaw: baseRaw,
      base: base,
      ageYears: ageYears,
      ageDiscountPct: pct,
      edu: edu,
      annual: annual,
      half: Math.floor(annual / 2),
      taxYear: taxYear,
      regYear: regYear
    };
  }

  /**
   * 연납 시기별 공제액. 월은 1·3·6·9만 지원.
   */
  function prepay(p) {
    p = p || {};
    var annual = Math.max(0, num(p.annual));
    var year = Math.round(num(p.taxYear, 2026));
    var month = Math.round(num(p.month, 1));
    var pick = calcPrepayMonth(annual, month, year);
    return {
      ok: annual > 0 && !!pick,
      annual: annual,
      year: year,
      month: month,
      deduction: pick ? pick.deduction : 0,
      paid: pick ? pick.paid : annual,
      effectiveRate: pick ? pick.effectiveRate : 0,
      periodDays: pick ? pick.periodDays : 0,
      totalDays: pick ? pick.totalDays : (isLeap(year) ? 366 : 365),
      rows: [1, 3, 6, 9].map(function (m) { return calcPrepayMonth(annual, m, year); })
    };
  }

  function calcPrepayMonth(annual, month, year) {
    if (!annual) { return null; }
    var totalDays = isLeap(year) ? 366 : 365;
    var startIdx = month + 1;
    if (startIdx > 12) { return null; }
    var start = MONTH_START[startIdx] + ((isLeap(year) && month >= 2) ? 1 : 0);
    var periodDays = totalDays - start + 1;
    var baseAmount = month === 9 ? annual / 2 : annual;
    var deduction = Math.floor(baseAmount * (periodDays / totalDays) * 0.05);
    var paid = annual - deduction;
    return {
      month: month,
      label: month + '월 연납',
      periodDays: periodDays,
      totalDays: totalDays,
      deduction: deduction,
      paid: paid,
      effectiveRate: annual > 0 ? (deduction / annual) * 100 : 0
    };
  }

  /**
   * 내연기관(휘발유·하이브리드)과 전기차의 연간 에너지 비용 비교.
   * @param {Object} p annualKm, gasPrice, gasKmPerL, evEfficiency, elecPrice
   */
  function fuelCompare(p) {
    p = p || {};
    var km = Math.max(0, num(p.annualKm, 15000));
    var gasPrice = Math.max(0, num(p.gasPrice, 1847));
    var gasKmPerL = Math.max(0.1, num(p.gasKmPerL, 12));
    var evEff = Math.max(0.1, num(p.evEfficiency, 5.5));
    var elecPrice = Math.max(0, num(p.elecPrice, 300));

    var gasCost = km / gasKmPerL * gasPrice;
    var evCost = km / evEff * elecPrice;
    var saving = gasCost - evCost;

    return {
      ok: km > 0,
      annualKm: km,
      gasCost: gasCost,
      evCost: evCost,
      gasPerKm: km > 0 ? gasCost / km : 0,
      evPerKm: km > 0 ? evCost / km : 0,
      saving: saving,
      savingPct: gasCost > 0 ? (saving / gasCost) * 100 : 0,
      fiveYearGas: gasCost * 5,
      fiveYearEv: evCost * 5,
      fiveYearSaving: saving * 5,
      gasLitres: km / gasKmPerL,
      evKwh: km / evEff
    };
  }

  return {
    carTax: carTax,
    prepay: prepay,
    fuelCompare: fuelCompare,
    isLeap: isLeap
  };
});
