/* 마일리지 환급 계산기 화면 바인딩 */
(function () {
  'use strict';
  var calc = window.CarCost;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (el, d) { return el ? (parseFloat(String(el.value).replace(/,/g, '')) || 0) : (d || 0); };
  function won(v) { return Math.round(v).toLocaleString('ko-KR') + '원'; }
  function man(v) { return (v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '만 원'; }

  var select = $('miInsurer');
  if (select && calc) {
    select.innerHTML = '';
    Object.keys(calc.INSURERS).forEach(function (key) {
      var opt = document.createElement('option');
      opt.value = key;
      opt.textContent = calc.INSURERS[key].name;
      select.appendChild(opt);
    });
  }

  function modeValue() {
    var checked = document.querySelector('input[name="miMode"]:checked');
    return checked ? checked.value : 'photo';
  }

  function render() {
    var premium = num($('miPremium'));
    var km = num($('miKm'));
    var insurer = select ? select.value : 'average';
    var ev = $('miEV') ? $('miEV').checked : false;
    var mode = modeValue();

    var r = calc.mileageRefund({ insurer: insurer, mode: mode, ev: ev, annualKm: km, premium: premium });
    var d = r.rateDetail;

    $('miRate').textContent = d.rate.toFixed(d.rate % 1 === 0 ? 0 : 1) + '%';
    $('miRefund').textContent = won(r.refund);
    $('miPaid').textContent = won(r.paid);
    $('miBracket').textContent = d.bracketLabel;
    $('miApplied').textContent = d.applied;
    $('miNote').textContent = d.note;

    var badge = $('miBadge');
    if (badge) {
      if (km > d.maxKm) { badge.textContent = d.maxKm.toLocaleString('ko-KR') + 'km 초과 · 할인 대상 아님'; }
      else if (r.rate >= 30) { badge.textContent = '할인율 상위 구간'; }
      else { badge.textContent = '환급 대상'; }
    }

    var next = $('miNext');
    if (next) {
      if (!km) {
        next.textContent = '연간 주행거리를 입력하면 다음 구간 안내가 나옵니다.';
      } else if (d.toLowerBracket) {
        var gain = premium * (d.toLowerBracket.rate - d.rate) / 100;
        next.textContent = '주행거리를 ' + d.toLowerBracket.needReduceKm.toLocaleString('ko-KR') +
          'km만 줄이면 ' + d.toLowerBracket.rate + '% 구간이 되어 환급액이 ' + won(gain) + ' 늘어납니다.';
      } else if (d.rate === 0) {
        next.textContent = '이번 계약은 할인 구간을 넘었습니다. 다음 갱신 때 주행 패턴을 다시 확인해 보세요.';
      } else {
        next.textContent = '이미 가장 높은 할인 구간입니다.';
      }
    }

    var tbody = $('miRows');
    if (tbody) {
      tbody.innerHTML = '';
      d.rows.forEach(function (row) {
        var tr = document.createElement('tr');
        if (row.active) { tr.className = 'row-active'; }
        tr.innerHTML = '<td>' + row.label + '</td><td class="num">' + row.rate + '%</td><td class="num">' + won(premium * row.rate / 100) + '</td>';
        tbody.appendChild(tr);
      });
    }
  }

  var form = $('miForm');
  if (!form || !calc) { return; }
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  render();
})();
