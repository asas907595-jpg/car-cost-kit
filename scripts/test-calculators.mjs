#!/usr/bin/env node
/**
 * 차계부랩 계산기 로직 단위 테스트
 * 실행: node scripts/test-calculators.mjs
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const load = (p) => require(path.join(here, '..', 'js', p));

const total = load('calc-total.js');
const mileage = load('calc-mileage.js');
const tire = load('calc-tire.js');
const taxfuel = load('calc-tax-fuel.js');

let passed = 0;
const failures = [];

function check(name, fn) {
  try {
    const r = fn();
    if (r === false) { throw new Error('returned false'); }
    passed += 1;
  } catch (err) {
    failures.push(name + ' :: ' + err.message);
  }
}
function eq(name, actual, expected, tol) {
  check(name, () => {
    if (typeof expected === 'number' && typeof tol === 'number') {
      if (Math.abs(actual - expected) > tol) {
        throw new Error('expected ' + expected + ' ±' + tol + ', got ' + actual);
      }
      return true;
    }
    if (actual !== expected) { throw new Error('expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)); }
    return true;
  });
}

/* ---------------- 총유지비 ---------------- */
const tc = total.calculateTotalCost({
  annualKm: 15000, kmPerLiter: 12, fuelPrice: 1847,
  insurance: 800000, tax: 400000, maintenance: 600000, parking: 300000,
  price: 35000000, holdYears: 5, residualRate: 50
});
eq('총유지비: 유류비', tc.fuel, 2308750, 0.01);
eq('총유지비: 감가상각', tc.depreciation, 3500000, 0.01);
eq('총유지비: 연간 합계', tc.annual, 7908750, 0.01);
eq('총유지비: 월 환산', tc.monthly, 659062.5, 0.01);
eq('총유지비: km당', tc.perKm, 527.25, 0.001);
eq('총유지비: 5년 누적', tc.fiveYear, 39543750, 0.01);
eq('총유지비: 주유 리터', tc.litersPerYear, 1250, 0.01);
check('총유지비: 항목 합계 = 연간', () => Math.abs(tc.items.reduce((s, i) => s + i.value, 0) - tc.annual) < 0.01);
check('총유지비: 비중 합계 100%', () => Math.abs(tc.items.reduce((s, i) => s + i.share, 0) - 100) < 0.001);
eq('총유지비: 잔존가치', tc.residualValue, 17500000);

const tcZero = total.calculateTotalCost({ annualKm: 0, kmPerLiter: 0, fuelPrice: 0, insurance: 0 });
eq('총유지비: 0이면 ok=false', tcZero.ok, false);
eq('총유지비: 주행 0이면 km당 0', tcZero.perKm, 0);
const tcNoDep = total.calculateTotalCost({ annualKm: 10000, kmPerLiter: 10, fuelPrice: 2000, insurance: 1000000 });
eq('총유지비: 감가상각 미입력 시 0', tcNoDep.depreciation, 0);
eq('총유지비: 유류비 계산', tcNoDep.fuel, 2000000, 0.01);
eq('잔존가치율 기본값(3년)', total.defaultResidualRate(3), 62);
eq('잔존가치율 기본값(10년)', total.defaultResidualRate(10), 31);
check('잔존가치율 하한 20%', () => total.defaultResidualRate(20) >= 20);

/* ---------------- 마일리지 ---------------- */
const r3000 = mileage.mileageRate({ insurer: 'kb', mode: 'photo', annualKm: 3000 });
eq('마일리지 KB 3,000km 할인율', r3000.rate, 30);
eq('마일리지 KB 3,000km 구간명', r3000.bracketLabel, '2,000km 초과 ~ 4,000km 이하');
eq('마일리지 KB 3,000km 다음 구간', r3000.next.maxKm, 6000);
eq('마일리지 KB 3,000km 다음 할인율', r3000.next.rate, 26);
eq('마일리지 KB 3,000km 하위 구간 진입 감소량', r3000.toLowerBracket.needReduceKm, 1000);
eq('마일리지 KB 커넥티드 3,000km', mileage.mileageRate({ insurer: 'kb', mode: 'connected', annualKm: 3000 }).rate, 34);
eq('마일리지 경계 2,000km', mileage.mileageRate({ insurer: 'kb', annualKm: 2000 }).rate, 35);
eq('마일리지 경계 2,001km', mileage.mileageRate({ insurer: 'kb', annualKm: 2001 }).rate, 30);
eq('마일리지 20,000km 할인 없음', mileage.mileageRate({ insurer: 'kb', annualKm: 20000 }).rate, 0);
eq('마일리지 20,000km 안내 문구', mileage.mileageRate({ insurer: 'kb', annualKm: 20000 }).bracketLabel, '15,000km 초과(할인 없음)');
eq('마일리지 삼성 일반 1,500km', mileage.mileageRate({ insurer: 'samsung', annualKm: 1500 }).rate, 34);
eq('마일리지 삼성 전기차 1,500km', mileage.mileageRate({ insurer: 'samsung', ev: true, annualKm: 1500 }).rate, 37);
eq('마일리지 한화 16,000km', mileage.mileageRate({ insurer: 'hanwha', annualKm: 16000 }).rate, 2);
eq('마일리지 한화 18,000km', mileage.mileageRate({ insurer: 'hanwha', annualKm: 18000 }).rate, 2);
eq('마일리지 한화 18,001km', mileage.mileageRate({ insurer: 'hanwha', annualKm: 18001 }).rate, 0);
eq('마일리지 현대 1,000km', mileage.mileageRate({ insurer: 'hyundai', annualKm: 1000 }).rate, 45);
eq('마일리지 현대 커넥티드 1,000km', mileage.mileageRate({ insurer: 'hyundai', mode: 'connected', annualKm: 1000 }).rate, 46);
check('마일리지 표 행 수', () => r3000.rows.length === 7);
check('마일리지 현재 구간 표시 1개', () => r3000.rows.filter((r) => r.active).length === 1);

