#!/usr/bin/env node
/**
 * 차계부랩 정적 사이트 검증
 * - 필수 파일 / ads.txt / robots / sitemap
 * - 모든 HTML: head 메타, AdSense 스크립트, 상대경로 링크, id 중복, 태그 균형
 * - 계산기 페이지: JS가 참조하는 id 존재, label for 대상 존재
 * - 가이드: 본문 3,500자 이상, 목차·FAQ·계산기 링크
 * 실행: node scripts/verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const BASE = 'https://asas907595-jpg.github.io/car-cost-kit/';
const ADS = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2724184968728867" crossorigin="anonymous"></script>';
const ADS_TXT = 'google.com, pub-2724184968728867, DIRECT, f08c47fec0942fa0';

let checks = 0;
const failures = [];
const notes = [];

function check(name, condition, detail) {
  checks += 1;
  if (!condition) { failures.push(name + (detail ? ' :: ' + detail : '')); }
  return !!condition;
}
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') { continue; }
    const rel = path.join(dir, entry.name).replace(/\\/g, '/');
    if (entry.isDirectory()) { walk(rel, out); } else { out.push(rel); }
  }
  return out;
}

/* ---------- 1. 필수 파일 ---------- */
const required = [
  '.nojekyll', 'ads.txt', 'robots.txt', 'sitemap.xml', '404.html', 'index.html',
  'about.html', 'privacy.html', 'terms.html', 'contact.html', 'css/style.css',
  'js/common.js', 'js/calc-total.js', 'js/calc-mileage.js', 'js/calc-tire.js', 'js/calc-tax-fuel.js',
  'js/ui-quick.js', 'js/ui-total.js', 'js/ui-mileage.js', 'js/ui-tire.js', 'js/ui-tax-fuel.js',
  'calculators/index.html', 'calculators/total-cost.html', 'calculators/insurance-mileage.html',
  'calculators/tire-size.html', 'calculators/car-tax-fuel.html',
  'guides/index.html', 'guides/insurance-mileage-2026.html', 'guides/tire-sidewall-2026.html',
  'guides/car-tax-prepay-2026.html', 'guides/oil-brake-pad-2026.html',
  'guides/new-vs-used-tco-2026.html', 'guides/toll-discount-2026.html'
];
required.forEach((f) => check('필수 파일: ' + f, exists(f)));

check('.nojekyll는 빈 파일', exists('.nojekyll') && fs.statSync(path.join(ROOT, '.nojekyll')).size === 0);
check('ads.txt 내용 일치', exists('ads.txt') && read('ads.txt').trim() === ADS_TXT, exists('ads.txt') ? read('ads.txt').trim() : 'missing');
check('robots.txt에 sitemap 명시', exists('robots.txt') && read('robots.txt').includes('Sitemap: ' + BASE + 'sitemap.xml'));
check('CSS에 슬레이트 팔레트 정의', exists('css/style.css') && read('css/style.css').includes('--slate-900'));

/* ---------- 2. HTML 공통 검사 ---------- */
const htmlFiles = walk('.').filter((f) => f.endsWith('.html')).sort();
check('HTML 15페이지 이상', htmlFiles.length >= 15, htmlFiles.length + '개');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const BALANCE_TAGS = new Set(['div', 'section', 'ul', 'ol', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
  'header', 'footer', 'main', 'article', 'aside', 'nav', 'form', 'details', 'summary', 'fieldset', 'figure']);

const pageInfo = new Map();

function expectedCanonical(rel) {
  const norm = rel.replace(/\\/g, '/');
  return BASE + (norm.endsWith('index.html') ? norm.slice(0, -'index.html'.length) : norm);
}

