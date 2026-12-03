/* 人物时间线：单个人物切换、入场与红线进度 */
(function () {
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var sections = Array.prototype.slice.call(document.querySelectorAll('.pt-person'));
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.pt-tabs button'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-person-jump]'));
  if (!sections.length) return;

  var lists = Array.prototype.slice.call(document.querySelectorAll('.pt-list'));

  function updateLines() {
    var vh = window.innerHeight;
    lists.forEach(function (list) {
      var r = list.getBoundingClientRect();
      if (!r.height || r.bottom < 0 || r.top > vh) return;
      var p = (vh * 0.62 - r.top) / r.height;
      list.style.setProperty('--line', Math.max(0, Math.min(1, p)).toFixed(3));
    });
  }

  function setPerson(id, scroll) {
    Array.prototype.forEach.call(document.querySelectorAll('.pt-item.is-target'), function (el) { el.classList.remove('is-target'); });
    var found = false;
    sections.forEach(function (s) {
      var on = s.getAttribute('data-person') === id;
      s.classList.toggle('is-on', on);
      if (on) found = true;
    });
    if (!found) return;
    tabs.forEach(function (b) {
      var on = b.getAttribute('data-person') === id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    cards.forEach(function (a) {
      a.classList.toggle('is-on', a.getAttribute('data-person-jump') === id);
    });
    if (scroll) {
      var top = document.querySelector('.pt-tabs-wrap').getBoundingClientRect().top + window.scrollY - 4;
      window.scrollTo({ top: top, behavior: 'auto' });
    }
    window.requestAnimationFrame(updateLines);
  }

  tabs.forEach(function (b) {
    b.addEventListener('click', function () { setPerson(b.getAttribute('data-person'), false); });
  });
  cards.forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      setPerson(a.getAttribute('data-person-jump'), true);
    });
  });

  function scrollToYear(person, year) {
    var section = document.querySelector('.pt-person[data-person="' + person + '"]');
    if (!section) return;
    var list = section.querySelectorAll('.pt-item');
    var best = null, bestDiff = Infinity;
    Array.prototype.forEach.call(list, function (item) {
      var y = parseInt((item.querySelector('.pt-date b') || {}).textContent, 10);
      if (!y) return;
      var diff = Math.abs(y - year);
      if (diff < bestDiff) { bestDiff = diff; best = item; }
    });
    if (!best) return;
    var top = best.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: top, behavior: 'auto' });
    best.classList.add('is-target');
    window.setTimeout(function () { best.classList.remove('is-target'); }, 2600);
  }

  function routeHash() {
    var hash = (location.hash || '').replace('#', '');
    var m = hash.match(/^(sun|chiang|mao)(?:-(\d{4}))?$/);
    var person = m ? m[1] : 'sun';
    var year = m && m[2] ? parseInt(m[2], 10) : null;
    setPerson(person, false);
    function scrollToTarget() {
      var section = document.querySelector('.pt-person[data-person="' + person + '"]');
      if (!section || !section.classList.contains('is-on')) return;
      if (year) {
        scrollToYear(person, year);
      } else if (m) {
        var el = document.getElementById(person);
        if (!el) return;
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 84, behavior: 'auto' });
      }
    }
    if (year || m) {
      window.setTimeout(scrollToTarget, 120);
      window.setTimeout(scrollToTarget, 420);
      window.setTimeout(scrollToTarget, 900);
      if (document.readyState !== 'complete') {
        window.addEventListener('load', scrollToTarget, { once: true });
      }
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { window.setTimeout(scrollToTarget, 40); });
      }
    }
  }
  routeHash();
  window.addEventListener('hashchange', routeHash);

  /* 时间线条目入场 */
  var items = Array.prototype.slice.call(document.querySelectorAll('.pt-item'));
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('motion');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '200px 0px 200px 0px', threshold: 0.01 });
    items.forEach(function (el) { io.observe(el); });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; updateLines(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  updateLines();
})();