const refund = mileage.mileageRefund({ insurer: 'kb', annualKm: 3000, premium: 800000 });
eq('환급액 80만원 × 30%', refund.refund, 240000, 0.01);
eq('환급 후 보험료', refund.paid, 560000, 0.01);
eq('환급액 월 환산', refund.refundMonthly, 20000, 0.01);
eq('환급: 보험료 0이면 ok=false', mileage.mileageRefund({ annualKm: 3000, premium: 0 }).ok, false);

/* ---------------- 타이어 ---------------- */
const p1 = tire.parseTireSize('225/45R17 91W');
eq('타이어 단면폭', p1.width, 225);
eq('타이어 편평비', p1.aspect, 45);
eq('타이어 림', p1.rim, 17);
eq('타이어 하중지수', p1.load, 91);
eq('타이어 속도등급', p1.speed, 'W');
eq('타이어 사이드월 높이', p1.sidewall, 101.3, 0.01);
eq('타이어 림 지름(mm)', p1.rimMm, 431.8, 0.01);
eq('타이어 외경(mm)', p1.outer, 634.3, 0.01);
eq('타이어 둘레(mm)', p1.circumference, 1992.7, 0.1);
eq('타이어 하중(kg)', p1.loadKg, 615);
eq('타이어 최고속도(km/h)', p1.speedKmh, 270);
check('타이어 1km 회전수', () => p1.revsPerKm > 490 && p1.revsPerKm < 520);
const p2 = tire.parseTireSize('225/45R17');
eq('타이어 규격만: 하중 없음', p2.load, null);
eq('타이어 규격만: 속도 없음', p2.speed, null);
const p3 = tire.parseTireSize(' 225/45 zr17 97y ');
eq('타이어 ZR 인식', p3.zr, true);
eq('타이어 소문자 인식', p3.speed, 'Y');
eq('타이어 잘못된 형식', tire.parseTireSize('225-45-17'), null);
eq('타이어 문자 입력', tire.parseTireSize('abc'), null);
eq('타이어 공백 입력', tire.parseTireSize('   '), null);
eq('타이어 범위 밖 림', tire.parseTireSize('225/45R40'), null);

const comp = tire.compatibleSizes('225/45R17', 2);
check('호환 규격 후보 존재', () => comp.length > 0);
check('호환 규격 외경 오차 2% 이내', () => comp.every((c) => Math.abs(c.diffPct) <= 2));
check('호환 규격은 같은 림', () => comp.every((c) => c.size.endsWith('R17')));
check('호환 규격에 자기 자신 없음', () => !comp.some((c) => c.size === '225/45 R17'));

const plan = tire.tirePlan({
  size: '225/45R17 91W', currentDepth: 5.5, newDepth: 8, annualKm: 12000,
  wearPer10k: 1.6, pricePerTire: 110000, mountPerTire: 15000, ageYears: 3
});
eq('교체: 잔여 홈', plan.mmToLegal, 3.9, 0.001);
eq('교체: 법정한계까지 거리', plan.kmToLegal, 24375, 0.6);
eq('교체: 법정한계까지 개월', plan.monthsToLegal, 24.4, 0.05);
eq('교체: 4짝 비용', plan.cost4, 500000);
eq('교체: 2짝 비용', plan.cost2, 250000);
eq('교체: 즉시 교체 아님', plan.immediate, false);
eq('교체: 제조 6년 미만 경고 없음', plan.ageWarning, false);
eq('교체: 연간 로테이션 횟수', plan.rotationPerYear, 2);
const plan20k = tire.tirePlan({ size: '205/55R16', currentDepth: 2.9, newDepth: 8, annualKm: 20000, wearPer10k: 1.8, ageYears: 7 });
eq('교체: 3mm 이하 준비 필요', plan20k.prepareNow, true);
eq('교체: 제조 6년 이상 경고', plan20k.ageWarning, true);
const planDead = tire.tirePlan({ size: '205/55R16', currentDepth: 1.5, newDepth: 8 });
eq('교체: 1.6mm 이하 즉시', planDead.immediate, true);
eq('교체: 즉시일 때 남은 거리 0', planDead.kmToLegal, 0);
eq('교체: 잘못된 규격', tire.tirePlan({ size: 'nope' }).ok, false);