for (const rel of htmlFiles) {
  const text = read(rel);
  const is404 = rel === '404.html';
  const ids = new Set();
  const page = { rel, text };

  check(rel + ': lang="ko"', /<html[^>]*\blang="ko"/.test(text));
  check(rel + ': UTF-8 charset', /<meta charset="utf-8">/i.test(text));
  check(rel + ': viewport', /name="viewport"/.test(text));
  check(rel + ': <title>', /<title>[^<]{5,}<\/title>/.test(text));
  check(rel + ': 본문 main#main', /<main id="main">/.test(text) || is404);

  const idMatches = [...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  idMatches.forEach((id) => {
    if (ids.has(id)) { check(rel + ': id 중복 ' + id, false); }
    ids.add(id);
  });
  page.ids = ids;

  check(rel + ': h1 1개', (text.match(/<h1[\s>]/g) || []).length === 1);

  if (!is404) {
    check(rel + ': meta description', /<meta name="description" content="[^"]{40,}"/.test(text));
    check(rel + ': canonical', text.includes('<link rel="canonical" href="' + expectedCanonical(rel) + '">'),
      expectedCanonical(rel));
    check(rel + ': og:url', text.includes('<meta property="og:url" content="' + expectedCanonical(rel) + '">'));
    check(rel + ': AdSense 계정 메타', text.includes('name="google-adsense-account" content="ca-pub-2724184968728867"'));
    check(rel + ': AdSense 스크립트', text.includes(ADS));
  }
  if (is404) {
    check('404.html: AdSense 스크립트 없음', !text.includes(ADS));
    check('404.html: noindex', /name="robots" content="noindex"/.test(text));
  }

  /* 상대경로 링크 검사 */
  const attrs = [...text.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  for (const raw of attrs) {
    if (raw === '' || raw.startsWith('#') || raw.startsWith('data:') || raw.startsWith('mailto:') ||
        raw.startsWith('tel:') || raw.startsWith('javascript:') || raw.startsWith('http://') ||
        raw.startsWith('https://') || raw.startsWith('//')) {
      if (raw.startsWith('#') && raw.length > 1) {
        check(rel + ': 앵커 대상 ' + raw, ids.has(raw.slice(1)));
      }
      if (raw.startsWith('/') && !raw.startsWith('//')) {
        check(rel + ': 내부 절대경로 금지 ' + raw, false);
      }
      continue;
    }
    const [pathPart, hash] = raw.split('#');
    if (!pathPart) { continue; }
    let target = path.resolve(path.dirname(path.join(ROOT, rel)), decodeURI(pathPart));
    if (pathPart.endsWith('/')) { target = path.join(target, 'index.html'); }
    const ok = fs.existsSync(target) && fs.statSync(target).isFile();
    check(rel + ': 링크 존재 ' + raw, ok);
    if (ok && hash && target.endsWith('.html')) {
      const targetText = fs.readFileSync(target, 'utf8');
      check(rel + ': 앵커 대상 ' + raw, targetText.includes('id="' + hash + '"'));
    }
  }

  /* data-base-link (404 전용) */
  const baseLinks = [...text.matchAll(/data-base-link="([^"]+)"/g)].map((m) => m[1]);
  baseLinks.forEach((p) => check(rel + ': 기준경로 링크 ' + p, exists(p.replace(/\/$/, '/index.html'))));

  /* label for 대상 */
  for (const m of text.matchAll(/<label[^>]*\bfor="([^"]+)"/g)) {
    check(rel + ': label for "' + m[1] + '"', ids.has(m[1]));
  }
  /* aria-controls 대상 */
  for (const m of text.matchAll(/aria-controls="([^"]+)"/g)) {
    check(rel + ': aria-controls "' + m[1] + '"', ids.has(m[1]));
  }

  /* script src / stylesheet 존재 */
  for (const m of text.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) {
    if (/^https?:/.test(m[1])) { continue; }
    check(rel + ': 스크립트 파일 ' + m[1], exists(path.join(path.dirname(rel), m[1])));
  }

  /* 태그 균형 (주요 블록 태그) */
  const cleaned = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  const stack = [];
  let balanceOk = true;
  let balanceDetail = '';
  for (const m of cleaned.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g)) {
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    const tail = m[3] || '';
    if (VOID.has(name) || tail.trim().endsWith('/')) { continue; }
    if (!BALANCE_TAGS.has(name)) { continue; }
    if (!closing) { stack.push(name); }
    else {
      const top = stack.pop();
      if (top !== name) {
        balanceOk = false;
        balanceDetail = '</' + name + '> 앞에 <' + (top || 'none') + '>';
        break;
      }
    }
  }
  if (stack.length) { balanceOk = false; balanceDetail = balanceDetail || ('닫히지 않은 <' + stack[stack.length - 1] + '>'); }
  check(rel + ': 블록 태그 균형', balanceOk, balanceDetail);

  pageInfo.set(rel, page);
}

