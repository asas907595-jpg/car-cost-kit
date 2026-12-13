/* 타이어 규격·교체 계산기 화면 바인딩 */
(function () {
  'use strict';
  var calc = window.CarCost;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (el, d) { return el ? (parseFloat(String(el.value).replace(/,/g, '')) || 0) : (d || 0); };
  function won(v) { return Math.round(v).toLocaleString('ko-KR') + '원'; }

  function render() {
    var sizeStr = $('trSize') ? $('trSize').value : '';
    var parsed = calc.parseTireSize(sizeStr);

    if (!parsed) {
      $('trSizeLabel').textContent = '규격 확인 필요';
      ['trOuter', 'trWidth', 'trSide', 'trSpeed', 'trLoad', 'trCost', 'trCostDetail',
        'trCost2', 'trCost4', 'trCostKm', 'trRemainKm', 'trRemainMonths', 'trTo3', 'trRotation'
      ].forEach(function (id) { if ($(id)) { $(id).textContent = '–'; } });
      $('trCompat').innerHTML = '<span class="muted">예: 225/45R17 91W 형태로 입력해 주세요.</span>';
      $('trWarn').textContent = '규격을 읽지 못했습니다. 단면폭(3자리)/편평비(2자리) R 림(2자리) 순서인지 확인해 주세요.';
      return;
    }

    $('trSizeLabel').textContent = parsed.label;
    $('trOuter').textContent = parsed.outer.toLocaleString('ko-KR') + ' mm';
    $('trWidth').textContent = parsed.width + ' mm';
    $('trSide').textContent = parsed.sidewall.toLocaleString('ko-KR') + ' mm · 림 ' + parsed.rim + '인치';
    $('trSpeed').textContent = parsed.speed
      ? (parsed.zr && !calc.SPEED_INDEX[parsed.speed] ? 'ZR(240km/h 초과)' : parsed.speed + ' · ' + parsed.speedKmh + 'km/h')
      : (parsed.zr ? 'ZR(240km/h 초과)' : '표시 없음');
    $('trLoad').textContent = parsed.load
      ? (parsed.loadKg ? parsed.load + ' · ' + parsed.loadKg.toLocaleString('ko-KR') + 'kg (1본당)' : parsed.load + ' · 기준표 확인')
      : '표시 없음';

    var compat = calc.compatibleSizes(parsed, 2);
    var box = $('trCompat');
    box.innerHTML = '';
    if (!compat.length) {
      box.innerHTML = '<span class="muted">같은 림에서 외경 ±2% 안에 드는 대체 규격을 찾지 못했습니다.</span>';
    } else {
      compat.forEach(function (c) {
        var pill = document.createElement('span');
        pill.className = 'pill slate';
        pill.style.margin = '0 6px 6px 0';
        pill.textContent = c.size + ' (' + (c.diffPct > 0 ? '+' : '') + c.diffPct + '%)';
        box.appendChild(pill);
      });
      var guide = document.createElement('p');
      guide.className = 'hint';
      guide.style.marginTop = '8px';
      guide.textContent = '외경이 비슷해도 휠 폭·간섭·하중지수는 차량마다 다릅니다. 장착 전 타이어 매장과 차량 설명서 확인이 필요합니다.';
      box.appendChild(guide);
    }

    var plan = calc.tirePlan({
      size: sizeStr,
      currentDepth: num($('trDepth')),
      newDepth: num($('trNew')),
      annualKm: num($('trKm')),
      wearPer10k: num($('trWear')),
      pricePerTire: num($('trPrice')),
      mountPerTire: num($('trMount')),
      ageYears: num($('trAge'))
    });

    if (!plan.ok) { return; }

    var count = parseInt(($('trCount') ? $('trCount').value : '4'), 10) || 4;
    var cost = count === 2 ? plan.cost2 : plan.cost4;
    $('trCost').textContent = won(cost);
    $('trCostDetail').textContent = count + '짝 · 개당 ' + won(num($('trPrice'))) + ' + 장착 ' + won(num($('trMount'))) + '×' + count;
    $('trCost2').textContent = won(plan.cost2);
    $('trCost4').textContent = won(plan.cost4);
    $('trCostKm').textContent = won(count === 2 ? plan.costPerKm2 : plan.costPerKm4) + '/km';

    $('trRemainKm').textContent = plan.kmToLegal.toLocaleString('ko-KR') + ' km';
    $('trRemainMonths').textContent = plan.monthsToLegal === null
      ? '주행거리를 입력하면 개월 수가 나옵니다.'
      : '약 ' + plan.monthsToLegal.toLocaleString('ko-KR') + '개월 (연 ' + plan.annualKm.toLocaleString('ko-KR') + 'km 기준)';
    $('trTo3').textContent = plan.kmTo3.toLocaleString('ko-KR') + ' km 남음 (권고 교체 준비 시점)';
    $('trRotation').textContent = plan.rotationPerYear + '회 · ' + (plan.annualKm > 0 ? '약 ' + Math.round(12 / Math.max(1, plan.rotationPerYear)) + '개월마다' : '연 1~2회');

    var warn = $('trWarn');
    if (plan.immediate) {
      warn.textContent = '⚠ 홈 깊이가 법정 한계 1.6mm 이하입니다. 지금 바로 교체하고, 교체 전에는 고속 주행을 피하세요.';
    } else if (plan.prepareNow) {
      warn.textContent = '홈이 3mm 안팎입니다. 교체를 준비하고 견적을 받아 두는 시점입니다.';
    } else if (plan.ageWarning) {
      warn.textContent = '제조 후 6년이 지났습니다. 홈이 남아 있어도 고무 경화·균열 위험이 있어 교체를 권장합니다.';
    } else {
      warn.textContent = '측정한 홈 깊이와 연간 주행거리를 기준으로 한 추정입니다. 편마모·균열·옆면 부풀음이 있으면 숫자와 무관하게 점검받으세요.';
    }
    if (window.CarCostUI) { window.CarCostUI.flash($('trOuter')); }
  }

  var form = $('tireForm');
  if (!form || !calc) { return; }
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  render();
})();