/* ---------------- 자동차세·연납 ---------------- */
const t1 = taxfuel.carTax({ cc: 1998, regYear: 2026, taxYear: 2026 });
eq('자동차세: 2,000cc 세율', t1.rate, 200);
eq('자동차세: 본세', t1.base, 399600);
eq('자동차세: 교육세', t1.edu, 119880);
eq('자동차세: 연세액', t1.annual, 519480);
eq('자동차세: 기분별', t1.half, 259740);
eq('자동차세: 1년차 감면 없음', t1.ageDiscountPct, 0);
const t2 = taxfuel.carTax({ cc: 1598, regYear: 2024, taxYear: 2026 });
eq('자동차세: 1,600cc 세율', t2.rate, 140);
eq('자동차세: 3년차 5% 감면', t2.ageDiscountPct, 5);
eq('자동차세: 감면 후 본세', t2.base, 212534);
eq('자동차세: 3년차 연세액', t2.annual, 276294);
eq('자동차세: 1,000cc 이하 세율', taxfuel.carTax({ cc: 998, regYear: 2026, taxYear: 2026 }).rate, 80);
eq('자동차세: 1,601cc 세율', taxfuel.carTax({ cc: 1601, regYear: 2026, taxYear: 2026 }).rate, 200);
eq('자동차세: 12년차 50% 상한', taxfuel.carTax({ cc: 2000, regYear: 2015, taxYear: 2026 }).ageDiscountPct, 50);
eq('자동차세: 20년차도 50%', taxfuel.carTax({ cc: 2000, regYear: 2006, taxYear: 2026 }).ageDiscountPct, 50);
const ev = taxfuel.carTax({ isEV: true, taxYear: 2026 });
eq('전기차 자동차세 정액', ev.annual, 130000);
eq('전기차 차령 감면 없음', ev.ageDiscountPct, 0);
eq('배기량 없으면 ok=false', taxfuel.carTax({ cc: 0 }).ok, false);

const pre = taxfuel.prepay({ annual: 519480, month: 1, taxYear: 2026 });
eq('연납 1월 공제일수', pre.periodDays, 334);
eq('연납 1월 공제액', pre.deduction, 23767);
eq('연납 1월 실납부', pre.paid, 495713);
eq('연납 1월 체감 할인율', pre.effectiveRate, 4.575, 0.01);
eq('연납 3월 공제일수', pre.rows[1].periodDays, 275);
eq('연납 3월 공제액', pre.rows[1].deduction, 19569);
eq('연납 6월 공제액', pre.rows[2].deduction, 13093);
eq('연납 9월 공제액(2기분 기준)', pre.rows[3].deduction, 3273);
eq('연납 9월 공제일수', pre.rows[3].periodDays, 92);
const pre2028 = taxfuel.prepay({ annual: 519480, month: 1, taxYear: 2028 });
eq('윤년 1월 공제일수', pre2028.periodDays, 335);
check('연납 4개 시기 모두 계산', () => pre.rows.length === 4 && pre.rows.every((r) => r && r.deduction >= 0));

const fc = taxfuel.fuelCompare({
  annualKm: 15000, gasPrice: 1847, gasKmPerL: 12, evEfficiency: 5.5, elecPrice: 300
});
eq('유류비: 내연기관 연간', fc.gasCost, 2308750, 0.01);
eq('유류비: 전기차 연간', fc.evCost, 818181.82, 0.01);
eq('유류비: 절감액', fc.saving, 1490568.18, 0.01);
eq('유류비: 5년 절감', fc.fiveYearSaving, 7452840.91, 0.1);
eq('유류비: 주행 0이면 ok=false', taxfuel.fuelCompare({ annualKm: 0 }).ok, false);

/* ---------------- 결과 ---------------- */
const totalTests = passed + failures.length;
console.log('차계부랩 계산기 단위 테스트');
console.log('통과 ' + passed + ' / ' + totalTests + '  (' + (passed / totalTests * 100).toFixed(1) + '%)');
if (failures.length) {
  console.log('\n실패 목록:');
  failures.forEach((f) => console.log(' - ' + f));
  process.exit(1);
}
console.log('모든 테스트를 통과했습니다.');
