/* charts.js: dependency-free SVG charts and the activity rings.
   Charts are drawn at the real pixel width of their card, so text stays the same size
   on a phone and on a wide desktop window. */
(function () {
  'use strict';
  var DAY = 86400000;
  var registry = {};
  var TH = { a: '#EEF2F9', b: '#7AA2FF', c: '#A9B6CC', o: '#FFB84D', grid: 'rgba(255,255,255,.09)', mute: '#8393AD', line2: '#22334F', bg: '#111B2E', fg: '#EEF2F9' };
  function setTheme(t) { for (var k in t) TH[k] = t[k]; }

  function dateShort(n) { return new Date(n * DAY).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); }
  function niceTicks(lo, hi, target) {
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    var raw = (hi - lo) / target, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
    var a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, ticks = [];
    for (var v = a; v <= b + step * 1e-6; v += step) ticks.push(+v.toFixed(6));
    return { ticks: ticks, min: a, max: b, step: step };
  }
  function fmtTick(v, step) { return step >= 1 ? String(Math.round(v)) : v.toFixed(step >= 0.1 ? 1 : 2); }
  function f1(x) { return x.toFixed(1); }
  function pts(arr, x, y) { return arr.map(function (p) { return f1(x(p.n)) + ',' + f1(y(p.v)); }); }
  function xticks(s, o, x, W, H, padB) {
    var span = o.n1 - o.n0;
    if (span <= 0) { s.push('<text x="' + f1(x(o.n0)) + '" y="' + (H - 7) + '" text-anchor="start">' + dateShort(o.n0) + '</text>'); return; }
    var xt = Math.min(span, Math.max(2, Math.min(5, Math.floor(W / 110))));
    var lastLab = null;
    for (var i = 0; i <= xt; i++) {
      var n = Math.round(o.n0 + span * i / xt), lab = dateShort(n);
      if (lab === lastLab) continue; lastLab = lab;
      s.push('<text x="' + f1(x(n)) + '" y="' + (H - 7) + '" text-anchor="' + (i === 0 ? 'start' : i === xt ? 'end' : 'middle') + '">' + lab + '</text>');
    }
  }

  /* o: id, W, H, n0, n1, trend[{n,v}], raw[{n,v,est,out}], band{lo[],hi[]}|null, fc{mid,lo,hi,straight}|null,
        goal, refs[{v,label}], readout(n), label */
  function lineChart(o) {
    var W = o.W, H = o.H, padL = 8, padR = 40, padT = 12, padB = 24, pw = W - padL - padR, ph = H - padT - padB;
    var vals = [];
    o.trend.forEach(function (p) { vals.push(p.v); });
    o.raw.forEach(function (p) { vals.push(p.v); });
    if (o.band) { o.band.lo.forEach(function (p) { vals.push(p.v); }); o.band.hi.forEach(function (p) { vals.push(p.v); }); }
    if (o.fc) { o.fc.lo.forEach(function (p) { vals.push(p.v); }); o.fc.hi.forEach(function (p) { vals.push(p.v); }); }
    if (o.goal != null) {
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), span = Math.max(1, mx - mn);
      if (o.fc || (o.goal > mn - span * 0.6 && o.goal < mx + span * 0.6)) vals.push(o.goal);
    }
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.05 || 0.5;
    var T = niceTicks(lo - pad, hi + pad, Math.max(3, Math.min(6, Math.round(ph / 48))));
    var x = function (n) { return padL + (n - o.n0) / Math.max(1, o.n1 - o.n0) * pw; };
    var y = function (v) { return padT + (1 - (v - T.min) / (T.max - T.min)) * ph; };
    var s = ['<svg class="chart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" tabindex="0" aria-label="' + (o.label || 'Weight chart') + '. Use left and right arrow keys to read each day." data-chart="' + o.id + '">'];
    s.push('<defs><linearGradient id="ar-' + o.id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+TH.a+'" stop-opacity=".28"/><stop offset="1" stop-color="'+TH.a+'" stop-opacity="0"/></linearGradient></defs>');
    T.ticks.forEach(function (t) {
      s.push('<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + f1(y(t)) + '" y2="' + f1(y(t)) + '" stroke="'+TH.grid+'"/>');
      s.push('<text x="' + (W - padR + 6) + '" y="' + f1(y(t) + 3.5) + '">' + fmtTick(t, T.step) + '</text>');
    });
    xticks(s, o, x, W, H, padB);
    (o.refs || []).forEach(function (r) {
      if (r.v > T.min + (T.max - T.min) * 0.03 && r.v < T.max - (T.max - T.min) * 0.03) {
        s.push('<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + f1(y(r.v)) + '" y2="' + f1(y(r.v)) + '" stroke="'+TH.mute+'" stroke-opacity=".5" stroke-dasharray="1 4" stroke-linecap="round"/>');
        s.push('<text x="' + (W - padR - 4) + '" y="' + f1(y(r.v) - 4) + '" text-anchor="end" style="fill:'+TH.mute+'">' + r.label + '</text>');
      }
    });
    if (o.band && o.band.hi.length > 1) {
      s.push('<polygon points="' + pts(o.band.hi, x, y).concat(pts(o.band.lo.slice().reverse(), x, y)).join(' ') + '" fill="'+TH.fg+'" fill-opacity=".07"/>');
    }
    if (o.fc) {
      s.push('<polygon points="' + pts(o.fc.hi, x, y).concat(pts(o.fc.lo.slice().reverse(), x, y)).join(' ') + '" fill="'+TH.b+'" fill-opacity=".18" class="fc-a"/>');
    }
    if (o.today != null && o.today > o.n0 && o.today <= o.n1) {
      s.push('<line x1="' + f1(x(o.today)) + '" x2="' + f1(x(o.today)) + '" y1="' + padT + '" y2="' + (padT + ph) + '" stroke="'+TH.mute+'" stroke-dasharray="2 4"/>');
      s.push('<text x="' + f1(x(o.today) + 4) + '" y="' + (padT + 11) + '" style="fill:'+TH.mute+'">Today</text>');
    }
    if (o.goal != null && y(o.goal) >= padT && y(o.goal) <= padT + ph) {
      s.push('<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + f1(y(o.goal)) + '" y2="' + f1(y(o.goal)) + '" stroke="'+TH.fg+'" stroke-width="1.5" stroke-dasharray="6 4"/>');
      s.push('<text x="' + (padL + 2) + '" y="' + f1(y(o.goal) - 6) + '" style="fill:'+TH.fg+';font-weight:700">' + (o.goalLabel || 'Goal') + '</text>');
      if (o.goalWin && o.goalWin.n1 > o.n0 && o.goalWin.n0 < o.n1) {
        var gx0 = x(Math.max(o.n0, o.goalWin.n0)), gx1 = x(Math.min(o.n1, o.goalWin.n1));
        s.push('<line x1="' + f1(gx0) + '" x2="' + f1(Math.max(gx1, gx0 + 2)) + '" y1="' + f1(y(o.goal)) + '" y2="' + f1(y(o.goal)) + '" stroke="'+TH.b+'" stroke-width="6" stroke-linecap="round" class="fc-a"/>');
        if (o.goalWin.mid != null && o.goalWin.mid >= o.n0 && o.goalWin.mid <= o.n1) s.push('<rect x="' + f1(x(o.goalWin.mid) - 1.25) + '" y="' + f1(y(o.goal) - 9) + '" width="2.5" height="18" rx="1" fill="'+TH.fg+'"/>');
      }
    }
    if (o.trend.length > 1) {
      var tp = pts(o.trend, x, y), a = o.trend[0], z = o.trend[o.trend.length - 1];
      s.push('<polyline points="' + tp.join(' ') + '" fill="none" stroke="'+TH.a+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>');
    }
    if (o.fc) {
      if (o.fc.straight) s.push('<polyline points="' + pts(o.fc.straight, x, y).join(' ') + '" fill="none" stroke="'+TH.c+'" stroke-width="1.6" stroke-dasharray="6 5"/>');
      s.push('<polyline points="' + pts(o.fc.mid, x, y).join(' ') + '" fill="none" stroke="'+TH.b+'" stroke-width="2.2" stroke-dasharray="1 5" stroke-linecap="round" class="fc-a"/>');
      var em = o.fc.mid[o.fc.mid.length - 1], es = o.fc.straight && o.fc.straight[o.fc.straight.length - 1];
      if (em && o.fc.mid.length > 8 && !o.goalWin) {
        var ym = y(em.v), ys = es ? y(es.v) : null, ex = f1(x(em.n) - 4);
        if (ys !== null && Math.abs(ym - ys) >= 16) {
          var mUp = ym < ys;
          s.push('<text x="' + ex + '" y="' + f1(ym + (mUp ? -8 : 15)) + '" text-anchor="end" style="fill:'+TH.b+'">Forecast</text>');
          s.push('<text x="' + ex + '" y="' + f1(ys + (mUp ? 15 : -8)) + '" text-anchor="end" style="fill:'+TH.c+'">Straight line</text>');
        } else s.push('<text x="' + ex + '" y="' + f1(ym - 8) + '" text-anchor="end" style="fill:'+TH.b+'">Forecast</text>');
      }
    }
    o.raw.forEach(function (p) {
      var cx = f1(x(p.n)), cy = f1(y(p.v));
      if (p.est) s.push('<circle cx="' + cx + '" cy="' + cy + '" r="2.4" fill="none" stroke="'+TH.mute+'"/>');
      else if (p.out) s.push('<circle cx="' + cx + '" cy="' + cy + '" r="3.6" fill="'+TH.o+'" stroke="'+TH.bg+'" stroke-width="1"/>');
      else s.push('<circle cx="' + cx + '" cy="' + cy + '" r="2.5" fill="'+TH.mute+'"/>');
    });
    if (o.trend.length) {
      var lp = o.trend[o.trend.length - 1];
      s.push('<circle cx="' + f1(x(lp.n)) + '" cy="' + f1(y(lp.v)) + '" r="6" fill="'+TH.b+'" stroke="'+TH.bg+'" stroke-width="2.5"/>');
    }
    s.push('<line id="hl-' + o.id + '" y1="' + padT + '" y2="' + (padT + ph) + '" stroke="'+TH.fg+'" stroke-width="1.5" visibility="hidden"/>');
    s.push('<rect x="' + padL + '" y="' + padT + '" width="' + pw + '" height="' + ph + '" fill="transparent" style="cursor:crosshair"/></svg>');
    registry[o.id] = { n0: o.n0, n1: o.n1, padL: padL, pw: pw, W: W, readout: o.readout, today: o.lastN != null ? o.lastN : null };
    return s.join('');
  }

  /* pace over time: o.pts [{n,v,lo,hi}] (kg or lb lost per week), o.target */
  function paceChart(o) {
    var W = o.W, H = o.H, padL = 8, padR = 40, padT = 12, padB = 24, pw = W - padL - padR, ph = H - padT - padB, vs = [0], i;
    o.pts.forEach(function (p) { vs.push(p.lo, p.hi, p.v); }); if (o.target != null) vs.push(o.target);
    var T = niceTicks(Math.min.apply(null, vs), Math.max.apply(null, vs) * 1.05, 4);
    var x = function (n) { return padL + (n - o.n0) / Math.max(1, o.n1 - o.n0) * pw; };
    var y = function (v) { return padT + (1 - (v - T.min) / (T.max - T.min)) * ph; };
    var s = ['<svg class="chart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (o.label || 'Pace over time') + '">'];
    T.ticks.forEach(function (t) {
      s.push('<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + f1(y(t)) + '" y2="' + f1(y(t)) + '" stroke="' + (t === 0 ? TH.line2 : TH.grid) + '"/>');
      s.push('<text x="' + (W - padR + 6) + '" y="' + f1(y(t) + 3.5) + '">' + fmtTick(t, T.step) + '</text>');
    });
    xticks(s, o, x, W, H, padB);
    var up = o.pts.map(function (p) { return f1(x(p.n)) + ',' + f1(y(p.hi)); }), dn = o.pts.slice().reverse().map(function (p) { return f1(x(p.n)) + ',' + f1(y(p.lo)); });
    s.push('<polygon points="' + up.concat(dn).join(' ') + '" fill="'+TH.c+'" fill-opacity=".16"/>');
    if (o.target != null) {
      s.push('<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + f1(y(o.target)) + '" y2="' + f1(y(o.target)) + '" stroke="'+TH.fg+'" stroke-width="1.5" stroke-dasharray="6 4"/>');
      s.push('<text x="' + (padL + 2) + '" y="' + f1(y(o.target) - 5) + '" style="fill:'+TH.fg+';font-weight:700">Target pace</text>');
    }
    s.push('<polyline points="' + o.pts.map(function (p) { return f1(x(p.n)) + ',' + f1(y(p.v)); }).join(' ') + '" fill="none" stroke="'+TH.c+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>');
    var lp = o.pts[o.pts.length - 1];
    s.push('<circle cx="' + f1(x(lp.n)) + '" cy="' + f1(y(lp.v)) + '" r="4.5" fill="'+TH.c+'" stroke="'+TH.bg+'" stroke-width="2"/></svg>');
    return s.join('');
  }

  /* chance of reaching the goal by each date: o.pts [{n,p}], o.marks [{n,label,color}] */
  function probChart(o) {
    var W = o.W, H = o.H, padL = 8, padR = 40, padT = 18, padB = 24, pw = W - padL - padR, ph = H - padT - padB;
    var x = function (n) { return padL + (n - o.n0) / Math.max(1, o.n1 - o.n0) * pw; };
    var y = function (p) { return padT + (1 - p) * ph; };
    var s = ['<svg class="chart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (o.label || 'Chance of reaching goal by date') + '">'];
    s.push('<defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+TH.b+'" stop-opacity=".3"/><stop offset="1" stop-color="'+TH.b+'" stop-opacity="0"/></linearGradient></defs>');
    [0, 0.25, 0.5, 0.75, 1].forEach(function (t) {
      s.push('<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + f1(y(t)) + '" y2="' + f1(y(t)) + '" stroke="'+TH.grid+'"/>');
      s.push('<text x="' + (W - padR + 6) + '" y="' + f1(y(t) + 3.5) + '">' + Math.round(t * 100) + '%</text>');
    });
    xticks(s, o, x, W, H, padB);
    var line = o.pts.map(function (p) { return f1(x(p.n)) + ',' + f1(y(p.p)); });
    s.push('<polygon points="' + line.join(' ') + ' ' + f1(x(o.pts[o.pts.length - 1].n)) + ',' + f1(y(0)) + ' ' + f1(x(o.pts[0].n)) + ',' + f1(y(0)) + '" fill="url(#pg)"/>');
    s.push('<polyline points="' + line.join(' ') + '" fill="none" stroke="'+TH.b+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>');
    (o.marks || []).forEach(function (m) {
      if (m.n < o.n0 || m.n > o.n1) return;
      s.push('<line x1="' + f1(x(m.n)) + '" x2="' + f1(x(m.n)) + '" y1="' + (padT - 4) + '" y2="' + (padT + ph) + '" stroke="' + m.color + '" stroke-dasharray="3 4"/>');
      var right = x(m.n) > W - 90;
      s.push('<text x="' + f1(x(m.n) + (right ? -4 : 4)) + '" y="' + (padT + 6) + '" text-anchor="' + (right ? 'end' : 'start') + '" style="fill:' + m.color + '">' + m.label + '</text>');
    });
    return s.join('') + '</svg>';
  }

  /* vals: [{pct 0..1, c1, c2}] outermost first */
  function rings(vals) {
    var sw = 22, radii = [86, 62, 38], defs = '', g = '';
    vals.forEach(function (v, i) {
      var r = radii[i], c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, v.pct || 0));
      defs += '<linearGradient id="rg' + i + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + v.c1 + '"/><stop offset="1" stop-color="' + v.c2 + '"/></linearGradient>';
      g += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + v.c1 + '" stroke-opacity=".22" stroke-width="' + sw + '"/>';
      g += '<circle class="ring-arc" cx="100" cy="100" r="' + r + '" fill="none" stroke="url(#rg' + i + ')" stroke-width="' + sw + '" stroke-linecap="round" transform="rotate(-90 100 100)" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + c.toFixed(2) + '" data-off="' + (c * (1 - pct)).toFixed(2) + '" style="' + (pct < 0.01 ? 'opacity:0' : '') + '"/>';
    });
    return '<svg viewBox="0 0 200 200" role="img" aria-label="Progress rings"><defs>' + defs + '</defs>' + g + '</svg>';
  }
  function animateRings(root) {
    var arcs = root.querySelectorAll('.ring-arc');
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      arcs.forEach(function (a) { a.style.strokeDashoffset = a.getAttribute('data-off'); });
    }); });
  }

  /* hover and touch scrubbing for line charts */
  function bind(root) {
    root.querySelectorAll('svg[data-chart]').forEach(function (svg) {
      var id = svg.getAttribute('data-chart'), m = registry[id]; if (!m) return;
      var line = svg.querySelector('#hl-' + id), card = svg.closest('.card') || document, ro = card.querySelector('#ro-' + id);
      var cur = null;
      function show(n) {
        cur = n;
        var xx = m.padL + (n - m.n0) / Math.max(1, m.n1 - m.n0) * m.pw;
        line.setAttribute('x1', xx); line.setAttribute('x2', xx); line.setAttribute('visibility', 'visible');
        if (ro && m.readout) ro.innerHTML = m.readout(n);
      }
      function move(ev) {
        var r = svg.getBoundingClientRect(), vx = (ev.clientX - r.left) / r.width * m.W;
        show(Math.max(m.n0, Math.min(m.n1, Math.round(m.n0 + (vx - m.padL) / m.pw * (m.n1 - m.n0)))));
      }
      function leave() { cur = null; line.setAttribute('visibility', 'hidden'); if (ro && m.readout) ro.innerHTML = m.readout(null); }
      svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', leave);
      svg.addEventListener('blur', leave);
      svg.addEventListener('keydown', function (e) {
        var step = e.shiftKey ? 7 : 1, start = m.today != null ? m.today : m.n1;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          var n = cur === null ? start : cur + (e.key === 'ArrowLeft' ? -step : step);
          show(Math.max(m.n0, Math.min(m.n1, n)));
        } else if (e.key === 'Escape') leave();
      });
    });
  }

  window.Charts = { T: TH, setTheme: setTheme, lineChart: lineChart, paceChart: paceChart, probChart: probChart, rings: rings, animateRings: animateRings, bind: bind, dateShort: dateShort };
})();
