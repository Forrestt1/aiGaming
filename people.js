/* 人物小传：三人对照 / 单人视图 */
(function () {
  'use strict';
  var matrix = document.getElementById('matrix');
  if (!matrix) return;
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.pp-tabs button'));

  function setView(view) {
    matrix.setAttribute('data-view', view);
    tabs.forEach(function (b) {
      var on = b.getAttribute('data-view') === view;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  tabs.forEach(function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-view-jump]'), function (a) {
    a.addEventListener('click', function () { setView(a.getAttribute('data-view-jump')); });
  });

  setView(window.innerWidth < 900 ? 'sun' : 'all');
})();
