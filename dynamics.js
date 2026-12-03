/* 动态层：微尘、卷首入场、章节浮现、数字滚动 */
(function () {
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduce || !('IntersectionObserver' in window)) return;

  document.documentElement.classList.add('js-motion');

  /* 卷首微尘 */
  var seeds = [
    [6, 18, 3, 0, 17], [13, 62, 2, 4, 21], [21, 34, 4, 8, 19],
    [29, 74, 2, 2, 23], [37, 24, 3, 6, 18], [45, 58, 2, 10, 22],
    [54, 15, 4, 3, 20], [62, 68, 2, 7, 24], [70, 30, 3, 1, 17],
    [78, 56, 2, 9, 21], [86, 22, 3, 5, 19], [93, 64, 2, 11, 23]
  ];
  Array.prototype.forEach.call(document.querySelectorAll('.masthead, .wl-hero, .pp-hero, .subhead'), function (hero) {
    var box = document.createElement('div');
    box.className = 'hero-ambient';
    box.setAttribute('aria-hidden', 'true');
    seeds.forEach(function (s, i) {
      var dot = document.createElement('i');
      dot.style.left = s[0] + '%';
      dot.style.top = s[1] + '%';
      dot.style.width = s[2] + 'px';
      dot.style.height = s[2] + 'px';
      dot.style.animationDelay = '-' + s[3] + 's';
      dot.style.animationDuration = s[4] + 's';
      if (i % 3 === 0) dot.style.opacity = '.4';
      box.appendChild(dot);
    });
    hero.appendChild(box);
  });

  /* 章节 / 导语浮现 */
  var targets = Array.prototype.slice.call(document.querySelectorAll(
    '.era-head, .era-lead, .interlude .wrap, .toc-head, .overview h2, .overview p, ' +
    '.wl-section-head, .wl-section .wl-lead, .pt-person-head, .battle-card'
  ));
  targets.forEach(function (el) { el.classList.add('dyn-reveal'); });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  targets.forEach(function (el) { io.observe(el); });

})();
