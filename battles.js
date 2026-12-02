/* 战役库：筛选、搜索、详情 */
(function () {
  'use strict';

  var PERIOD_COLOR = {
    'late-qing': '#8a5a3b',
    'warlord': '#6d7f4f',
    'soviet': '#a8342a',
    'anti-japan': '#2f5d7c',
    'civil': '#7a4a5a'
  };

  var BATTLE_MAPS = {
    'long-march': 'assets/maps/four-crossings.svg',
    'taierzhuang': 'assets/maps/taierzhuang.svg',
    'hundred-regiments': 'assets/maps/baizhu-dajiao.svg',
    'liaoshen': 'assets/maps/liaoshen-campaign.svg',
    'yangtze': 'assets/maps/dujiang-campaign.svg',
    'huaihai': 'assets/maps/huaihai.svg'
  };

  var byId = {};
  window.BATTLES.forEach(function (b) { byId[b.id] = b; });

  var periodName = {};
  window.PERIODS.forEach(function (p) { periodName[p.id] = p.name; });

  var state = { period: 'all', q: '' };

  var grid = document.getElementById('battle-grid');
  var countEl = document.getElementById('count');
  var chipsEl = document.getElementById('period-chips');
  var searchEl = document.getElementById('search');
  var dialog = document.getElementById('battle-dialog');

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function startVal(b) {
    var parts = b.date.split('—')[0].trim().split('.');
    var y = +parts[0] || 0, m = +parts[1] || 0, d = +parts[2] || 0;
    return y + m / 12 + d / 365;
  }

  var sorted = window.BATTLES.slice().sort(function (a, b) { return startVal(a) - startVal(b); });

  function matches(b) {
    if (state.period !== 'all' && b.period !== state.period) return false;
    if (!state.q) return true;
    var hay = [b.name, b.place, b.result, b.impact, b.main, b.support, b.rear]
      .concat(b.sides.map(function (s) { return s.name + ' ' + s.force + ' ' + s.cmd; }))
      .join(' ').toLowerCase();
    return hay.indexOf(state.q) !== -1;
  }

  function card(b) {
    var color = PERIOD_COLOR[b.period] || '#a8342a';
    return '<article class="battle-card" data-id="' + b.id + '" tabindex="0" role="button" ' +
      'aria-label="查看' + esc(b.name) + '详情" style="--pc:' + color + '">' +
      '<div class="bc-top"><span class="bc-period">' + periodName[b.period] + '</span>' +
        '<span class="bc-date">' + esc(b.date) + '</span></div>' +
      '<h2>' + esc(b.name) + '</h2>' +
      '<p class="bc-place">' + esc(b.place) + '</p>' +
      '<p class="bc-sides">' + b.sides.map(function (s) {
        return '<b>' + esc(s.name) + '</b> ' + esc(s.force) + ' · ' + esc(s.cmd.split('、').slice(0, 2).join('、'));
      }).join('<br>') + '</p>' +
      '<p class="bc-result">' + esc(b.result) + '</p>' +
      '<dl class="bc-roles">' +
        '<div><dt>主力</dt><dd>' + esc(b.main) + '</dd></div>' +
        '<div><dt>配合</dt><dd>' + esc(b.support) + '</dd></div>' +
        '<div><dt>后方</dt><dd>' + esc(b.rear) + '</dd></div>' +
      '</dl>' +
      '<span class="bc-more">查看详情 →</span>' +
    '</article>';
  }

  function render() {
    var list = sorted.filter(matches);
    grid.innerHTML = list.length
      ? list.map(card).join('')
      : '<p class="empty">没有匹配的战役。换个关键词，或点「全部」。</p>';
    countEl.textContent = '显示 ' + list.length + ' / ' + window.BATTLES.length + ' 场';
  }

  function renderChips() {
    var items = [{ id: 'all', name: '全部', n: window.BATTLES.length }].concat(
      window.PERIODS.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          n: window.BATTLES.filter(function (b) { return b.period === p.id; }).length
        };
      })
    );
    chipsEl.innerHTML = items.map(function (it) {
      var on = state.period === it.id;
      return '<button class="chipbtn' + (on ? ' is-on' : '') + '" type="button" data-period="' + it.id +
        '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        it.name + '<small>' + it.n + '</small></button>';
    }).join('');
  }

  chipsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.chipbtn');
    if (!btn) return;
    state.period = btn.getAttribute('data-period');
    Array.prototype.forEach.call(chipsEl.querySelectorAll('.chipbtn'), function (b) {
      var on = b.getAttribute('data-period') === state.period;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    render();
  });

  searchEl.addEventListener('input', function () {
    state.q = searchEl.value.trim().toLowerCase();
    render();
  });

  /* ───── 详情 ───── */
  function role(label, text, cls) {
    return '<div class="role' + (cls ? ' ' + cls : '') + '"><dt>' + label + '</dt><dd>' + esc(text) + '</dd></div>';
  }

  function setHash(id) {
    try {
      history.replaceState(null, '', '#' + id);
    } catch (err) {
      location.hash = id;
    }
  }

  function clearHash() {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (err) {
      location.hash = '';
    }
  }

  function openBattle(id) {
    var b = byId[id];
    if (!b) return;

    document.getElementById('dlg-kicker').textContent =
      periodName[b.period] + ' · ' + b.date + ' · ' + b.place;
    document.getElementById('dlg-title').textContent = b.name;

    var map = BATTLE_MAPS[b.id]
      ? '<figure class="battle-map"><a href="' + BATTLE_MAPS[b.id] + '" target="_blank" rel="noopener">' +
        '<img src="' + BATTLE_MAPS[b.id] + '" alt="' + esc(b.name) + '示意图"></a>' +
        '<figcaption>战役路线示意图 · 点图可放大</figcaption></figure>'
      : '';
    var body = map + '<div class="dlg-meta"><span><b>时期</b> ' + periodName[b.period] +
      '</span><span><b>地点</b> ' + esc(b.place) +
      '</span><span><b>时间</b> ' + esc(b.date) + '</span></div>' +
      '<div class="sides">' + b.sides.map(function (s) {
        return '<section class="side-card"><h3>' + esc(s.name) + '</h3>' +
          '<p><span>部队</span> ' + esc(s.force) + '</p>' +
          '<p><span>指挥</span> ' + esc(s.cmd) + '</p>' +
          '<p class="troops">' + esc(s.troops) + '</p></section>';
      }).join('') + '</div>' +
      '<dl class="roles">' +
        role('主力', b.main, 'main') +
        role('配合', b.support) +
        role('后方', b.rear) +
        role('结果', b.result) +
        role('影响', b.impact) +
      '</dl>' +
      (b.note ? '<p class="dlg-note"><b>数字与说法</b>　' + esc(b.note) + '</p>' : '');

    document.getElementById('dlg-body').innerHTML = body;
    if (!dialog.open) dialog.showModal();
    dialog.classList.remove('is-in');
    window.requestAnimationFrame(function () { dialog.classList.add('is-in'); });
    document.documentElement.style.overflow = 'hidden';
    if (location.hash !== '#' + id) setHash(id);
  }

  function closeBattle() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('close', function () {
    dialog.classList.remove('is-in');
    document.documentElement.style.overflow = '';
    if (location.hash) clearHash();
  });

  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) closeBattle();
  });
  document.getElementById('dlg-close').addEventListener('click', closeBattle);

  grid.addEventListener('click', function (e) {
    var cardEl = e.target.closest('.battle-card');
    if (cardEl) openBattle(cardEl.getAttribute('data-id'));
  });

  grid.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var cardEl = e.target.closest('.battle-card');
    if (!cardEl) return;
    e.preventDefault();
    openBattle(cardEl.getAttribute('data-id'));
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== searchEl) {
      e.preventDefault();
      searchEl.focus();
    }
  });

  renderChips();
  render();

  var hash = location.hash.slice(1);
  if (hash && byId[hash]) {
    setTimeout(function () { openBattle(hash); }, 80);
  }
})();
