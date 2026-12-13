#!/usr/bin/env node
/**
 * 계산기 화면(UI) 런타임 테스트
 * - 각 계산기 페이지의 HTML 기본값을 읽어 최소 DOM 스텁에 주입
 * - 실제 js/calc-*.js + js/ui-*.js 를 실행해 결과가 렌더링되는지, 이벤트로 갱신되는지 확인
 * 실행: node scripts/test-ui.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');

let passed = 0;
const failures = [];
function check(name, fn) {
  try {
    const r = fn();
    if (r === false) { throw new Error('returned false'); }
    passed += 1;
  } catch (e) { failures.push(name + ' :: ' + e.message); }
}
function eq(name, actual, expected) {
  check(name, () => {
    if (String(actual) !== String(expected)) { throw new Error('expected ' + expected + ', got ' + actual); }
    return true;
  });
}
function won(v) { return Math.round(v).toLocaleString('ko-KR') + '원'; }

class El {
  constructor(tag, id) {
    this.tagName = (tag || 'div').toUpperCase();
    this.id = id || '';
    this.value = '';
    this.checked = false;
    this.textContent = '';
    this.innerHTML = '';
    this.className = '';
    this.title = '';
    this.style = {};
    this.children = [];
    this.attributes = {};
    this.handlers = {};
    this.classList = {
      add() {}, remove() {}, contains() { return false; }, toggle() { return false; }
    };
  }
  appendChild(child) {
    this.children.push(child);
    if (this.tagName === 'SELECT' && this.value === '' && child.value !== undefined) {
      this.value = child.value;
    }
    return child;
  }
  addEventListener(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); }
  setAttribute(k, v) { this.attributes[k] = v; }
  fire(type) {
    (this.handlers[type] || []).forEach((fn) => fn({ target: this, preventDefault() {}, key: '' }));
  }
}

function parseDefaults(html) {
  const values = {};
  for (const m of html.matchAll(/<input\b[^>]*>/g)) {
    const tag = m[0];
    const idm = /\bid="([^"]+)"/.exec(tag);
    if (!idm) { continue; }
    const vm2 = /\bvalue="([^"]*)"/.exec(tag);
    const tm = /\btype="([^"]+)"/.exec(tag);
    const type = tm ? tm[1] : 'text';
    values[idm[1]] = {
      value: vm2 ? vm2[1] : '',
      checked: type === 'checkbox' ? /\bchecked\b/.test(tag) : false,
      type
    };
  }
  for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
    const id = m[1];
    const body = m[2];
    let selected = null;
    for (const om of body.matchAll(/<option\b[^>]*>/g)) {
      const tag = om[0];
      const val = /\bvalue="([^"]*)"/.exec(tag);
      if (/\bselected\b/.test(tag) && val) { selected = val[1]; }
    }
    values[id] = { value: selected || '', checked: false, type: 'select' };
  }
  return values;
}

function buildPage(rel, scriptFiles) {
  const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const defaults = parseDefaults(html);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const elements = new Map();
  ids.forEach((id) => {
    const el = new El(id === 'navToggle' ? 'button' : 'div', id);
    const d = defaults[id];
    if (d) { el.value = d.value; el.checked = d.checked; }
    elements.set(id, el);
  });
  // select 요소 표시(동적 option 추가 시 기본값 선택)
  ['miInsurer', 'trCount', 'txYear', 'txMonth'].forEach((id) => {
    if (elements.has(id)) { elements.get(id).tagName = 'SELECT'; }
  });

  const document = {
    getElementById: (id) => elements.get(id) || null,
    createElement: (tag) => new El(tag),
    querySelector: (sel) => {
      if (sel === 'input[name="miMode"]:checked') { return { value: 'photo' }; }
      return null;
    },
    querySelectorAll: () => [],
    addEventListener: () => {}
  };
  document.documentElement = new El('html');
  const window = {
    location: { pathname: '/' + rel.replace(/index\.html$/, '') },
    document,
    CarCostUI: {
      flash: () => {},
      formatWon: won,
      formatMan: () => '',
      num: () => 0
    }
  };
  const context = vm.createContext({ window, document, console, setTimeout: (fn) => fn(), location: window.location, Math, Date, Number, String, Array, Object, isFinite, parseFloat, parseInt });
  context.globalThis = context;
  context.self = window;

  const errors = [];
  for (const f of scriptFiles) {
    try {
      vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), context, { filename: f });
    } catch (e) {
      errors.push(f + ': ' + e.message);
    }
  }
  return { html, elements, document, window, context, errors };
}

function text(page, id) { return page.elements.get(id) ? page.elements.get(id).textContent : undefined; }

/* ---------------- 1. 메인 빠른 위젯 ---------------- */
const quick = buildPage('index.html', ['js/calc-total.js', 'js/common.js', 'js/ui-quick.js']);
check('메인: 스크립트 오류 없음', () => { if (quick.errors.length) { throw new Error(quick.errors.join(' | ')); } return true; });
{
  const r = quick.window.CarCost.calculateTotalCost({
    annualKm: 15000, kmPerLiter: 12, fuelPrice: 1847, insurance: 800000, tax: 300000, maintenance: 0, parking: 0
  });
  eq('메인: 월 유지비', text(quick, 'qMonthly'), won(r.monthly));
  eq('메인: km당 비용', text(quick, 'qPerKm'), won(r.perKm) + '/km');
  eq('메인: 월 유류비', text(quick, 'qFuelMonth'), won(r.fuelMonthly));
}

