/* 타이어 규격 해석 · 교체 계획 로직 (순수 함수) */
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

  var LOAD_INDEX = {
    60: 250, 61: 257, 62: 265, 63: 272, 64: 280, 65: 290, 66: 300, 67: 307, 68: 315, 69: 325,
    70: 335, 71: 345, 72: 355, 73: 365, 74: 375, 75: 387, 76: 400, 77: 412, 78: 425, 79: 437,
    80: 450, 81: 462, 82: 475, 83: 487, 84: 500, 85: 515, 86: 530, 87: 545, 88: 560, 89: 580,
    90: 600, 91: 615, 92: 630, 93: 650, 94: 670, 95: 690, 96: 710, 97: 730, 98: 750, 99: 775,
    100: 800, 101: 825, 102: 850, 103: 875, 104: 900, 105: 925, 106: 950, 107: 975, 108: 1000,
    109: 1030, 110: 1060, 111: 1090, 112: 1120, 113: 1150, 114: 1180, 115: 1215
  };

  var SPEED_INDEX = {
    Q: 160, R: 170, S: 180, T: 190, U: 200, H: 210, V: 240, W: 270, Y: 300
  };

  /** "225/45R17 91W" 같은 규격 문자열을 해석한다. 실패하면 null */
  function parseTireSize(input) {
    if (!input) { return null; }
    var s = String(input).toUpperCase().replace(/\s+/g, ' ').trim();
    var m = s.match(/^(\d{3})\s*\/\s*(\d{2})\s*(ZR|R)\s*(\d{2})(?:[\s-]*(\d{2,3})\s*([A-Z])?)?$/);
    if (!m) { return null; }

    var width = parseInt(m[1], 10);
    var aspect = parseInt(m[2], 10);
    var rim = parseInt(m[4], 10);
    var load = m[5] ? parseInt(m[5], 10) : null;
    var speed = m[6] || null;
    var zr = m[3] === 'ZR';

    if (width < 100 || width > 400 || aspect < 20 || aspect > 90 || rim < 12 || rim > 26) { return null; }
    if (load !== null && (load < 60 || load > 130)) { return null; }
    if (speed && !SPEED_INDEX[speed] && !zr) { return null; }

    var sidewall = width * aspect / 100;
    var rimMm = rim * 25.4;
    var outer = rimMm + 2 * sidewall;
    var circumference = Math.PI * outer;

    return {
      input: String(input).trim(),
      width: width,
      aspect: aspect,
      rim: rim,
      load: load,
      speed: speed,
      zr: zr,
      sidewall: Math.round(sidewall * 10) / 10,
      rimMm: Math.round(rimMm * 10) / 10,
      outer: Math.round(outer * 10) / 10,
      circumference: Math.round(circumference * 10) / 10,
      revsPerKm: Math.round(1000000 / circumference),
      loadKg: load !== null ? (LOAD_INDEX[load] || null) : null,
      speedKmh: speed ? (SPEED_INDEX[speed] || (zr ? 240 : null)) : null,
      speedOver240: zr || speed === 'Y',
      label: width + '/' + aspect + ' R' + rim + (load !== null ? ' ' + load : '') + (speed || '')
    };
  }

  /** 같은 림에서 외경이 기준과 ±tolerance% 안에 들어오는 규격 후보 */
  function compatibleSizes(size, tolerance) {
    var base = typeof size === 'string' ? parseTireSize(size) : size;
    if (!base) { return []; }
    var tol = num(tolerance, 2);
    var widths = [base.width - 20, base.width - 10, base.width + 10, base.width + 20];
    var aspects = [30, 35, 40, 45, 50, 55, 60, 65, 70, 75];
    var out = [];

    widths.forEach(function (w) {
      if (w < 135 || w > 355) { return; }
      aspects.forEach(function (a) {
        var side = w * a / 100;
        var outer = base.rim * 25.4 + 2 * side;
        var diff = (outer - base.outer) / base.outer * 100;
        if (Math.abs(diff) > tol || Math.abs(diff) < 0.05) { return; }
        if (side < 65 || side > 150) { return; }
        out.push({
          size: w + '/' + a + ' R' + base.rim,
          width: w,
          aspect: a,
          outer: Math.round(outer * 10) / 10,
          diffPct: Math.round(diff * 10) / 10
        });
      });
    });

    out.sort(function (x, y) { return Math.abs(x.diffPct) - Math.abs(y.diffPct); });
    return out.slice(0, 6);
  }

  /**
   * 타이어 교체 비용과 시기를 계산한다.
   * @param {Object} p size, currentDepth, newDepth, annualKm, wearPer10k,
   *                   pricePerTire, mountPerTire, ageYears
   */
  function tirePlan(p) {
    p = p || {};
    var parsed = parseTireSize(p.size);
    if (!parsed) { return { ok: false, error: 'size' }; }

    var currentDepth = num(p.currentDepth, 6);
    var newDepth = Math.max(2, num(p.newDepth, 8));
    var annualKm = Math.max(0, num(p.annualKm, 12000));
    var wearPer10k = Math.max(0.1, num(p.wearPer10k, 1.6));
    var price = Math.max(0, num(p.pricePerTire, 110000));
    var mount = Math.max(0, num(p.mountPerTire, 15000));
    var ageYears = Math.max(0, num(p.ageYears, 3));

    var wearPerKm = wearPer10k / 10000;
    var mmToLegal = Math.max(0, currentDepth - 1.6);
    var mmTo3 = Math.max(0, currentDepth - 3.0);
    var kmToLegal = mmToLegal / wearPerKm;
    var kmTo3 = mmTo3 / wearPerKm;
    var monthsToLegal = annualKm > 0 ? kmToLegal / annualKm * 12 : null;
    var monthsTo3 = annualKm > 0 ? kmTo3 / annualKm * 12 : null;

    var lifeKm = Math.max(0, (newDepth - 1.6) / wearPerKm);
    var cost2 = (price + mount) * 2;
    var cost4 = (price + mount) * 4;
    var costPerKm4 = lifeKm > 0 ? cost4 / lifeKm : 0;
    var costPerKm2 = lifeKm > 0 ? cost2 / lifeKm : 0;

    return {
      ok: true,
      parsed: parsed,
      currentDepth: currentDepth,
      newDepth: newDepth,
      annualKm: annualKm,
      wearPer10k: wearPer10k,
      mmToLegal: Math.round(mmToLegal * 10) / 10,
      mmTo3: Math.round(mmTo3 * 10) / 10,
      kmToLegal: Math.round(kmToLegal),
      kmTo3: Math.round(kmTo3),
      monthsToLegal: monthsToLegal === null ? null : Math.round(monthsToLegal * 10) / 10,
      monthsTo3: monthsTo3 === null ? null : Math.round(monthsTo3 * 10) / 10,
      lifeKm: Math.round(lifeKm),
      cost2: cost2,
      cost4: cost4,
      costPerKm4: costPerKm4,
      costPerKm2: costPerKm2,
      rotationPerYear: annualKm > 0 ? Math.ceil(annualKm / 10000) : 0,
      ageYears: ageYears,
      ageWarning: ageYears >= 6,
      immediate: currentDepth <= 1.6,
      prepareNow: currentDepth <= 3.0
    };
  }

  return {
    LOAD_INDEX: LOAD_INDEX,
    SPEED_INDEX: SPEED_INDEX,
    parseTireSize: parseTireSize,
    compatibleSizes: compatibleSizes,
    tirePlan: tirePlan
  };
});
