/* 时间线页面渲染 */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* iOS WKWebView（Safari / 微信内置）对 dialog 顶层渲染有已知问题：
     滚动后 showModal 可能不绘制，改用固定定位层 */
  var IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var laneIds = Object.keys(window.LANES);
  var chartBox = null;

  /* 所有可见年份区间补全：1843–44 → 1843—1844，1944年-45 → 1944年—1945年 */
  function expandYearRanges(text) {
    if (!text) return text;
    return String(text).replace(/((?:18|19)\d{2})(年?)\s*([—–\-－~～至])\s*(\d{2})(?!\d)(年?)/g,
      function (_, year, nian, dash, tail, tailNian) {
        var suffix = (nian || tailNian) ? '年' : '';
        return year + suffix + '—' + year.slice(0, 2) + tail + suffix;
      });
  }

  /* 把 1842.8 / 1843–44 统一成 1842年8月 / 1843—1844年 */
  function formatTime(t) {
    t = expandYearRanges(String(t || '').trim());
    var m;
    if ((m = t.match(/^(\d{4})$/))) return m[1] + '年';
    if ((m = t.match(/^(\d{4})\.(\d{1,2})$/))) return m[1] + '年' + m[2] + '月';
    if ((m = t.match(/^(\d{4})\.(\d{1,2})[—–-](\d{1,2})$/))) {
      return m[1] + '年' + m[2] + '—' + m[3] + '月';
    }
    if ((m = t.match(/^(\d{4})[—–-](\d{2})$/))) {
      return m[1] + '—' + m[1].slice(0, 2) + m[2] + '年';
    }
    if ((m = t.match(/^(\d{4})年?[—–-](\d{4})年?$/))) {
      return m[1] + '—' + m[2] + '年';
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
    text = expandYearRanges(text);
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
    var eventCount = window.ERAS.reduce(function (count, era) {
      return count + era.rows.length;
    }, 0);
    var items = [
      ['109', '年'],
      [String(laneIds.length), '条线索'],
      [eventCount, '个事件'],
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
  var COVER_ROWS = {
    e1: '1856', e2: '1864', e3: '1900.6',
    e4: '1911.10', e5: '1912', e6: '1919.5',
    e7: '1932', e8: '1942', e9: '1945'
  };

  function renderToc() {
    var el = $('#toc-inner');
    if (!el) return;
    el.innerHTML = window.ERAS.map(function (era) {
      var cover = (window.ROW_DETAILS || {})[era.id + ':' + COVER_ROWS[era.id]];
      var image = cover && cover.img ? '<img src="' + cover.img + '" alt="">' : '';
      return '<li><a href="#' + era.id + '" data-era="' + era.id + '">' + image +
        '<span class="toc-num">' + era.num + '</span>' +
        '<span class="toc-years">' + era.years + '</span>' +
        '<span class="toc-name">' + era.title + '</span></a></li>';
    }).join('');

    var sel = $('#toc-select');
    if (sel) {
      sel.innerHTML = '<option value="overview">时间轴总览</option>' +
        window.ERAS.map(function (era) {
          return '<option value="' + era.id + '">' + era.num + ' · ' + era.title + '</option>';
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
  /* 标签宽度：CJK 按 1em 估宽，够用且不需要渲染后二次测量 */
  function textWidth(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), code = s.charCodeAt(i);
      if (code > 0x2E80) w += 11.5;
      else if (c === '·') w += 6.2;
      else if (c === ' ') w += 3.5;
      else w += 6.4;
    }
    return w + 2;
  }

  function renderChart() {
    var host = $('#chart');
    if (!host) return;

    var W = 1120, H = 460;
    var PAD_L = 92, PAD_R = 20, MIN_Y = 1840, MAX_Y = 1949;
    var PLOT_W = W - PAD_L - PAD_R;
    var K = PLOT_W / (MAX_Y - MIN_Y);
    var TOP = 58, LANE_H = 48, BAR_H = 14, BAR_DY = 17;
    var TRACK_BOT = TOP + laneIds.length * LANE_H;
    var FOOT_Y = 456;
    var x = function (y) { return PAD_L + (y - MIN_Y) * K; };
    chartBox = { W: W, PAD_L: PAD_L, PAD_R: PAD_R, minY: MIN_Y, maxY: MAX_Y };

    var spans = window.ERAS.map(function (era, i) {
      var next = i < window.ERAS.length - 1 ? eraRange(window.ERAS[i + 1])[0] : MAX_Y;
      return { from: eraRange(era)[0], next: next };
    });

    var out = [];

    /* 一整行先算完标签位置再输出，避免半行状态 */
    function layoutLane(bars, y0) {
      var prevLabelEnd = -1e9, prevBarEnd = -1e9, belowUsed = false, aboveUsed = false;
      return bars.map(function (bar, i) {
        var x1 = x(bar[0]), x2 = x(bar[1]);
        var w = Math.max(x2 - x1, 3);
        var tw = textWidth(bar[2]);
        var nextX1 = bars[i + 1] ? x(bars[i + 1][0]) : Infinity;
        var pos = null;

        if (w >= tw + 18 && x1 + 9 >= prevLabelEnd + 3) {
          pos = { cls: 'in', x: x1 + 9, anchor: 'start', y: y0 + 27.5 };
        }
        if (!pos && x2 + 7 + tw <= W - 22 && x2 + 7 + tw <= nextX1 - 7) {
          pos = { cls: 'out', x: x2 + 7, anchor: 'start', y: y0 + 27.5 };
        }
        if (!pos && x1 - 7 - tw >= PAD_L && x1 - 7 - tw >= prevBarEnd + 7) {
          pos = { cls: 'out', x: x1 - 7, anchor: 'end', y: y0 + 27.5 };
        }
        if (!pos && !belowUsed) {
          belowUsed = true;
          pos = { cls: 'gut', x: Math.min(x2, W - 22), anchor: 'end', y: y0 + 43.4 };
        }
        if (!pos && !aboveUsed) {
          aboveUsed = true;
          pos = { cls: 'gut', x: Math.min(x2, W - 22), anchor: 'end', y: y0 + 11.2 };
        }
        if (!pos) pos = { cls: 'gut', x: Math.min(x2, W - 22), anchor: 'end', y: y0 + 11.2 };

        if (pos.cls !== 'gut') {
          prevLabelEnd = Math.max(prevLabelEnd, pos.anchor === 'start' ? pos.x + tw : pos.x);
        }
        prevBarEnd = x2;
        return pos;
      });
    }

    /* 九幕底色 + 纸纹 + 十年线 + 幕界：用下一幕起点收边，抹平 1860→1861 这类一年缝 */
    function pushBands() {
      spans.forEach(function (s, i) {
        var x1 = x(s.from), x2 = x(s.next);
        out.push('<rect class="ov-band' + (i % 2 ? ' alt' : '') + '" x="' + x1.toFixed(1) + '" y="' + TOP +
          '" width="' + (x2 - x1).toFixed(1) + '" height="' + (TRACK_BOT - TOP) + '"/>');
      });
      out.push('<rect class="ov-paper" x="' + PAD_L + '" y="' + TOP + '" width="' + PLOT_W +
        '" height="' + (TRACK_BOT - TOP) + '" fill="url(#ov-paper)"/>');
      for (var yy = MIN_Y; yy <= 1940; yy += 10) {
        out.push('<line class="ov-grid year" x1="' + x(yy).toFixed(1) + '" y1="' + TOP + '" x2="' + x(yy).toFixed(1) +
          '" y2="' + TRACK_BOT + '"/>');
      }
      spans.forEach(function (s, i) {
        if (!i) return;
        var dx = x(s.from).toFixed(1);
        out.push('<line class="ov-grid ov-era-div" x1="' + dx + '" y1="' + TOP + '" x2="' + dx + '" y2="' + TRACK_BOT + '"/>');
        out.push('<line class="ov-div-cap" x1="' + dx + '" y1="' + TOP + '" x2="' + dx + '" y2="' + (TOP + 6) + '"/>');
      });
    }

    function pushTick(year) {
      var era = eraOfYear(year);
      var tx = x(year);
      var isCap = year === MIN_Y || year === MAX_Y;
      out.push('<line class="ov-axis-tick" x1="' + tx.toFixed(1) + '" y1="27" x2="' + tx.toFixed(1) + '" y2="31"/>');
      out.push('<g class="ov-tick' + (isCap ? ' ov-cap' : '') + '" data-year="' + year + '" tabindex="0" role="button" aria-label="' +
        year + ' 年，跳到' + era.num + era.title + '">');
      out.push('<rect x="' + (tx - 16).toFixed(1) + '" y="0" width="32" height="30"/>');
      if (isCap) out.push('<rect class="ov-seal" x="' + (tx - 17).toFixed(1) + '" y="4" width="34" height="18" rx="1"/>');
      out.push('<text class="ov-axis" x="' + tx.toFixed(1) + '" y="17" text-anchor="middle">' + year + '</text>');
      out.push('</g>');
    }

    /* 顶部年份轴：1840 / 1949 各封一枚朱印，中间十年一刻；幕号另做骑缝章 */
    function pushAxis() {
      out.push('<line class="ov-axis-rule" x1="' + PAD_L + '" y1="27" x2="' + (W - PAD_R) + '" y2="27"/>');
      out.push('<text class="ov-axis-caption" x="' + (PAD_L - 24) + '" y="17" text-anchor="end">公元</text>');
      for (var ty = MIN_Y; ty <= 1940; ty += 10) pushTick(ty);
      pushTick(MAX_Y);
      spans.forEach(function (s, i) {
        var cx = (x(s.from) + x(s.next)) / 2;
        out.push('<rect class="ov-era-seal" x="' + (cx - 9).toFixed(1) + '" y="33" width="18" height="18" rx="1.5"/>');
        out.push('<text class="ov-era-label" x="' + cx.toFixed(1) + '" y="45.4" text-anchor="middle">0' + (i + 1) + '</text>');
      });
    }

    /* 整块可点：幕号带以下都算命中区 */
    function pushHitLayers() {
      var hitH = TRACK_BOT - 30;
      out.push('<g class="ov-hit-base" aria-hidden="true"><rect x="' + PAD_L + '" y="30" width="' + PLOT_W +
        '" height="' + hitH + '"/></g>');
      spans.forEach(function (s) {
        var hx1 = x(s.from), hx2 = x(s.next);
        out.push('<g class="ov-hit" aria-hidden="true"><rect x="' + hx1.toFixed(1) + '" y="30" width="' +
          Math.max(hx2 - hx1, 1).toFixed(1) + '" height="' + hitH + '"/></g>');
      });
    }

    function pushBars(id, track, y0) {
      var barY = y0 + BAR_DY;
      var layout = layoutLane(track.bars, y0);
      track.bars.forEach(function (bar, bi) {
        var from = bar[0], to = bar[1], label = bar[2];
        var x1 = x(from), x2 = x(to), w = Math.max(x2 - x1, 3);
        var hw = Math.max(w, 22), hx = x1 - (hw - w) / 2;
        var jumpYear = (to - from) > 30 ? from : (from + to) / 2;
        var era = eraOfYear(jumpYear);
        var lay = layout[bi];

        out.push('<g class="ov-bar" data-era="' + era.id + '" data-year="' + jumpYear + '" data-lane="' + id +
          '" tabindex="0" role="button" aria-label="' + label + '，' + from + ' 到 ' + to + '，按位置跳到对应的一幕">');
        out.push('<title>' + label + ' · ' + from + '—' + to + '</title>');
        out.push('<rect class="ov-bar-hit" x="' + hx.toFixed(1) + '" y="' + (barY - 6) + '" width="' + hw.toFixed(1) + '" height="26"/>');
        out.push('<rect class="ov-bar-ink" x="' + (x1 + 0.7).toFixed(1) + '" y="' + barY + '" width="' +
          Math.max(w - 1.4, 2).toFixed(1) + '" height="' + BAR_H + '" rx="1.5"/>');
        out.push('<text class="ov-bar-label ov-bar-label--' + lay.cls + '" x="' + lay.x.toFixed(1) +
          '" y="' + lay.y.toFixed(1) + '" text-anchor="' + lay.anchor + '">' + label + '</text>');
        out.push('</g>');
      });
    }

    function pushLane(id, li) {
      var lane = window.LANES[id];
      var y0 = TOP + li * LANE_H;
      var track = window.TRACKS.filter(function (t) { return t.lane === id; })[0];

      out.push('<g class="ov-track" data-lane="' + id + '" style="--lane:' + laneColor(id) + '">');
      out.push('<line class="ov-grid ov-lane-rule" x1="60" y1="' + y0 + '" x2="' + (W - PAD_R) + '" y2="' + y0 + '"/>');
      out.push('<rect class="ov-lane-chip" x="12" y="' + (y0 + 15) + '" width="3" height="18" rx="1.5" fill="' + laneColor(id) + '"/>');
      out.push('<circle class="ov-stitch" cx="84" cy="' + (y0 + 24) + '" r="1.2" fill="' + laneColor(id) + '"/>');
      out.push('<text class="ov-lane-label" x="74" y="' + (y0 + 28) + '" text-anchor="end">' + lane.short + '</text>');
      if (track) pushBars(id, track, y0);
      out.push('</g>');
    }

    function pushTracks() {
      out.push('<line class="ov-binding" x1="84" y1="' + TOP + '" x2="84" y2="' + TRACK_BOT + '"/>');
      laneIds.forEach(pushLane);
      out.push('<line class="ov-grid ov-lane-rule close" x1="' + PAD_L + '" y1="' + TRACK_BOT + '" x2="' + (W - PAD_R) +
        '" y2="' + TRACK_BOT + '"/>');
    }

    /* 同场厚度：每段区间有几条线同时在场（按 lane 去重，半开区间） */
    function pushDepth() {
      var marks = {};
      window.TRACKS.forEach(function (t) { t.bars.forEach(function (b) { marks[b[0]] = 1; marks[b[1]] = 1; }); });
      var yrs = Object.keys(marks).map(Number).sort(function (a, b) { return a - b; });
      var depthY = TRACK_BOT + 2, depthH = 8;
      for (var i = 0; i < yrs.length - 1; i++) {
        var a = yrs[i], b = yrs[i + 1];
        var n = window.TRACKS.filter(function (t) {
          return t.bars.some(function (bar) { return bar[0] <= a && a < bar[1]; });
        }).length;
        if (!n) continue;
        out.push('<rect class="ov-depth" x="' + x(a).toFixed(1) + '" y="' + depthY + '" width="' + (x(b) - x(a)).toFixed(1) +
          '" height="' + depthH + '" fill-opacity="' + (0.04 + n * 0.032).toFixed(3) + '"/>');
      }
      out.push('<text class="ov-depth-caption" x="74" y="' + (depthY + depthH - 0.5) + '" text-anchor="end">同时在场</text>');
    }

    function laneKeyHtml() {
      var lanesHeight = laneIds.length * LANE_H;
      var layout = '--axis-offset:' + TOP / lanesHeight * 100 + '%;--lanes-height:' + lanesHeight / H * 100 + '%';
      return '<div class="chart-lane-key" aria-hidden="true" style="' + layout + '">' + laneIds.map(function (id) {
        return '<span><i style="--lane:' + laneColor(id) + '"></i>' + window.LANES[id].short + '</span>';
      }).join('') + '</div>';
    }

    out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="1840 到 1949 年八条力量线的并行时段图">');
    out.push('<defs><pattern id="ov-paper" width="14" height="14" patternUnits="userSpaceOnUse">' +
      '<path d="M0 0V14" stroke="#7a5a30" stroke-opacity=".05" stroke-width="1"/></pattern></defs>');
    pushBands();
    pushAxis();
    pushHitLayers();
    pushTracks();
    pushDepth();
    out.push('<line class="ov-foot" x1="60" y1="' + FOOT_Y + '" x2="' + (W - PAD_R) + '" y2="' + FOOT_Y + '"/>');
    out.push('</svg>');

    host.innerHTML = laneKeyHtml() + out.join('');
  }

  function renderRowLanes(era, row, compact) {
    return era.lanes.map(function (lane) {
      var text = row.cells[lane.id];
      if (!text || text === '—') return '';
      var meta = window.LANES[lane.id];
      var name = compact ? (lane.short || meta.short || meta.name) : (lane.label || meta.name);
      return '<div class="row-lane" data-lane="' + lane.id + '" style="--lane:' + meta.color + '">' +
        '<span class="row-lane-name" title="' + (lane.label || meta.name) + '">' + name + '</span><p>' + linkTreaties(text) + '</p></div>';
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
      var title = d.title || '';
      return '<li class="event-entry' + (src ? '' : ' no-thumb') + '" data-row="' + key + '">' +
        '<p class="event-date"><button class="row-open" type="button" aria-label="查看 ' + formatTime(row.t) +
        (title ? '「' + title + '」' : '') + ' 的详情">' +
        '<span class="row-time">' + formatTime(row.t) + '</span>' +
        '<span class="row-arrow" aria-hidden="true">↗</span></button></p>' +
        (title ? '<h3 class="event-title">' + title + '</h3>' : '') +
        '<div>' + renderRowLanes(era, row, true) + '</div>' + thumb + '</li>';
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
    host.innerHTML = window.ERAS.map(function (era) {
      return '<section class="era" id="' + era.id + '" data-num="' + era.num.charAt(1) + '" aria-labelledby="' + era.id + '-h">' +
        '<div class="wrap">' +
          '<header class="era-head">' +
            '<span class="era-num">' + era.num + '</span>' +
            '<h2 id="' + era.id + '-h">' + era.title + '</h2>' +
            '<span class="era-years"><b>' + era.years + '</b></span>' +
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
    var buttons = bar.querySelectorAll('.focus-btn');
    buttons.forEach(function (button) {
      button.setAttribute('aria-pressed', button.classList.contains('is-on'));
    });
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('.focus-btn');
      if (!btn) return;
      var lane = btn.getAttribute('data-focus');
      buttons.forEach(function (b) {
        b.classList.toggle('is-on', b === btn);
        b.setAttribute('aria-pressed', b === btn);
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
    var shade = null;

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

      $('#row-kicker').textContent = era.num + ' · ' + era.title;
      $('#row-date').textContent = formatTime(t);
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
        var briefs = (window.ROW_ESSAY_BRIEFS || {})[key] || {};
        var briefHtml = function (text) {
          return linkTreaties(text).replace(/\*\*(.+?)\*\*/g, '<mark>$1</mark>');
        };
        var sec = function (num, label, text, brief) {
          if (brief) {
            return '<section class="essay-section essay-section-brief"><h3><span>' + num + '</span>' + label + '</h3>' +
              '<div class="essay-brief"><p>' + briefHtml(brief) + '</p>' +
              '<details class="essay-full"><summary>展开全文</summary><p>' + linkTreaties(text) + '</p></details></div>' +
              '</section>';
          }
          return '<section class="essay-section"><h3><span>' + num + '</span>' + label + '</h3><p>' + linkTreaties(text) + '</p></section>';
        };
        essayHtml = '<section class="row-essay">' +
          '<div class="essay-head"><span>事件详解</span><i></i></div>' +
          '<p class="essay-summary">' + linkTreaties(essay.summary || '') + '</p>' +
          sec('01', '前因', essay.cause || '', briefs.causeBrief) +
          sec('02', '经过', essay.course || '') +
          sec('03', '后果', essay.effect || '', briefs.effectBrief) +
          (essay.parallel ? '<p class="essay-parallel"><b>同一时期</b>' + linkTreaties(essay.parallel) + '</p>' : '') +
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

      var notesHtml = '';
      if (essay) {
        var note = function (label, text) {
          return text
            ? '<div class="essay-note"><h4>' + label + '</h4><p>' + linkTreaties(text) + '</p></div>'
            : '';
        };
        var notes = note('数字与兵力', essay.numbers) + note('争议与评价', essay.debate);
        if (notes) {
          notesHtml = '<section class="essay-notes" aria-label="附注">' +
            '<h3 class="essay-notes-head">附注</h3>' + notes + '</section>';
        }
      }

      body.innerHTML = essayHtml + notesHtml + treatyHtml + map +
        (essay ? '<h3 class="row-section-title">同一时间，各方在做什么</h3>' : '') +
        '<div class="row-grid' + (media ? '' : ' no-media') + '">' +
        '<div class="row-lanes">' + lanes + '</div>' +
        '<aside class="row-side">' + media + battleHtml +
        ((personChips(eraId) || eraId === 'e6' || eraId === 'e7') ? '<div class="row-related"><h3>延伸阅读</h3><div class="row-related-chips">' + personChips(eraId, parseInt(t, 10)) + ((eraId === 'e6' || eraId === 'e7') ? '<a class="person-chip warlord-chip" href="warlords.html"><span>军阀从哪来</span><em>专题</em></a>' : '') + '</div></div>' : '') +
        '</aside>' +
        '</div>';
      body.scrollTop = 0;

      openDialog();
      dialog.classList.remove('is-in');
      window.requestAnimationFrame(function () { dialog.classList.add('is-in'); });
    }

    /* 旧版浏览器没有 dialog.showModal，或 iOS WKWebView 顶层渲染不可靠：
       降级成固定定位 + 自绘遮罩 */
    function openDialog() {
      if (!IS_IOS && typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
        dialog.classList.add('is-fallback');
        if (!shade) {
          shade = document.createElement('div');
          shade.className = 'dialog-shade';
          shade.addEventListener('click', close);
          document.body.appendChild(shade);
        }
      }
      document.documentElement.style.overflow = 'hidden';
    }

    function afterClose() {
      dialog.classList.remove('is-in');
      dialog.classList.remove('is-fallback');
      if (shade) { shade.remove(); shade = null; }
      document.documentElement.style.overflow = '';
      if (lastBtn) lastBtn.focus({ preventScroll: true });
    }

    function close() {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else { dialog.removeAttribute('open'); afterClose(); }
    }

    var caption = $('.cover-caption');
    if (caption) caption.addEventListener('click', function () {
      open(caption.dataset.row, caption);
    });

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
    dialog.addEventListener('close', afterClose);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dialog.classList.contains('is-fallback')) close();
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
    var eras = Array.prototype.slice.call(document.querySelectorAll('.era'));
    var ticking = false;
    function update() {
      ticking = false;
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
    var tocPanel = $('#toc-panel');
    var tocCompact = $('#toc-compact');
    var tocLinks = Array.prototype.slice.call(document.querySelectorAll('#toc-inner a[data-era]'));
    var tocSelect = $('#toc-select');
    var tocCurrent = $('#toc-current');
    var sections = document.querySelectorAll('#overview, .era');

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
            tocCurrent.textContent = current ? current.num + ' · ' + current.title : '时间轴总览';
          }
        });
      }, { rootMargin: '-40% 0px -52% 0px', threshold: 0 });

      sections.forEach(function (section) { spy.observe(section); });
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