/* ---------------- 2. 총유지비 ---------------- */
const total = buildPage('calculators/total-cost.html', ['js/calc-total.js', 'js/common.js', 'js/ui-total.js']);
check('총유지비: 스크립트 오류 없음', () => { if (total.errors.length) { throw new Error(total.errors.join(' | ')); } return true; });
{
  const r = total.window.CarCost.calculateTotalCost({
    annualKm: 15000, kmPerLiter: 12, fuelPrice: 1847, insurance: 800000, tax: 420000,
    maintenance: 700000, parking: 480000, price: 32000000, holdYears: 5, residualRate: 50
  });
  eq('총유지비: 연간 렌더링', text(total, 'tcAnnual'), won(r.annual));
  eq('총유지비: 월·km 표시', text(total, 'tcMonthly'), '월 ' + won(r.monthly) + ' · km당 ' + won(r.perKm));
  eq('총유지비: 유류비', text(total, 'tcFuelCost'), won(r.fuel));
  check('총유지비: 비중 막대 6개', () => total.elements.get('tcBarList').children.length === 6);
  check('총유지비: 안내 문구 있음', () => (text(total, 'tcHint') || '').length > 10);
  // 입력 변경 → 재계산
  total.elements.get('tcKm').value = '30000';
  total.elements.get('totalForm').fire('input');
  const r2 = total.window.CarCost.calculateTotalCost({
    annualKm: 30000, kmPerLiter: 12, fuelPrice: 1847, insurance: 800000, tax: 420000,
    maintenance: 700000, parking: 480000, price: 32000000, holdYears: 5, residualRate: 50
  });
  eq('총유지비: 입력 변경 후 갱신', text(total, 'tcAnnual'), won(r2.annual));
}

/* ---------------- 3. 마일리지 ---------------- */
const mile = buildPage('calculators/insurance-mileage.html', ['js/common.js', 'js/calc-mileage.js', 'js/ui-mileage.js']);
check('마일리지: 스크립트 오류 없음', () => { if (mile.errors.length) { throw new Error(mile.errors.join(' | ')); } return true; });
{
  // 기본: 대표값·8,000km → 21%
  eq('마일리지: 기본 할인율', text(mile, 'miRate'), '21%');
  eq('마일리지: 기본 환급액', text(mile, 'miRefund'), won(168000));
  eq('마일리지: 기본 실부담', text(mile, 'miPaid'), won(632000));
  check('마일리지: 구간표 7행', () => mile.elements.get('miRows').children.length === 7);
  check('마일리지: 다음 구간 안내', () => (text(mile, 'miNext') || '').includes('km만 줄이면'));
  // 보험사 변경 → KB 8,000km 20.5%
  mile.elements.get('miInsurer').value = 'kb';
  mile.elements.get('miForm').fire('change');
  eq('마일리지: KB 선택 시', text(mile, 'miRate'), '20.5%');
  // 전기차 체크 → 삼성 1,500km 37%
  mile.elements.get('miInsurer').value = 'samsung';
  mile.elements.get('miKm').value = '1500';
  mile.elements.get('miEV').checked = true;
  mile.elements.get('miForm').fire('input');
  eq('마일리지: 삼성 전기차 1,500km', text(mile, 'miRate'), '37%');
  // 18,000km 초과 → 0%
  mile.elements.get('miInsurer').value = 'average';
  mile.elements.get('miEV').checked = false;
  mile.elements.get('miKm').value = '20000';
  mile.elements.get('miForm').fire('input');
  eq('마일리지: 2만km 할인 없음', text(mile, 'miRate'), '0%');
  eq('마일리지: 2만km 환급 0원', text(mile, 'miRefund'), won(0));
}

