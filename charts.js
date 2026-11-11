/* Figures 4 and 5: interactive SVG charts drawn from assets/data.js */
(function () {
  'use strict';
  var D = window.DATA;
  if (!D) return;
  var NS = 'http://www.w3.org/2000/svg';
  var MINUS = '−';
  var COL = {
    manhattan: '#9C6430', other: '#9CA3AA', grid: '#ECE8E2', axis: '#CFC8BD',
    trend: '#55504A', ramp: ['#C99A64', '#9C6430', '#5C3412'], ring: '#FFFFFF'
  };

  function svgEl(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function htmlEl(tag, cls, text, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function fmt(v, d) { return (v < 0 ? MINUS : '') + Math.abs(v).toFixed(d); }
  function sgn(v, d) { return (v > 0 ? '+' : v < 0 ? MINUS : '') + Math.abs(v).toFixed(d); }

  /* one tooltip per chart wrapper; content is always set with textContent */
  function makeTip(wrap) {
    var tip = htmlEl('div', 'tip', null, wrap);
    tip.setAttribute('role', 'status');
    return {
      node: tip,
      show: function (x, y) {
        tip.classList.add('on');
        var w = tip.offsetWidth, ww = wrap.clientWidth;
        var left = x + 14;
        if (left + w > ww) left = x - w - 14;
        if (left < 0) left = 0;
        tip.style.left = left + 'px';
        tip.style.top = Math.max(0, y - tip.offsetHeight - 10) + 'px';
      },
      hide: function () { tip.classList.remove('on'); },
      clear: function () { while (tip.firstChild) tip.removeChild(tip.firstChild); }
    };
  }

  function lin(d0, d1, r0, r1) { return function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; }

  /* ---------- Figure 4: two scatter panels ---------- */
  var pts = D.points;
  var nM = pts.filter(function (p) { return p.b === 'Manhattan'; }).length;

  function scatter(wrapId, o) {
    var wrap = document.getElementById(wrapId);
    if (!wrap) return;
    var W = 520, H = 380, m = { l: 46, r: 12, t: 12, b: 46 };
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H, 'class': 'plot', role: 'img', 'aria-label': o.aria
    }, wrap);
    var sx = lin(o.xdom[0], o.xdom[1], m.l, W - m.r);
    var sy = lin(0, 30, H - m.b, m.t);

    // grid and axes
    [0, 10, 20, 30].forEach(function (t) {
      svgEl('line', { x1: m.l, x2: W - m.r, y1: sy(t), y2: sy(t), stroke: t === 0 ? COL.axis : COL.grid, 'stroke-width': 1 }, svg);
      var tx = svgEl('text', { x: m.l - 8, y: sy(t) + 4, 'text-anchor': 'end' }, svg); tx.textContent = t + '%';
    });
    o.xticks.forEach(function (t) {
      svgEl('line', { x1: sx(t), x2: sx(t), y1: m.t, y2: H - m.b, stroke: COL.grid, 'stroke-width': 1 }, svg);
      var tx = svgEl('text', { x: sx(t), y: H - m.b + 18, 'text-anchor': 'middle' }, svg); tx.textContent = o.xfmt(t);
    });
    var xt = svgEl('text', { x: (m.l + W - m.r) / 2, y: H - 8, 'text-anchor': 'middle', 'class': 'axis-title' }, svg);
    xt.textContent = o.xtitle;
    var yt = svgEl('text', { transform: 'translate(12 ' + ((m.t + H - m.b) / 2) + ') rotate(-90)', 'text-anchor': 'middle', 'class': 'axis-title' }, svg);
    yt.textContent = 'Café share of new permits';

    // trend line (least squares, drawn over the data range)
    var xs = pts.map(function (p) { return p[o.key]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    svgEl('line', {
      x1: sx(x0), y1: sy(o.fit.a + o.fit.b * x0), x2: sx(x1), y2: sy(o.fit.a + o.fit.b * x1),
      stroke: COL.trend, 'stroke-width': 2, 'stroke-linecap': 'round'
    }, svg);

    // dots: other boroughs first, Manhattan on top
    var ordered = pts.slice().sort(function (a, b) { return (a.b === 'Manhattan') - (b.b === 'Manhattan'); });
    var P = [];   // this panel's own pixel positions (the two panels share the data objects)
    ordered.forEach(function (p) {
      var q = { p: p, x: sx(p[o.key]), y: sy(p.s) };
      P.push(q);
      svgEl('circle', {
        cx: q.x, cy: q.y, r: 5, fill: p.b === 'Manhattan' ? COL.manhattan : COL.other,
        stroke: COL.ring, 'stroke-width': 2
      }, svg);
    });

    // r and one direct label
    var rt = svgEl('text', { x: m.l + 10, y: m.t + 20, 'class': 'rtext' }, svg);
    rt.textContent = 'r = ' + sgn(o.r, 2);
    var lab = P.filter(function (q) { return q.p.z === '10012'; })[0];
    if (lab) {
      var right = lab.x > W * 0.6;
      var lt = svgEl('text', {
        x: lab.x + (right ? -9 : 9), y: lab.y - 9, 'text-anchor': right ? 'end' : 'start', 'class': 'dlabel',
        style: 'paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round'
      }, svg);
      lt.textContent = 'SoHo–Greenwich Village (10012)';
    }

    // hover layer: nearest dot within 24 px, so no one has to hit a 10 px dot
    var hl = svgEl('circle', { r: 8, fill: 'none', stroke: '#2E2E2E', 'stroke-width': 2, visibility: 'hidden', 'pointer-events': 'none' }, svg);
    var tip = makeTip(wrap);
    function locate(ev) {
      var rect = svg.getBoundingClientRect(), k = W / rect.width;
      var px = (ev.clientX - rect.left) * k, py = (ev.clientY - rect.top) * k;
      var best = null, bd = 1e9;
      P.forEach(function (q) { var d = Math.hypot(q.x - px, q.y - py); if (d < bd) { bd = d; best = q; } });
      return { q: best, d: bd, k: k, rect: rect };
    }
    svg.addEventListener('pointermove', function (ev) {
      var r = locate(ev);
      if (!r.q || r.d > 24 * r.k) { hl.setAttribute('visibility', 'hidden'); tip.hide(); return; }
      var p = r.q.p;
      hl.setAttribute('cx', r.q.x); hl.setAttribute('cy', r.q.y); hl.setAttribute('visibility', 'visible');
      tip.clear();
      htmlEl('span', 't-head', 'ZIP area ' + p.z + ', ' + p.b, tip.node);
      htmlEl('span', 't-val', fmt(p.s, 1) + '% café share', tip.node);
      htmlEl('span', 't-head', 'Price change 2014 to 2023: ' + sgn(p.g, 0) + '%', tip.node);
      htmlEl('span', 't-head', 'White-collar share: ' + fmt(p.w, 0) + '%', tip.node);
      htmlEl('span', 't-head', 'New permits: ' + p.n, tip.node);
      var wr = wrap.getBoundingClientRect();
      tip.show(r.rect.left - wr.left + r.q.x / r.k, r.rect.top - wr.top + r.q.y / r.k);
    });
    svg.addEventListener('pointerleave', function () { hl.setAttribute('visibility', 'hidden'); tip.hide(); });
  }

  var sg = D.stats;
  scatter('scatter-a', {
    key: 'g', xdom: [-40, 120], xticks: [-40, 0, 40, 80, 120], r: sg.rg, fit: sg.fg,
    xfmt: function (t) { return (t > 0 ? '+' : t < 0 ? MINUS : '') + Math.abs(t) + '%'; },
    xtitle: 'Change in typical home value, Dec 2014 to Dec 2023',
    aria: 'Scatter plot of café share of new permits against change in home value for 100 ZIP areas. The trend slopes down (r = ' + sgn(sg.rg, 2) + '). A table of the data follows the chart.'
  });
  scatter('scatter-b', {
    key: 'w', xdom: [10, 82], xticks: [20, 40, 60, 80], r: sg.rw, fit: sg.fw,
    xfmt: function (t) { return t + '%'; },
    xtitle: 'Employed residents in management, business, science and arts jobs',
    aria: 'Scatter plot of café share of new permits against white-collar share of residents for 100 ZIP areas. The trend slopes up (r = ' + sgn(sg.rw, 2) + '). A table of the data follows the chart.'
  });

  // legend
  var lg = document.getElementById('scatter-legend');
  if (lg) {
    var li = htmlEl('li', null, null, lg); var d1 = htmlEl('span', 'key-dot', null, li); d1.style.background = COL.manhattan;
    htmlEl('span', null, 'Manhattan', li); htmlEl('span', 'num', '(' + nM + ' areas)', li);
    li = htmlEl('li', null, null, lg); var d2 = htmlEl('span', 'key-dot', null, li); d2.style.background = COL.other;
    htmlEl('span', null, 'Other boroughs', li); htmlEl('span', 'num', '(' + (pts.length - nM) + ' areas)', li);
    li = htmlEl('li', null, null, lg); var k3 = htmlEl('span', 'key-line', null, li); k3.style.background = COL.trend;
    htmlEl('span', null, 'Trend line', li);
  }

  // table view for figure 4
  var st = document.getElementById('scatter-table');
  if (st) {
    var tb = htmlEl('table', null, null, st);
    var cap = htmlEl('caption', null, null, tb); cap.className = 'sr-only'; cap.style.cssText = 'position:absolute;left:-9999px';
    cap.textContent = 'ZIP areas with 30 or more new permits and a Zillow price series, sorted by café share';
    var trh = htmlEl('tr', null, null, htmlEl('thead', null, null, tb));
    ['ZIP area', 'Borough', 'New permits', 'Café share (%)', 'Price change 2014–23 (%)', 'White-collar share (%)'].forEach(function (h) {
      var th = htmlEl('th', null, h, trh); th.scope = 'col';
    });
    var body = htmlEl('tbody', null, null, tb);
    pts.slice().sort(function (a, b) { return b.s - a.s; }).forEach(function (p) {
      var tr = htmlEl('tr', null, null, body);
      [p.z, p.b, p.n, fmt(p.s, 1), sgn(p.g, 1), fmt(p.w, 1)].forEach(function (v) { htmlEl('td', null, String(v), tr); });
    });
  }

  /* ---------- Figure 5: three lines, 2014, 2019, 2023 ---------- */
  var L = D.lines, YEARS = [2014, 2019, 2023];
  var lw = document.getElementById('lines-plot');
  if (lw) {
    var W = 760, H = 360, m = { l: 48, r: 28, t: 16, b: 44 };
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H, 'class': 'plot', role: 'img', tabindex: '0',
      'aria-label': 'Line chart of café share of eating places in 2014, 2019 and 2023 for three groups of ZIP areas. Café share rises in every group. A table of the data follows the chart.'
    }, lw);
    var sx = lin(2013, 2024, m.l, W - m.r), sy = lin(0, 20, H - m.b, m.t);
    [0, 5, 10, 15, 20].forEach(function (t) {
      svgEl('line', { x1: m.l, x2: W - m.r, y1: sy(t), y2: sy(t), stroke: t === 0 ? COL.axis : COL.grid, 'stroke-width': 1 }, svg);
      var tx = svgEl('text', { x: m.l - 8, y: sy(t) + 4, 'text-anchor': 'end' }, svg); tx.textContent = t + '%';
    });
    YEARS.forEach(function (y) {
      var tx = svgEl('text', { x: sx(y), y: H - m.b + 20, 'text-anchor': 'middle' }, svg); tx.textContent = y;
    });
    var yt = svgEl('text', { transform: 'translate(12 ' + ((m.t + H - m.b) / 2) + ') rotate(-90)', 'text-anchor': 'middle', 'class': 'axis-title' }, svg);
    yt.textContent = 'Café share of eating places';

    var cross = svgEl('line', { y1: m.t, y2: H - m.b, stroke: COL.axis, 'stroke-width': 1, visibility: 'hidden' }, svg);
    var marks = [];
    L.forEach(function (g, i) {
      var c = COL.ramp[i];
      svgEl('polyline', {
        points: YEARS.map(function (y) { return sx(y) + ',' + sy(g['s' + y]); }).join(' '),
        fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
      }, svg);
      marks.push(YEARS.map(function (y) {
        return svgEl('circle', { cx: sx(y), cy: sy(g['s' + y]), r: 5, fill: c, stroke: COL.ring, 'stroke-width': 2 }, svg);
      }));
    });
    var tip = makeTip(lw);
    var cur = -1;
    function setYear(idx, fromKey) {
      cur = idx;
      if (idx < 0) {
        cross.setAttribute('visibility', 'hidden'); tip.hide();
        marks.forEach(function (row) { row.forEach(function (c) { c.setAttribute('r', 5); }); });
        return;
      }
      var y = YEARS[idx];
      cross.setAttribute('x1', sx(y)); cross.setAttribute('x2', sx(y)); cross.setAttribute('visibility', 'visible');
      marks.forEach(function (row) { row.forEach(function (c, j) { c.setAttribute('r', j === idx ? 7 : 5); }); });
      tip.clear();
      htmlEl('span', 't-head', 'Café share of eating places, ' + y, tip.node);
      for (var i = L.length - 1; i >= 0; i--) {
        var row = htmlEl('div', 't-row', null, tip.node);
        var k = htmlEl('span', 'key-line', null, row); k.style.background = COL.ramp[i];
        htmlEl('span', null, L[i].name + ' price growth', row);
        htmlEl('span', 't-val', L[i]['s' + y].toFixed(1) + '%', row);
      }
      var rect = svg.getBoundingClientRect(), wr = lw.getBoundingClientRect(), k2 = rect.width / W;
      // sit in the empty band under the lines (all values are above 10%)
      tip.show(rect.left - wr.left + sx(y) * k2, rect.top - wr.top + sy(1.5) * k2);
    }
    svg.addEventListener('pointermove', function (ev) {
      var rect = svg.getBoundingClientRect(), px = (ev.clientX - rect.left) * W / rect.width;
      var best = 0, bd = 1e9;
      YEARS.forEach(function (y, i) { var d = Math.abs(sx(y) - px); if (d < bd) { bd = d; best = i; } });
      if (best !== cur) setYear(best);
    });
    svg.addEventListener('pointerleave', function () { setYear(-1); });
    svg.addEventListener('focus', function () { if (cur < 0) setYear(YEARS.length - 1); });
    svg.addEventListener('blur', function () { setYear(-1); });
    svg.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft') { setYear(Math.max(0, (cur < 0 ? YEARS.length - 1 : cur) - 1)); ev.preventDefault(); }
      else if (ev.key === 'ArrowRight') { setYear(Math.min(YEARS.length - 1, (cur < 0 ? 0 : cur) + 1)); ev.preventDefault(); }
      else if (ev.key === 'Escape') { setYear(-1); }
    });
  }

  var ll = document.getElementById('lines-legend');
  if (ll) {
    L.forEach(function (g, i) {
      var li = htmlEl('li', null, null, ll);
      var k = htmlEl('span', 'key-line', null, li); k.style.background = COL.ramp[i];
      htmlEl('span', null, g.name + ' price growth', li);
      htmlEl('span', 'num', '(' + g.n + ' areas, ' + sgn(g.chg, 1) + ' points since 2014)', li);
    });
  }

  var lt = document.getElementById('lines-table');
  if (lt) {
    var tb = htmlEl('table', null, null, lt);
    var trh = htmlEl('tr', null, null, htmlEl('thead', null, null, tb));
    ['Group', 'Areas', 'Price change 2014–19', 'Cafés 2014 (%)', 'Cafés 2019 (%)', 'Cafés 2023 (%)', 'Change (points)'].forEach(function (h) {
      var th = htmlEl('th', null, h, trh); th.scope = 'col';
    });
    var body = htmlEl('tbody', null, null, tb);
    L.forEach(function (g) {
      var tr = htmlEl('tr', null, null, body);
      [g.name + ' price growth', g.n, sgn(g.glo, 0) + '% to ' + sgn(g.ghi, 0) + '%', g.s2014.toFixed(1), g.s2019.toFixed(1), g.s2023.toFixed(1), sgn(g.chg, 1)]
        .forEach(function (v) { htmlEl('td', null, String(v), tr); });
    });
  }
})();
