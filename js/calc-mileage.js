/* 자동차보험 마일리지(주행거리) 환급 계산 로직 (순수 함수) */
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

  /* 2025~2026년 보험사 공시(다이렉트 개인용 승용차, 후할인 기준)를 정리한 표.
     실제 할인율은 가입 시점·연령·차종·특약에 따라 달라지므로 참고값이다. */
  var INSURERS = {
    average: {
      name: '시장 대표값(평균)',
      note: '주요 손해보험사 공시 할인율을 구간별로 단순 평균한 참고값입니다.',
      photo: [[2000, 35], [4000, 30], [6000, 25], [8000, 21], [10000, 17], [12000, 8], [15000, 5]],
      connected: null,
      ev: null
    },
    kb: {
      name: 'KB손해보험',
      note: '사진 등록과 커넥티드(제조사 운행정보) 방식의 할인율 차이가 큰 편입니다.',
      photo: [[2000, 35], [4000, 30], [6000, 26], [8000, 20.5], [10000, 17], [12000, 7.1], [15000, 5]],
      connected: [[2000, 37.4], [4000, 34], [6000, 27.7], [8000, 24.9], [10000, 19.8], [12000, 12.7], [15000, 9]],
      ev: null
    },
    samsung: {
      name: '삼성화재',
      note: '전기·수소차는 별도 할인율이 적용됩니다. 사진 등록 기준이며 OBD 방식은 없습니다.',
      photo: [[1000, 40], [2000, 34], [3000, 28], [4000, 25], [5000, 23], [6000, 22], [8000, 20], [10000, 16], [12000, 5], [15000, 2]],
      connected: null,
      ev: [[1000, 42], [2000, 37], [3000, 31], [4000, 29], [5000, 27], [6000, 26], [8000, 24], [10000, 20], [12000, 10], [15000, 2]]
    },
    hyundai: {
      name: '현대해상',
      note: '1,000km 이하 구간이 세분화되어 있고, 커넥티드 방식이 1~2%p 높습니다.',
      photo: [[1000, 45], [2000, 36], [4000, 29], [6000, 22], [9000, 18], [12000, 8], [15000, 5], [18000, 2]],
      connected: [[1000, 46], [2000, 37], [4000, 31], [6000, 23], [9000, 19], [12000, 10], [15000, 7], [18000, 4]],
      ev: null
    },
    db: {
      name: 'DB손해보험',
      note: '구간이 촘촘하고 15,000km 이하까지 할인이 있습니다. 전기·수소차 할인율이 더 높습니다.',
      photo: [[1000, 42], [2000, 35], [3000, 27], [4000, 25], [5000, 24], [6000, 22], [7000, 21], [8000, 20], [9000, 18], [10000, 17], [12000, 11], [15000, 8]],
      connected: null,
      ev: [[1000, 43], [2000, 36], [3000, 29], [4000, 27], [5000, 26], [6000, 24], [7000, 23], [8000, 21], [9000, 20], [10000, 19], [12000, 13], [15000, 11]]
    },
    hanwha: {
      name: '한화손해보험',
      note: '15,000km를 넘겨도 18,000km 이하까지 소액 할인이 남는 것이 특징입니다.',
      photo: [[2000, 40], [5000, 31], [10000, 20], [15000, 9], [18000, 2]],
      connected: null,
      ev: null
    }
  };

  function pickTable(insurerKey, mode, ev) {
    var ins = INSURERS[insurerKey] || INSURERS.average;
    if (ev && ins.ev) { return { table: ins.ev, applied: '전기·수소차 기준' }; }
    if (mode === 'connected' && ins.connected) { return { table: ins.connected, applied: '커넥티드(자동 전송) 기준' }; }
    return { table: ins.photo, applied: '사진 등록 기준' };
  }

  function maxKmOf(table) { return table[table.length - 1][0]; }

  function bracketLabel(maxKm, index, table) {
    var prev = index > 0 ? table[index - 1][0] : 0;
    if (index === 0) { return maxKm.toLocaleString('ko-KR') + 'km 이하'; }
    return prev.toLocaleString('ko-KR') + 'km 초과 ~ ' + maxKm.toLocaleString('ko-KR') + 'km 이하';
  }

  /**
   * 연간 주행거리로 마일리지 할인율을 구한다.
   */
  function mileageRate(p) {
    p = p || {};
    var insKey = INSURERS[p.insurer] ? p.insurer : 'average';
    var ins = INSURERS[insKey];
    var km = Math.max(0, num(p.annualKm));
    var picked = pickTable(insKey, p.mode, !!p.ev);
    var table = picked.table;
    var rate = 0;
    var label = maxKmOf(table).toLocaleString('ko-KR') + 'km 초과(할인 없음)';
    var idx = -1;

    for (var i = 0; i < table.length; i++) {
      if (km <= table[i][0]) { rate = table[i][1]; label = bracketLabel(table[i][0], i, table); idx = i; break; }
    }

    var next = null;
    if (idx === -1) {
      next = null;
    } else if (idx < table.length - 1) {
      var nextMax = table[idx + 1][0];
      next = {
        maxKm: nextMax,
        rate: table[idx + 1][1],
        needReduceKm: Math.max(0, Math.ceil(km - table[idx][0]))
      };
    }
    // 다음 구간으로 넘어가는 경계까지 남은 거리
    var toLowerBracket = null;
    if (idx > 0) {
      toLowerBracket = {
        thresholdKm: table[idx - 1][0],
        rate: table[idx - 1][1],
        needReduceKm: Math.max(1, Math.ceil(km - table[idx - 1][0]))
      };
    }

    return {
      ok: km > 0,
      insurer: insKey,
      insurerName: ins.name,
      note: ins.note,
      applied: picked.applied,
      annualKm: km,
      rate: rate,
      bracketLabel: label,
      next: next,
      toLowerBracket: toLowerBracket,
      maxKm: maxKmOf(table),
      rows: table.map(function (row, i) {
        return { maxKm: row[0], rate: row[1], label: bracketLabel(row[0], i, table), active: i === idx };
      })
    };
  }

  /**
   * 보험료와 주행거리로 예상 환급액을 계산한다.
   */
  function mileageRefund(p) {
    p = p || {};
    var premium = Math.max(0, num(p.premium));
    var base = mileageRate(p);
    var refund = premium * base.rate / 100;
    return {
      ok: base.ok && premium > 0,
      premium: premium,
      rate: base.rate,
      refund: refund,
      refundMonthly: refund / 12,
      paid: premium - refund,
      rateDetail: base
    };
  }

  return {
    INSURERS: INSURERS,
    mileageRate: mileageRate,
    mileageRefund: mileageRefund
  };
});
