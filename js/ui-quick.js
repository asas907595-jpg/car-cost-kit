/* 메인 페이지 빠른 유지비 위젯 */
(function () {
  'use strict';
  var calc = window.CarCost;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (el, d) { return el ? (parseFloat(String(el.value).replace(/,/g, '')) || 0) : (d || 0); };
  function won(v) { return Math.round(v).toLocaleString('ko-KR') + '원'; }

  function render() {
    var r = calc.calculateTotalCost({
      annualKm: num($('qKm')),
      kmPerLiter: num($('qEff')),
      fuelPrice: num($('qFuel')),
      insurance: num($('qInsurance')),
      tax: num($('qTax')),
      maintenance: 0,
      parking: 0,
      price: 0
    });
    $('qMonthly').textContent = won(r.monthly);
    $('qPerKm').textContent = won(r.perKm) + '/km';
    $('qFuelMonth').textContent = won(r.fuelMonthly);
  }

  var form = $('quickForm');
  if (!form || !calc) { return; }
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  render();
})();
