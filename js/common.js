/* 차계부랩 공통 스크립트: 모바일 메뉴, 현재 메뉴 표시, 연도 */
(function () {
  'use strict';

  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('siteNav');

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    nav.addEventListener('click', function (e) {
      if (e.target && e.target.tagName === 'A') {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  // 현재 페이지에 해당하는 메뉴 강조 (경로를 정확히 비교)
  var rawPath = window.location.pathname;
  var current = /\/$/.test(rawPath) ? rawPath + 'index.html' : rawPath;
  var links = document.querySelectorAll('#siteNav a');
  Array.prototype.forEach.call(links, function (link) {
    var href = link.getAttribute('href');
    if (!href) { return; }
    var resolved = href.split('#')[0].split('?')[0];
    try {
      if (window.location.href) {
        resolved = new URL(href, window.location.href).pathname;
      }
    } catch (e) { /* href 기준값 유지 */ }
    if (resolved === current && resolved !== '/') {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
    }
  });

  // 푸터 연도
  var year = document.getElementById('year');
  if (year) { year.textContent = String(new Date().getFullYear()); }

  // 결과 갱신 시 부드러운 강조 (계산기 공통)
  window.CarCostUI = window.CarCostUI || {};
  window.CarCostUI.flash = function (el) {
    if (!el) { return; }
    el.style.transition = 'none';
    el.style.opacity = '0.55';
    void el.offsetWidth;
    el.style.transition = 'opacity .25s ease';
    el.style.opacity = '1';
  };

  window.CarCostUI.formatWon = function (value) {
    var n = Math.round(Number(value) || 0);
    return n.toLocaleString('ko-KR') + '원';
  };
  window.CarCostUI.formatMan = function (value) {
    var man = (Number(value) || 0) / 10000;
    var digits = Math.abs(man) >= 100 ? 0 : 1;
    return man.toLocaleString('ko-KR', { maximumFractionDigits: digits, minimumFractionDigits: 0 }) + '만 원';
  };
  window.CarCostUI.num = function (el, fallback) {
    if (!el) { return fallback; }
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    return isFinite(v) ? v : fallback;
  };
})();
