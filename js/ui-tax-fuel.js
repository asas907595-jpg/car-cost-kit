/* 자동차세 연납 · 유류비 비교 계산기 화면 바인딩 */
(function () {
  'use strict';
  var calc = window.CarCost;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (el, d) { return el ? (parseFloat(String(el.value).replace(/,/g, '')) || 0) : (d || 0); };
  function won(v) { return Math.round(v).toLocaleString('ko-KR') + '원'; }

  /* ---------- 자동차세 ---------- */
  function renderTax() {
    var ev = $('txEV') ? $('txEV').checked : false;
    var taxYear = parseInt(($('txYear') ? $('txYear').value : '2026'), 10) || 2026;
    var regYear = parseInt(($('txReg') ? $('txReg').value : String(taxYear)), 10) || taxYear;
    var result = calc.carTax({ cc: num($('txCC')), regYear: regYear, taxYear: taxYear, isEV: ev });

    if (!result.ok) {
      $('txAnnual').textContent = '배기량 입력 필요';
      ['txBase', 'txEdu', 'txRate', 'txAge', 'txHalf', 'txPrepay', 'txPaid', 'txEffective']
        .forEach(function (id) { if ($(id)) { $(id).textContent = '–'; } });
      return;
    }

    $('txAnnual').textContent = won(result.annual);
    $('txBase').textContent = won(result.base);
    $('txEdu').textContent = won(result.edu);
    $('txRate').textContent = ev ? '정액(전기·수소)' : result.rate + '원/cc';
    $('txAge').textContent = ev
      ? '차령 감면 없음'
      : result.ageYears + '년차 · ' + result.ageDiscountPct + '% 경감';
    $('txHalf').textContent = won(result.half) + ' × 2회 (6월·12월)';

    var month = parseInt(($('txMonth') ? $('txMonth').value : '1'), 10) || 1;
    var pre = calc.prepay({ annual: result.annual, month: month, taxYear: taxYear });
    $('txPrepay').textContent = won(pre.deduction);
    $('txPaid').textContent = won(pre.paid);
    $('txEffective').textContent = pre.effectiveRate.toFixed(2) + '% (연세액 대비)';

    var tbody = $('txRows');
    if (tbody) {
      tbody.innerHTML = '';
      pre.rows.forEach(function (row) {
        var tr = document.createElement('tr');
        if (row.month === month) { tr.className = 'row-active'; }
        tr.innerHTML = '<td>' + row.label + '</td><td class="num">' + row.periodDays + '일</td>' +
          '<td class="num">' + won(row.deduction) + '</td><td class="num">' + won(row.paid) + '</td>' +
          '<td class="num">' + row.effectiveRate.toFixed(2) + '%</td>';
        tbody.appendChild(tr);
      });
    }
    if (window.CarCostUI) { window.CarCostUI.flash($('txAnnual')); }
  }

  var taxForm = $('taxForm');
  if (taxForm) {
    taxForm.addEventListener('input', renderTax);
    taxForm.addEventListener('change', renderTax);
    taxForm.addEventListener('submit', function (e) { e.preventDefault(); renderTax(); });
  }

  /* ---------- 유류비 비교 ---------- */
  function renderFuel() {
    var r = calc.fuelCompare({
      annualKm: num($('fuKm')),
      gasPrice: num($('fuGas')),
      gasKmPerL: num($('fuGasEff')),
      elecPrice: num($('fuElec')),
      evEfficiency: num($('fuEff'))
    });

    $('fuGasCost').textContent = won(r.gasCost);
    $('fuEvCost').textContent = won(r.evCost);
    $('fuSaving').textContent = won(Math.abs(r.saving));
    $('fuSavingLabel').textContent = r.saving >= 0 ? '연간 절감액 (전기차가 저렴)' : '연간 추가 비용 (전기차가 비쌈)';
    $('fuFive').textContent = won(Math.abs(r.fiveYearSaving));
    $('fuGasPerKm').textContent = won(r.gasPerKm) + '/km';
    $('fuEvPerKm').textContent = won(r.evPerKm) + '/km';
    $('fuGasDetail').textContent = Math.round(r.gasLitres).toLocaleString('ko-KR') + 'L/년';
    $('fuEvDetail').textContent = Math.round(r.evKwh).toLocaleString('ko-KR') + 'kWh/년';

    var fill = $('fuGauge');
    if (fill) {
      var width = r.gasCost > 0 ? Math.max(4, Math.min(100, r.evCost / r.gasCost * 100)) : 0;
      fill.style.width = width.toFixed(1) + '%';
    }
    if (window.CarCostUI) { window.CarCostUI.flash($('fuSaving')); }
  }

  var fuelForm = $('fuelForm');
  if (fuelForm) {
    fuelForm.addEventListener('input', renderFuel);
    fuelForm.addEventListener('change', renderFuel);
    fuelForm.addEventListener('submit', function (e) { e.preventDefault(); renderFuel(); });
  }

  if (taxForm) { renderTax(); }
  if (fuelForm) { renderFuel(); }
})();
