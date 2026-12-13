/* 총유지비 계산기 화면 바인딩 */
(function () {
  'use strict';
  var calc = window.CarCost;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (el, d) { return el ? (parseFloat(String(el.value).replace(/,/g, '')) || 0) : (d || 0); };

  function won(v) { return Math.round(v).toLocaleString('ko-KR') + '원'; }
  function wonShort(v) {
    if (v >= 100000000) { return (v / 100000000).toFixed(1) + '억 원'; }
    if (v >= 10000) { return Math.round(v / 10000).toLocaleString('ko-KR') + '만 원'; }
    return Math.round(v).toLocaleString('ko-KR') + '원';
  }
  function pct(v) { return v.toFixed(1) + '%'; }

  function render() {
    var result = calc.calculateTotalCost({
      annualKm: num($('tcKm')),
      kmPerLiter: num($('tcEff')),
      fuelPrice: num($('tcFuel')),
      insurance: num($('tcInsurance')),
      tax: num($('tcTax')),
      maintenance: num($('tcMaintenance')),
      parking: num($('tcParking')),
      price: num($('tcPrice')),
      holdYears: num($('tcYears'), 5),
      residualRate: num($('tcResidual'))
    });

    $('tcAnnual').textContent = won(result.annual);
    $('tcMonthly').textContent = '월 ' + won(result.monthly) + ' · km당 ' + won(result.perKm);
    $('tcFiveYear').textContent = wonShort(result.fiveYear);
    $('tcFuelCost').textContent = won(result.fuel);
    $('tcFuelDetail').textContent = Math.round(result.litersPerYear).toLocaleString('ko-KR') + 'L/년';
    $('tcDep').textContent = won(result.depreciation);
    $('tcResidualValue').textContent = wonShort(result.residualValue);

    var list = $('tcBarList');
    if (list) {
      list.innerHTML = '';
      result.items.forEach(function (it) {
        if (it.value <= 0) { return; }
        var row = document.createElement('div');
        row.className = 'bar-row';
        row.innerHTML = '<span class="b-label">' + it.label + '</span>' +
          '<span class="bar-track"><span class="bar-fill bg-' + it.color + '" style="width:' + Math.max(2, it.share).toFixed(1) + '%"></span></span>' +
          '<span class="b-val">' + pct(it.share) + '</span>';
        row.title = it.label + ' ' + won(it.value) + ' (' + pct(it.share) + ')';
        list.appendChild(row);
      });
    }

    var hint = $('tcHint');
    if (hint) {
      if (result.annual <= 0) {
        hint.textContent = '연간 주행거리와 항목을 입력하면 총유지비가 계산됩니다.';
      } else if (result.fuel > 0) {
        hint.textContent = '유류비는 연 ' + Math.round(result.litersPerYear).toLocaleString('ko-KR') +
          'L를 쓰는 것으로 계산했습니다. 감가상각은 취득가의 ' + (100 - result.residualRate).toFixed(0) +
          '%를 ' + result.holdYears + '년에 나눈 값입니다.';
      } else {
        hint.textContent = '연비와 유가를 입력하면 유류비까지 포함해 계산됩니다.';
      }
    }
    if (window.CarCostUI) { window.CarCostUI.flash($('tcAnnual')); }
  }

  var form = $('totalForm');
  if (!form || !calc) { return; }

  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  form.addEventListener('reset', function () { setTimeout(render, 0); });

  // 보유 연수에 따라 잔존가치율 기본값 제안
  var years = $('tcYears');
  var residual = $('tcResidual');
  if (years && residual) {
    years.addEventListener('change', function () {
      var y = parseFloat(years.value) || 5;
      residual.value = calc.defaultResidualRate(y);
      render();
    });
  }

  render();
})();
