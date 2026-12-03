/* 人物时间线：单个人物切换 */
(function () {
  'use strict';
  var sections = Array.prototype.slice.call(document.querySelectorAll('.pt-person'));
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.pt-tabs button'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-person-jump]'));
  if (!sections.length) return;

  function setPerson(id, scroll) {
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

  var hash = (location.hash || '').replace('#', '');
  setPerson(hash === 'chiang' || hash === 'mao' ? hash : 'sun', false);
})();
