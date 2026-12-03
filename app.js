/* 时间线页面渲染 */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var laneIds = Object.keys(window.LANES);
  var chartBox = null;

  /* 把 1842.8 / 1843–44 统一成 1842年8月 / 1843—1844年 */
  function formatTime(t) {
    t = String(t || '').trim();
    var m;
    if ((m = t.match(/^(\d{4})$/))) return m[1] + '年';
    if ((m = t.match(/^(\d{4})\.(\d{1,2})$/))) return m[1] + '年' + m[2] + '月';
    if ((m = t.match(/^(\d{4})\.(\d{1,2})[—–-](\d{1,2})$/))) {
      return m[1] + '年' + m[2] + '—' + m[3] + '月';
    }
    if ((m = t.match(/^(\d{4})[—–-](\d{2})$/))) {
      return m[1] + '—' + m[1].slice(0, 2) + m[2] + '年';
    }
    return t;
  }

  /* 正文里的条约名 → 对应事件，点开后可跳到条约档案 */
  var TREATY_TO_KEY = {
    "《南京条约》": "e1:1842.8",
    "《虎门条约》": "e1:1843–44",
    "《望厦条约》": "e1:1843–44",
    "《黄埔条约》": "e1:1843–44",
    "《瑷珲条约》": "e1:1858",
    "《天津条约》": "e1:1858",
    "《北京条约》": "e1:1860.10",
    "《伊犁条约》": "e2:1881",
    "《中法新约》": "e2:1884–85",
    "《马关条约》": "e3:1895.4",
    "《胶澳租界条约》": "e3:1897",
    "《旅大租地条约》": "e3:1898.6",
    "《订租威海卫专条》": "e3:1898.6",
    "《辛丑条约》": "e3:1901.9",
    "《朴茨茅斯条约》": "e4:1905",
    "《民四条约》": "e5:1915",
    "二十一条": "e5:1915",
    "《塘沽协定》": "e7:1933",
    "中美、中英新约": "e8:1943",
    "《中苏友好同盟条约》": "e8:1945.8"
  };

  function linkTreaties(text) {
    if (!text) return '';
    var names = Object.keys(TREATY_TO_KEY).sort(function (a, b) { return b.length - a.length; });
    names.forEach(function (name) {
      var key = TREATY_TO_KEY[name];
      var anchor = '<a class="essay-jump" href="#" data-row="' + key + '" data-treaty="' + name + '">' + name + '</a>';
      text = text.split(name).join(anchor);
    });
    return text;
  }

  function yearOf(clientX) {
    var svg = $('#chart svg');
    if (!svg || !chartBox) return null;
    var r = svg.getBoundingClientRect();
    if (!r.width) return null;
    var vx = (clientX - r.left) / r.width * chartBox.W;
    if (vx < chartBox.PAD_L || vx > chartBox.W - chartBox.PAD_R) return null;
    var t = (vx - chartBox.PAD_L) / (chartBox.W - chartBox.PAD_L - chartBox.PAD_R);
    var y = chartBox.minY + t * (chartBox.maxY - chartBox.minY);
    return Math.max(chartBox.minY, Math.min(chartBox.maxY, y));
  }

  function laneColor(id) {
    return (window.LANES[id] && window.LANES[id].color) || '#7c7264';
  }

  function eraRange(era) {
    var m = era.years.match(/\d{4}/g);
    return m ? [+m[0], +m[1]] : [1840, 1949];
  }

  function eraOfYear(y) {
    var best = window.ERAS[0], bestDist = Infinity;
    for (var i = 0; i < window.ERAS.length; i++) {
      var r = eraRange(window.ERAS[i]);
      var d = y < r[0] ? r[0] - y : (y > r[1] ? y - r[1] : 0);
      if (d <= bestDist) { bestDist = d; best = window.ERAS[i]; }
    }
    return best;
  }

  /* ───── 顶部数字 ───── */
  function renderStats() {
    var el = $('#stats');
    if (!el) return;
    var items = [
      ['109', '年'],
      [String(window.ERAS.length), '幕'],
      [String(laneIds.length), '条并行线'],
      [String(window.BATTLES.length), '场战役']
    ];
    el.innerHTML = items.map(function (it) {
      return '<li><b>' + it[0] + '</b><span>' + it[1] + '</span></li>';
    }).join('');
  }

  /* 人物 / 专题入口 */
  var PEOPLE = {
    sun: { name: '孙中山', img: 'assets/img/sun-zhongshan.jpg', href: 'people.html#sun' },
    chiang: { name: '蒋介石', img: 'assets/img/jiang-jieshi.jpg', href: 'people.html#chiang' },
    mao: { name: '毛泽东', img: 'assets/img/mao-portrait.jpg', href: 'people.html#mao' }
  };
  var ERA_PEOPLE = {
    e2: [{ id: 'sun', year: 1894 }],
    e3: [{ id: 'sun', year: 1895 }],
    e4: [{ id: 'sun', year: 1905 }, { id: 'chiang', year: 1911 }],
    e5: [{ id: 'sun', year: 1912 }, { id: 'chiang', year: 1913 }],
    e6: [{ id: 'sun', year: 1917 }, { id: 'chiang', year: 1924 }, { id: 'mao', year: 1921 }],
    e7: [{ id: 'chiang', year: 1928 }, { id: 'mao', year: 1928 }],
    e8: [{ id: 'chiang', year: 1937 }, { id: 'mao', year: 1937 }],
    e9: [{ id: 'chiang', year: 1945 }, { id: 'mao', year: 1945 }]
  };

  function personChips(eraId, year) {
    return (ERA_PEOPLE[eraId] || []).map(function (entry) {
      var p = PEOPLE[entry.id];
      var y = year || entry.year;
      return '<a class="person-chip" href="people.html#' + entry.id + '-' + y + '">' +
        '<img src="' + p.img + '" alt="" loading="lazy">' +
        '<span>' + p.name + '</span><em>小传</em></a>';
    }).join('');
  }

  /* ───── 目录 ───── */
  function renderToc() {
    var el = $('#toc-inner');
    if (!el) return;
    el.innerHTML = window.ERAS.map(function (era, i) {
      return '<li><a href="#' + era.id + '" data-era="' + era.id + '" aria-label="第' + CN[i] + '幕 ' + era.title + '">' +
        '<span class="toc-num">第' + CN[i] + '幕</span>' +
        '<span class="toc-name">' + era.title + '</span>' +
        '<span class="toc-years">' + era.years + '年</span></a></li>';
    }).join('');

    var sel = $('#toc-select');
    if (sel) {
      sel.innerHTML = window.ERAS.map(function (era, i) {
        return '<option value="' + era.id + '">第' + CN[i] + '幕 · ' + era.title + '</option>';
      }).join('');
      sel.addEventListener('change', function () {
        var target = document.getElementById(this.value);
        if (!target) return;
        var top = target.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: top, behavior: 'auto' });
      });
    }
  }

  /* ───── 总览轨道图 ───── */
  function renderChart() {
    var host = $('#chart');
    if (!host) return;

    var W = 1120, PAD_L = 104, PAD_R = 16, TOP = 46, LANE_H = 48, BAR_H = 14;
    var H = TOP + laneIds.length * LANE_H + 26;
    var minY = 1840, maxY = 1949;
    var x = function (y) { return PAD_L + (y - minY) / (maxY - minY) * (W - PAD_L - PAD_R); };
    chartBox = { W: W, PAD_L: PAD_L, PAD_R: PAD_R, minY: minY, maxY: maxY };

    var out = [];
    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="1840 到 1949 年八条力量线的并行时段图">');

    /* 幕的底色与编号 */
    window.ERAS.forEach(function (era, i) {
      var r = eraRange(era);
      var x1 = x(r[0]), x2 = x(r[1]);
      out.push('<rect class="ov-band' + (i % 2 ? ' alt' : '') + '" x="' + x1.toFixed(1) + '" y="' + (TOP - 18) +
        '" width="' + (x2 - x1).toFixed(1) + '" height="' + (H - TOP - 8) + '"/>');
      out.push('<text class="ov-era-label" x="' + ((x1 + x2) / 2).toFixed(1) + '" y="' + (TOP - 22) +
        '" text-anchor="middle">' + CN[i] + '</text>');
      if (i > 0) {
        out.push('<line class="ov-grid" x1="' + x1.toFixed(1) + '" y1="' + (TOP - 14) + '" x2="' + x1.toFixed(1) +
          '" y2="' + (H - 26) + '"/>');
      }
    });

    /* 十年刻度：每一个年份都可点 */
    function tick(year) {
      var era = eraOfYear(year);
      var tx = x(year);
      out.push('<g class="ov-tick" data-year="' + year + '" tabindex="0" role="button" aria-label="' +
        year + ' 年，跳到' + era.num + era.title + '">');
      out.push('<rect x="' + (tx - 17).toFixed(1) + '" y="' + (H - 25) + '" width="34" height="22"/>');
      out.push('<text class="ov-axis" x="' + tx.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + year + '</text>');
      out.push('</g>');
    }
    for (var yy = 1840; yy <= 1940; yy += 10) {
      out.push('<line class="ov-grid year" x1="' + x(yy).toFixed(1) + '" y1="' + (TOP - 8) + '" x2="' + x(yy).toFixed(1) +
        '" y2="' + (H - 26) + '"/>');
      tick(yy);
    }
    tick(1949);

    /* 整块可点：空白处按年份跳；再加一层整块底，接住幕与幕之间的年份缝隙 */
    out.push('<g class="ov-hit-base" aria-hidden="true"><rect x="' + PAD_L + '" y="' + (TOP - 18) +
      '" width="' + (W - PAD_L - PAD_R) + '" height="' + (H - TOP - 8) + '"/></g>');
    window.ERAS.forEach(function (era) {
      var r = eraRange(era);
      var hx1 = x(r[0]), hx2 = x(r[1]);
      out.push('<g class="ov-hit" aria-hidden="true"><rect x="' + hx1.toFixed(1) + '" y="' + (TOP - 18) +
        '" width="' + Math.max(hx2 - hx1, 1).toFixed(1) + '" height="' + (H - TOP - 8) + '"/></g>');
    });

    /* 每条线 */
    laneIds.forEach(function (id, li) {
      var lane = window.LANES[id];
      var y0 = TOP + li * LANE_H;
      var barY = y0 + (LANE_H - BAR_H) / 2;
      var midY = y0 + LANE_H / 2;

      out.push('<line class="ov-grid" x1="' + PAD_L + '" y1="' + y0 + '" x2="' + (W - PAD_R) + '" y2="' + y0 + '"/>');
      out.push('<text class="ov-lane-label" x="' + (PAD_L - 12) + '" y="' + (midY + 4) + '" text-anchor="end">' + lane.short + '</text>');

      var track = window.TRACKS.filter(function (t) { return t.lane === id; })[0];
      if (!track) return;

      track.bars.forEach(function (bar, bi) {
        var from = bar[0], to = bar[1], label = bar[2];
        var x1 = x(from), x2 = x(to), w = Math.max(x2 - x1, 3);
        var tw = label.length * 10.8 + 2;
        var above = bi % 2 === 0;
        var labelY = above ? barY - 6 : barY + BAR_H + 13;
        var labelX = x1, anchor = 'start';
        if (x1 + tw > W - PAD_R) {
          labelX = x2;
          anchor = 'end';
        }
        var jumpYear = (to - from) > 30 ? from : (from + to) / 2;
        var era = eraOfYear(jumpYear);

        out.push('<g class="ov-bar" data-era="' + era.id + '" data-year="' + jumpYear + '" tabindex="0" role="button" aria-label="' +
          label + '，' + from + ' 到 ' + to + '，按位置跳到对应的一幕">');
        out.push('<title>' + label + ' · ' + from + '—' + to + '</title>');
        out.push('<rect x="' + x1.toFixed(1) + '" y="' + barY.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + BAR_H +
          '" rx="2" fill="' + laneColor(id) + '"/>');
        out.push('<text class="ov-bar-label" x="' + labelX.toFixed(1) + '" y="' + labelY.toFixed(1) +
          '" text-anchor="' + anchor + '">' + label + '</text>');
        out.push('</g>');
      });
    });

    out.push('</svg>');
    host.innerHTML = out.join('');
  }

  function renderRowLanes(era, row) {
    return era.lanes.map(function (lane) {
      var text = row.cells[lane.id];
      if (!text || text === '—') return '';
      var meta = window.LANES[lane.id];
      return '<div class="row-lane" data-lane="' + lane.id + '" style="--lane:' + meta.color + '">' +
        '<span class="row-lane-name">' + (lane.label || meta.name) + '</span><p>' + linkTreaties(text) + '</p></div>';
    }).join('');
  }

  function renderEventList(era) {
    return '<ol class="event-list" role="list">' + era.rows.map(function (row) {
      var key = era.id + ':' + row.t;
      var d = (window.ROW_DETAILS || {})[key] || {};
      var src = d.img || d.map;
      var thumb = src
        ? '<figure class="event-thumb' + (d.map ? ' is-map' : '') + '">' +
          '<img src="' + src + '" alt="" loading="lazy"></figure>'
        : '';
      return '<li class="event-entry" data-row="' + key + '">' +
        '<h3><button class="row-open" type="button" aria-label="查看 ' + formatTime(row.t) + ' 的详情">' +
        '<span class="row-time">' + formatTime(row.t) + '</span>' +
        '<span class="row-arrow" aria-hidden="true">↗</span></button></h3>' +
        '<div>' + renderRowLanes(era, row) + '</div>' + thumb + '</li>';
    }).join('') + '</ol>';
  }

  function battleChips(ids) {
    return ids.map(function (id) {
      var b = window.BATTLES.filter(function (x) { return x.id === id; })[0];
      if (!b) return '';
      var start = b.date.split('—')[0].trim();
      return '<a class="battle-chip" href="battles.html#' + b.id + '">' + b.name +
        '<span class="date">' + start + '</span></a>';
    }).join('');
  }

  function renderEras() {
    var host = $('#eras');
    if (!host) return;
    host.innerHTML = window.ERAS.map(function (era, i) {
      return '<section class="era" id="' + era.id + '" data-num="' + era.num.charAt(1) + '" aria-labelledby="' + era.id + '-h">' +
        '<div class="wrap">' +
          '<header class="era-head">' +
            '<span class="era-act">0' + (i + 1) + '</span>' +
            '<span class="era-num">' + era.num + '</span>' +
            '<h2 id="' + era.id + '-h">' + era.title + '</h2>' +
            '<span class="era-years"><span class="era-years-label">起止</span><b>' + era.years + '</b></span>' +
          '</header>' +
          '<p class="era-lead">' + era.lead + '</p>' +
          (era.id === 'e6' ? '<a class="era-feature" href="warlords.html"><b>专题</b>军阀从哪来 · 谁在割据 · 地界怎么划 <span aria-hidden="true">→</span></a>' : '') +
          renderEventList(era) +
          '<div class="era-battles"><h3>这一幕的战役</h3>' + battleChips(era.battles) + '</div>' +
          (personChips(era.id) ? '<div class="era-people"><h3>这一幕的人物</h3>' + personChips(era.id) + '</div>' : '') +
          '<aside class="takeaway"><h3>这一幕的因果</h3><p>' + era.takeaway + '</p></aside>' +
        '</div>' +
      '</section>';
    }).join('');
  }

  /* ───── 聚焦 ───── */
  function setupFocus() {
    var bar = $('#focus-bar');
    if (!bar) return;
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('.focus-btn');
      if (!btn) return;
      var lane = btn.getAttribute('data-focus');
      Array.prototype.forEach.call(bar.querySelectorAll('.focus-btn'), function (b) {
        b.classList.toggle('is-on', b === btn);
      });
      if (lane === 'all') {
        delete document.body.dataset.focus;
      } else {
        document.body.dataset.focus = lane;
      }
    });
  }

  /* ───── 行详情 ───── */
  function setupRowDetails() {
    var dialog = $('#row-dialog');
    var body = $('#row-body');
    if (!dialog || !body) return;
    var lastBtn = null;

    function autoTitle(era, row) {
      for (var i = 0; i < era.lanes.length; i++) {
        var v = row.cells[era.lanes[i].id];
        if (v && v !== '—') return v.length > 28 ? v.slice(0, 28) + '…' : v;
      }
      return era.title;
    }

    function open(key, btn) {
      var idx = key.indexOf(':');
      var eraId = key.slice(0, idx), t = key.slice(idx + 1);
      var era = window.ERAS.filter(function (e) { return e.id === eraId; })[0];
      if (!era) return;
      var row = era.rows.filter(function (r) { return r.t === t; })[0];
      if (!row) return;
      var d = (window.ROW_DETAILS || {})[key] || {};
      lastBtn = btn || null;

      $('#row-kicker').textContent = era.num + ' · ' + era.title + ' · ' + formatTime(t);
      $('#row-title').textContent = d.title || autoTitle(era, row);
      dialog.setAttribute('data-year', t.slice(0, 4));

      var lanes = renderRowLanes(era, row);

      var year = parseInt(t, 10);
      var battles = window.BATTLES.filter(function (b) {
        return era.battles.indexOf(b.id) !== -1 && parseInt(b.date, 10) === year;
      });
      if (d.battle) {
        var own = window.BATTLES.filter(function (b) { return b.id === d.battle; })[0];
        if (own && battles.indexOf(own) === -1) battles.unshift(own);
      }
      var battleHtml = battles.length
        ? '<div class="row-battles"><h3>相关战役</h3>' + battles.map(function (b) {
            return '<a class="battle-chip" href="battles.html#' + b.id + '">' + b.name +
              '<span class="date">' + b.date.split('—')[0].trim() + '</span></a>';
          }).join('') + '</div>'
        : '';

      var media = '';
      if (d.img) {
        media = '<figure class="row-figure"><img src="' + d.img + '" alt="' + (d.caption || '') + '">' +
          '<figcaption>' + (d.caption || '') + '<span class="row-credit">' + (d.credit || '') + '</span></figcaption></figure>';
      }

      var map = '';
      if (d.map) {
        map = '<figure class="row-figure row-figure-wide"><a class="row-zoom" href="' + d.map + '" target="_blank" rel="noopener">' +
          '<img src="' + d.map + '" alt="' + (d.caption || '') + '"></a>' +
          '<figcaption>' + (d.caption || '') + '<span class="row-credit">' + (d.credit || '') + ' · 点图可放大</span></figcaption></figure>';
      }

      var essay = (window.ROW_ESSAYS || {})[key];
      var essayHtml = '';
      if (essay) {
        var sec = function (num, label, text) {
          return '<section class="essay-section"><h3><span>' + num + '</span>' + label + '</h3><p>' + linkTreaties(text) + '</p></section>';
        };
        essayHtml = '<section class="row-essay">' +
          '<div class="essay-head"><span>事件详解</span><i></i></div>' +
          '<p class="essay-summary">' + linkTreaties(essay.summary || '') + '</p>' +
          sec('01', '前因', essay.cause || '') +
          sec('02', '经过', essay.course || '') +
          sec('03', '后果', essay.effect || '') +
          (essay.links ? '<p class="essay-links">' + linkTreaties(essay.links) + '</p>' : '') +
          '</section>';
      }

      var treaties = (window.ROW_TREATIES || {})[key];
      var treatyHtml = '';
      if (treaties && treaties.length) {
        treatyHtml = '<section class="row-treaties">' +
          '<div class="essay-head"><span>条约档案</span><i></i></div>' +
          treaties.map(function (t) {
            return '<article class="treaty-card" data-treaty="' + t.name + '">' +
              '<header><h3>' + t.name + '</h3><span>' + t.date + ' · ' + t.parties + '</span></header>' +
              '<ul class="treaty-terms">' + t.terms.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
              '<p class="treaty-significance"><b>标志着</b>' + t.significance + '</p>' +
              '</article>';
          }).join('') +
          '</section>';
      }

      body.innerHTML = essayHtml + treatyHtml + map +
        (essay ? '<h3 class="row-section-title">同一时间，各方在做什么</h3>' : '') +
        '<div class="row-grid' + (media ? '' : ' no-media') + '">' +
        '<div class="row-lanes">' + lanes + '</div>' +
        '<aside class="row-side">' + media + battleHtml +
        ((personChips(eraId) || eraId === 'e6' || eraId === 'e7') ? '<div class="row-related"><h3>延伸阅读</h3><div class="row-related-chips">' + personChips(eraId, parseInt(t, 10)) + ((eraId === 'e6' || eraId === 'e7') ? '<a class="person-chip warlord-chip" href="warlords.html"><span>军阀从哪来</span><em>专题</em></a>' : '') + '</div></div>' : '') +
        '</aside>' +
        '</div>';
      body.scrollTop = 0;

      if (!dialog.open) dialog.showModal();
      dialog.classList.remove('is-in');
      window.requestAnimationFrame(function () { dialog.classList.add('is-in'); });
      document.documentElement.style.overflow = 'hidden';
    }

    function close() { if (dialog.open) dialog.close(); }

    document.addEventListener('click', function (e) {
      var row = e.target.closest && e.target.closest('.event-entry');
      if (!row || e.target.closest('a')) return;
      if (!e.target.closest('.row-open') && String(window.getSelection() || '').length) return;
      open(row.dataset.row, row.querySelector('.row-open'));
    });

    document.addEventListener('click', function (e) {
      var jump = e.target.closest && e.target.closest('.essay-jump');
      if (!jump) return;
      e.preventDefault();
      var key = jump.getAttribute('data-row');
      var name = jump.getAttribute('data-treaty');
      open(key, null);
      window.setTimeout(function () {
        var bodyEl = $('#row-body');
        if (!bodyEl) return;
        var cards = bodyEl.querySelectorAll('.treaty-card');
        var target = null;
        for (var i = 0; i < cards.length; i++) {
          if (cards[i].getAttribute('data-treaty') === name) { target = cards[i]; break; }
        }
        if (!target) target = bodyEl.querySelector('.row-treaties');
        if (!target) return;
        bodyEl.scrollTop = 0;
        var top = target.getBoundingClientRect().top - bodyEl.getBoundingClientRect().top + bodyEl.scrollTop - 12;
        bodyEl.scrollTo({ top: top, behavior: REDUCE ? 'auto' : 'smooth' });
        target.classList.add('is-flash');
        window.setTimeout(function () { target.classList.remove('is-flash'); }, 1500);
      }, 80);
    });

    $('#row-close').addEventListener('click', close);
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () {
      dialog.classList.remove('is-in');
      document.documentElement.style.overflow = '';
      if (lastBtn) lastBtn.focus();
    });
  }

  /* ───── 动效：入场、时间轴进度、数字滚动 ───── */
  function setupMotion() {
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var entries = Array.prototype.slice.call(document.querySelectorAll('.event-entry'));

    if (!reduce && 'IntersectionObserver' in window) {
      document.documentElement.classList.add('motion');
      entries.forEach(function (el, i) {
        el.style.transitionDelay = (i % 6) * 35 + 'ms';
      });
      var io = new IntersectionObserver(function (list) {
        list.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
          entry.target.addEventListener('transitionend', function clear() {
            entry.target.style.transitionDelay = '';
            entry.target.removeEventListener('transitionend', clear);
          });
        });
      }, { rootMargin: '240px 0px 240px 0px', threshold: 0.01 });
      entries.forEach(function (el) { io.observe(el); });
    }

    /* 时间轴红线随滚动推进 */
    var lists = Array.prototype.slice.call(document.querySelectorAll('.event-list'));
    var ticking = false;
    function updateLines() {
      ticking = false;
      var vh = window.innerHeight;
      lists.forEach(function (list) {
        var r = list.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var p = (vh * 0.6 - r.top) / r.height;
        list.style.setProperty('--line', Math.max(0, Math.min(1, p)).toFixed(3));
      });
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateLines);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    updateLines();

    /* 顶部数字滚动 */
    if (!reduce) {
      Array.prototype.forEach.call(document.querySelectorAll('#stats b'), function (el) {
        var target = parseInt(el.textContent, 10);
        if (!target) return;
        el.textContent = '0';
        var start = null;
        function step(ts) {
          if (!start) start = ts;
          var p = Math.min(1, (ts - start) / 900);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(target * eased));
          if (p < 1) window.requestAnimationFrame(step);
        }
        window.requestAnimationFrame(step);
        window.setTimeout(function () { el.textContent = String(target); }, 950);
      });
    }
  }

  /* ───── 年代视差 ───── */
  function setupParallax() {
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduce || window.innerWidth < 720) return;
    var hero = document.querySelector('.masthead');
    var eras = Array.prototype.slice.call(document.querySelectorAll('.era'));
    var ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY;
      if (hero) hero.style.setProperty('--hero-shift', (y * 0.12).toFixed(1) + 'px');
      eras.forEach(function (era) {
        var r = era.getBoundingClientRect();
        if (r.bottom < -240 || r.top > window.innerHeight + 240) return;
        var center = r.top + r.height / 2 - window.innerHeight / 2;
        era.style.setProperty('--era-shift', (-center * 0.035).toFixed(1) + 'px');
      });
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  /* ───── 滚动：进度、目录高亮 ───── */
  function setupScroll() {
    var progress = $('#progress');
    var toc = document.querySelector('.toc');
    var tocPanel = $('#toc-panel');
    var tocCompact = $('#toc-compact');
    var tocLinks = Array.prototype.slice.call(document.querySelectorAll('#toc-inner a[data-era]'));
    var tocSelect = $('#toc-select');
    var tocCurrent = $('#toc-current');
    var eras = Array.prototype.slice.call(document.querySelectorAll('.era'));

    function onScroll() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      if (progress) progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
      if (tocCompact && tocPanel) {
        tocCompact.classList.toggle('is-on', tocPanel.getBoundingClientRect().bottom < 0);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if ('IntersectionObserver' in window) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          tocLinks.forEach(function (a) {
            a.classList.toggle('is-active', a.getAttribute('data-era') === id);
          });
          if (tocSelect && tocSelect.value !== id) tocSelect.value = id;
          if (tocCurrent) {
            var current = window.ERAS.filter(function (x) { return x.id === id; })[0];
            if (current) tocCurrent.textContent = current.num + ' · ' + current.title;
          }
        });
      }, { rootMargin: '-40% 0px -52% 0px', threshold: 0 });

      eras.forEach(function (era) { spy.observe(era); });
    }

    function goToYear(year) {
      if (year == null || isNaN(year)) return;
      var era = eraOfYear(Math.round(Math.max(1840, Math.min(1949, year))));
      var el = document.getElementById(era.id);
      if (el) el.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' });
    }

    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('.ov-bar, .ov-hit, .ov-hit-base, .ov-tick');
      if (!el) return;
      var year = el.classList.contains('ov-tick') ? +el.getAttribute('data-year') : yearOf(e.clientX);
      if (year == null) year = +el.getAttribute('data-year');
      goToYear(year);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest && e.target.closest('.ov-bar, .ov-tick');
      if (!el) return;
      e.preventDefault();
      goToYear(+el.getAttribute('data-year'));
    });
  }

  /* ───── 鼠标所在年份的提示 ───── */
  function setupChartReadout() {
    var svg = $('#chart svg');
    var readout = $('#chart-readout');
    if (!svg || !readout) return;
    var base = readout.textContent;
    svg.addEventListener('mousemove', function (e) {
      var year = yearOf(e.clientX);
      if (year == null) return;
      var era = eraOfYear(year);
      var text = Math.round(year) + ' 年 · ' + era.num + ' ' + era.title;
      if (readout.textContent !== text) readout.textContent = text;
    });
    svg.addEventListener('mouseleave', function () { readout.textContent = base; });
  }

  renderStats();
  renderToc();
  renderChart();
  setupChartReadout();
  renderEras();
  setupFocus();
  setupRowDetails();
  setupMotion();
  setupParallax();
  setupScroll();
  if (location.hash) {
    var target = document.getElementById(location.hash.slice(1));
    if (target) setTimeout(function () { target.scrollIntoView(); }, 60);
  }
})();