/* ---------- 3. 계산기 JS ↔ HTML id 결합 ---------- */
const calculatorPages = {
  'index.html': ['js/ui-quick.js'],
  'calculators/total-cost.html': ['js/ui-total.js'],
  'calculators/insurance-mileage.html': ['js/ui-mileage.js'],
  'calculators/tire-size.html': ['js/ui-tire.js'],
  'calculators/car-tax-fuel.html': ['js/ui-tax-fuel.js']
};
Object.entries(calculatorPages).forEach(([page, scripts]) => {
  const info = pageInfo.get(page);
  if (!info) { check(page + ': 페이지 존재', false); return; }
  scripts.forEach((script) => {
    const js = read(script);
    const refs = new Set();
    for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) { refs.add(m[1]); }
    for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) { refs.add(m[1]); }
    refs.forEach((id) => check(page + ': JS id "' + id + '" 존재', info.ids.has(id)));
  });
  check(page + ': common.js 로드', /<script src="[./]*js\/common\.js"><\/script>/.test(info.text));
  check(page + ': 계산 로직 로드', /calc-(total|mileage|tire|tax-fuel)\.js/.test(info.text));
});

/* ---------- 4. 가이드 분량/구성 ---------- */
const guideFiles = htmlFiles.filter((f) => f.startsWith('guides/') && !f.endsWith('index.html'));
check('가이드 6편 이상', guideFiles.length >= 6, guideFiles.length + '편');
const guideStats = [];
for (const rel of guideFiles) {
  const text = read(rel);
  const article = text.match(/<article[\s\S]*?<\/article>/);
  const body = (article ? article[0] : text)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ');
  const chars = body.replace(/\s/g, '').length;
  guideStats.push({ rel, chars });
  check(rel + ': 본문 3,500자 이상', chars >= 3500, chars + '자');
  check(rel + ': 목차(class=toc)', /class="toc"/.test(text));
  check(rel + ': FAQ', /class="faq"/.test(text));
  check(rel + ': h2 4개 이상', (text.match(/<h2[\s>]/g) || []).length >= 4);
  check(rel + ': 계산기 링크', /href="\.\.\/calculators\//.test(text));
  check(rel + ': 기준일 표기', /2026-12-13/.test(text));
}

/* ---------- 5. sitemap ---------- */
const sitemap = read('sitemap.xml');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check('sitemap 10개 이상', locs.length >= 10, locs.length + '개');
const sitemapFiles = new Set();
for (const loc of locs) {
  check('sitemap URL 기준경로: ' + loc, loc.startsWith(BASE));
  const rel = loc.slice(BASE.length) || 'index.html';
  const file = rel.endsWith('/') ? rel + 'index.html' : rel;
  check('sitemap 대상 존재: ' + file, exists(file));
  sitemapFiles.add(file.replace(/\\/g, '/'));
}
const indexable = htmlFiles.filter((f) => f !== '404.html');
for (const f of indexable) {
  check('sitemap에 포함: ' + f, sitemapFiles.has(f));
}
for (const f of sitemapFiles) {
  check('sitemap에 404 없음: ' + f, f !== '404.html');
}

/* ---------- 결과 ---------- */
console.log('차계부랩 사이트 검증');
console.log('HTML ' + htmlFiles.length + '페이지 · 검사 ' + checks + '건');
console.log('');
console.log('가이드 본문 분량(공백 제외):');
guideStats.sort((a, b) => a.rel.localeCompare(b.rel)).forEach((g) => {
  console.log('  - ' + g.rel.padEnd(42, ' ') + g.chars.toLocaleString('ko-KR') + '자');
});
console.log('');

if (failures.length) {
  console.log('실패 ' + failures.length + '건:');
  failures.slice(0, 80).forEach((f) => console.log('  ✗ ' + f));
  if (failures.length > 80) { console.log('  ... 외 ' + (failures.length - 80) + '건'); }
  process.exit(1);
}
console.log('통과 ' + checks + ' / ' + checks + ' (100%)');
console.log('모든 검증을 통과했습니다.');