/* ---------------- 4. 타이어 ---------------- */
const tire = buildPage('calculators/tire-size.html', ['js/common.js', 'js/calc-tire.js', 'js/ui-tire.js']);
check('타이어: 스크립트 오류 없음', () => { if (tire.errors.length) { throw new Error(tire.errors.join(' | ')); } return true; });
{
  eq('타이어: 외경', text(tire, 'trOuter'), '634.3 mm');
  eq('타이어: 단면폭', text(tire, 'trWidth'), '225 mm');
  eq('타이어: 4짝 비용', text(tire, 'trCost'), won(500000));
  eq('타이어: 잔여 거리', text(tire, 'trRemainKm'), '24,375 km');
  eq('타이어: 속도등급', text(tire, 'trSpeed'), 'W · 270km/h');
  eq('타이어: 하중지수', text(tire, 'trLoad'), '91 · 615kg (1본당)');
  check('타이어: 호환 규격 표시', () => tire.elements.get('trCompat').children.length > 0);
  // 2짝 선택 → 250,000원
  tire.elements.get('trCount').value = '2';
  tire.elements.get('tireForm').fire('change');
  eq('타이어: 2짝 비용', text(tire, 'trCost'), won(250000));
  // 규격 오류
  tire.elements.get('trSize').value = '225-45-17';
  tire.elements.get('tireForm').fire('input');
  eq('타이어: 잘못된 규격 안내', text(tire, 'trSizeLabel'), '규격 확인 필요');
  // 정상 복귀 + 1.6mm 이하 경고
  tire.elements.get('trSize').value = '205/55R16 91H';
  tire.elements.get('trDepth').value = '1.5';
  tire.elements.get('tireForm').fire('input');
  check('타이어: 즉시 교체 경고', () => (text(tire, 'trWarn') || '').includes('바로 교체'));
}

/* ---------------- 5. 자동차세·유류비 ---------------- */
const tax = buildPage('calculators/car-tax-fuel.html', ['js/common.js', 'js/calc-tax-fuel.js', 'js/ui-tax-fuel.js']);
check('자동차세: 스크립트 오류 없음', () => { if (tax.errors.length) { throw new Error(tax.errors.join(' | ')); } return true; });
{
  const r = tax.window.CarCost.carTax({ cc: 1998, regYear: 2022, taxYear: 2026, isEV: false });
  eq('자동차세: 연세액', text(tax, 'txAnnual'), won(r.annual));
  eq('자동차세: 본세', text(tax, 'txBase'), won(r.base));
  eq('자동차세: 세율 표시', text(tax, 'txRate'), '200원/cc');
  eq('자동차세: 차령', text(tax, 'txAge'), '5년차 · 15% 경감');
  check('자동차세: 4개 시기 표', () => tax.elements.get('txRows').children.length === 4);
  const p = tax.window.CarCost.prepay({ annual: r.annual, month: 1, taxYear: 2026 });
  eq('자동차세: 1월 공제액', text(tax, 'txPrepay'), won(p.deduction));
  eq('자동차세: 1월 실납부', text(tax, 'txPaid'), won(p.paid));
  // 전기차 체크
  tax.elements.get('txEV').checked = true;
  tax.elements.get('taxForm').fire('change');
  eq('자동차세: 전기차 13만원', text(tax, 'txAnnual'), won(130000));
  // 유류비
  const f = tax.window.CarCost.fuelCompare({ annualKm: 15000, gasPrice: 1847, gasKmPerL: 12, elecPrice: 300, evEfficiency: 5.5 });
  eq('유류비: 내연기관', text(tax, 'fuGasCost'), won(f.gasCost));
  eq('유류비: 전기차', text(tax, 'fuEvCost'), won(f.evCost));
  eq('유류비: 절감액', text(tax, 'fuSaving'), won(f.saving));
  check('유류비: 게이지 폭', () => String(tax.elements.get('fuGauge').style.width).includes('%'));
}

/* ---------------- 결과 ---------------- */
const totalTests = passed + failures.length;
console.log('차계부랩 화면(UI) 런타임 테스트');
console.log('통과 ' + passed + ' / ' + totalTests + ' (' + (passed / totalTests * 100).toFixed(1) + '%)');
if (failures.length) {
  console.log('\n실패:');
  failures.forEach((f) => console.log(' - ' + f));
  process.exit(1);
}
console.log('모든 화면 테스트를 통과했습니다.');
