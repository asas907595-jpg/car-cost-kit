/* 총유지비 계산 로직 (순수 함수, Node 테스트 가능) */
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
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  /**
   * 연간 자동차 총유지비를 계산한다.
   * @param {Object} p annualKm, kmPerLiter, fuelPrice, insurance, tax,
   *                   maintenance, parking, price, holdYears, residualRate
   */
  function calculateTotalCost(p) {
    p = p || {};
    var annualKm = Math.max(0, num(p.annualKm));
    var kmPerLiter = Math.max(0, num(p.kmPerLiter));
    var fuelPrice = Math.max(0, num(p.fuelPrice));
    var insurance = Math.max(0, num(p.insurance));
    var tax = Math.max(0, num(p.tax));
    var maintenance = Math.max(0, num(p.maintenance));
    var parking = Math.max(0, num(p.parking));
    var price = Math.max(0, num(p.price));
    var holdYears = clamp(num(p.holdYears, 5), 1, 30);
    var residualRate = clamp(num(p.residualRate, 45), 0, 100);

    var fuel = (annualKm > 0 && kmPerLiter > 0) ? (annualKm / kmPerLiter) * fuelPrice : 0;
    var depreciation = price > 0 ? price * (1 - residualRate / 100) / holdYears : 0;
    var annual = fuel + insurance + tax + maintenance + parking + depreciation;

    var items = [
      { key: 'fuel', label: '유류비', value: fuel, color: 'orange' },
      { key: 'insurance', label: '보험료', value: insurance, color: 'emerald' },
      { key: 'tax', label: '자동차세', value: tax, color: 'slate' },
      { key: 'maintenance', label: '정비·소모품', value: maintenance, color: 'amber' },
      { key: 'parking', label: '주차·통행료', value: parking, color: 'sky' },
      { key: 'depreciation', label: '감가상각', value: depreciation, color: 'orange' }
    ];
    items.forEach(function (it) {
      it.share = annual > 0 ? (it.value / annual) * 100 : 0;
      it.monthly = it.value / 12;
    });

    return {
      ok: annual > 0,
      annualKm: annualKm,
      annual: annual,
      monthly: annual / 12,
      daily: annual / 365,
      perKm: annualKm > 0 ? annual / annualKm : 0,
      fuel: fuel,
      fuelMonthly: fuel / 12,
      litersPerYear: kmPerLiter > 0 ? annualKm / kmPerLiter : 0,
      insurance: insurance,
      tax: tax,
      maintenance: maintenance,
      parking: parking,
      depreciation: depreciation,
      fiveYear: annual * 5,
      holdYears: holdYears,
      residualRate: residualRate,
      residualValue: price * residualRate / 100,
      items: items
    };
  }

  /** 예상 잔존가치율 기본값: 보유 연수에 따라 완만히 낮아진다 */
  function defaultResidualRate(holdYears) {
    var y = clamp(num(holdYears, 5), 1, 15);
    var table = { 1: 80, 2: 70, 3: 62, 4: 56, 5: 50, 6: 45, 7: 41, 8: 37, 9: 34, 10: 31 };
    var base = table[Math.round(y)];
    if (base) { return base; }
    return Math.max(20, Math.round(31 - (y - 10) * 2));
  }

  return {
    calculateTotalCost: calculateTotalCost,
    defaultResidualRate: defaultResidualRate
  };
});
