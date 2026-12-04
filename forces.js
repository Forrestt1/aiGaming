(function () {
  'use strict';

  var NODES = window.FORCE_NODES || [];
  var AID = window.FORCE_AID || [];
  var SOURCES = window.FORCE_SOURCES || [];
  var $ = function (sel, root) { return (root || document).querySelector(sel); };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function wan(value) {
    var n = Number(value);
    if (!isFinite(n) || n <= 0) return '—';
    return n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
  }

  function ratioText(kmt, ccp) {
    var k = Number(kmt) || 0;
    var c = Number(ccp) || 0;
    if (k <= 0 || c <= 0) return '—';
    function round(r) {
      return r >= 10 ? String(Math.round(r)) : String(Math.round(r * 10) / 10);
    }
    if (k >= c) return '约 ' + round(k / c) + ' : 1';
    return '约 1 : ' + round(c / k);
  }

  function supportHtml(list) {
    if (!list || !list.length) return '<span class="fs-none">无外国武器援助</span>';
    return '<ul class="fs-support">' + list.map(function (s) {
      return '<li><b>' + esc(s.country) + '</b>' + esc(s.period) +
        '<em>' + esc(s.form) + '；' + esc(s.scale) + '</em></li>';
    }).join('') + '</ul>';
  }

  function sideHtml(party, data, meta) {
    var isCcp = party === 'ccp';
    return '<section class="force-side ' + (isCcp ? 'is-ccp' : 'is-kmt') + '">' +
      '<h4>' + (isCcp ? '共产党' : '国民党') + ' <small>' + esc(meta) + '</small></h4>' +
      '<p class="fs-total"><b>' + esc(data.totalShort || data.total) + '</b><span>总兵力</span></p>' +
      (data.totalShort ? '<p class="fs-total-detail">' + esc(data.total) + '</p>' : '') +
      '<dl>' +
        '<div class="fs-row"><dt>正规军</dt><dd>' + esc(data.regular) + '</dd></div>' +
        '<div class="fs-row"><dt>地方 / 民兵</dt><dd>' + esc(data.local) + '</dd></div>' +
        '<div class="fs-row"><dt>装备</dt><dd><div class="fs-equip">' +
          (data.equipment || []).map(function (e) { return '<span>' + esc(e) + '</span>'; }).join('') +
        '</div></dd></div>' +
        '<div class="fs-row"><dt>来源 / 外援</dt><dd>' + supportHtml(data.support) + '</dd></div>' +
      '</dl>' +
    '</section>';
  }

  function renderToc() {
    var host = $('#force-toc');
    if (!host) return;
    host.innerHTML = NODES.map(function (n) {
      return '<a href="#node-' + esc(n.id) + '"><b>' + esc(n.year || n.date) + '</b>' + esc(n.shortTitle || n.title) + '</a>';
    }).join('');
  }

  function renderChart() {
    var host = $('#force-chart');
    if (!host) return;
    host.innerHTML = NODES.map(function (n) {
      var k = Number(n.kmt.totalWan) || 0;
      var c = Number(n.ccp.totalWan) || 0;
      var max = Math.max(k, c, 1);
      var kw = Math.max(2, (k / max) * 100);
      var cw = Math.max(2, (c / max) * 100);
      return '<div class="fc-row">' +
        '<div class="fc-label"><b>' + esc(n.year || n.date) + '</b><span>' + esc(n.shortTitle || n.title) + '</span></div>' +
        '<div class="fc-bars">' +
          '<div class="fc-bar is-kmt"><div class="fc-track"><i class="fc-fill" style="width:' + kw.toFixed(2) + '%"></i></div>' +
            '<span class="fc-num">国 <b>' + wan(k) + '</b> 万</span></div>' +
          '<div class="fc-bar is-ccp"><div class="fc-track"><i class="fc-fill" style="width:' + cw.toFixed(2) + '%"></i></div>' +
            '<span class="fc-num">共 <b>' + wan(c) + '</b> 万</span></div>' +
        '</div>' +
        '<div class="fc-ratio"><b>' + ratioText(k, c) + '</b>兵力对比</div>' +
      '</div>';
    }).join('');
  }

  function renderNodes() {
    var host = $('#force-nodes');
    if (!host) return;
    host.innerHTML = NODES.map(function (n) {
      var notes = (n.notes || []).map(function (t) {
        return '<p><b>口径</b>　' + esc(t) + '</p>';
      }).join('');
      return '<article class="force-node" id="node-' + esc(n.id) + '">' +
        '<div class="force-node-head">' +
          '<div>' +
            '<p class="force-kicker">' + esc(n.date) + '</p>' +
            '<h3>' + esc(n.title) + '</h3>' +
            '<p>' + esc(n.context) + '</p>' +
          '</div>' +
          '<div class="force-stamp"><b>' + ratioText(n.kmt.totalWan, n.ccp.totalWan) + '</b><span>国民党 : 共产党</span></div>' +
        '</div>' +
        '<div class="force-pair">' +
          sideHtml('kmt', n.kmt, n.kmt.label || '国民党军') +
          sideHtml('ccp', n.ccp, n.ccp.label || '人民军队') +
        '</div>' +
        (notes ? '<div class="force-notes">' + notes + '</div>' : '') +
      '</article>';
    }).join('');
  }

  function renderAid() {
    var host = $('#force-aid');
    if (!host) return;
    if (!AID.length) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="force-aid-wrap"><table class="force-aid-table">' +
      '<thead><tr><th>提供方</th><th>受援方</th><th>时间段</th><th>形式</th><th>规模 / 说明</th></tr></thead><tbody>' +
      AID.map(function (a) {
        var cls = a.to === 'ccp' ? 'to-ccp' : 'to-kmt';
        return '<tr><td data-label="提供方"><b>' + esc(a.from) + '</b></td>' +
          '<td class="' + cls + '" data-label="受援方">' + (a.to === 'ccp' ? '共产党' : '国民党') + '</td>' +
          '<td data-label="时间段">' + esc(a.period) + '</td>' +
          '<td data-label="形式">' + esc(a.form) + '</td>' +
          '<td data-label="规模 / 说明">' + esc(a.scale) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderSources() {
    var host = $('#force-sources');
    if (!host) return;
    var seen = {};
    var items = [];
    NODES.forEach(function (n) {
      (n.sources || []).forEach(function (s) {
        if (!s.url || seen[s.url]) return;
        seen[s.url] = true;
        items.push(s);
      });
    });
    SOURCES.forEach(function (s) {
      if (!s.url || seen[s.url]) return;
      seen[s.url] = true;
      items.push(s);
    });
    host.innerHTML = items.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a></li>';
    }).join('');
  }

  renderToc();
  renderChart();
  renderNodes();
  renderAid();
  renderSources();
})();
