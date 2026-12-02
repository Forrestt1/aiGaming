/* 军阀专题：地图区域与势力卡联动 */
(function () {
  'use strict';
  var regions = Array.prototype.slice.call(document.querySelectorAll('.wl-region'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.faction-card'));

  function select(faction) {
    regions.forEach(function (g) {
      var on = g.getAttribute('data-faction') === faction;
      g.classList.toggle('is-on', on);
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    cards.forEach(function (c) {
      c.classList.toggle('is-on', c.getAttribute('data-faction') === faction);
    });
  }

  regions.forEach(function (g) {
    g.setAttribute('aria-pressed', 'false');
    g.addEventListener('click', function () { select(g.getAttribute('data-faction')); });
    g.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      select(g.getAttribute('data-faction'));
    });
  });

  cards.forEach(function (c) {
    c.addEventListener('click', function () { select(c.getAttribute('data-faction')); });
  });
})();
