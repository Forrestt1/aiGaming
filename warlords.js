/* 军阀专题：地图放大、滚动入场、数字滚动 */
(function () {
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* 历史地图放大 */
  var lightbox = document.createElement('div');
  lightbox.className = 'wl-lightbox';
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-label', '军阀割据地图');
  lightbox.innerHTML = '<button class="wl-lightbox-close" type="button" aria-label="关闭">×</button><img alt="1925 年中国军阀割据形势图">';
  document.body.appendChild(lightbox);
  var lbImg = lightbox.querySelector('img');
  var closeBtn = lightbox.querySelector('.wl-lightbox-close');
  var lastFocus = null;

  function openMap(href, alt) {
    lastFocus = document.activeElement;
    lbImg.src = href;
    lbImg.alt = alt || '军阀割据地图';
    lightbox.classList.add('is-on');
    document.documentElement.style.overflow = 'hidden';
    closeBtn.focus();
  }
  function closeMap() {
    lightbox.classList.remove('is-on');
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.wl-map-zoom'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      openMap(a.getAttribute('href'), (a.querySelector('img') || {}).alt);
    });
  });
  closeBtn.addEventListener('click', closeMap);
  lightbox.addEventListener('click', function (e) { if (e.target === lightbox) closeMap(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lightbox.classList.contains('is-on')) closeMap(); });

  /* 滚动入场 */
  var targets = Array.prototype.slice.call(document.querySelectorAll(
    '.leader-card, .faction-card, .war-list li, .wl-prose p, .wl-map-frame'
  ));
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('motion');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '200px 0px 200px 0px', threshold: 0.01 });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* 数字滚动 */
  if (!reduce) {
    Array.prototype.forEach.call(document.querySelectorAll('.wl-stats b'), function (el) {
      var target = parseInt(el.textContent, 10);
      if (!target) return;
      el.textContent = '0';
      var start = null;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min(1, (ts - start) / 800);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) window.requestAnimationFrame(step);
      }
      window.requestAnimationFrame(step);
    });
  }
})();
