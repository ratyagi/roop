/* app.js: storage, sync, import/export, screens. Everything stays on this device,
   plus an optional copy in YOUR private GitHub repo. Nothing else is contacted. */
(function () {
  'use strict';
  var S = window.Stats, C = window.Charts;
  var LB = 2.2046226218, DAY = 86400000;
  var KEY = 'wt.v1', SKEY = 'wt.sync', MINDATE = '2000-01-01';
  var DEFAULTS = { unit: 'kg', hunit: 'cm', heightCm: null, goalKg: null, goalDate: '', mode: 'lose', bandKg: 1, bmiScale: 'who', whrCut: '0.85', calBudget: 1200 };
  var DEMO = location.hash === '#demo';
  var THEMES = {
    light: { name: 'Day', meta: '#F6EEE2', swatch: ['#F6EEE2', '#F0E6D8', '#AA3355', '#2B1E1E'],
      chart: { a: '#2B1E1E', b: '#AA3355', c: '#6B5552', o: '#8F5400', grid: 'rgba(74,44,42,.10)', mute: '#735C58', line2: '#E6D9C8', bg: '#FBF5EC', fg: '#2B1E1E' } },
    dark: { name: 'Evening', meta: '#161B2E', swatch: ['#161B2E', '#262E4D', '#F08AA4', '#F3E9DC'],
      chart: { a: '#F3E9DC', b: '#F08AA4', c: '#C9BDB0', o: '#F5C26B', grid: 'rgba(243,233,220,.10)', mute: '#ADA195', line2: '#313A5C', bg: '#1E2540', fg: '#F3E9DC' } }
  };
  // New key, so everyone starts on Day after the rebrand; the old key is left alone.
  var THEME_KEY = 'roop.theme', theme = 'light';
  try { var tt = localStorage.getItem(THEME_KEY); if (THEMES[tt]) theme = tt; } catch (e) { /* ignore */ }
  function applyTheme(t) {
    theme = THEMES[t] ? t : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', THEMES[theme].meta);
    var cs = document.querySelector('meta[name=color-scheme]'); if (cs) cs.setAttribute('content', theme);
    window.Charts.setTheme(THEMES[theme].chart);
  }
  applyTheme(theme);

  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------------------------------------------------------------- store */
  var state = DEMO ? demoState() : loadState();
  var sync = loadSync();
  var ui = { cday: null, cmonth: null, ld: null, lend: null, lf: 'all', lshow: 20, tab: 'summary', ptab: 'trends', range: '90', fc: true, rd: true, wsel: null, bopen: null, showAll: false, msg: '', cls: '' };
  var lastA = null;

  function loadState() {
    try {
      var j = JSON.parse(localStorage.getItem(KEY));
      if (j && j.entries) { Object.keys(j.entries).forEach(function (k) { if (j.entries[k] && j.entries[k].del) j.entries[k].kg = 0; }); }
      if (j && j.entries) { Object.keys(j.entries).forEach(function (k) { if (k < MINDATE || !/^\d{4}-\d{2}-\d{2}$/.test(k)) delete j.entries[k]; }); }
      if (j && j.entries) return { entries: j.entries, body: cleanBody(j.body), cal: cleanCal(j.cal), settings: Object.assign({}, DEFAULTS, j.settings), st: j.st || 0 };
    } catch (e) { /* fall through */ }
    return { entries: {}, body: {}, cal: {}, settings: Object.assign({}, DEFAULTS), st: 0 };
  }
  // Pull in whatever another tab saved, keeping the newest value per date.
  function pull() {
    if (DEMO) return false;
    try {
      var j = JSON.parse(localStorage.getItem(KEY)); if (!j || !j.entries) return false;
      var before = canon(state);
      state = merge(state, { entries: clean(j.entries), body: cleanBody(j.body), cal: cleanCal(j.cal), settings: j.settings || {}, st: j.st || 0 });
      return canon(state) !== before;
    } catch (e) { return false; }
  }
  function persist(sched) {
    if (DEMO) return;
    pull();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Could not save in this browser'); }
    if (sched !== false) scheduleSync();
  }
  function loadSync() {
    try { var j = JSON.parse(localStorage.getItem(SKEY)); if (j) return j; } catch (e) { /* ignore */ }
    return { owner: '', repo: '', path: 'data.json', token: '', on: false, last: null };
  }
  function saveSync() { try { localStorage.setItem(SKEY, JSON.stringify(sync)); } catch (e) { /* ignore */ } }

  function demoState() {
    var seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var today = S.dayNum(S.localToday()), entries = {};
    for (var i = 0; i < 62; i++) {
      var n = today - 62 + i, d = S.dayStr(n);
      if ((i >= 12 && i <= 14) || (i >= 22 && i <= 25)) continue;
      var w = 70 + 12 * Math.exp(-i / 48) + (S.dow(n) === 1 ? 0.45 : 0) + (rnd() - 0.5) * 0.8;
      entries[d] = { kg: +w.toFixed(1), t: 1 };
    }
    var body = {}; body[S.dayStr(today - 28)] = { w: 86, h: 103, t: 1 }; body[S.dayStr(today - 14)] = { w: 84.5, h: 102.5, t: 1 }; body[S.dayStr(today - 1)] = { w: 83, h: 102, t: 1 };
    var cal = {}; for (var c = 1; c <= 34; c++) { if (c % 9 === 4) continue; var kc = Math.round(1100 + rnd() * 450 + (c % 7 === 2 ? 500 : 0)); cal[S.dayStr(today - c)] = { k: kc, b: 1200, t: 1 }; }
    return { entries: entries, body: body, cal: cal, settings: Object.assign({}, DEFAULTS, { heightCm: 168, goalKg: 68, goalDate: S.dayStr(today + 60) }), st: 1 };
  }

  function live() {
    return Object.keys(state.entries).filter(function (k) { return !state.entries[k].del; }).sort()
      .map(function (k) { return { d: k, kg: state.entries[k].kg }; });
  }
  function cfg() {
    var s = state.settings;
    return { heightCm: s.heightCm, goalKg: s.goalKg, goalDate: s.goalDate, bmiScale: s.bmiScale, mode: s.mode, bandKg: s.bandKg };
  }
  function analyze() { lastA = S.analyze(live(), cfg(), S.localToday()); return lastA; }

  /* ---------------------------------------------------------------- units + formatting */
  function unit() { return state.settings.unit; }
  function dsp(kg) { return unit() === 'lb' ? kg * LB : kg; }
  function fromDsp(v) { return unit() === 'lb' ? v / LB : v; }
  function fw(kg, dec) { return dsp(kg).toFixed(dec === undefined ? 1 : dec); }
  function sgn(x, dec) { dec = dec === undefined ? 1 : dec; var v = +x.toFixed(dec); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(dec); }
  function fdate(d, year) {
    return new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC' });
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  // Accepts 72, 72.4, 72,4 and ".5". Returns NaN for anything else.
  function parseNum(s) {
    s = String(s === null || s === undefined ? '' : s).trim().replace(',', '.');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
  }
  function num(n, d) { return +n.toFixed(d === undefined ? 2 : d); }

  /* ---------------------------------------------------------------- toast + sheets */
  var toastT, toastFn = null;
  function toast(msg, label, fn) {
    var t = $('#toast'); t.innerHTML = ''; toastFn = null;
    var sp = document.createElement('span'); sp.className = 'tmsg'; sp.textContent = msg; t.appendChild(sp);
    if (label && fn) {
      var b = document.createElement('button'); b.textContent = label; b.setAttribute('data-toast', '1'); t.appendChild(b); toastFn = fn;
    }
    t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); toastFn = null; }, label ? 8000 : 2800);
  }
  var lastFocus = null;
  function openSheet(html, mount, opts) {
    opts = opts || {};
    closeSheet(); lastFocus = document.activeElement;
    var el = document.createElement('div'); el.className = 'scrim'; el.id = 'scrim';
    el.innerHTML = '<div class="sheet' + (opts.full ? ' full' : '') + '" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
    el.addEventListener('click', function (e) { if (e.target === el) { if (opts.onScrim) opts.onScrim(); else closeSheet(); } });
    document.body.appendChild(el);
    var hd = $('h2', el); if (hd) { hd.id = 'sheet-title'; $('.sheet', el).setAttribute('aria-labelledby', 'sheet-title'); }
    document.documentElement.classList.add('sheet-open');
    if (mount) mount(el);
  }
  function closeSheet() {
    var s = $('#scrim'); if (s) s.remove();
    document.documentElement.classList.remove('sheet-open');
    var back = lastFocus && document.body.contains(lastFocus) ? lastFocus : $('#view');
    if (back && back.focus) { try { back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    lastFocus = null;
  }

  /* ---------------------------------------------------------------- logging */
  function prevKgBefore(date) {
    var ks = Object.keys(state.entries).filter(function (k) { return k < date && !state.entries[k].del; }).sort();
    return ks.length ? state.entries[ks[ks.length - 1]].kg : null;
  }
  function entryKg(date) { var e = state.entries[date]; return e && !e.del ? e.kg : null; }
  function sheetTabs(cur) {
    return '<div class="seg sheet-tabs" role="group" aria-label="What to log"><button data-action="sheet-weight" class="' + (cur === 'weight' ? 'on' : '') + '" aria-pressed="' + (cur === 'weight') + '">Weight</button>' +
      '<button data-action="sheet-body" class="' + (cur === 'body' ? 'on' : '') + '" aria-pressed="' + (cur === 'body') + '">Waist and hip</button>' +
      '<button data-action="sheet-cal" class="' + (cur === 'cal' ? 'on' : '') + '" aria-pressed="' + (cur === 'cal') + '">Calories</button></div>';
  }
  // Rare actions that change a lot of data get a short, visible pause so the confirmation reads as real.
  function slowGo(btn, busy, fn) {
    if (btn.disabled) return;
    btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = busy;
    setTimeout(fn, reduceMotion() ? 0 : 650);
  }
  function reduceMotion() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function openLog(date) {
    var today = S.localToday(); date = date || today;
    var A = lastA || analyze(), hasData = A.series && A.series.length;
    var existing = entryKg(date);
    var start = existing !== null ? existing : (hasData ? A.latestKg : null);
    openSheet(
      sheetTabs('weight') + '<h2 id="lt">' + (existing !== null ? 'Update weight' : 'Log weight') + '</h2>' +
      '<div class="stepper"><button class="step" id="lm" aria-label="Down 0.1">−</button>' +
      '<input id="lw" class="bigin num" type="text" inputmode="decimal" autocomplete="off" placeholder="0.0" value="' + (start !== null ? fw(start, 1) : '') + '" aria-label="Weight in ' + unit() + '">' +
      '<button class="step" id="lp" aria-label="Up 0.1">+</button></div>' +
      '<div class="sub center" style="margin-top:8px" id="ld-hint">' + unit() + '</div>' +
      '<div class="chips-row"><button class="chip" id="d-today">Today</button><button class="chip" id="d-yest">Yesterday</button>' +
      '<input id="ld" class="datein" type="date" value="' + date + '" min="' + MINDATE + '" max="' + today + '" aria-label="Date"></div>' +
      '<div class="ferr hide" id="lerr"></div>' +
      '<button class="btn primary block" id="lsave">Save</button>' +
      '<button class="btn danger block hide" id="ldel" style="margin-top:10px">Delete this reading</button>',
      function (el) {
        var w = $('#lw', el), d = $('#ld', el), hint = $('#ld-hint', el), err = $('#lerr', el), btn = $('#lsave', el), title = $('h2', el);
        w.focus(); w.select();
        function refresh() {
          var dv = d.value, ex = entryKg(dv), v = parseNum(w.value);
          $('#ldel', el).classList.toggle('hide', ex === null);
          btn.textContent = ex !== null ? 'Update' : 'Save'; title.textContent = ex !== null ? 'Update weight' : 'Log weight';
          var txt = unit();
          var pk = prevKgBefore(dv);
          if (isFinite(v) && pk !== null) txt += ' · ' + sgn(v - dsp(pk)) + ' vs previous reading';
          if (ex !== null) txt += ' · replaces ' + fw(ex, 1);
          hint.textContent = txt;
          $('#d-today', el).classList.toggle('on', dv === today);
          $('#d-yest', el).classList.toggle('on', dv === S.dayStr(S.dayNum(today) - 1));
        }
        function bump(delta) {
          var v = parseNum(w.value); if (!isFinite(v)) v = start !== null ? dsp(start) : 70;
          w.value = (Math.round((v + delta) * 10) / 10).toFixed(1); refresh();
        }
        function hold(btnEl, delta) {
          var t1, t2;
          function stop() { clearTimeout(t1); clearInterval(t2); }
          btnEl.addEventListener('pointerdown', function (e) {
            if (e.button) return; bump(delta);
            t1 = setTimeout(function () { var n = 0; t2 = setInterval(function () { n++; bump(delta * (n > 15 ? 5 : 1)); }, 90); }, 450);
          });
          ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { btnEl.addEventListener(ev, stop); });
          btnEl.addEventListener('click', function (e) { if (e.detail === 0) bump(delta); }); // keyboard
        }
        hold($('#lm', el), -0.1); hold($('#lp', el), 0.1);
        var typed = false; w.addEventListener('input', function () { typed = true; });
        function loadDay() { var ex2 = entryKg(d.value); if (ex2 !== null && !typed) w.value = fw(ex2, 1); refresh(); }
        function setDay(v) { d.value = v; loadDay(); }
        $('#d-today', el).addEventListener('click', function () { setDay(today); });
        $('#d-yest', el).addEventListener('click', function () { setDay(S.dayStr(S.dayNum(today) - 1)); });
        w.addEventListener('input', refresh);
        d.addEventListener('change', loadDay);
        w.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') go();
          else if (e.key === 'ArrowUp') { e.preventDefault(); bump(0.1); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); bump(-0.1); }
        });
        function go() {
          var msg = validateEntry(d.value, w.value);
          if (msg) { err.textContent = msg; err.classList.remove('hide'); return; }
          saveEntry(d.value, w.value); closeSheet();
        }
        btn.addEventListener('click', go);
        $('#ldel', el).addEventListener('click', function () { var dv = d.value; closeSheet(); deleteEntry(dv); });
        refresh(); markDates();
      });
  }
  function validateEntry(date, raw) {
    var v = parseNum(raw);
    if (!isFinite(v)) return 'Enter a number, like 72.4';
    var kg = fromDsp(v);
    if (kg < 25 || kg > 400) return 'That looks off. Check the number and the unit (' + unit() + ').';
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Pick a date';
    if (date < MINDATE) return 'Dates before 2000 are not supported. Check the year.';
    if (date > S.localToday()) return 'Pick today or an earlier date';
    return '';
  }
  function saveEntry(date, raw) {
    var kg = fromDsp(parseNum(raw)), prev = state.entries[date] ? Object.assign({}, state.entries[date]) : null;
    var before = lastA || analyze(), prevTrend = before.series && before.series.length ? before.currentKg : null;
    state.entries[date] = { kg: +kg.toFixed(4), t: Date.now() };
    persist(); var A = analyze(); render();
    var msg = 'Saved.';
    if (A.reached && !(before.reached) && !A.maintain && A.goalKg) msg = 'Saved. Your trend is at your goal.';
    else if (prevTrend !== null && A.hasModel && !A.maintain && Math.floor(dsp(A.currentKg)) < Math.floor(dsp(prevTrend)) && date >= S.dayStr(A.todayN - 1)) msg = 'Saved. Trend passed ' + Math.floor(dsp(prevTrend)) + ' ' + unit() + '.';
    toast(msg, 'Undo', function () {
      state.entries[date] = prev ? { kg: prev.kg, t: Date.now(), del: !!prev.del } : { kg: 0, t: Date.now(), del: true };
      persist(); analyze(); render();
    });
    if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e) { /* ignore */ } }
  }
  function deleteEntry(date) {
    var cur = state.entries[date]; if (!cur) return;
    var old = { kg: cur.kg, t: cur.t };
    state.entries[date] = { kg: 0, t: Date.now(), del: true };
    persist(); analyze(); render();
    toast('Deleted ' + fdate(date), 'Undo', function () { state.entries[date] = { kg: old.kg, t: Date.now() }; persist(); analyze(); render(); });
  }

  /* ---------------------------------------------------------------- import / export */
  var DOWNLOAD = function (name, mime, data) {
    var url = URL.createObjectURL(new Blob([data], { type: mime })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  };
  function parseCSV(text) {
    var first = (text.split('\n')[0] || ''), delim = [',', ';', '\t'].map(function (d) { return [d, first.split(d).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; rows.push(row); row = []; }
      else cur += c;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }
  function p2(n) { return String(n).padStart(2, '0'); }
  var SLASH = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/;
  function parseDateCell(v, order) {
    if (v === null || v === undefined || v === '') return null;
    var ds = null;
    if (typeof v === 'number') {
      // small epsilon: some tools write dates as 46266.99999 instead of 46267
      if (v > 20000 && v < 80000) ds = new Date(Date.UTC(1899, 11, 30) + Math.floor(v + 0.001) * DAY).toISOString().slice(0, 10);
    } else if (v instanceof Date) {
      ds = v.getFullYear() + '-' + p2(v.getMonth() + 1) + '-' + p2(v.getDate());
    } else {
      var s = String(v).trim(), m;
      if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) ds = m[1] + '-' + p2(m[2]) + '-' + p2(m[3]);
      else if ((m = s.match(SLASH))) {
        var a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000;
        var mo = order === 'dmy' ? b : a, da = order === 'dmy' ? a : b;
        if (mo < 1 || mo > 12) return null; // does not fit the chosen order: skipped, never silently swapped
        ds = y + '-' + p2(mo) + '-' + p2(da);
      } else { var t = Date.parse(s); if (!isNaN(t)) { var dd = new Date(t); ds = dd.getFullYear() + '-' + p2(dd.getMonth() + 1) + '-' + p2(dd.getDate()); } }
    }
    if (!ds) return null;
    var yr = +ds.slice(0, 4), chk = new Date(ds + 'T00:00:00Z');
    if (yr < 2000 || yr > 2100 || isNaN(chk.getTime()) || chk.toISOString().slice(0, 10) !== ds) return null;
    return ds;
  }
  function parseWeightCell(v) {
    if (typeof v === 'number') return v;
    if (v === null || v === undefined) return null;
    var m = String(v).match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null;
  }
  function extractRows(rows, forceOrder) {
    var hdr = -1, dc = 0, wc = 1, i, j;
    for (i = 0; i < Math.min(10, rows.length); i++) {
      var d = -1, w = -1;
      for (j = 0; j < rows[i].length; j++) {
        var s = String(rows[i][j] === null ? '' : rows[i][j]);
        if (/date|day/i.test(s) && d < 0) d = j;
        if (/weight|wt|kg|lb|lbs|pound/i.test(s) && w < 0) w = j;
      }
      if (d >= 0 && w >= 0) { hdr = i; dc = d; wc = w; break; }
    }
    // one date order for the whole file: decided by rows that can only be one way (like 13/04)
    var aBig = 0, bBig = 0, slash = 0;
    for (i = hdr + 1; i < rows.length; i++) {
      var cell = rows[i][dc]; if (typeof cell !== 'string') continue;
      var mm = cell.trim().match(SLASH); if (!mm) continue; slash++;
      if (+mm[1] > 12) aBig++; if (+mm[2] > 12) bBig++;
    }
    var certain = (aBig > 0) !== (bBig > 0), mixed = aBig > 0 && bBig > 0;
    var order = forceOrder || (aBig > 0 && !bBig ? 'dmy' : bBig > 0 && !aBig ? 'mdy' : ((navigator.language || 'en-US').toLowerCase() === 'en-us' ? 'mdy' : 'dmy'));
    var out = {}, skipped = 0, vals = [];
    for (i = hdr + 1; i < rows.length; i++) {
      var ds = parseDateCell(rows[i][dc], order), v = parseWeightCell(rows[i][wc]);
      if (!ds || v === null || !isFinite(v) || v <= 0) {
        // rows with a blank weight cell (like future rows holding only predictions) are not "skipped data"
        var wcell = rows[i][wc];
        if (wcell !== null && wcell !== undefined && String(wcell).trim() !== '') skipped++;
        continue;
      }
      out[ds] = v;
    }
    var keys = Object.keys(out).sort();
    keys.forEach(function (k) { vals.push(out[k]); });
    vals.sort(function (a, b) { return a - b; });
    var col = function (k) { return k < 26 ? String.fromCharCode(65 + k) : '#' + (k + 1); };
    return { map: out, keys: keys, skipped: skipped, median: vals.length ? vals[Math.floor(vals.length / 2)] : null,
      order: order, hasSlash: slash > 0, certain: certain, mixed: mixed,
      info: (hdr >= 0 ? 'Found headers. ' : 'No header row found, assuming ') + 'dates in column ' + col(dc) + ', weights in column ' + col(wc) + '.' };
  }
  function pickSheetRows(wb) {
    var best = null;
    for (var i = 0; i < wb.SheetNames.length; i++) {
      var rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[i]], { header: 1, raw: true, defval: null });
      if (!best || rows.length > best.length) best = rows;
      if (rows.length >= 3) return rows;
    }
    return best || [];
  }
  function handleImportFile(file) {
    var name = file.name.toLowerCase();
    var done = function (rows) {
      var p = extractRows(rows);
      if (!p.keys.length) { toast('No dates and weights found in that file'); return; }
      openImportSheet(file.name, rows);
    };
    if (/\.(csv|txt)$/.test(name)) { var fr = new FileReader(); fr.onload = function () { done(parseCSV(String(fr.result))); }; fr.readAsText(file); }
    else if (/\.json$/.test(name)) { restoreBackup(file); }
    else {
      if (!window.XLSX) { toast('Excel reader did not load. Try CSV.'); return; }
      var r = new FileReader();
      r.onload = function () {
        try { done(pickSheetRows(XLSX.read(new Uint8Array(r.result), { type: 'array' }))); }
        catch (e) { toast('Could not read that file'); }
      };
      r.readAsArrayBuffer(file);
    }
  }
  // Decide kg or lb from the typical value. Uses your height when known: a BMI of 14 to 60 is plausible.
  function guessUnit(median) {
    var h = state.settings.heightCm, cur = unit();
    if (h) {
      var m2 = Math.pow(h / 100, 2), bK = median / m2, bL = median / LB / m2, okK = bK >= 14 && bK <= 60, okL = bL >= 14 && bL <= 60;
      if (okK && !okL) return { unit: 'kg', note: '' };
      if (okL && !okK) return { unit: 'lb', note: 'Picked lb because ' + median.toFixed(0) + ' kg would be a BMI of ' + bK.toFixed(0) + ' at your height.' };
      return { unit: cur, note: 'Typical value ' + median.toFixed(0) + ' could be kg or lb. Check "Values are in" before importing.' };
    }
    if (median > 140) return { unit: 'lb', note: 'Values look like lb, so lb is selected.' };
    if (median >= 90) return { unit: cur, note: 'Typical value ' + median.toFixed(0) + ' could be kg or lb. Check "Values are in" before importing.' };
    return { unit: 'kg', note: '' };
  }
  function openImportSheet(fname, rows) {
    var p = extractRows(rows), g = guessUnit(p.median);
    openSheet(
      '<h2>Import readings</h2>' +
      '<div class="list" id="imp-info"></div>' +
      '<div class="list"><div class="li"><label for="iu">Values are in</label><select id="iu"><option value="kg"' + (g.unit === 'kg' ? ' selected' : '') + '>kg</option><option value="lb"' + (g.unit === 'lb' ? ' selected' : '') + '>lb</option></select></div>' +
      '<div class="li' + (p.hasSlash ? '' : ' hide') + '"><label for="io">Dates are written</label><select id="io"><option value="mdy"' + (p.order === 'mdy' ? ' selected' : '') + '>month/day (03/04 is Mar 4)</option><option value="dmy"' + (p.order === 'dmy' ? ' selected' : '') + '>day/month (03/04 is Apr 3)</option></select></div>' +
      '<div class="li"><label for="im">Existing readings</label><select id="im"><option value="merge">Keep, update same dates</option><option value="replace">Replace everything</option></select></div></div>' +
      '<div class="list" id="imp-prev"></div><div class="note" id="imp-sum"></div><div class="note" id="imp-warn"></div>' +
      '<button class="btn primary block" id="idoit">Import</button>',
      function (el) {
        function summary() {
          var iu = $('#iu', el).value, mode = $('#im', el).value, ex = 0, diff = 0;
          $('#imp-info', el).innerHTML =
            '<div class="li"><span>File</span><span class="r">' + esc(fname) + '</span></div>' +
            '<div class="li"><span>Readings</span><span class="r num">' + p.keys.length + '</span></div>' +
            (p.keys.length ? '<div class="li"><span>From</span><span class="r">' + fdate(p.keys[0], true) + ' to ' + fdate(p.keys[p.keys.length - 1], true) + '</span></div>' +
            '<div class="li"><span>Typical value</span><span class="r num">' + p.median.toFixed(1) + ' ' + iu + '</span></div>' : '');
          p.keys.forEach(function (d) {
            var cur = entryKg(d); if (cur === null) return; ex++;
            var kg = iu === 'lb' ? p.map[d] / LB : p.map[d]; if (Math.abs(kg - cur) > 0.05) diff++;
          });
          var keep = {}; p.keys.forEach(function (d) { keep[d] = 1; });
          var gone = mode === 'replace' ? live().filter(function (e) { return !keep[e.d]; }).length : 0;
          var rows2 = p.keys.length <= 6 ? p.keys : p.keys.slice(0, 4), more = p.keys.length - rows2.length;
          $('#imp-prev', el).innerHTML = rows2.map(function (d) { return '<div class="li"><span>' + fdate(d, true) + '</span><span class="r num">' + p.map[d].toFixed(1) + ' ' + iu + '</span></div>'; }).join('') +
            (more > 0 ? '<div class="li"><span class="r">and ' + more + ' more, last is ' + fdate(p.keys[p.keys.length - 1], true) + '</span></div>' : '');
          $('#imp-sum', el).innerHTML = '<b>' + plural(p.keys.length - ex, 'new day') + '</b>, ' + plural(ex, 'day') + ' already ' + (ex === 1 ? 'has' : 'have') + ' a reading (' + diff + ' with a different value, will be overwritten).' +
            (mode === 'replace' ? ' <b class="red">' + plural(gone, 'existing reading') + ' not in this file will be removed.</b>' : '') +
            (iu !== unit() ? ' Values are converted. Your display unit stays ' + unit() + '.' : '');
          var warn = [];
          if (g.note) warn.push(g.note);
          if (p.hasSlash) warn.push(p.mixed ? 'This file mixes day/month and month/day dates. Rows that do not fit the chosen order are skipped.' : p.certain ? 'Date order detected from rows like 13/04.' : 'The file does not say whether 03/04 is Mar 4 or Apr 3. Check the date order above.');
          if (p.skipped) warn.push(plural(p.skipped, 'row') + ' skipped (not readable).');
          warn.push(p.info);
          $('#imp-warn', el).innerHTML = warn.map(esc).join(' ');
          $('#idoit', el).disabled = !p.keys.length;
        }
        $('#iu', el).addEventListener('change', summary); $('#im', el).addEventListener('change', summary);
        $('#io', el).addEventListener('change', function () { p = extractRows(rows, $('#io', el).value); g = guessUnit(p.median || 70); summary(); });
        summary();
        $('#idoit', el).addEventListener('click', function () {
          var iu = $('#iu', el).value, mode = $('#im', el).value, now = Date.now(), n = 0, bad = 0;
          if (mode === 'replace') Object.keys(state.entries).forEach(function (k) { state.entries[k] = { kg: 0, t: now, del: true }; });
          p.keys.forEach(function (k) {
            var kg = iu === 'lb' ? p.map[k] / LB : p.map[k];
            if (kg < 25 || kg > 400) { bad++; return; }
            state.entries[k] = { kg: +kg.toFixed(4), t: now + 1 }; n++;
          });
          persist(); closeSheet(); analyze(); render();
          toast('Imported ' + plural(n, 'reading') + (bad ? ', ' + bad + ' out of range skipped' : ''));
        });
      });
  }
  function exportCSV() {
    var rows = ['date,weight_' + unit()];
    live().forEach(function (e) { rows.push(e.d + ',' + fw(e.kg, 2)); });
    DOWNLOAD('weight.csv', 'text/csv', rows.join('\n'));
  }
  function exportXLSX() {
    if (!window.XLSX) { toast('Excel writer did not load. Use CSV.'); return; }
    var aoa = [['Date', 'Weight (' + unit() + ')']].concat(live().map(function (e) { return [e.d, +fw(e.kg, 2)]; }));
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Weight');
    var cal = state.cal || {}, cd = Object.keys(cal).filter(function (k) { return !cal[k].del; }).sort();
    if (cd.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Date', 'Calories (kcal)', 'Budget (kcal)']].concat(cd.map(function (k) { return [k, cal[k].k, cal[k].b]; }))), 'Calories');
    XLSX.writeFile(wb, 'weight.xlsx');
  }
  function backup() { DOWNLOAD('roop-backup.json', 'application/json', prettyFile(toFile(state, { logs: liveLogs().sort(function (a, b) { return a.date < b.date ? -1 : 1; }) }))); }
  function restoreBackup(file) {
    var r = new FileReader();
    r.onload = function () {
      var j, ents, fj;
      try { j = JSON.parse(String(r.result)); fj = fromFile(j); if (!fj) throw new Error('bad'); ents = fj.entries; } catch (e) { toast('That is not a backup file'); return; }
      var keys = Object.keys(ents).filter(function (k) { return !ents[k].del; });
      var lmap = {}; (Array.isArray(j.logs) ? j.logs : []).forEach(function (e) { if (e && e.id) lmap[e.id] = e; });
      lmap = cleanLogs(lmap); var lkeys = Object.keys(lmap).filter(function (k) { return !lmap[k].deleted; });
      var cmap = fj.cal || {}, ckeys = Object.keys(cmap).filter(function (k) { return !cmap[k].del; });
      var bmap = fj.body, bkeys = Object.keys(bmap).filter(function (k) { return !bmap[k].del; });
      if (!keys.length && !lkeys.length && !bkeys.length && !ckeys.length) { toast('That backup has no readings in it'); return; }
      var parts = [plural(keys.length, 'reading')]; if (bkeys.length) parts.push(plural(bkeys.length, 'measurement')); if (ckeys.length) parts.push(plural(ckeys.length, 'calorie day')); if (lkeys.length) parts.push(plural(lkeys.length, 'log'));
      openSheet('<h2>Restore this backup?</h2><div class="sub">It has ' + parts.join(', ') + (j.settings ? ', and your settings' : '') + '. Where a date is in both, the backup wins, even over newer readings here. Nothing else is removed.</div>' +
        '<div class="row-btns"><button class="btn primary" id="rs-go">Restore</button><button class="btn" id="rs-no">Cancel</button></div>', function (el) {
        $('#rs-no', el).addEventListener('click', closeSheet);
        $('#rs-go', el).addEventListener('click', function () { slowGo(this, 'Restoring…', function () { closeSheet(); apply(); }); });
      });
      function apply() {
      // Restoring is an explicit choice, so the backup wins over anything newer here (including an erase).
      var now = Date.now(), added = 0, changed = 0;
      keys.forEach(function (k) {
        var cur = state.entries[k];
        if (!cur || cur.del) added++; else if (Math.abs(cur.kg - ents[k].kg) > 0.0005) changed++;
        state.entries[k] = { kg: ents[k].kg, t: now };
      });
      bkeys.forEach(function (k) { state.body[k] = { w: bmap[k].w, h: bmap[k].h, t: now }; });
      if (!state.cal) state.cal = {}; ckeys.forEach(function (k) { state.cal[k] = { k: cmap[k].k, b: cmap[k].b, t: now }; });
      if (j.settings) { state.settings = Object.assign({}, DEFAULTS, fj.settings); state.st = Math.max(Date.now(), state.st || 0); }
      lkeys.forEach(function (k) { logs.entries[k] = Object.assign({}, lmap[k], { updated: now }); });
      persist(); if (lkeys.length) persistLogs(); analyze(); render();
      toast('Restored ' + plural(keys.length, 'reading') + (added || changed ? ' (' + added + ' added, ' + changed + ' changed)' : '') + (lkeys.length ? ' and ' + plural(lkeys.length, 'log') : '') + (bkeys.length ? ', ' + plural(bkeys.length, 'measurement') : '') + (ckeys.length ? ', ' + plural(ckeys.length, 'calorie day') : ''));
      }
    };
    r.readAsText(file);
  }
  // Body measurements: waist and hip in cm, one record per date, same merge rules as weights.
  function cleanBody(b) {
    var o = {}; Object.keys(b || {}).forEach(function (k) {
      var v = b[k]; if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k < MINDATE || !v || typeof v !== 'object') return;
      var w = typeof v.w === 'number' && isFinite(v.w) && v.w > 0 ? v.w : null, h = typeof v.h === 'number' && isFinite(v.h) && v.h > 0 ? v.h : null;
      if (v.del) o[k] = { w: null, h: null, t: +v.t || 0, del: true };
      else if (w || h) o[k] = { w: w, h: h, t: +v.t || 0, del: false };
    });
    return o;
  }
  // Calories: one total per day, with the budget that applied that day (so later budget changes do not recolour history).
  var CAL_TOTAL = 1800;
  function cleanCal(c) {
    var o = {}; Object.keys(c || {}).forEach(function (k) {
      var v = c[k]; if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k < MINDATE || !v || typeof v !== 'object') return;
      if (v.del) o[k] = { k: 0, b: 0, t: +v.t || 0, del: true };
      else if (typeof v.k === 'number' && isFinite(v.k) && v.k >= 0) o[k] = { k: Math.round(v.k), b: +v.b > 0 ? Math.round(+v.b) : calBudget(), t: +v.t || 0 };
    });
    return o;
  }
  function calBudget() { var b = parseInt(state && state.settings && state.settings.calBudget, 10); return b > 0 ? b : 1200; }
  function calDay(d) { var r = (state.cal || {})[d]; return r && !r.del ? r : null; }
  // 0 = within budget, 1 = over budget but within 1800, 2 = over 1800
  function calLevel(r) { return r.k <= r.b ? 0 : r.k <= CAL_TOTAL ? 1 : 2; }
  function liveBody() {
    var b = state.body || {};
    return Object.keys(b).filter(function (k) { return !b[k].del; }).sort().map(function (k) { return { d: k, w: b[k].w, h: b[k].h }; });
  }
  function lenUnit() { return state.settings.hunit === 'ftin' ? 'in' : 'cm'; }
  function toLen(cm) { return lenUnit() === 'in' ? cm / 2.54 : cm; }
  function fromLen(v) { return lenUnit() === 'in' ? v * 2.54 : v; }
  function fl(cm) { return toLen(cm).toFixed(1); }
  // Ratios use the latest waist, and the latest record that has both waist and hip.
  function bodyStats() {
    var recs = liveBody(), hc = state.settings.heightCm, out = { recs: recs, waist: null, whtr: null, whr: null }, lw = null, lb = null;
    for (var i = recs.length - 1; i >= 0; i--) { if (!lw && recs[i].w) lw = recs[i]; if (!lb && recs[i].w && recs[i].h) lb = recs[i]; }
    if (lw) { out.waist = lw; if (hc) out.whtr = { value: lw.w / hc, d: lw.d, half: hc / 2 }; }
    if (lb) out.whr = { value: lb.w / lb.h, d: lb.d };
    return out;
  }
  function whtrBand(v) {
    return v < 0.4 ? { label: 'Below 0.4', cls: 'orange' } : v < 0.5 ? { label: 'Healthy range', cls: 'green' } : v < 0.6 ? { label: 'Increased risk', cls: 'orange' } : { label: 'High risk', cls: 'red' };
  }
  function whrCut() { var c = parseFloat(state.settings.whrCut); return isFinite(c) ? c : 0.85; }
  function whrBand(v) {
    var cut = whrCut();
    return v > cut ? { label: 'Above the ' + cut.toFixed(2) + ' cut-off', cls: 'orange' } : { label: 'Under the ' + cut.toFixed(2) + ' cut-off', cls: 'green' };
  }
  function pct01(v, lo, hi) { return clamp((v - lo) / (hi - lo) * 100, 0, 100).toFixed(1); }
  // A gauge mark slides from where it was to where it is now, but only when its value changed.
  var gaugeWas = {};
  function gmove(key, pct) {
    var was = gaugeWas[key]; gaugeWas[key] = pct;
    return was !== undefined && was !== pct ? ' move" style="--from:' + was + '%;left:' + pct + '%' : '" style="left:' + pct + '%';
  }
  // Arc gauge: the scale is split into its real bands, the band you are in is coloured, a dot marks the exact value.
  // o: { bounds:[...], cls:[...per band], names:[...per band], value, label, text, aria }
  function arcGauge(o) {
    var cx = 150, cy = 158, r = 104, sw = 22, gap = 15, lo = o.bounds[0], hi = o.bounds[o.bounds.length - 1];
    var ang = function (v) { return 180 - (clamp(v, lo, hi) - lo) / (hi - lo) * 180; }; // degrees, 180 = left end
    var pt = function (deg, rad) { var t = deg * Math.PI / 180; return [cx + rad * Math.cos(t), cy - rad * Math.sin(t)]; };
    var f = function (n) { return n.toFixed(1); };
    var v = clamp(o.value, lo, hi), act = 0;
    for (var i = 0; i < o.bounds.length - 1; i++) if (v >= o.bounds[i]) act = i;
    var s = '<svg class="arc" viewBox="0 0 300 196" role="img" aria-label="' + esc(o.aria) + '">';
    for (i = 0; i < o.bounds.length - 1; i++) {
      var a0 = ang(o.bounds[i]) - (i ? gap / 2 : 0), a1 = ang(o.bounds[i + 1]) + (i < o.bounds.length - 2 ? gap / 2 : 0);
      if (a0 - a1 < 2) { var m = (a0 + a1) / 2; a0 = m + 1; a1 = m - 1; }
      var p0 = pt(a0, r), p1 = pt(a1, r);
      s += '<path d="M' + f(p0[0]) + ' ' + f(p0[1]) + ' A' + r + ' ' + r + ' 0 0 1 ' + f(p1[0]) + ' ' + f(p1[1]) + '" fill="none" stroke-width="' + sw + '" stroke-linecap="round" style="stroke:' + (i === act ? 'var(--' + o.cls[i] + ')' : 'var(--card3)') + '"/>';
    }
    o.bounds.forEach(function (bv, j) {
      var ad = ang(bv), p = pt(ad, r + sw / 2 + 15), anchor = ad > 100 ? 'end' : ad < 80 ? 'start' : 'middle';
      if (j === 0) { p = [cx - r, cy + 30]; anchor = 'middle'; } else if (j === o.bounds.length - 1) { p = [cx + r, cy + 30]; anchor = 'middle'; }
      s += '<text x="' + f(p[0]) + '" y="' + f(p[1] + 4) + '" text-anchor="' + anchor + '" class="arc-t">' + o.fmt(bv) + '</text>';
    });
    var mp = pt(ang(v), r);
    s += '<circle cx="' + f(mp[0]) + '" cy="' + f(mp[1]) + '" r="9" style="fill:var(--card);stroke:var(--text)" stroke-width="4"/>';
    s += '<text x="150" y="118" text-anchor="middle" class="arc-l">' + o.label + '</text>';
    s += '<text x="150" y="164" text-anchor="middle" class="arc-v num" style="fill:var(--' + o.cls[act] + ')">' + o.text + '</text></svg>';
    return { svg: s, act: act };
  }
  // Body card on Today: pick waist-to-height, waist-to-hip or BMI; the picked one is drawn as an arc.
  function bodyPanel(A) {
    var B = bodyStats(), lu = lenUnit(), hc = state.settings.heightCm, sel = ui.bsel || 'whtr', cut = whrCut();
    var bmiSc = S.SCALES[state.settings.bmiScale] || S.SCALES.who;
    var bmiCls = bmiSc.cuts.length === 4 ? ['warn', 'good', 'warn', 'bad', 'bad'] : ['warn', 'good', 'warn', 'bad'];
    var M = {
      whtr: { name: 'Waist-to-height', short: 'Waist/height', has: !!B.whtr, val: B.whtr ? B.whtr.value : null, dec: 3, bounds: [0.3, 0.4, 0.5, 0.6, 0.7], cls: ['warn', 'good', 'warn', 'bad'],
        names: ['below 0.4', 'healthy range, 0.4 to 0.49', 'increased risk, 0.5 to 0.59', 'high risk, 0.6 and above'] },
      whr: { name: 'Waist-to-hip', short: 'Waist/hip', has: !!B.whr, val: B.whr ? B.whr.value : null, dec: 3, bounds: [0.6, cut, 1.0], cls: ['good', 'warn'],
        names: ['under the ' + cut.toFixed(2) + ' cut-off', 'above the ' + cut.toFixed(2) + ' cut-off'] },
      bmi: { name: 'BMI', short: 'BMI', has: !!A.bmi, val: A.bmi ? A.bmi.value : null, dec: 1, bounds: [16].concat(bmiSc.cuts, [40]), cls: bmiCls,
        names: bmiSc.labels.map(function (l) { return l.toLowerCase(); }) }
    };
    var h = '<section class="card body-card" aria-labelledby="body-h"><div class="cardhead"><div><div class="eyebrow" id="body-h">Body</div>' +
      '<div class="sub">' + (B.waist ? 'Waist measured ' + fdate(B.waist.d, true) : 'No waist measurement yet') + '</div></div>' +
      '<button class="btn small soft nowrap" data-action="body" aria-label="Log waist and hip">Log waist</button></div>';
    // the three measures as a switch, each showing its number
    h += '<div class="mchips" role="group" aria-label="Measure">' + ['whtr', 'whr', 'bmi'].map(function (k) {
      var m = M[k], act = 0;
      if (m.has) for (var i = 0; i < m.bounds.length - 1; i++) if (m.val >= m.bounds[i]) act = i;
      return '<button data-action="bsel" data-k="' + k + '" class="mchip' + (k === sel ? ' on' : '') + '" aria-pressed="' + (k === sel) + '" aria-label="' + m.name + (m.has ? ' ' + m.val.toFixed(m.dec) : '') + '"><span>' + m.short + '</span>' +
        '<b class="num">' + (m.has ? '<i style="background:var(--' + m.cls[act] + ')"></i>' + m.val.toFixed(m.dec) : '--') + '</b></button>';
    }).join('') + '</div>';
    var m = M[sel], more = '', line = '';
    if (sel === 'whtr') {
      more = '<p><b>How to read it.</b> Under 0.4 is low, 0.4 to 0.49 healthy, 0.5 to 0.59 increased risk, 0.6 and above high risk. The simple rule: keep your waist under half your height. These bands are for adults; they are less tested for a BMI of 35 or more.</p>' +
        '<p><b>How to measure.</b> Tape level with your navel, about halfway between the lowest rib and the top of the hip bone, after a normal breath out, snug but not pressing. Average two or three readings.</p>' +
        '<p><b>Tape error.</b> Half an inch (1.3 cm) moves this ratio by about ' + (hc ? (1.27 / hc).toFixed(4) : '0.0075') + ', so treat a small change as noise.</p>';
      if (B.whtr) {
        var over = B.waist.w - B.whtr.half, hist = B.recs.filter(function (r) { return r.w; }).slice(-5).reverse();
        line = 'Waist ' + fl(B.waist.w) + ' ' + lu + ' is ' + toLen(Math.abs(over)).toFixed(2) + ' ' + lu + (over > 0 ? ' over' : ' under') + ' half your height (' + toLen(B.whtr.half).toFixed(2) + ' ' + lu + ').';
        more += '<div class="bhist"><b>History</b>' + hist.map(function (r) { return '<button class="bh-row" data-action="body" data-date="' + r.d + '" aria-label="Edit measurements from ' + fdate(r.d, true) + '"><span>' + fdate(r.d, true) + '</span><span class="num">' + fl(r.w) + ' ' + lu + ', ' + (r.w / hc).toFixed(3) + '</span></button>'; }).join('') + '</div>';
      } else line = B.waist ? 'Add your height in Settings to see this.' : 'Log a waist measurement to see this.';
    } else if (sel === 'whr') {
      more = '<p><b>Which cut-off?</b> The WHO flags a ratio above 0.85 for women and above 0.90 for men.</p>' +
        '<div class="seg" role="group" aria-label="Waist-to-hip cut-off"><button data-action="whrcut" data-v="0.85" class="' + (cut === 0.85 ? 'on' : '') + '" aria-pressed="' + (cut === 0.85) + '">0.85 women</button><button data-action="whrcut" data-v="0.90" class="' + (cut === 0.9 ? 'on' : '') + '" aria-pressed="' + (cut === 0.9) + '">0.90 men</button></div>' +
        '<p><b>How to measure.</b> Same waist as waist-to-height. Hip around the widest part of the buttocks, tape parallel to the floor.</p>';
      if (B.whr) { var rec = B.recs.filter(function (r) { return r.d === B.whr.d; })[0]; line = 'Waist ' + fl(rec.w) + ' ' + lu + ' over hip ' + fl(rec.h) + ' ' + lu + (B.whr.d !== B.waist.d ? ', from ' + fdate(B.whr.d) : '') + '.'; }
      else line = 'Log a hip measurement with your waist to see this.';
    } else {
      more = '<p><b>Bands.</b> ' + (state.settings.bmiScale === 'asia' ? 'Asia-Pacific cut-offs (picked in Settings): under 18.5, 18.5 to 22.9, 23 to 24.9, 25 to 29.9, 30 and above.' : 'Under 18.5, 18.5 to 24.9, 25 to 29.9, 30 and above.') + '</p>' +
        '<p><b>Keep it in context.</b> BMI ignores muscle and where weight sits, so read it next to your two ratios, not instead of them. It uses your trend weight, not a single reading.</p>';
      line = A.bmi ? 'From your trend weight of ' + fw(A.currentKg) + ' ' + unit() + '.' : 'Add your height in Settings to see this.';
    }
    if (m.has) {
      var ai = 0; for (var bi = 0; bi < m.bounds.length - 1; bi++) if (m.val >= m.bounds[bi]) ai = bi;
      var band = m.names[ai];
      var g = arcGauge({ bounds: m.bounds, cls: m.cls, value: m.val, label: m.name, text: m.val.toFixed(m.dec), fmt: function (x) { return sel === 'bmi' ? String(+x.toFixed(1)) : x.toFixed(2).replace(/0$/, ''); },
        aria: m.name + ' ' + m.val.toFixed(m.dec) + ', ' + band });
      h += '<div class="arcwrap">' + g.svg + '</div><p class="arc-band"><b style="color:var(--' + m.cls[g.act] + ')">' + band.charAt(0).toUpperCase() + band.slice(1) + '.</b> ' + line + '</p>';
    } else {
      h += '<p class="arc-band">' + line + '</p>' + (sel === 'whr' ? '<button class="btn small" data-action="body">Add hip</button>' : sel === 'whtr' && !B.waist ? '<button class="btn small" data-action="body">Add waist</button>' : '<button class="btn small" data-tab="settings">Add height</button>');
    }
    h += '<button class="linkbtn about" data-action="babout" aria-expanded="' + !!ui.babout + '" aria-controls="bx-about">' + (ui.babout ? 'Hide details' : 'How to read and measure this') + '</button>' +
      (ui.babout ? '<div class="bmore" id="bx-about">' + more + '</div>' : '');
    return h + '</section>';
  }
  function bodyCard() {
    var B = bodyStats(), lu = lenUnit(), recs = B.recs.slice().reverse(), shown = ui.showAllBody ? recs : recs.slice(0, 3);
    var h = '<div class="card"><h3>Waist and hip</h3><div class="sub">Waist-to-height (waist divided by height) and waist-to-hip (waist divided by hip) say more about where weight sits than BMI does. Both are screening numbers, not a diagnosis.</div>';
    if (B.whtr || B.whr) h += '<div class="chips" style="margin-top:10px">' + (B.whtr ? '<span class="chip num">Waist-to-height ' + B.whtr.value.toFixed(3) + '</span>' : '') + (B.whr ? '<span class="chip num">Waist-to-hip ' + B.whr.value.toFixed(3) + '</span>' : '') + '</div>';
    if (B.recs.length > 1 && B.recs[0].w && B.waist) {
      var f = B.recs.filter(function (r) { return r.w; })[0], dw = B.waist.w - f.w;
      if (f.d !== B.waist.d) h += '<div class="sub" style="margin-top:8px">Waist ' + sgn(toLen(dw)) + ' ' + lu + ' since ' + fdate(f.d, true) + '.</div>';
    }
    h += '<div class="row-btns"><button class="btn primary" data-action="body">Log measurements</button></div>';
    if (recs.length) {
      h += '<div class="list" style="margin-top:12px">' + shown.map(function (r) {
        var bits = []; if (r.w) bits.push('Waist ' + fl(r.w)); if (r.h) bits.push('Hip ' + fl(r.h));
        var rt = r.w && state.settings.heightCm ? ' · ' + (r.w / state.settings.heightCm).toFixed(3) : '';
        return '<button class="li" data-action="body" data-date="' + r.d + '" aria-label="Edit measurements from ' + fdate(r.d, true) + '"><span>' + fdate(r.d, true) + '</span><span class="r num">' + bits.join(', ') + ' ' + lu + rt + ' &rsaquo;</span></button>';
      }).join('') + '</div>';
      if (recs.length > 3) h += '<div class="row-btns"><button class="btn small" data-action="showallbody" aria-expanded="' + !!ui.showAllBody + '">' + (ui.showAllBody ? 'Show fewer' : 'Show all ' + recs.length) + '</button></div>';
    }
    return h + '</div>';
  }
  function openBody(date) {
    var today = S.localToday(), lu = lenUnit(); date = date || today;
    function rec(d) { var r = (state.body || {})[d]; return r && !r.del ? r : null; }
    var ex = rec(date), latest = bodyStats().recs.slice(-1)[0];
    openSheet(
      sheetTabs('body') + '<h2 id="bt">' + (ex ? 'Update measurements' : 'Log measurements') + '</h2>' +
      '<div class="list"><div class="li"><label for="bw">Waist, navel level (' + lu + ')</label><input id="bw" class="num w1" type="text" inputmode="decimal" autocomplete="off" placeholder="' + (latest && latest.w ? fl(latest.w) : 'e.g. ' + (lu === 'cm' ? '82.5' : '32.5')) + '" value="' + (ex && ex.w ? fl(ex.w) : '') + '"></div>' +
      '<div class="li"><label for="bh">Hip, widest part (' + lu + ')</label><input id="bh" class="num w1" type="text" inputmode="decimal" autocomplete="off" placeholder="optional" value="' + (ex && ex.h ? fl(ex.h) : '') + '"></div></div>' +
      '<div class="chips-row"><button class="chip" id="bd-today">Today</button><button class="chip" id="bd-yest">Yesterday</button>' +
      '<input id="bd" class="datein" type="date" value="' + date + '" min="' + MINDATE + '" max="' + today + '" aria-label="Date"></div>' +
      '<div class="ferr hide" id="berr"></div>' +
      '<button class="btn primary block" id="bsave">Save</button>' +
      '<button class="btn danger block hide" id="bdel" style="margin-top:10px">Delete this record</button>',
      function (el) {
        var w = $('#bw', el), h = $('#bh', el), d = $('#bd', el), err = $('#berr', el), typed = false;
        w.focus();
        function refresh() {
          var e2 = rec(d.value); $('#bdel', el).classList.toggle('hide', !e2);
          $('#bsave', el).textContent = e2 ? 'Update' : 'Save'; $('h2', el).textContent = e2 ? 'Update measurements' : 'Log measurements';
          $('#bd-today', el).classList.toggle('on', d.value === today); $('#bd-yest', el).classList.toggle('on', d.value === S.dayStr(S.dayNum(today) - 1));
        }
        function loadDay() { var e2 = rec(d.value); if (!typed) { w.value = e2 && e2.w ? fl(e2.w) : ''; h.value = e2 && e2.h ? fl(e2.h) : ''; } refresh(); }
        function setDay(v) { d.value = v; loadDay(); }
        [w, h].forEach(function (x) { x.addEventListener('input', function () { typed = true; }); x.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); }); });
        $('#bd-today', el).addEventListener('click', function () { setDay(today); });
        $('#bd-yest', el).addEventListener('click', function () { setDay(S.dayStr(S.dayNum(today) - 1)); });
        d.addEventListener('change', loadDay);
        function go() {
          var wv = w.value.trim(), hv = h.value.trim(), wc = null, hc = null, msg = '';
          if (wv) { var x = parseNum(wv); wc = isFinite(x) ? fromLen(x) : NaN; if (!isFinite(wc) || wc < 40 || wc > 250) msg = 'Waist looks off. Check the number and the unit (' + lu + ').'; }
          if (!msg && hv) { var y = parseNum(hv); hc = isFinite(y) ? fromLen(y) : NaN; if (!isFinite(hc) || hc < 50 || hc > 250) msg = 'Hip looks off. Check the number and the unit (' + lu + ').'; }
          if (!msg && !wv && !hv) msg = 'Enter a waist or a hip measurement.';
          if (!msg && wc && hc && hc < wc * 0.6) msg = 'Hip is much smaller than waist. Check both numbers.';
          if (!msg && (!d.value || !/^\d{4}-\d{2}-\d{2}$/.test(d.value))) msg = 'Pick a date';
          if (!msg && d.value < MINDATE) msg = 'Dates before 2000 are not supported. Check the year.';
          if (!msg && d.value > today) msg = 'Pick today or an earlier date';
          if (msg) { err.textContent = msg; err.classList.remove('hide'); return; }
          var dv = d.value, prev = state.body[dv] ? Object.assign({}, state.body[dv]) : null;
          state.body[dv] = { w: wc ? +wc.toFixed(2) : null, h: hc ? +hc.toFixed(2) : null, t: Date.now() };
          persist(); closeSheet(); render();
          toast('Saved.', 'Undo', function () { state.body[dv] = prev ? { w: prev.w, h: prev.h, t: Date.now(), del: !!prev.del } : { w: null, h: null, t: Date.now(), del: true }; persist(); render(); });
        }
        $('#bsave', el).addEventListener('click', go);
        $('#bdel', el).addEventListener('click', function () {
          var dv = d.value, old = state.body[dv]; if (!old) return;
          state.body[dv] = { w: null, h: null, t: Date.now(), del: true }; persist(); closeSheet(); render();
          toast('Deleted ' + fdate(dv), 'Undo', function () { state.body[dv] = { w: old.w, h: old.h, t: Date.now() }; persist(); render(); });
        });
        refresh(); markDates();
      });
  }
  // Calories sheet: one total for the day. Saving on a logged day replaces it.
  function openCal(date) {
    var today = S.localToday(); date = date || today;
    openSheet(
      sheetTabs('cal') + '<h2 id="ct">How much did you eat today?</h2><div class="sub">One total for the day is enough.</div>' +
      '<div class="bigrow"><input id="ck" class="bigin num" type="text" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Calories for the day" value=""><span class="unit">kcal</span></div>' +
      '<div class="chips-row"><button class="chip" id="cd-today">Today</button><button class="chip" id="cd-yest">Yesterday</button>' +
      '<input id="cd" class="datein" type="date" value="' + date + '" min="' + MINDATE + '" max="' + today + '" aria-label="Date"></div>' +
      '<div class="ferr hide" id="cerr"></div>' +
      '<button class="btn primary block" id="csave">Save</button>' +
      '<button class="btn danger block hide" id="cdel" style="margin-top:10px">Delete this day</button>',
      function (el) {
        var k = $('#ck', el), d = $('#cd', el), err = $('#cerr', el), typed = false;
        k.focus();
        function refresh() {
          var r = calDay(d.value), yest = S.dayStr(S.dayNum(today) - 1);
          $('#cdel', el).classList.toggle('hide', !r); $('#csave', el).textContent = r ? 'Update' : 'Save';
          $('h2', el).textContent = d.value === today ? 'How much did you eat today?' : d.value === yest ? 'How much did you eat yesterday?' : 'How much did you eat on ' + fdate(d.value) + '?';
          $('#cd-today', el).classList.toggle('on', d.value === today); $('#cd-yest', el).classList.toggle('on', d.value === yest);
        }
        function loadDay() { var r = calDay(d.value); if (!typed) k.value = r ? String(r.k) : ''; refresh(); }
        function setDay(v) { d.value = v; loadDay(); }
        k.addEventListener('input', function () { typed = true; });
        k.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
        $('#cd-today', el).addEventListener('click', function () { setDay(today); });
        $('#cd-yest', el).addEventListener('click', function () { setDay(S.dayStr(S.dayNum(today) - 1)); });
        d.addEventListener('change', loadDay);
        function go() {
          var raw = k.value.replace(/[,\s]/g, ''), v = /^\d+$/.test(raw) ? +raw : NaN, msg = '';
          if (!raw) msg = 'Enter your total for the day.';
          else if (!isFinite(v) || v > 10000) msg = 'Enter a whole number between 0 and 10,000.';
          else if (!d.value || !/^\d{4}-\d{2}-\d{2}$/.test(d.value) || d.value < MINDATE) msg = 'Pick a date';
          else if (d.value > today) msg = 'Pick today or an earlier date';
          if (msg) { err.textContent = msg; err.classList.remove('hide'); return; }
          var dv = d.value, prev = state.cal[dv] ? Object.assign({}, state.cal[dv]) : null, old = calDay(dv);
          // keep the budget a day was first logged with, so editing it later does not change its colour
          state.cal[dv] = { k: v, b: old ? old.b : calBudget(), t: Date.now() };
          ui.calFresh = dv === today; persist(); closeSheet(); render();
          toast('Saved.', 'Undo', function () { state.cal[dv] = prev ? Object.assign({}, prev, { t: Date.now() }) : { k: 0, b: 0, t: Date.now(), del: true }; persist(); render(); });
        }
        $('#csave', el).addEventListener('click', go);
        $('#cdel', el).addEventListener('click', function () {
          var dv = d.value, old = calDay(dv); if (!old) return;
          state.cal[dv] = { k: 0, b: 0, t: Date.now(), del: true }; persist(); closeSheet(); render();
          toast('Deleted ' + fdate(dv), 'Undo', function () { state.cal[dv] = { k: old.k, b: old.b, t: Date.now() }; persist(); render(); });
        });
        loadDay(); markDates();
      });
  }
  // Today: an arc from 0 to 1800 that fills to what you ate, with one tick at your budget.
  function calCard() {
    var r = calDay(S.localToday()), cx = 150, cy = 150, R0 = 108, sw = 22, b = r ? r.b : calBudget();
    var ang = function (v) { return 180 - Math.min(Math.max(v, 0), CAL_TOTAL) / CAL_TOTAL * 180; };
    var pt = function (deg, rr) { var t = deg * Math.PI / 180; return [cx + rr * Math.cos(t), cy - rr * Math.sin(t)]; };
    var f = function (n) { return n.toFixed(1); };
    var arcD = function (a, z) { var p0 = pt(ang(a), R0), p1 = pt(ang(z), R0); return 'M' + f(p0[0]) + ' ' + f(p0[1]) + ' A' + R0 + ' ' + R0 + ' 0 0 1 ' + f(p1[0]) + ' ' + f(p1[1]); };
    var lv = r ? calLevel(r) : -1, col = ['var(--good)', 'var(--warn)', 'var(--bad)'][lv] || 'var(--text3)';
    var i0 = pt(ang(b), R0 - sw / 2 - 6), o0 = pt(ang(b), R0 + sw / 2 + 6), lp = pt(ang(b), R0 + sw / 2 + 20), ad = ang(b);
    var label = r ? ['', ' over budget', ' over ' + fmtInt(CAL_TOTAL)][lv] : '';
    var svg = '<svg class="arc" viewBox="0 0 300 182" role="img" aria-label="' + (r ? 'Calories today ' + fmtInt(r.k) + ' of ' + fmtInt(CAL_TOTAL) + ', budget ' + fmtInt(b) : 'No calories logged today') + '">' +
      '<path d="' + arcD(0, CAL_TOTAL) + '" fill="none" stroke-width="' + sw + '" stroke-linecap="round" style="stroke:var(--card2)"/>' +
      (r && r.k > 0 ? '<path class="' + (ui.calFresh ? 'cal-fill' : '') + '" d="' + arcD(0, Math.min(r.k, CAL_TOTAL)) + '" fill="none" stroke-width="' + sw + '" stroke-linecap="round" style="stroke:' + col + '"/>' : '') +
      '<line x1="' + f(i0[0]) + '" y1="' + f(i0[1]) + '" x2="' + f(o0[0]) + '" y2="' + f(o0[1]) + '" stroke-width="3.5" stroke-linecap="round" style="stroke:var(--text)"/>' +
      '<text x="' + f(lp[0]) + '" y="' + f(lp[1] + 4) + '" text-anchor="' + (ad > 100 ? 'end' : ad < 80 ? 'start' : 'middle') + '" class="arc-t">' + fmtInt(b) + '</text>' +
      '<text x="150" y="132" text-anchor="middle" class="arc-v num" style="fill:' + col + '">' + (r ? fmtInt(r.k) : '--') + '</text>' +
      '<text x="150" y="158" text-anchor="middle" class="arc-l" style="font-weight:500">/ ' + fmtInt(CAL_TOTAL) + '</text></svg>';
    var h = '<section class="card cal-card" aria-labelledby="cal-h"><div class="cardhead"><div class="eyebrow" id="cal-h">Calories</div>' +
      (r ? '<button class="btn small soft" data-action="cal" aria-label="Edit today\'s calories">Edit</button>' : '') + '</div>' +
      '<div class="arcwrap">' + svg + '</div><div class="cal-foot">';
    if (!r) h += '<button class="btn soft" data-action="cal">Add today\'s calories</button>';
    else h += '<span class="pill ' + ['good', 'warn', 'bad'][lv] + '">' + (lv === 0 ? fmtInt(b - r.k) + ' left in your budget' : lv === 1 ? fmtInt(r.k - b) + label : fmtInt(r.k - CAL_TOTAL) + label) + '</span>';
    ui.calFresh = false;
    return h + '</div></section>';
  }
  function fmtInt(n) { return Math.round(n).toLocaleString('en-US'); }
  function calMonth() { var m = ui.cmonth || S.localToday().slice(0, 7); return new Date(m + '-01T00:00:00Z'); }
  // Progress: last 7 days as bars, then a month calendar.
  function calProgress() {
    var tn = S.dayNum(S.localToday()), days = [], inB = 0, logged = 0, mx = 2200, H = 120, bars = '', any = Object.keys(state.cal || {}).some(function (k) { return !state.cal[k].del; });
    if (!any) return '<div class="card cal-empty"><h3>Calories</h3><div class="sub">Log one total a day from the + button. Your week and month show up here.</div><div class="row-btns"><button class="btn primary" data-action="cal">Log calories</button></div></div>';
    for (var k = 6; k >= 0; k--) { var d = S.dayStr(tn - k), r = calDay(d); days.push({ d: d, r: r }); if (r) { logged++; if (r.k <= r.b) inB++; } }
    var bNow = calBudget(), yb = H - bNow / mx * H, yt = H - CAL_TOTAL / mx * H;
    days.forEach(function (x, i) {
      var X = 6 + i * 41, lab = new Date(x.d + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).slice(0, 2);
      if (!x.r) bars += '<rect x="' + X + '" y="' + (H - 6) + '" width="28" height="6" rx="3" style="fill:var(--card3)"/>';
      else { var bh = Math.max(6, Math.min(x.r.k, mx) / mx * H); bars += '<rect x="' + X + '" y="' + (H - bh).toFixed(1) + '" width="28" height="' + bh.toFixed(1) + '" rx="10" style="fill:' + ['var(--good)', 'var(--warn)', 'var(--bad)'][calLevel(x.r)] + '"><title>' + fdate(x.d) + ': ' + fmtInt(x.r.k) + ' kcal</title></rect>'; }
      bars += '<text x="' + (X + 14) + '" y="' + (H + 18) + '" text-anchor="middle" class="arc-t" style="font-size:12px">' + lab + '</text>';
    });
    var h = '<div class="calrow"><div class="card"><h3>Calories, last 7 days</h3><div class="stat num">' + inB + '<small>of ' + logged + ' days in budget</small></div>' +
      '<svg class="calweek" viewBox="0 0 350 145" role="img" aria-label="Calories for the last 7 days: ' + inB + ' of ' + logged + ' logged days in budget">' +
      '<line x1="4" x2="292" y1="' + yt.toFixed(1) + '" y2="' + yt.toFixed(1) + '" stroke-width="1" stroke-dasharray="2 4" style="stroke:var(--text2)"/><text x="346" y="' + (yt + 4).toFixed(1) + '" text-anchor="end" class="arc-t" style="font-size:11.5px">' + fmtInt(CAL_TOTAL) + '</text>' +
      '<line x1="4" x2="292" y1="' + yb.toFixed(1) + '" y2="' + yb.toFixed(1) + '" stroke-width="1.5" stroke-dasharray="6 4" style="stroke:var(--text)"/><text x="346" y="' + (yb + 4).toFixed(1) + '" text-anchor="end" class="arc-t" style="font-size:11.5px;fill:var(--text);font-weight:700">' + fmtInt(bNow) + '</text>' + bars + '</svg></div>';
    // month
    var m0 = calMonth(), y = m0.getUTCFullYear(), mo = m0.getUTCMonth(), nd = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), first = (m0.getUTCDay() + 6) % 7;
    var today = S.localToday(), cells = '', lg = 0, past = 0;
    for (var e = 0; e < first; e++) cells += '<span></span>';
    for (var dd = 1; dd <= nd; dd++) {
      var ds = y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0'), rr = calDay(ds), fut = ds > today;
      if (!fut) past++; if (rr) lg++;
      var cls = fut ? 'fut' : rr ? ['in', 'over', 'way'][calLevel(rr)] : 'none';
      cells += fut ? '<span class="cday fut">' + dd + '</span>' : '<button class="cday ' + cls + (ui.cday === ds ? ' sel' : '') + '" data-action="cal-day" data-d="' + ds + '" aria-pressed="' + (ui.cday === ds) + '" aria-label="' + fdate(ds, true) + (rr ? ', ' + fmtInt(rr.k) + ' kcal' : ', not logged') + '">' + dd + '</button>';
    }
    var curM = today.slice(0, 7), mKey = m0.toISOString().slice(0, 7), mName = m0.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    h += '<div class="card"><div class="cardhead"><h3 style="margin:0">' + mName + '</h3><div class="calnav"><button class="iconbtn" data-action="cal-prev" aria-label="Previous month">&lsaquo;</button><button class="iconbtn" data-action="cal-next" aria-label="Next month"' + (mKey >= curM ? ' disabled' : '') + '>&rsaquo;</button></div></div>' +
      '<div class="stat num" style="margin:8px 0 12px">' + lg + '<small>of ' + past + ' days logged</small></div>' +
      '<div class="calgrid calhead" aria-hidden="true"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>' +
      '<div class="calgrid" role="group" aria-label="' + mName + '">' + cells + '</div>';
    if (ui.cday && ui.cday.slice(0, 7) === mKey) {
      var sr = calDay(ui.cday);
      h += '<div class="cdetail" aria-live="polite"><span><b>' + fdate(ui.cday, true) + '</b>' + (sr ? ' · ' + fmtInt(sr.k) + ' kcal' : ' · not logged') + '</span><button class="linkbtn" data-action="cal" data-date="' + ui.cday + '">' + (sr ? 'Edit' : 'Add') + '</button></div>';
    }
    return h + '</div></div>';
  }
  /* ---------------------------------------------------------------- data.json format
     Format 2 is meant to be read by a person: dated lists, plain names, ISO times, one record per line.
     Weights are in kg and lengths in cm (inches are added for reading only). Format 1 files still load. */
  var SETTING_ORDER = ['unit', 'hunit', 'heightCm', 'goalKg', 'goalDate', 'mode', 'bandKg', 'bmiScale', 'whrCut', 'calBudget'];
  function iso(t) { t = +t || 0; return new Date(t).toISOString(); }
  function unIso(x) { if (typeof x === 'number') return x; var n = Date.parse(x); return isFinite(n) ? n : 0; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function toFile(st, extra) {
    var settings = {}; SETTING_ORDER.forEach(function (k) { if (st.settings && st.settings[k] !== undefined) settings[k] = st.settings[k]; });
    Object.keys(st.settings || {}).forEach(function (k) { if (settings[k] === undefined) settings[k] = st.settings[k]; });
    settings.changed = iso(st.st);
    var weights = [], measurements = [], removed = [];
    Object.keys(st.entries || {}).sort().forEach(function (d) {
      var e = st.entries[d];
      if (e.del) removed.push({ type: 'weight', date: d, changed: iso(e.t) });
      else weights.push({ date: d, kg: +(+e.kg).toFixed(4), changed: iso(e.t) });
    });
    Object.keys(st.body || {}).sort().forEach(function (d) {
      var b = st.body[d];
      if (b.del) { removed.push({ type: 'measurement', date: d, changed: iso(b.t) }); return; }
      var m = { date: d };
      if (b.w) { m.waistCm = +b.w.toFixed(4); m.waistIn = r2(b.w / 2.54); }
      if (b.h) { m.hipCm = +b.h.toFixed(4); m.hipIn = r2(b.h / 2.54); }
      m.changed = iso(b.t); measurements.push(m);
    });
    var calories = [];
    Object.keys(st.cal || {}).sort().forEach(function (d) {
      var c = st.cal[d];
      if (c.del) removed.push({ type: 'calories', date: d, changed: iso(c.t) });
      else calories.push({ date: d, kcal: c.k, budget: c.b, changed: iso(c.t) });
    });
    var o = { app: 'Roop', format: 2, note: 'Weights in kg, lengths in cm (the inch values are for reading only). "changed" is when a record was last edited; the newest edit wins when devices sync. "removed" lists deleted records so other devices delete them too.',
      settings: settings, weights: weights, measurements: measurements, calories: calories, removed: removed };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  // Reads format 2 or format 1 into the app's internal shape. Returns null if it is not Roop data.
  function fromFile(j) {
    if (!j || typeof j !== 'object') return null;
    if (j.format === 2 || Array.isArray(j.weights)) {
      var entries = {}, body = {}, cal = {};
      (j.calories || []).forEach(function (c) { if (c && c.date) cal[c.date] = { k: +c.kcal, b: +c.budget, t: unIso(c.changed) }; });
      (j.weights || []).forEach(function (w) { if (w && w.date) entries[w.date] = { kg: +w.kg, t: unIso(w.changed) }; });
      (j.measurements || []).forEach(function (m) { if (m && m.date) body[m.date] = { w: m.waistCm != null ? +m.waistCm : null, h: m.hipCm != null ? +m.hipCm : null, t: unIso(m.changed) }; });
      (j.removed || []).forEach(function (x) {
        if (!x || !x.date) return; var t = unIso(x.changed);
        if (x.type === 'weight' && (!entries[x.date] || entries[x.date].t < t)) entries[x.date] = { kg: 0, t: t, del: true };
        if (x.type === 'measurement' && (!body[x.date] || body[x.date].t < t)) body[x.date] = { w: null, h: null, t: t, del: true };
        if (x.type === 'calories' && (!cal[x.date] || cal[x.date].t < t)) cal[x.date] = { k: 0, b: 0, t: t, del: true };
      });
      var set = Object.assign({}, j.settings || {}), stt = unIso(set.changed); delete set.changed;
      return { entries: clean(entries), body: cleanBody(body), cal: cleanCal(cal), settings: set, st: stt };
    }
    if (typeof j.entries === 'object') return { entries: clean(j.entries), body: cleanBody(j.body), cal: cleanCal(j.cal), settings: j.settings || {}, st: j.st || 0 };
    return null;
  }
  // Pretty print: two-space indent, but each record in a list stays on one line.
  function prettyFile(o) {
    return JSON.stringify(o, null, 2).replace(/\{\n\s+("date"[\s\S]*?)\n\s+\}/g, function (m, inner) { return '{ ' + inner.split(/,\n\s+/).join(', ') + ' }'; })
      .replace(/\{\n\s+("type"[\s\S]*?)\n\s+\}/g, function (m, inner) { return '{ ' + inner.split(/,\n\s+/).join(', ') + ' }'; }) + '\n';
  }
  function clean(entries) {
    var o = {}; Object.keys(entries || {}).forEach(function (k) {
      var v = entries[k];
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= MINDATE && v && typeof v.kg === 'number' && isFinite(v.kg)) o[k] = { kg: v.del ? 0 : v.kg, t: +v.t || 0, del: !!v.del };
    });
    return o;
  }
  function merge(a, b) {
    var out = { entries: Object.assign({}, a.entries), body: Object.assign({}, a.body), cal: Object.assign({}, a.cal), settings: Object.assign({}, a.settings), st: a.st || 0 };
    Object.keys(b.body || {}).forEach(function (k) {
      var l = out.body[k], r = b.body[k];
      if (!l || (r.t || 0) > (l.t || 0)) out.body[k] = r.del ? { w: null, h: null, t: r.t, del: true } : { w: r.w, h: r.h, t: r.t };
    });
    Object.keys(b.cal || {}).forEach(function (k) {
      var l = out.cal[k], r = b.cal[k];
      if (!l || (r.t || 0) > (l.t || 0)) out.cal[k] = r.del ? { k: 0, b: 0, t: r.t, del: true } : { k: r.k, b: r.b, t: r.t };
    });
    Object.keys(b.entries || {}).forEach(function (k) {
      var l = out.entries[k], r = b.entries[k];
      if (!l || (r.t || 0) > (l.t || 0)) out.entries[k] = r.del ? { kg: 0, t: r.t, del: true } : { kg: r.kg, t: r.t };
    });
    if ((b.st || 0) > out.st) { out.settings = Object.assign({}, DEFAULTS, b.settings); out.st = b.st; }
    return out;
  }

  /* ---------------------------------------------------------------- GitHub sync (private repo) */
  var syncing = false, again = false, syncTimer;
  function scheduleSync() { if (DEMO || !sync.on) return; clearTimeout(syncTimer); syncTimer = setTimeout(function () { doSync(); }, 2000); }
  function setStatus(msg, cls) {
    ui.msg = msg; ui.cls = cls || '';
    var el = $('#sync-status'); if (el) { el.textContent = msg; el.className = 'status ' + (cls || ''); }
    updateChip();
  }
  function updateChip() {
    $$('.sync-chip').forEach(function (c) {
      var busy = syncing, bad = ui.cls === 'bad';
      c.className = 'sync-chip' + (busy ? ' busy' : bad ? ' bad' : sync.on ? ' ok' : '');
      c.lastChild.textContent = busy ? 'Syncing' : bad ? 'Sync problem' : sync.on ? 'Synced' : 'This device only';
    });
  }
  function chipHtml() { return '<button class="sync-chip" data-tab="settings" aria-label="Sync status"><i></i><span>This device only</span></button>'; }
  function canon(s) {
    var sk = Object.keys(s.settings || {}).sort().map(function (k) { return [k, s.settings[k]]; });
    return JSON.stringify({ e: Object.keys(s.entries).sort().map(function (k) { var v = s.entries[k]; return [k, v.kg, v.t, !!v.del]; }), b: Object.keys(s.body || {}).sort().map(function (k) { var v = s.body[k]; return [k, v.w, v.h, v.t, !!v.del]; }), c: Object.keys(s.cal || {}).sort().map(function (k) { var v = s.cal[k]; return [k, v.k, v.b, v.t, !!v.del]; }), st: s.st || 0, s: sk });
  }
  function b64enc(str) { return btoa(unescape(encodeURIComponent(str))); }
  function b64dec(b) { return decodeURIComponent(escape(atob(b.replace(/\s/g, '')))); }
  function ghUrl() { return 'https://api.github.com/repos/' + encodeURIComponent(sync.owner) + '/' + encodeURIComponent(sync.repo) + '/contents/' + sync.path.split('/').map(encodeURIComponent).join('/'); }
  function ghHeaders() { return { 'Authorization': 'Bearer ' + sync.token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }; }
  function mkErr(msg, fatal) { var e = new Error(msg); e.fatal = !!fatal; return e; }
  function ghErr(r) {
    if (r.status === 401) return mkErr('GitHub does not accept that token. Check it was copied in full and has not expired.', true);
    if (r.status === 403 || r.status === 429) {
      if (r.headers.get('x-ratelimit-remaining') === '0' || r.status === 429) {
        var reset = +r.headers.get('x-ratelimit-reset'), mins = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000)) : null;
        return mkErr('GitHub is rate limiting this token' + (mins ? '. Try again in about ' + plural(mins, 'minute') : '') + '. Your data is safe on this device.', false);
      }
      return mkErr('GitHub refused the write. The token needs Contents: read and write on that repo.', true);
    }
    if (r.status === 404) return mkErr('GitHub cannot find that repo or file. Check the username and repo name, and that the token covers this repo.', true);
    return mkErr('GitHub error ' + r.status + '. Will retry.', false);
  }
  function ghGet() {
    return fetch(ghUrl(), { headers: ghHeaders(), cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return { data: null, sha: null };
      if (!r.ok) throw ghErr(r);
      return r.json().then(function (j) {
        if (Array.isArray(j)) throw mkErr('That file path is a folder in your repo. Use a file name like data.json.', true);
        // files over 1 MB come back without content: fetch the raw text instead
        var textP = j.content && j.encoding !== 'none' ? Promise.resolve(b64dec(j.content)) :
          (j.size > 0 ? fetch(ghUrl(), { headers: Object.assign({}, ghHeaders(), { 'Accept': 'application/vnd.github.raw+json' }), cache: 'no-store' }).then(function (rr) { if (!rr.ok) throw ghErr(rr); return rr.text(); }) : Promise.resolve(''));
        return textP.then(function (text) {
          var data;
          if (!text.trim()) data = { entries: {} };
          else { try { data = JSON.parse(text); } catch (e) { throw mkErr('The sync file in your repo is not valid. Open it on GitHub and fix or delete it, then sync again.', true); } }
          var parsed = fromFile(data);
          if (!parsed) throw mkErr('The sync file in your repo does not look like Roop data. Pick another file name or delete it.', true);
          // an older format on GitHub gets rewritten in the readable one on this sync
          return { data: parsed, sha: j.sha, old: data.format !== 2 };
        });
      });
    });
  }
  function ghPut(sha) {
    var body = { message: 'sync ' + new Date().toISOString(), content: b64enc(prettyFile(toFile(state))) };
    if (sha) body.sha = sha;
    return fetch(ghUrl(), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()), body: JSON.stringify(body) }).then(function (r) {
      if (r.status === 409 || r.status === 422) return 409;
      if (!r.ok) throw ghErr(r);
      return 200;
    });
  }
  // The repo must be private: this app writes your weights into it.
  function checkPrivate() {
    return fetch('https://api.github.com/repos/' + encodeURIComponent(sync.owner) + '/' + encodeURIComponent(sync.repo), { headers: ghHeaders(), cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw ghErr(r);
      return r.json();
    }).then(function (j) {
      if (j.private !== true) throw mkErr('That repo is public, so anyone could read your weights. Create a private repo and use that.', true);
    });
  }
  var retryMs = 0, retryT;
  function doSync() {
    if (DEMO || !sync.on || !sync.token || !sync.owner || !sync.repo) return Promise.resolve();
    if (syncing) { again = true; return Promise.resolve(); }
    syncing = true; setStatus('Syncing...');
    var attempt = 0;
    var step = function () {
      return ghGet().then(function (r) {
        var before = canon(state);
        if (r.data) state = merge(state, r.data);
        var after = canon(state);
        if (after !== before) { persist(false); analyze(); render(); }
        if (r.data && !r.old && canon(r.data) === after) return 200;
        return ghPut(r.sha);
      }).then(function (code) {
        if (code === 409 && attempt++ < 2) return step();
        if (code === 409) throw mkErr('Sync conflict, will retry', false);
        return syncLogs().then(function () {
          sync.last = Date.now(); saveSync(); retryMs = 0;
          syncing = false;
          setStatus('Synced at ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 'ok');
        });
      });
    };
    return step().catch(function (e) {
      syncing = false;
      var msg = e && e.fatal !== undefined ? e.message : (e instanceof TypeError ? 'Could not reach GitHub. Will retry when you are online.' : 'Sync problem. Will retry.');
      setStatus('Sync failed: ' + msg, 'bad');
      if (!(e && e.fatal)) { retryMs = Math.min(300000, (retryMs || 15000) * 2); clearTimeout(retryT); retryT = setTimeout(doSync, retryMs); }
    }).then(function () { syncing = false; updateChip(); if (again) { again = false; scheduleSync(); } });
  }
  window.addEventListener('online', function () { if (sync.on) doSync(); });

  /* ---------------------------------------------------------------- charts */
  var builders = {};
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  function fcHorizon(A) {
    if (!ui.fc || !A.fc) return 0;
    if (A.maintain) return 28;
    if (A.eta && A.eta.median) return clamp(S.dayNum(A.eta.late || A.eta.median) - A.last.n + 7, 21, 180);
    return 30;
  }
  function weightChart(id, H, opts) {
    opts = opts || {};
    return function (W) {
      var A = lastA, ser = A.series, last = A.last, h = effH(A);
      var days = ui.range === 'all' ? ser.length : parseInt(ui.range, 10);
      var n0 = Math.max(ser[0].n, last.n - days + 1), n1 = last.n;
      var vis = ser.filter(function (p) { return p.n >= n0; });
      var fc = null, fpts = null, k = A.calib || 1, z = A.Z80;
      if (h) {
        fpts = A.fc.points.filter(function (p) { return p.h <= h; });
        var mk = function (f) { return fpts.map(function (p) { return { n: last.n + p.h, v: dsp(f(p)) }; }); };
        fc = { mid: mk(function (p) { return p.mean; }), lo: mk(function (p) { return p.mean - z * p.sdRc; }), hi: mk(function (p) { return p.mean + z * p.sdRc; }),
          straight: showStraight(A) ? mk(function (p) { return p.straight; }) : null };
        n1 = last.n + h;
      }
      var byN = {}; ser.forEach(function (p) { byN[p.n] = p; });
      var u = unit();
      var readout = function (n) {
        if (n === null) return '<b class="num">' + fw(last.trend) + '</b>' + u + ' trend<br><span>' + (window.matchMedia && matchMedia('(hover: hover)').matches ? 'Hover over the chart, or focus it and use the arrow keys,' : 'Touch and drag across the chart') + ' to read any day, past or forecast</span>';
        if (n <= last.n && byN[n]) {
          var p = byN[n];
          return '<b class="num">' + fw(p.trend) + '</b>' + u + ' trend<br><span>' + fdate(p.d) + (p.raw !== null ? ' &middot; reading ' + fw(p.raw) : ' &middot; no reading (estimated)') + '</span>';
        }
        var f = fpts && fpts[n - last.n];
        return f ? '<b class="num">' + fw(f.mean) + '</b>' + u + ' forecast<br><span>' + fdate(S.dayStr(n)) + ' &middot; likely ' + fw(f.mean - z * f.sdRc) + ' to ' + fw(f.mean + z * f.sdRc) + '</span>' : '';
      };
      var withBand = vis.filter(function (p) { return p.lo !== undefined; });
      var refs = [];
      if (opts.bmi && A.bmiRefs) {
        var sc = S.SCALES[state.settings.bmiScale] || S.SCALES.who;
        A.bmiRefs.forEach(function (r) { refs.push({ v: dsp(r.kg), label: 'BMI ' + r.cut }); });
        void sc;
      }
      return '<div class="readout num" id="ro-' + id + '">' + readout(null) + '</div>' + C.lineChart({
        id: id, W: W, H: H, n0: n0, n1: n1, readout: readout, goal: A.goalKg ? dsp(A.goalKg) : null, fc: fc, refs: refs, today: fc && A.gap >= 2 ? A.todayN : null,
        band: withBand.length > 1 ? { lo: withBand.map(function (p) { return { n: p.n, v: dsp(p.lo) }; }), hi: withBand.map(function (p) { return { n: p.n, v: dsp(p.hi) }; }) } : null,
        label: 'Weight over time. Latest trend ' + fw(last.trend) + ' ' + u,
        trend: vis.map(function (p) { return { n: p.n, v: dsp(p.trend) }; }),
        raw: ui.rd ? vis.map(function (p) { return { n: p.n, v: dsp(p.w), est: p.est, out: p.out }; }) : [],
        goalLabel: A.goalKg ? (A.maintain ? 'Target ' : 'Goal ') + fw(A.goalKg) + ' ' + u : null, lastN: last.n,
        goalWin: h && !A.maintain && A.eta && A.eta.early ? { n0: S.dayNum(A.eta.early), n1: A.eta.late ? S.dayNum(A.eta.late) : last.n + h, mid: A.eta.median ? S.dayNum(A.eta.median) : null } : null
      });
    };
  }
  function paceBuilder(H) {
    return function (W) {
      var A = lastA, ph = A.paceHist; if (!ph || ph.length < 3) return '';
      var days = ui.range === 'all' ? ph.length : parseInt(ui.range, 10);
      var vis = ph.slice(-Math.max(8, days));
      return C.paceChart({ W: W, H: H, n0: vis[0].n, n1: vis[vis.length - 1].n, target: A.goalKg && !A.maintain ? dsp(A.paceTarget.kgPerWeek) : null,
        label: 'Weight lost per week over time',
        pts: vis.map(function (p) { return { n: p.n, v: dsp(p.loss), lo: dsp(p.lo), hi: dsp(p.hi) }; }) });
    };
  }
  function probBuilder(H) {
    return function (W) {
      var A = lastA, sim = A.eta && A.eta.sim; if (!sim) return '';
      var hmax = clamp((A.eta.late ? S.dayNum(A.eta.late) - A.last.n : 120) + 14, 30, sim.H), pts = [], i;
      for (i = 0; i <= hmax; i++) pts.push({ n: A.last.n + i, p: sim.cumTrend[i] });
      var marks = [];
      if (state.settings.goalDate && S.dayNum(state.settings.goalDate) > A.todayN) marks.push({ n: S.dayNum(state.settings.goalDate), label: 'Target', color: C.T.o });
      if (A.eta.median) marks.push({ n: S.dayNum(A.eta.median), label: 'Median', color: C.T.fg });
      return C.probChart({ W: W, H: H, n0: A.last.n, n1: A.last.n + hmax, pts: pts, marks: marks });
    };
  }
  function slot(id, builder) { builders[id] = builder; return '<div class="cslot" data-slot="' + id + '"></div>'; }
  var lastW = 0;
  function drawCharts() {
    var v = $('#view'), changed = false;
    $$('.cslot', v).forEach(function (el) {
      var b = builders[el.getAttribute('data-slot')], W = Math.floor(el.clientWidth);
      if (!b || W < 120 || !lastA || !lastA.series || !lastA.series.length) return;
      el.innerHTML = b(W); changed = true;
    });
    if (changed) C.bind(v);
    if (changed && ui.fresh) { $$('.cslot', v).forEach(function (el) { el.classList.add('fresh'); }); }
    ui.fresh = false;
  }

  function rangeControls() {
    var b = function (v, l) { return '<button data-range="' + v + '" class="' + (ui.range === v ? 'on' : '') + '">' + l + '</button>'; };
    return '<div class="toolbar"><div class="seg">' + b('30', '1M') + b('90', '3M') + b('all', 'All') + '</div>' +
      '<div class="toggles"><button class="tog' + (ui.fc ? ' on' : '') + '" data-action="fc" aria-pressed="' + ui.fc + '">Forecast</button><button class="tog' + (ui.rd ? ' on' : '') + '" data-action="rd" aria-pressed="' + ui.rd + '">Readings</button></div></div>';
  }
  function rangeDays(A) { return ui.range === 'all' ? A.series.length : parseInt(ui.range, 10); }
  function effH(A) { var full = fcHorizon(A); return full ? Math.min(full, Math.max(14, rangeDays(A))) : 0; }
  // Draw the straight line only when it sits visibly away from the forecast over the chart range.
  function showStraight(A) {
    if (!ui.fc || !A.fc || A.maintain) return false;
    var h = effH(A), gap = 0, lo = Infinity, hi = -Infinity, n0 = A.last.n - rangeDays(A) + 1;
    var add = function (v) { if (v < lo) lo = v; if (v > hi) hi = v; };
    A.series.forEach(function (p) { if (p.n >= n0) add(p.trend); });
    if (A.goalKg) add(A.goalKg);
    A.fc.points.forEach(function (p) { if (p.h <= h) { gap = Math.max(gap, Math.abs(p.mean - p.straight)); add(p.mean); add(p.straight); } });
    // about 220px of chart height spans the weight range, so this is the gap in pixels
    return gap / Math.max(0.5, hi - lo) * 220 >= 9;
  }
  function legend(A) {
    var st = showStraight(A), fc = ui.fc && A.fc;
    return '<div class="legend"><span><i style="background:var(--text)"></i>Trend</span>' + (ui.rd ? '<span><i class="dot" style="background:var(--text3)"></i>Reading</span>' : '') +
      (A.estCount && ui.rd ? '<span><i class="dot" style="border:1px solid var(--text3)"></i>Filled in</span>' : '') +
      (A.goalKg ? '<span><i class="dash" style="color:var(--text)"></i>Goal</span>' : '') +
      (fc ? '<span><i class="box" style="background:var(--accent-bg)"></i>Likely range</span>' + (st ? '<span><i class="dash" style="color:var(--text2)"></i>Straight line</span>' : '') : '') +
      (fc && A.eta && A.eta.early && A.goalKg && !A.maintain ? '<span><i style="background:var(--accent);height:6px"></i>Likely goal window</span>' : '') + '</div>' +
      (fc && !A.maintain && st ? '<div class="sub" style="margin-top:6px">The forecast flattens because pace usually fades. The straight line is today\'s pace, unchanged.</div>' : '') +
      (fc && fcHorizon(A) > effH(A) ? '<div class="sub" style="margin-top:6px">The forecast runs past this chart. Pick a longer range to see all of it.</div>' : '');
  }

  /* ---------------------------------------------------------------- screens */
  var inProgress = false;
  function header(title, toggle) {
    if (inProgress) return '';
    var d = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return '<div class="head"><div><div class="date">' + d + '</div><h1' + (toggle ? ' class="greet"' : '') + '>' + title + '</h1></div><div class="head-r">' + chipHtml() +
      (toggle ? '<div class="daynight" role="group" aria-label="Theme">' + ['light', 'dark'].map(function (k) {
        return '<button data-theme-pick="' + k + '" class="' + (k === theme ? 'on' : '') + '" aria-pressed="' + (k === theme) + '" aria-label="' + THEMES[k].name + '">' + scene(k) + '</button>';
      }).join('') + '</div>' : '') + '</div></div>' + (DEMO ? '<div class="warn" style="margin-bottom:14px">Demo data. Nothing here is saved.</div>' : '');
  }
  function emptyState(title) {
    return header(title) + '<div class="card empty"><svg class="empty-art" viewBox="0 0 120 64" aria-hidden="true"><path d="M6 14 C 30 18, 44 30, 62 34 S 96 44, 114 48" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><line x1="6" x2="114" y1="52" y2="52" stroke="var(--text2)" stroke-width="1.5" stroke-dasharray="5 4"/></svg>' +
      '<h2>Start your trend</h2><p class="sub">Import your Excel sheet once, or log today\'s weight.</p>' +
      '<div class="row-btns"><button class="btn primary" data-action="pick-import">Import Excel or CSV</button><button class="btn" data-action="log">Log a weight</button></div></div>';
  }
  function etaText(A) {
    var e = A.eta; if (!e || e.reached || !e.median) return null;
    var win = e.early ? fdate(e.early) + ' to ' + (e.late ? fdate(e.late) : 'later than 8 months out') : null;
    return { date: fdate(e.median, true), short: fdate(e.median), win: win };
  }

  // "On pace" compares the recent trend pace with the weekly target (from the goal date, or 0.5% of body weight a week).
  function paceStatus(A) {
    if (A.maintain || !A.goalKg || A.goalAbove) return null;
    if (A.reached) return { cls: 'good', label: 'You made it', note: 'Your trend is at or below ' + fw(A.goalKg) + ' ' + unit() + '.' };
    if (!A.rate) return { cls: 'neutral', label: 'Pace not known yet', note: 'Needs 7 readings.' };
    var r = A.rate.lossPerWeek, t = A.paceTarget.kgPerWeek, u = unit();
    var note = dsp(Math.max(0, r)).toFixed(2) + ' vs ' + dsp(t).toFixed(2) + ' ' + u + ' target per week' + (A.paceTarget.source === 'date' ? ' (from your target date)' : '');
    if (A.rate.se80 > t * 0.75 && r > 0.05) note += '. Still uncertain: give it a few more readings.';
    if (r >= t * 0.9) return { cls: 'good', label: 'Nice and steady', note: note };
    if (r > 0.05) return { cls: 'warn', label: 'A little slower than planned', note: note + '. Still moving the right way.' };
    if (r > -0.1) return { cls: 'warn', label: 'Holding steady', note: 'Your trend has barely moved lately. Short flat spells are common and often water.' };
    return { cls: 'warn', label: 'Up a little for now', note: 'Trend is up ' + dsp(-r).toFixed(2) + ' ' + u + ' a week. That is often water or salt; the next few weeks tell the real story.' };
  }
  function weekData(A) {
    var tn = S.dayNum(S.localToday()), days = [], n = 0;
    for (var k = 6; k >= 0; k--) {
      var d = S.dayStr(tn - k), kg = entryKg(d);
      if (kg !== null) n++;
      days.push({ d: d, kg: kg });
    }
    return { days: days, count: n };
  }
  function weekCard(A) {
    var u = unit(), W = weekData(A), c7 = A.change7, sel = ui.wsel;
    var h = '<section class="card week-card" aria-labelledby="wk-h"><div class="duo"><div><div class="eyebrow" id="wk-h">Last 7 days</div>' +
      '<div class="stat num">' + (c7 === null ? '--' : sgn(dsp(c7))) + '<small>' + u + '</small></div><div class="sub">trend change</div></div>' +
      '<div><div class="eyebrow">Readings</div><div class="stat num">' + W.count + '<small>of 7 days</small></div><div class="sub">logged</div></div></div>' +
      '<div class="days" role="group" aria-label="Last 7 days">' + W.days.map(function (x) {
        var dt = new Date(x.d + 'T00:00:00Z'), lab = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).slice(0, 2);
        return '<button class="day' + (sel === x.d ? ' sel' : '') + (x.kg !== null ? ' on' : '') + '" data-action="wsel" data-d="' + x.d + '" aria-pressed="' + (sel === x.d) + '" aria-label="' + fdow(x.d) + (x.kg !== null ? ', ' + fw(x.kg) + ' ' + u : ', no reading') + '"><i></i>' + lab + '</button>';
      }).join('') + '</div><div class="daytext" aria-live="polite">';
    if (!sel) h += '<span>Tap a day to see its reading.</span>';
    else {
      var kg = entryKg(sel);
      if (kg !== null) h += '<span>' + fdow(sel) + ': <b class="num">' + fw(kg) + ' ' + u + '</b></span><button class="linkbtn" data-action="edit" data-date="' + sel + '">Edit</button>';
      else h += '<span>No reading on ' + fdow(sel) + '.</span><button class="linkbtn" data-action="edit" data-date="' + sel + '">Add a reading</button>';
    }
    return h + '</div></section>';
  }
  function heroCard(A) {
    var u = unit(), goal = A.goalKg, ps = paceStatus(A), e = etaText(A), h = '<section class="card hero" aria-labelledby="hero-k">';
    var big, small = '', side = '';
    if (A.maintain) {
      var off = A.currentKg - goal;
      big = '<div class="eyebrow" id="hero-k">From your target</div><div class="hero-v num">' + sgn(dsp(off)) + '<small>' + u + '</small></div>';
      small = '<div class="pillrow"><span class="pill ' + (A.maint && Math.abs(off) <= A.maint.band ? 'good">In range' : 'warn">Outside range') + '</span><span class="sub">' + (A.maint ? A.maint.inRange + ' of ' + plural(A.maint.of, 'day') + ' within ±' + fw(A.maint.band) + ' ' + u : '') + '</span></div>';
      side = A.maint && A.maint.drift !== null ? '<div class="hero-side"><div class="num">' + sgn(dsp(A.maint.drift), 2) + ' ' + u + '/wk</div><div class="sub">drift</div></div>' : '';
    } else if (goal && !A.goalAbove) {
      var left = Math.max(0, A.currentKg - goal);
      big = '<div class="eyebrow" id="hero-k">To goal</div><div class="hero-v num">' + fw(left) + '<small>' + u + '</small></div>';
      side = A.rate ? '<div class="hero-side"><div class="num">' + (A.rate.lossPerWeek >= 0 ? '&darr; ' : '&uarr; ') + dsp(Math.abs(A.rate.lossPerWeek)).toFixed(2) + ' ' + u + '/wk</div><div class="sub">trend pace</div></div>' : '';
      if (ps) small = '<div class="pillrow"><span class="pill ' + ps.cls + '">' + (ps.cls === 'good' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' : '') + ps.label + '</span><span class="sub">' + ps.note + '</span></div>';
      if (e) small += '<p class="hero-line">Goal around <b>' + e.short + '</b>.' + (e.win ? ' 8 in 10 chance: ' + e.win + '.' : '') + '</p>';
      else if (A.stale && A.hasModel) small += '<p class="hero-line">Forecast paused: your last reading was ' + A.gap + ' days ago.</p>';
      else if (A.hasModel && !A.reached) small += '<p class="hero-line">' + (A.rate && A.rate.lossPerWeek > 0.05 ? 'More than 8 months away at this pace.' : 'No goal date while the trend is flat or rising.') + '</p>';
    } else {
      big = '<div class="eyebrow" id="hero-k">Trend weight</div><div class="hero-v num">' + fw(A.currentKg) + '<small>' + u + '</small></div>';
      side = A.rate ? '<div class="hero-side"><div class="num">' + (A.rate.lossPerWeek >= 0 ? '&darr; ' : '&uarr; ') + dsp(Math.abs(A.rate.lossPerWeek)).toFixed(2) + ' ' + u + '/wk</div><div class="sub">trend pace</div></div>' : '';
      small = '<div class="pillrow"><button class="btn small soft" data-tab="settings">' + (A.goalAbove ? 'Change your goal' : 'Set a goal') + '</button><span class="sub">' + (A.goalAbove ? 'Your goal is above where you started.' : 'Distance, pace and a goal date show up once you have a goal.') + '</span></div>';
    }
    h += '<div class="hero-top"><div>' + big + '</div>' + side + '</div>' + small;
    h += '<p class="sub hero-meta">Trend ' + fw(A.currentKg) + ' ' + u + ' · latest reading ' + fw(A.latestKg) + ' ' + u + ', ' + (A.daysSinceLast === 0 ? 'today' : A.daysSinceLast === 1 ? 'yesterday' : fdate(A.last.d)) +
      (!A.maintain && A.lostKg > 0 ? ' · ' + fw(A.lostKg) + ' ' + u + ' down since start (' + A.lostPct.toFixed(1) + '%)' : '') + '</p>';
    // chart
    h += '<div class="toolbar"><div class="seg" role="group" aria-label="Chart range">' + [['30', '1M'], ['90', '3M'], ['all', 'All']].map(function (r) { return '<button data-range="' + r[0] + '" class="' + (ui.range === r[0] ? 'on' : '') + '" aria-pressed="' + (ui.range === r[0]) + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<div class="toggles"><button class="tog' + (ui.fc ? ' on' : '') + '" data-action="fc" aria-pressed="' + ui.fc + '">Forecast</button><button class="tog' + (ui.rd ? ' on' : '') + '" data-action="rd" aria-pressed="' + ui.rd + '">Readings</button></div></div>';
    h += slot('sum', weightChart('sum', 230)) + legend(A);
    // what-if
    if (!A.maintain && goal && !A.goalAbove && !A.reached && A.fc && !(A.stale && A.hasModel)) {
      var v0 = A.rate ? clamp(A.rate.lossPerWeek, 0.1, 1.2) : 0.5;
      h += '<div class="whatif"><div class="wi-top"><label for="wi">What if my pace were</label><span class="num" id="wi-v"></span></div>' +
        '<input type="range" id="wi" min="' + dsp(0.1).toFixed(2) + '" max="' + dsp(1.2).toFixed(2) + '" step="any" value="' + dsp(v0) + '" data-level="' + A.fc.points[Math.min(A.gap, A.fc.points.length - 1)].straight + '" data-goal="' + goal + '" data-last="' + A.todayN + '" data-target="' + A.paceTarget.kgPerWeek + '">' +
        '<div class="sub" id="wi-out" aria-live="polite"></div></div>';
    }
    return h + '</section>';
  }
  // Day and Evening scenes for the theme picker. Fixed colours on purpose: they are pictures, not UI.
  var sceneN = 0;
  function scene(kind) {
    var id = 'sc' + (++sceneN);
    var cloud = function (x, y, s, c) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + s + ')" d="M4 20h30a8 8 0 0 0 0-16 11 11 0 0 0-20-3A9 9 0 0 0 4 20z" fill="' + c + '"/>'; };
    if (kind === 'light') return '<svg viewBox="0 0 100 100" aria-hidden="true" class="scene"><circle cx="50" cy="50" r="46" fill="#F9DC9A"/><circle cx="50" cy="50" r="33" fill="#F3A35F"/>' +
      '<circle cx="50" cy="50" r="33" fill="#E8758A" opacity=".18"/><path d="M33 40a19 19 0 0 1 14-12" fill="none" stroke="#FFF4E2" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
      cloud(8, 10, 0.75, '#FFF8EE') + cloud(52, 66, 1, '#FFF8EE') + '</svg>';
    return '<svg viewBox="0 0 100 100" aria-hidden="true" class="scene"><defs><mask id="' + id + '"><rect width="100" height="100" fill="#fff"/><circle cx="60" cy="40" r="24" fill="#000"/></mask></defs>' +
      '<circle cx="50" cy="50" r="46" fill="#2B2F5E"/><circle cx="48" cy="52" r="29" fill="#C7B3E6" mask="url(#' + id + ')"/>' +
      '<path d="M74 22l2.4 6.6L83 31l-6.6 2.4L74 40l-2.4-6.6L65 31l6.6-2.4z" fill="#F5C26B"/><circle cx="82" cy="50" r="2.2" fill="#F3E9DC"/><circle cx="26" cy="26" r="1.8" fill="#F3E9DC"/>' +
      cloud(30, 70, 1, '#F3E9DC') + '</svg>';
  }
  function greeting() {
    var hr = new Date().getHours();
    return hr < 5 ? 'Good evening' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  }
  // One clear next step: log today, or a quiet note that today is done.
  function nextStep(A) {
    var t = S.localToday(), kg = entryKg(t), u = unit();
    if (kg !== null) return '<div class="donechip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>Logged today, ' + fw(kg) + ' ' + u + '</div>';
    return '<div class="nextstep"><p>Step on the scale when you are ready.<span>Same time each day keeps the trend honest.</span></p><button class="btn primary" data-action="log">Log today\'s weight</button></div>';
  }
  function viewSummary(A) {
    if (!A.series || !A.series.length) return emptyState('Today');
    var u = unit(), goal = A.goalKg, h = header(greeting(), true), warns = '';
    if (A.goalAbove) warns += '<div class="warn" style="margin-bottom:14px">Your goal of ' + fw(goal) + ' ' + u + ' is higher than where you started (' + fw(Math.max(A.startKg, A.firstRawKg)) + ' ' + u + '). Change the goal in Settings, or <button class="linkbtn" data-action="to-maintain">keep your weight steady</button>.</div>';
    else if (A.reached && !A.maintain && goal) warns += '<div class="info" style="margin-bottom:14px">Your trend is at or below your goal. <button class="linkbtn" data-action="to-maintain">Keep it steady</button> or <button class="linkbtn" data-tab="settings">set a new goal</button>.</div>';
    if (!A.maintain && A.paceTarget.tooFast && A.paceTarget.source === 'date') warns += '<div class="warn" style="margin-bottom:14px">Your target date needs ' + dsp(A.paceTarget.kgPerWeek).toFixed(2) + ' ' + u + ' per week, above the 1% of body weight per week usually treated as an upper limit. A later date in Settings is safer.</div>';
    if (A.thin) warns += '<div class="info" style="margin-bottom:14px">Trend, pace and forecast switch on after 7 readings. You have ' + A.realCount + '.</div>';
    if (A.daysSinceLast >= 4) warns += '<div class="info" style="margin-bottom:14px">Last reading was ' + A.daysSinceLast + ' days ago. One reading is enough to get back on track.</div>';
    return h + warns + nextStep(A) + '<div class="today"><div class="col-main">' + heroCard(A) + '</div><div class="col-side">' + weekCard(A) + calCard() + bodyPanel(A) + '</div></div>';
  }

  function viewTrends(A) {
    if (!A.series || !A.series.length) return emptyState('Trends');
    var u = unit(), h = header('Trends');
    h += '<div class="card"><h3>Weight</h3>' + rangeControls() + slot('tr', weightChart('tr', 280, { bmi: true })) + legend(A) +
      (A.bmi ? '<div class="sub" style="margin-top:8px">Dotted lines are BMI category edges at your height. BMI is a rough screen: it ignores muscle, frame and where weight sits.</div>' : '') + '</div>';
    if (A.paceHist && A.paceHist.length > 3) {
      h += '<div class="card"><h3>Pace</h3><div class="sub">Weight lost per week (' + u + '), with the shaded range the data can support. Wide shading means the pace is not pinned down yet.</div>' +
        slot('pc', paceBuilder(200)) + '</div>';
    }
    h += calProgress();
    h += bodyCard();
    var ents = live().reverse(), shown = ui.showAll ? ents : ents.slice(0, 3);
    h += '<div class="h2">Readings (' + ents.length + ')</div><div class="list">' + shown.map(function (x) {
      return '<button class="li" data-action="edit" data-date="' + x.d + '" aria-label="Edit reading from ' + fdate(x.d, true) + '"><span>' + fdate(x.d, true) + '</span><span class="r num">' + fw(x.kg) + ' ' + u + ' &rsaquo;</span></button>';
    }).join('') + '</div>';
    if (ents.length > 3) h += '<div class="row-btns"><button class="btn small" data-action="showall" aria-expanded="' + !!ui.showAll + '">' + (ui.showAll ? 'Show fewer' : 'Show all ' + ents.length) + '</button></div>';
    return h;
  }

  function viewInsights(A) {
    if (!A.series || !A.series.length) return emptyState('Insights');
    var u = unit(), h = header('Insights'), cards = '';

    // forecast
    var f = '<div class="card c-7"><h3>' + (A.maintain ? 'Staying in range' : 'When you could reach your goal') + '</h3>';
    if (A.stale && A.hasModel) f += '<div class="lead">Forecast paused.</div><div class="sub">Your last reading was ' + A.gap + ' days ago, too long to project from. Log a reading and it picks up again.</div>';
    else if (!A.fc) f += '<div class="lead">Not enough data yet.</div><div class="sub">Needs 7 readings.</div>';
    else if (A.maintain) {
      f += '<div class="lead num">' + A.maint.inRange + ' of ' + A.maint.of + ' recent days inside your range</div><div class="sub">Range is ' + fw(A.goalKg - A.maint.band) + ' to ' + fw(A.goalKg + A.maint.band) + ' ' + u + '. ' +
        (A.maint.drift !== null ? 'Trend is moving ' + sgn(dsp(A.maint.drift), 2) + ' ' + u + ' per week.' : '') + '</div>';
    } else if (A.goalAbove) {
      f += '<div class="lead">Goal is above your weight.</div><div class="sub">Pick a goal below ' + fw(Math.max(A.startKg, A.firstRawKg)) + ' ' + u + ' in Settings to get a date.</div>';
    } else if (!A.goalKg) {
      var p30 = A.fc.points[30];
      f += '<div class="lead num">In 30 days: about ' + fw(p30.mean) + ' ' + u + '</div><div class="sub num">Likely range ' + fw(p30.mean - A.Z80 * p30.sdRc) + ' to ' + fw(p30.mean + A.Z80 * p30.sdRc) + ' ' + u + '. Set a goal weight in Settings to get a date.</div>';
    } else if (A.eta && A.eta.reached) f += '<div class="lead">Your trend is at or below your goal.</div>';
    else if (!A.eta || !A.eta.median) f += A.rate && A.rate.lossPerWeek > 0.05
      ? '<div class="lead">More than 8 months away.</div><div class="sub">At your recent pace of ' + dsp(A.rate.lossPerWeek).toFixed(2) + ' ' + u + ' per week, most simulated futures do not reach ' + fw(A.goalKg) + ' ' + u + ' within 8 months.</div>'
      : '<div class="lead">No date yet.</div><div class="sub">Your recent trend is flat or rising, so there is no date to estimate. A slow or flat stretch can do that.</div>';
    else {
      var e = etaText(A), dip = null;
      if (A.eta.sim && A.eta.sim.cumRead) for (var qh = 0; qh < A.eta.sim.cumRead.length; qh++) if (A.eta.sim.cumRead[qh] >= 0.1) { dip = S.dayStr(Math.max(A.todayN, A.last.n + qh)); break; }
      f += '<div class="lead">Most likely ' + e.date + '</div>';
      if (A.gap >= 2) f += '<div class="sub">Counted from today. Your last reading was ' + A.gap + ' days ago' + (A.eta.maybeNow >= 0.5 ? ', and there is a ' + Math.round(A.eta.maybeNow * 100) + '% chance you are already there. Log a reading to check.' : '.') + '</div>';
      f += '<div class="sub">' + (e.win ? 'Likely window <b>' + e.win + '</b> (10th to 90th percentile). ' : '') +
        (dip ? 'There is a 1 in 10 chance a single reading has already dipped under your goal by ' + fdate(dip) + ', but the trend is the number that counts.' : '') + '</div>';
      if (A.eta.straight) f += '<div class="sub" style="margin-top:6px">' + (A.eta.straight < A.eta.median ? 'A straight line at today\'s pace says ' + fdate(A.eta.straight) + '. Real loss usually slows, which is why the likely date is later.'
        : A.eta.straight === A.eta.median ? 'A straight line at today\'s pace gives the same date.' : 'A straight line at today\'s pace says ' + fdate(A.eta.straight) + ', later than the likely date because your pace has been picking up.') + '</div>';
      if (state.settings.goalDate && A.targetProb !== undefined) {
        var pc = Math.round(A.targetProb * 100);
        f += '<div class="chips"><span class="chip ' + (pc >= 50 ? 'green' : 'orange') + ' num">' + pc + '% chance by ' + fdate(state.settings.goalDate, true) + '</span></div>';
      }
      f += '<div style="margin-top:12px"><div class="sub" style="font-weight:600">Chance of being there by each date</div>' + slot('pb', probBuilder(160)) + '</div>';
      var v0 = A.rate ? clamp(A.rate.lossPerWeek, 0.1, 1.2) : 0.5;
      f += '<div style="margin-top:16px"><div class="sub" style="font-weight:600">What if my pace were...</div>' +
        '<input type="range" id="wi" style="width:100%" min="' + dsp(0.1).toFixed(2) + '" max="' + dsp(1.2).toFixed(2) + '" step="any" value="' + dsp(v0) + '" data-level="' + A.fc.points[Math.min(A.gap, A.fc.points.length - 1)].straight + '" data-goal="' + A.goalKg + '" data-last="' + A.todayN + '" aria-label="Weekly pace">' +
        '<div class="lead num" id="wi-out" style="margin:4px 0 0"></div></div>';
    }
    f += '</div>';
    cards += f;

    // reliability
    var rel = '<div class="card c-5"><h3>How far to trust this</h3>';
    if (A.backtest) {
      var b = A.backtest, better = b.maeNaive > 0 ? 1 - b.maeModel / b.maeNaive : 0;
      rel += '<div class="lead num">Past ' + b.h + ' day forecasts were off by ' + dsp(b.maeModel).toFixed(2) + ' ' + u + ' on average</div>' +
        '<div class="sub">I replayed your history: at each point, forecast ' + b.h + ' days ahead, then compared with what happened (' + b.n + ' tests). Guessing "no change" would have been off by ' + dsp(b.maeNaive).toFixed(2) + ' ' + u + (better > 0.03 ? ', so the model is ' + Math.round(better * 100) + '% closer.' : '. The model is not clearly better than that yet.') + '</div>' +
        (Math.abs(A.calib - 1) > 0.03 ? '<div class="sub" style="margin-top:6px">Ranges are ' + (A.calib > 1 ? 'widened' : 'narrowed') + ' by ' + Math.round(Math.abs(A.calib - 1) * 100) + '% because past forecasts were ' + (A.calib > 1 ? 'too confident' : 'more careful than needed') + '.</div>' : '') +
        '<div class="sub" style="margin-top:6px">Those ' + b.n + ' tests overlap, so they count as only about ' + Math.max(1, Math.round(b.neff || 1)) + ' independent checks. The 80% range covered ' + Math.round(b.cover80 * 100) + '% of them before adjusting. Treat this as a rough guide until you have more history.</div>' +
        (Math.abs(b.bias) > 0.15 ? '<div class="sub" style="margin-top:6px">Forecasts have tended to run ' + dsp(Math.abs(b.bias)).toFixed(2) + ' ' + u + (b.bias > 0 ? ' too low' : ' too high') + '.</div>' : '');
    } else rel += '<div class="sub">Needs about 3 weeks of readings to test itself against your history.</div>';
    rel += '</div>';
    cards += rel;

    // weekday: shown only when one weekday reliably runs above or below the trend
    var hasWd = !!(A.weekday && A.weekdaySig.length);
    if (hasWd) {
      var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], order = [1, 2, 3, 4, 5, 6, 0], t = A.weekdaySig[0];
      var mx = Math.max(0.3, Math.max.apply(null, A.weekday.map(function (x) { return Math.abs(x.mean); })));
      cards += '<div class="card c-6"><h3>Day of week</h3><div class="lead">' + names[t.dow] + ' readings run ' + dsp(Math.abs(t.mean)).toFixed(1) + ' ' + u + (t.mean > 0 ? ' higher' : ' lower') + ' than your trend.</div>' +
        '<div class="wd">' + order.map(function (i) {
          var x = A.weekday[i], pct = Math.min(100, Math.abs(x.mean) / mx * 100), col = x.mean >= 0 ? 'var(--orange)' : 'var(--cyan)';
          return '<div class="col"><div class="up">' + (x.mean > 0 ? '<div class="bar" style="height:' + pct + '%;background:' + col + '"></div>' : '') + '</div><div class="dn">' + (x.mean < 0 ? '<div class="bar" style="height:' + pct + '%;background:' + col + '"></div>' : '') + '</div><div class="lab">' + names[i] + '</div></div>';
        }).join('') + '</div><div class="sub" style="margin-top:6px">Reading minus trend, by weekday. Under about ' + dsp(0.2).toFixed(1) + ' ' + u + ' is mostly noise.</div></div>';
    }

    // flat stretch
    var fl = '<div class="card ' + (hasWd ? 'c-6' : 'c-12') + '"><h3>Flat stretches</h3>';
    if (!A.stall) fl += '<div class="sub">' + (A.maintain ? 'Not used while keeping steady.' : 'Needs about 3 weeks of readings.') + '</div>';
    else if (A.stall.now && A.stall.change10 > 0.15) fl += '<div class="lead">Your trend has gone up ' + dsp(A.stall.change10).toFixed(2) + ' ' + u + ' in 10 days.</div><div class="sub">Rises like this are usually water, salt or a few heavier days, not fat. Keep logging and look at the trend over a few weeks.</div>';
    else if (A.stall.now) fl += '<div class="lead">Your trend has moved only ' + dsp(Math.abs(A.stall.change10)).toFixed(2) + ' ' + u + ' in 10 days.</div><div class="sub">Short flat spells are common and often water. Keep logging so the trend can show what happens next.</div>';
    else fl += '<div class="lead">Moving as expected.</div><div class="sub">Trend changed ' + sgn(dsp(A.stall.change10), 2) + ' ' + u + ' over 10 days.</div>';
    fl += '</div>';
    if (!A.maintain) cards += fl;

    // data quality + outliers
    var outs = A.series.filter(function (p) { return p.out; }).slice(-5).reverse();
    var q = '<div class="card c-12"><h3>Your data</h3><div class="lead num">' + plural(A.realCount, 'reading') + ' over ' + plural(A.spanDays, 'day') + '</div>';
    var longGaps = A.gaps.filter(function (g) { return g.days >= 2; }).sort(function (a, b) { return b.days - a.days; }).slice(0, 3);
    q += '<div class="sub">' + (A.estCount ? plural(A.estCount, 'missing day') + (A.estCount === 1 ? ' is' : ' are') + ' filled in with a straight line between readings (hollow dots), and they do not count as data. ' : 'No gaps. ') +
      (longGaps.length ? 'Longest gaps: ' + longGaps.map(function (g) { return fdate(g.from) + ' to ' + fdate(g.to); }).join(', ') + '.' : '') + '</div>';
    if (outs.length) q += '<div class="sub" style="margin-top:8px">Unusual readings, well away from the trend (usually water, salt or timing): ' + outs.map(function (p) { return fdate(p.d) + ' (' + sgn(dsp(p.raw - p.trend)) + ')'; }).join(', ') + '.</div>';
    q += '</div>';
    cards += q;
    return h + '<div class="grid top">' + cards + '</div>';
  }

  function viewSettings() {
    var s = state.settings, u = unit(), h = header('Settings');
    var tin = s.heightCm ? s.heightCm / 2.54 : null, ft = tin ? Math.floor(tin / 12) : '', inch = tin ? num(tin - ft * 12, 1) : '';
    var opt = function (v, l, cur) { return '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + l + '</option>'; };
    var hcm = s.hunit !== 'ftin';

    h += '<div class="grid"><div class="c-6">';
    h += '<div class="h2" style="margin-top:6px">Profile and goal</div>' +
      '<div class="list"><div class="li"><label for="f-u">Weight unit</label><select id="f-u" data-unit="1">' + opt('kg', 'kg', s.unit) + opt('lb', 'lb', s.unit) + '</select></div>' +
      '<div class="li"><label for="f-hu">Height unit</label><select id="f-hu">' + opt('cm', 'cm', s.hunit) + opt('ftin', 'ft and in', s.hunit) + '</select></div>' +
      '<div class="li' + (hcm ? '' : ' hide') + '" id="hrow-cm"><label for="f-h">Height (cm)</label><input id="f-h" class="num w1" type="text" inputmode="decimal" placeholder="169.5" value="' + (s.heightCm ? num(s.heightCm, 1) : '') + '"></div>' +
      '<div class="li' + (hcm ? ' hide' : '') + '" id="hrow-ft"><label for="f-ft">Height</label><span class="pair"><input id="f-ft" class="num w2" type="text" inputmode="decimal" placeholder="5" value="' + ft + '"> ft <input id="f-in" class="num w2" type="text" inputmode="decimal" placeholder="6.5" value="' + inch + '"> in</span></div>' +
      '<div class="li"><label for="f-m">I am</label><select id="f-m">' + opt('lose', 'Losing weight', s.mode) + opt('maintain', 'Keeping weight steady', s.mode) + '</select></div>' +
      '<div class="li"><label for="f-g" id="f-g-l">' + (s.mode === 'maintain' ? 'Target weight' : 'Goal weight') + ' (' + u + ')</label><input id="f-g" class="num w1" type="text" inputmode="decimal" placeholder="optional" value="' + (s.goalKg ? fw(s.goalKg, 1) : '') + '"></div>' +
      '<div class="li' + (s.mode === 'maintain' ? ' hide' : '') + '" id="row-gd"><label for="f-gd">Target date</label><span class="pair"><input id="f-gd" class="w3" type="date" value="' + esc(s.goalDate || '') + '"><button class="chip" data-action="clear-date" aria-label="Clear target date">Clear</button></span></div>' +
      '<div class="li' + (s.mode === 'maintain' ? '' : ' hide') + '" id="row-band"><label for="f-b">Stay within ± (' + u + ')</label><input id="f-b" class="num w1" type="text" inputmode="decimal" value="' + fw(s.bandKg || 1, 1) + '"></div>' +
      '<div class="li"><label for="f-bs">BMI categories</label><select id="f-bs">' + opt('who', 'Standard (WHO)', s.bmiScale) + opt('asia', 'Asia-Pacific cut-offs', s.bmiScale) + '</select></div>' +
      '<div class="li"><label for="f-wc">Waist-to-hip cut-off</label><select id="f-wc">' + opt('0.85', '0.85 (women)', whrCut().toFixed(2)) + opt('0.90', '0.90 (men)', whrCut().toFixed(2)) + '</select></div></div>' +
      '<div class="h2">Calories</div><div class="list"><div class="li"><label for="f-cb">Daily budget (kcal)</label><input id="f-cb" class="num w1" type="text" inputmode="numeric" placeholder="1200" value="' + calBudget() + '"></div>' +
      '<div class="li"><span>Daily total</span><span class="r num">' + fmtInt(CAL_TOTAL) + ' kcal</span></div></div>' +
      '<div class="note" id="cbnote">' + (calBudget() < 1200 ? 'Budgets under 1,200 are usually done with a doctor or dietitian.' : 'Change the budget as your weight changes. Past days keep the budget they were logged with.') + '</div>' +
      '<div class="ferr hide" id="perr"></div><div class="note" id="psaved">Changes here save automatically.</div>';

    h += '<div class="h2">Your data</div><div class="list">' +
      '<button class="li" data-action="pick-import"><span>Import Excel or CSV</span><span class="r">&rsaquo;</span></button>' +
      '<button class="li" data-action="export-xlsx"><span>Export to Excel</span><span class="r">&rsaquo;</span></button>' +
      '<button class="li" data-action="export-csv"><span>Export to CSV</span><span class="r">&rsaquo;</span></button>' +
      '<button class="li" data-action="backup"><span>Backup file (JSON)</span><span class="r">&rsaquo;</span></button>' +
      '<button class="li" data-action="pick-restore"><span>Restore backup</span><span class="r">&rsaquo;</span></button>' +
      '<button class="li" data-action="erase"><span class="red">Erase all readings</span><span class="r">&rsaquo;</span></button>' +
      '<button class="li" data-action="erase-logs"><span class="red">Erase all logs</span><span class="r">&rsaquo;</span></button></div>' +
      '<div class="note">Import looks for a Date column and a Weight column and merges by date, so you can re-import an updated sheet any time.</div>';
    h += '</div><div class="c-6">';

    h += '<div class="h2" style="margin-top:6px">Appearance</div><div class="themes">' + ['light', 'dark'].map(function (k) {
      var T = THEMES[k];
      return '<button class="theme-opt' + (k === theme ? ' on' : '') + '" data-theme-pick="' + k + '" aria-pressed="' + (k === theme) + '">' + scene(k) + '<span>' + T.name + '</span><small>' + (k === 'light' ? 'Warm and bright' : 'Easy on the eyes at night') + '</small></button>';
    }).join('') + '</div>';

    h += '<div class="h2">Private sync</div><div class="note" style="margin-top:0">Optional. Keeps a copy of your weights (<b>data.json</b>) and your logs (<b>logs.json</b>) in a <b>private</b> GitHub repo so your phone and laptop match, with no daily committing.</div>' +
      '<div class="list">' +
      '<div class="li"><label for="y-o">GitHub username</label><input id="y-o" name="roop-gh-user" class="w3" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="your-name" value="' + esc(sync.owner) + '"></div>' +
      '<div class="li"><label for="y-r">Private repo</label><input id="y-r" name="roop-gh-repo" class="w3" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="roop-data" value="' + esc(sync.repo) + '"></div>' +
      '<div class="li"><label for="y-p">File</label><input id="y-p" class="w3" autocapitalize="off" autocomplete="off" value="' + esc(sync.path) + '"></div>' +
      '<div class="li"><label for="y-t">Access token</label><input id="y-t" name="roop-gh-token" class="w3" type="password" autocomplete="new-password" data-lpignore="true" data-1p-ignore="true" data-form-type="other" spellcheck="false" placeholder="github_pat_..." value="' + esc(sync.token) + '"></div></div>' +
      '<div class="row-btns" style="margin-top:0"><button class="btn primary small" data-action="sync-on">' + (sync.on ? 'Save and sync now' : 'Connect and sync') + '</button>' + (sync.on ? '<button class="btn small" data-action="sync-off">Disconnect</button>' : '') + '</div>' +
      '<div id="sync-status" class="status ' + ui.cls + '">' + esc(ui.msg || (sync.on && sync.last ? 'Last synced ' + new Date(sync.last).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : (sync.on ? 'Connected' : 'Not connected'))) + '</div>' +
      '<div class="note">The token stays in this browser only. Use a fine-grained token limited to that one repo with Contents: read and write.</div>';
    h += '<div class="h2">About the numbers</div><div class="note" style="margin-top:0">Trend weight comes from a Kalman filter: it treats each reading as the true weight plus scale noise, and learns how noisy your scale is from your own data. Forecasts are simulated from that model, then checked against your history and widened when past forecasts were too confident. Nothing leaves this device except the optional sync above.</div>';
    h += '</div></div>';
    return h;
  }

  // Saves the profile form. Returns true when saved. Untouched fields keep their stored value, so
  // converting through lb or ft/in never drifts the numbers.
  function saveProfile() {
    var s = state.settings, errs = [], u = unit(), hu = s.hunit || 'cm', mode = $('#f-m').value, A0 = lastA;
    var heightCm = s.heightCm, goalKg = s.goalKg, goalDate = '', bandKg = s.bandKg || 1;
    if (hu === 'cm') {
      var hv = $('#f-h').value.trim();
      if (!hv) heightCm = null;
      else if (!s.heightCm || hv !== String(num(s.heightCm, 1))) { var c = parseNum(hv); if (!isFinite(c) || c < 100 || c > 230) errs.push('Height should be between 100 and 230 cm (decimals are fine, like 169.5).'); else heightCm = c; }
    } else {
      var ft = $('#f-ft').value.trim(), inc = $('#f-in').value.trim(), tin = s.heightCm ? s.heightCm / 2.54 : null;
      var ft0 = tin ? String(Math.floor(tin / 12)) : '', in0 = tin ? String(num(tin - Math.floor(tin / 12) * 12, 1)) : '';
      if (!ft && !inc) heightCm = null;
      else if (!(s.heightCm && ft === ft0 && inc === in0)) {
        var f = ft ? parseNum(ft) : 0, i = inc ? parseNum(inc) : 0, cm = (f * 12 + i) * 2.54;
        if (!isFinite(f) || !isFinite(i) || f < 0 || i < 0 || cm < 100 || cm > 230) errs.push('Height should be between 3 ft 4 in and 7 ft 7 in (decimals are fine, like 5 ft 6.5 in).'); else heightCm = cm;
      }
    }
    var g = $('#f-g').value.trim();
    if (!g) goalKg = null;
    else if (!s.goalKg || g !== fw(s.goalKg, 1)) { var gv = parseNum(g), gk = fromDsp(gv); if (!isFinite(gv) || gk < 30 || gk > 400) errs.push('Goal weight looks off. Check the number and the unit (' + u + ').'); else goalKg = gk; }
    var cbI = $('#f-cb'), cbRaw = cbI ? cbI.value.replace(/[,\s]/g, '') : String(calBudget()), calB = /^\d+$/.test(cbRaw) ? +cbRaw : NaN;
    if (!isFinite(calB) || calB < 800 || calB > CAL_TOTAL) errs.push('Calorie budget should be a whole number between 800 and ' + fmtInt(CAL_TOTAL) + '.');
    var gd = mode === 'lose' ? $('#f-gd').value : '';
    if (mode === 'maintain') {
      var bt = $('#f-b').value.trim();
      if (!s.bandKg || bt !== fw(s.bandKg, 1)) { var bv = parseNum(bt), bk = fromDsp(bv); if (!isFinite(bv) || bk <= 0 || bk > 20) errs.push('The range should be a positive number, like 1.0.'); else bandKg = bk; }
      if (!goalKg) errs.push('Enter the weight you want to keep.');
    }
    var cur = A0 && A0.series && A0.series.length ? A0.currentKg : null;
    if (goalKg && heightCm && !errs.length) {
      var bmiG = goalKg / Math.pow(heightCm / 100, 2);
      if (bmiG < 18.5) errs.push('A goal of ' + fw(goalKg) + ' ' + u + ' is a BMI of ' + bmiG.toFixed(1) + ', below the healthy range. The lowest healthy weight at your height is ' + fw(18.5 * Math.pow(heightCm / 100, 2)) + ' ' + u + '.');
    }
    if (mode === 'lose' && goalKg && cur !== null && goalKg > cur + 0.5 && !errs.length) errs.push('Your goal (' + fw(goalKg) + ' ' + u + ') is above your current weight (' + fw(cur) + ' ' + u + '). Switch to "Keeping weight steady", or set a lower goal.');
    if (gd) {
      if (!goalKg) errs.push('A target date needs a goal weight. Add one, or clear the date.');
      else if (gd <= S.localToday()) errs.push('Target date should be in the future.');
      else if (cur !== null && cur > goalKg && !errs.length) {
        var wks = (S.dayNum(gd) - S.dayNum(S.localToday())) / 7, need = (cur - goalKg) / wks, lim = 0.01 * cur;
        if (need > lim) errs.push('That date needs ' + dsp(need).toFixed(2) + ' ' + u + ' per week, above the 1% of body weight per week that is usually treated as an upper limit. The earliest date at that limit is ' + fdate(S.dayStr(S.dayNum(S.localToday()) + Math.ceil((cur - goalKg) / lim * 7)), true) + '.');
      }
      if (!errs.length) goalDate = gd;
    }
    var box = $('#perr'), note = $('#psaved');
    if (errs.length) { box.innerHTML = errs.map(esc).join('<br>'); box.classList.remove('hide'); if (note) note.textContent = 'Not saved yet. Fix the message above.'; return false; }
    box.classList.add('hide');
    var relayout = mode !== s.mode;
    s.heightCm = heightCm === null ? null : +heightCm.toFixed(2); s.goalKg = goalKg === null ? null : +goalKg.toFixed(3);
    s.goalDate = goalDate; s.mode = mode; s.bandKg = +bandKg.toFixed(3); s.bmiScale = $('#f-bs').value; s.whrCut = $('#f-wc').value; s.calBudget = calB;
    var cbn = $('#cbnote'); if (cbn) cbn.textContent = calB < 1200 ? 'Budgets under 1,200 are usually done with a doctor or dietitian.' : 'Change the budget as your weight changes. Past days keep the budget they were logged with.';
    state.st = Date.now(); persist(); analyze();
    if (relayout) render(); else if (note) note.textContent = 'Saved.';
    return true;
  }
  function saveSyncForm() {
    var o = $('#y-o').value.trim(), r = $('#y-r').value.trim(), p = $('#y-p').value.trim() || 'data.json', t = $('#y-t').value.trim();
    if (!o || !r || !t) { toast('Fill in username, repo and token'); return; }
    sync.owner = o; sync.repo = r; sync.path = p; sync.token = t; saveSync();
    setStatus('Checking the repo...');
    checkPrivate().then(function () { sync.on = true; saveSync(); return doSync(); }).then(function () {
      if (ui.cls === 'bad') { sync.on = false; saveSync(); ui.msg += ' Sync is off until this works.'; }
    }, function (e) { sync.on = false; saveSync(); setStatus(e && e.fatal !== undefined ? e.message : 'Could not reach GitHub. Check your connection and try again.', 'bad'); })
      .then(function () { if (ui.tab === 'settings') render(); });
  }

  /* ---------------------------------------------------------------- logs tab (moment, evening, weekly) */
  var LKEY = 'wt.logs', TOMB_DAYS = 90;
  var FEELS = [['bored', 'Bored'], ['tired', 'Tired'], ['stressed', 'Stressed'], ['lonely', 'Lonely'], ['celebrating', 'Celebrating'], ['other', 'Other']];
  var FEEL_LABEL = {}; FEELS.forEach(function (p) { FEEL_LABEL[p[0]] = p[1]; });
  var IC = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.6A8 8 0 019.4 4 8 8 0 1020 14.6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    week: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18a4 4 0 01-.6-7.95A6 6 0 0117.8 9.6 4.2 4.2 0 0117 18M12 20v-8M9 14.5l3-3 3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 3v4M16 3v4M4 10h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16.5 4.5a2 2 0 013 3L9 18z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  var LT = {
    moment: { title: 'Moment log', icon: IC.clock, mins: '30 sec', one: false },
    evening: { title: 'Evening log', icon: IC.moon, mins: '2 min', one: true },
    weekly: { title: 'Weekly review', icon: IC.week, mins: '10 min', one: true }
  };
  var logs = DEMO ? { entries: {} } : loadLogs();

  function cleanLogs(entries) {
    var o = {}, cut = Date.now() - TOMB_DAYS * DAY;
    Object.keys(entries || {}).forEach(function (k) {
      var e = entries[k];
      if (!e || typeof e !== 'object' || !LT[e.type] || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || e.date < MINDATE || typeof e.id !== 'string' || e.id !== k) return;
      var upd = +e.updated || +e.created || 0;
      if (e.deleted) { if (upd < cut) return; o[k] = { id: k, type: e.type, date: e.date, created: +e.created || upd, updated: upd, deleted: true, fields: {} }; return; }
      o[k] = { id: k, type: e.type, date: e.date, created: +e.created || upd, updated: upd, fields: e.fields && typeof e.fields === 'object' ? e.fields : {} };
    });
    return o;
  }
  function loadLogs() {
    try { var j = JSON.parse(localStorage.getItem(LKEY)); if (j && j.entries) return { entries: cleanLogs(j.entries) }; } catch (e) { /* fall through */ }
    return { entries: {} };
  }
  function mergeLogs(a, b) {
    var out = Object.assign({}, a);
    Object.keys(b || {}).forEach(function (k) { if (!out[k] || b[k].updated > out[k].updated) out[k] = b[k]; });
    return out;
  }
  function logsCanon(m) { return JSON.stringify(Object.keys(m).sort().map(function (k) { return [k, m[k].updated, !!m[k].deleted, m[k].fields]; })); }
  function pullLogs() {
    if (DEMO) return false;
    try {
      var j = JSON.parse(localStorage.getItem(LKEY)); if (!j || !j.entries) return false;
      var before = logsCanon(logs.entries);
      logs.entries = cleanLogs(mergeLogs(logs.entries, cleanLogs(j.entries)));
      return logsCanon(logs.entries) !== before;
    } catch (e) { return false; }
  }
  function persistLogs(sched) {
    if (DEMO) return;
    pullLogs();
    try { localStorage.setItem(LKEY, JSON.stringify({ entries: logs.entries })); } catch (e) { toast('Could not save in this browser'); }
    if (sched !== false) scheduleSync();
  }
  function liveLogs() { return Object.keys(logs.entries).map(function (k) { return logs.entries[k]; }).filter(function (e) { return !e.deleted; }); }
  function logsOn(date) { return liveLogs().filter(function (e) { return e.date === date; }).sort(sortWithinDay); }
  function sortWithinDay(a, b) {
    var ra = { weekly: 0, evening: 1, moment: 2 }, d = ra[a.type] - ra[b.type]; if (d) return d;
    if (a.type === 'moment') { var ta = a.fields.time || '', tb = b.fields.time || ''; if (ta !== tb) return ta < tb ? -1 : 1; }
    return a.created - b.created;
  }
  function findOne(type, date) { return liveLogs().filter(function (e) { return e.type === type && e.date === date; })[0] || null; }
  function newId() { return 'log_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function tombstone(e) { return { id: e.id, type: e.type, date: e.date, created: e.created, updated: Date.now(), deleted: true, fields: {} }; }

  function fdow(d, year) { return new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: year ? 'numeric' : undefined, timeZone: 'UTC' }); }
  function fmtTime(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m) return ''; var h = +m[1]; return ((h % 12) || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function nowHHMM() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  // felt used to be one value; it is now a list. Old entries still read fine.
  function feltList(f) { return Array.isArray(f.felt) ? f.felt : (f.felt ? [f.felt] : []); }
  function feltText(f) {
    return feltList(f).map(function (v) { return v === 'other' && f.feltOther ? f.feltOther : (FEEL_LABEL[v] || v); }).join(', ');
  }
  function summary(e) {
    var f = e.fields || {}, p = [];
    if (e.type === 'moment') {
      if (f.time) p.push(fmtTime(f.time));
      if (f.place) p.push(f.place);
      if (feltList(f).length) p.push(feltText(f));
      if (f.bodyCheck) p.push('Body check ' + f.bodyCheck);
      if (p.length < 2 && f.did) p.push(f.did);
    } else if (e.type === 'evening') {
      if (f.newThing) p.push('New today: ' + f.newThing);
      else if (f.ifThen && (f.ifThen.if || f.ifThen.then)) p.push('If ' + (f.ifThen.if || '...') + ', I will ' + (f.ifThen.then || '...'));
      else if (f.wentWell) p.push('Went well: ' + f.wentWell);
    } else {
      if (f.triggers && f.triggers.length) p.push(f.triggers.map(function (t) { return FEEL_LABEL[t] || t; }).join(', '));
      if (f.change) p.push('Change: ' + f.change);
      else if (f.worked) p.push('Worked: ' + f.worked);
    }
    return clip(p.join(' · '), 90);
  }
  function rowHtml(e) {
    var m = LT[e.type];
    return '<button class="li lg-row" data-action="lg-open" data-id="' + esc(e.id) + '"><span class="lg-tile t-' + e.type + '">' + m.icon + '</span>' +
      '<span class="lg-txt"><b>' + m.title + '</b><span class="lg-sum">' + esc(summary(e)) + '</span></span><span class="r lg-chev">' + IC.chev + '</span></button>';
  }

  function viewLogs() {
    var today = S.localToday(), sel = ui.ld && ui.ld <= today && ui.ld >= MINDATE ? ui.ld : today; ui.ld = sel;
    var tn = S.dayNum(today), en = ui.lend ? S.dayNum(ui.lend) : tn;
    if (en > tn) en = tn;
    if (en < S.dayNum(MINDATE) + 6) en = S.dayNum(MINDATE) + 6;
    ui.lend = S.dayStr(en);
    var days = '', i, has = {};
    liveLogs().forEach(function (e) { has[e.date] = true; });
    for (i = 0; i < 7; i++) {
      var n = en - 6 + i, ds = S.dayStr(n), on = ds === sel;
      days += '<button class="lg-day' + (on ? ' on' : '') + '" data-action="lg-day" data-d="' + ds + '" aria-pressed="' + on + '" aria-label="' + fdow(ds, true) + (has[ds] ? ', has logs' : '') + '">' +
        '<span class="lg-dw">' + new Date(ds + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }) + '</span><span class="lg-dn num">' + (+ds.slice(8)) + '</span><i class="lg-dot' + (has[ds] ? '' : ' no') + '"></i></button>';
    }
    var h = header('Logs');

    var left = '<div class="card"><div class="lg-bar"><div class="lg-range num">' + fdate(S.dayStr(en - 6)) + ' to ' + fdate(S.dayStr(en)) + '</div><div class="lg-nav">' +
      '<button class="iconbtn" data-action="lg-prev" aria-label="Previous week">' + IC.left + '</button>' +
      (en < tn ? '<button class="iconbtn" data-action="lg-next" aria-label="Next week">' + IC.right + '</button>' : '') +
      '<span class="lg-calwrap"><button class="iconbtn" data-action="lg-cal" aria-label="Pick a date">' + IC.cal + '</button><input type="date" id="lg-date" class="ghost-date" min="' + MINDATE + '" max="' + today + '" value="' + sel + '" tabindex="-1" aria-hidden="true"></span></div></div>' +
      '<div class="lg-strip">' + days + '</div></div>';

    var add = '<div class="card"><h3>Add a log for ' + fdow(sel) + '</h3><div class="lg-add">';
    ['moment', 'evening', 'weekly'].forEach(function (t) {
      var ex = LT[t].one ? findOne(t, sel) : null;
      add += '<button class="lg-addbtn" data-action="lg-add" data-type="' + t + '"><span class="lg-addtop"><span class="lg-tile t-' + t + '">' + LT[t].icon + '</span><span class="lg-plus">' + (ex ? IC.edit : IC.plus) + '</span></span>' +
        '<span class="lg-addname">' + LT[t].title + '</span><span class="lg-addmin">' + (ex ? 'Logged. Tap to edit' : LT[t].mins) + '</span></button>';
    });
    add += '</div>';
    var todays = logsOn(sel);
    add += '<h3 style="margin-top:18px">Logged on ' + fdow(sel) + '</h3>' + (todays.length ? '<div class="list">' + todays.map(rowHtml).join('') + '</div>' : '<div class="sub" style="margin-top:6px">Nothing logged for this date yet.</div>') + '</div>';

    var past = liveLogs().filter(function (e) { return e.date < sel && (ui.lf === 'all' || !ui.lf || e.type === ui.lf); })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : -sortWithinDay(a, b); });
    var chips = [['all', 'All'], ['moment', 'Moment'], ['evening', 'Evening'], ['weekly', 'Weekly']].map(function (c) {
      var on = (ui.lf || 'all') === c[0];
      return '<button class="chip pick' + (on ? ' on' : '') + ' nock" data-action="lg-filter" data-f="' + c[0] + '" aria-pressed="' + on + '">' + c[1] + '</button>';
    }).join('');
    var shown = past.slice(0, ui.lshow || 20), pastHtml = '', cur = '';
    shown.forEach(function (e) {
      if (e.date !== cur) { if (cur) pastHtml += '</div>'; cur = e.date; pastHtml += '<div class="lg-dayh">' + fdow(e.date) + '</div><div class="list">'; }
      pastHtml += rowHtml(e);
    });
    if (cur) pastHtml += '</div>';
    var pc = '<div class="card"><h3>Past logs</h3><div class="chips lg-filters">' + chips + '</div>' +
      (past.length ? pastHtml + (past.length > shown.length ? '<div class="row-btns"><button class="btn small" data-action="lg-more">Show more</button></div>' : '')
        : '<div class="sub" style="margin-top:10px">' + (liveLogs().length ? 'No earlier logs match.' : 'Your logs will show up here.') + '</div>') + '</div>';

    return h + '<div class="grid top"><div class="c-7 lg-col">' + left + add + '</div><div class="c-5">' + pc + '</div></div>';
  }

  function weekCounts(endDate) {
    var en = S.dayNum(endDate), c = {};
    liveLogs().forEach(function (e) {
      if (e.type !== 'moment') return;
      var n = S.dayNum(e.date); if (n >= en - 6 && n <= en) feltList(e.fields).forEach(function (v) { c[v] = (c[v] || 0) + 1; });
    });
    return c;
  }
  function lgTextField(id, label, val, o) {
    o = o || {};
    return '<div class="lg-f"><label for="' + id + '">' + label + '</label>' + (o.hint ? '<div class="lg-hint">' + o.hint + '</div>' : '') +
      (o.area ? '<textarea id="' + id + '" class="lg-in" rows="' + (o.rows || 2) + '" maxlength="1000" placeholder="' + esc(o.ph || '') + '">' + esc(val || '') + '</textarea>'
        : '<input id="' + id + '" class="lg-in" maxlength="200" autocomplete="off" value="' + esc(val || '') + '" placeholder="' + esc(o.ph || '') + '">') + '</div>';
  }
  function lgChips(id, sel, counts, multi) {
    return '<div class="chips lg-pickrow" id="' + id + '" data-multi="' + (multi ? 1 : 0) + '">' + FEELS.map(function (p) {
      var on = sel.indexOf(p[0]) >= 0, n = counts && counts[p[0]];
      return '<button type="button" class="chip pick' + (on ? ' on' : '') + '" data-v="' + p[0] + '" aria-pressed="' + on + '">' + p[1] + (n ? ' <small class="num">' + n + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function lgClean(f) {
    var o = {}; Object.keys(f).forEach(function (k) {
      var v = f[k];
      if (v === '' || v === null || v === undefined) return;
      if (Array.isArray(v)) { if (v.length) o[k] = v; return; }
      if (typeof v === 'object') { var s = lgClean(v); if (Object.keys(s).length) o[k] = s; return; }
      o[k] = v;
    });
    return o;
  }
  function lgHasContent(type, f) {
    var g = Object.assign({}, f); if (type === 'moment') delete g.time;
    return Object.keys(lgClean(g)).length > 0;
  }

  function openLogEditor(type, date, id) {
    var ex = id ? logs.entries[id] : null; if (ex && ex.deleted) ex = null;
    var meta = LT[type], f = ex ? ex.fields : {}, cur = ex ? ex.date : date, today = S.localToday(), dirty = false, prefilled = false;
    var counts = type === 'weekly' ? weekCounts(cur) : null, trigSel = f.triggers || [];
    if (type === 'weekly' && !ex) {
      trigSel = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3); prefilled = trigSel.length > 0;
    }
    var body = '';
    if (type === 'moment') {
      var bc = f.bodyCheck || 0, tm = ex ? (f.time || '') : (cur === today ? nowHHMM() : '');
      body += '<div class="lg-two"><div class="lg-f"><label for="lg-time">Time</label><input id="lg-time" type="time" class="lg-in" value="' + esc(tm) + '"></div>' +
        '<div class="lg-f"><label for="lg-place">Place</label><input id="lg-place" class="lg-in" maxlength="120" autocomplete="off" placeholder="Kitchen" value="' + esc(f.place || '') + '"></div></div>' +
        '<div class="lg-f"><label id="lg-bc-l">Body check</label><div class="lg-hint">Is your stomach hungry, or does your mouth just want something?</div>' +
        '<div class="lg-seg5" role="group" aria-labelledby="lg-bc-l">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-v="' + n + '" class="' + (bc === n ? 'on' : '') + '" aria-pressed="' + (bc === n) + '">' + n + '</button>'; }).join('') + '</div>' +
        '<div class="lg-ends"><span>1 = not at all</span><span>5 = very hungry</span></div></div>' +
        '<div class="lg-f"><label>What I felt just before</label><div class="lg-hint">Pick all that apply.</div>' + lgChips('lg-felt', feltList(f), null, true) +
        '<div class="lg-other hide" id="lg-other-wrap"><label for="lg-other">What were you feeling?</label><input id="lg-other" class="lg-in" maxlength="80" autocomplete="off" placeholder="In your own words" value="' + esc(f.feltOther || '') + '"></div></div>' +
        lgTextField('lg-did', 'What I did', f.did, { area: true, ph: 'What happened next' }) + lgTextField('lg-try', 'What I\'ll try next time', f.tryNext, { ph: 'One small thing' });
    } else if (type === 'evening') {
      var it = f.ifThen || {};
      body += '<div class="lg-note">One per day. About 2 minutes.</div>' + lgTextField('lg-new', 'One new thing I added today', f.newThing, { hint: 'A food, recipe, or ingredient.' }) +
        '<div class="lg-f lg-ifthen"><label>Tomorrow\'s if-then rule</label><div class="lg-pair"><span>If</span><input id="lg-if" class="lg-in" maxlength="200" autocomplete="off" placeholder="I get home hungry" value="' + esc(it.if || '') + '" aria-label="If this happens"></div>' +
        '<div class="lg-pair"><span>I will, first</span><input id="lg-then" class="lg-in" maxlength="200" autocomplete="off" placeholder="Drink water and sit down" value="' + esc(it.then || '') + '" aria-label="I will do this first"></div></div>' +
        lgTextField('lg-well', 'One thing that went well', f.wentWell);
    } else {
      body += '<div class="lg-note" id="lg-cover"></div><div class="lg-f"><label>Triggers that showed up most</label><div class="lg-hint" id="lg-trighint"></div><div id="lg-trig">' + lgChips('lg-felt', trigSel, counts, true) + '</div></div>' +
        lgTextField('lg-tnote', 'Anything else that set it off', f.triggersNote, { ph: 'Optional' }) +
        lgTextField('lg-worked', 'What worked', f.worked, { area: true }) + lgTextField('lg-didnt', 'What didn\'t', f.didnt, { area: true }) +
        lgTextField('lg-change', 'One change for next week', f.change) + lgTextField('lg-tryfood', 'One new food or recipe to try', f.tryFood);
    }
    var dlabel = type === 'weekly' ? 'Week ending' : '';
    openSheet(
      '<div class="lg-top"><button class="iconbtn" id="lg-back" aria-label="Back">' + IC.left + '</button><h2>' + meta.title + '</h2></div>' +
      '<div class="lg-discard hide" id="lg-discard"><span>Discard what you typed?</span><span><button class="btn small danger" id="lg-drop">Discard</button> <button class="btn small" id="lg-keep">Keep editing</button></span></div>' +
      '<div class="lg-datebar"><span id="lg-dl"></span><span class="lg-calwrap"><button type="button" class="lg-change" id="lg-chdate">Change</button><input type="date" id="lg-d" class="ghost-date" min="' + MINDATE + '" max="' + today + '" value="' + cur + '" tabindex="-1" aria-hidden="true"></span></div>' +
      body + '<div class="ferr hide" id="lg-err"></div>' +
      '<div class="lg-savebar"><button class="btn primary block" id="lg-save">' + (ex ? 'Update' : 'Save') + ' ' + meta.title.toLowerCase() + '</button>' + (ex ? '<button class="btn danger block" id="lg-del" style="margin-top:10px">Delete this log</button>' : '') + '</div>',
      function (el) {
        var err = $('#lg-err', el);
        function setDate() {
          $('#lg-dl', el).textContent = (dlabel ? dlabel + ' ' : '') + fdow(cur, true);
          if (type === 'weekly') {
            $('#lg-cover', el).textContent = 'Covers ' + fdate(S.dayStr(S.dayNum(cur) - 6)) + ' to ' + fdate(cur) + '. One per week. About 10 minutes.';
          }
        }
        function hint() {
          if (type !== 'weekly') return;
          var h = $('#lg-trighint', el), any = Object.keys(counts).length;
          h.textContent = any ? 'The small number is how often it showed up in your moment logs this week.' + (prefilled ? ' The top ones are picked for you. Change freely.' : '') : 'No moment logs with a feeling this week.';
        }
        setDate(); hint();
        function syncOther(focus) {
          var w = $('#lg-other-wrap', el); if (!w) return;
          var on = !!$('#lg-felt .pick[data-v="other"].on', el); w.classList.toggle('hide', !on);
          if (on && focus) $('#lg-other', el).focus();
        }
        syncOther(false);
        $$('.lg-in[maxlength]', el).forEach(function (inp) {
          var c = document.createElement('div'); c.className = 'lg-count hide'; inp.insertAdjacentElement('afterend', c);
          var max = +inp.getAttribute('maxlength');
          var upd = function () {
            var left = max - inp.value.length;
            if (left <= Math.max(10, max * 0.2)) { c.textContent = left + ' left'; c.classList.remove('hide'); c.classList.toggle('lim', left <= Math.max(3, max * 0.05)); } else c.classList.add('hide');
          };
          inp.addEventListener('input', upd); upd();
        });
        el.addEventListener('input', function () { dirty = true; });
        el.addEventListener('click', function (e) {
          var pk = e.target.closest('.pick'), sg = e.target.closest('.lg-seg5 button');
          if (pk && el.contains(pk)) {
            dirty = true; var row = pk.parentNode, multi = row.getAttribute('data-multi') === '1', was = pk.classList.contains('on');
            if (!multi) $$('.pick', row).forEach(function (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
            pk.classList.toggle('on', !was); pk.setAttribute('aria-pressed', String(!was));
            if (type === 'moment' && row.id === 'lg-felt') syncOther(pk.dataset.v === 'other' && !was);
          } else if (sg) {
            dirty = true; var was2 = sg.classList.contains('on');
            $$('.lg-seg5 button', el).forEach(function (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
            sg.classList.toggle('on', !was2); sg.setAttribute('aria-pressed', String(!was2));
          }
        });
        $('#lg-chdate', el).addEventListener('click', function () { var i = $('#lg-d', el); try { i.showPicker(); } catch (e) { i.focus(); i.click(); } });
        $('#lg-d', el).addEventListener('change', function (e) {
          var v = e.target.value; if (!v || v > today || v < MINDATE) { e.target.value = cur; return; }
          cur = v; dirty = true; setDate();
          if (type === 'weekly') {
            var keep = $$('#lg-trig .pick.on', el).map(function (b) { return b.dataset.v; }); counts = weekCounts(cur); prefilled = false;
            $('#lg-trig', el).innerHTML = lgChips('lg-felt', keep, counts, true); hint();
          }
        });
        function back() { if (!dirty) { closeSheet(); return; } $('#lg-discard', el).classList.remove('hide'); $('#lg-drop', el).focus(); }
        $('#lg-back', el).addEventListener('click', back);
        $('#lg-drop', el).addEventListener('click', closeSheet);
        $('#lg-keep', el).addEventListener('click', function () { $('#lg-discard', el).classList.add('hide'); });
        function g(i) { var x = $('#' + i, el); return x ? x.value.trim() : ''; }
        function picked() { return $$('#lg-felt .pick.on', el).map(function (b) { return b.dataset.v; }); }
        function collect() {
          if (type === 'moment') { var b = $('.lg-seg5 button.on', el); return { time: g('lg-time'), place: g('lg-place'), bodyCheck: b ? +b.dataset.v : null, felt: picked(), feltOther: $('#lg-felt .pick[data-v="other"].on', el) ? g('lg-other') : '', did: g('lg-did'), tryNext: g('lg-try') }; }
          if (type === 'evening') return { newThing: g('lg-new'), ifThen: { if: g('lg-if'), then: g('lg-then') }, wentWell: g('lg-well') };
          return { triggers: picked(), triggersNote: g('lg-tnote'), worked: g('lg-worked'), didnt: g('lg-didnt'), change: g('lg-change'), tryFood: g('lg-tryfood') };
        }
        function fail(m) { err.textContent = m; err.classList.remove('hide'); err.scrollIntoView({ block: 'nearest' }); }
        $('#lg-save', el).addEventListener('click', function () {
          var raw = collect();
          if (!lgHasContent(type, raw)) { fail('Fill in at least one field.'); return; }
          if (cur > today || cur < MINDATE) { fail('Pick a date between 2000 and today.'); return; }
          var dup = meta.one ? findOne(type, cur) : null;
          if (dup && (!ex || dup.id !== ex.id)) { fail('There is already ' + (type === 'weekly' ? 'a weekly review for that week ending' : 'an evening log for') + ' ' + fdow(cur) + '. Close this and open it from the list.'); return; }
          var now = Date.now(), fields = lgClean(raw), prev = ex ? JSON.parse(JSON.stringify(ex)) : null;
          var entry = ex ? Object.assign({}, ex, { date: cur, fields: fields, updated: now }) : { id: newId(), type: type, date: cur, created: now, updated: now, fields: fields };
          logs.entries[entry.id] = entry; persistLogs(); ui.ld = cur; closeSheet(); render();
          toast(meta.title + (ex ? ' updated' : ' saved'), 'Undo', function () {
            logs.entries[entry.id] = prev ? Object.assign({}, prev, { updated: Date.now() }) : tombstone(entry); persistLogs(); render();
          });
          if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e2) { /* ignore */ } }
        });
        var del = $('#lg-del', el);
        if (del) del.addEventListener('click', function () {
          var prev = JSON.parse(JSON.stringify(ex)); logs.entries[ex.id] = tombstone(ex); persistLogs(); closeSheet(); render();
          toast('Deleted ' + meta.title.toLowerCase(), 'Undo', function () { logs.entries[prev.id] = Object.assign({}, prev, { updated: Date.now() }); persistLogs(); render(); });
        });
        if (!ex) { var first = $('.lg-in, .pick', el); if (first && type !== 'moment') first.focus({ preventScroll: true }); }
      }, { full: true, onScrim: function () { var b = $('#lg-back'); if (b) b.click(); } });
  }

  // logs.json lives next to the weights file in the same private repo
  function logsPath() { return (sync.path || 'data.json').replace(/[^\/]*$/, '') + 'logs.json'; }
  function logsUrl() { return 'https://api.github.com/repos/' + encodeURIComponent(sync.owner) + '/' + encodeURIComponent(sync.repo) + '/contents/' + logsPath().split('/').map(encodeURIComponent).join('/'); }
  function ghGetLogs() {
    return fetch(logsUrl(), { headers: ghHeaders(), cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return { list: [], sha: null };
      if (!r.ok) throw ghErr(r);
      return r.json().then(function (j) {
        if (Array.isArray(j)) throw mkErr('logs.json is a folder in your repo. Rename or remove it.', true);
        var textP = j.content && j.encoding !== 'none' ? Promise.resolve(b64dec(j.content)) :
          (j.size > 0 ? fetch(logsUrl(), { headers: Object.assign({}, ghHeaders(), { 'Accept': 'application/vnd.github.raw+json' }), cache: 'no-store' }).then(function (rr) { if (!rr.ok) throw ghErr(rr); return rr.text(); }) : Promise.resolve(''));
        return textP.then(function (text) {
          var list = [];
          if (text.trim()) {
            try { list = JSON.parse(text); } catch (e) { throw mkErr('logs.json in your repo is not valid. Open it on GitHub and fix or delete it, then sync again.', true); }
            if (!Array.isArray(list)) throw mkErr('logs.json in your repo does not look like Roop logs. Rename or delete it.', true);
          }
          return { list: list, sha: j.sha };
        });
      });
    });
  }
  function logsToList(m) {
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.created - b.created; });
  }
  function ghPutLogs(sha, list) {
    var body = { message: 'logs ' + new Date().toISOString(), content: b64enc(JSON.stringify(list, null, 1)) };
    if (sha) body.sha = sha;
    return fetch(logsUrl(), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()), body: JSON.stringify(body) }).then(function (r) {
      if (r.status === 409 || r.status === 422) return 409;
      if (!r.ok) throw ghErr(r);
      return 200;
    });
  }
  // Merge by id (newest edit wins), then write the file so it matches the app. Two devices never overwrite each other.
  function syncLogs() {
    if (DEMO) return Promise.resolve();
    var attempt = 0;
    var step = function () {
      return ghGetLogs().then(function (r) {
        var remote = {}; (r.list || []).forEach(function (e) { if (e && e.id) remote[e.id] = e; });
        remote = cleanLogs(remote);
        var before = logsCanon(logs.entries);
        logs.entries = cleanLogs(mergeLogs(logs.entries, remote));
        if (logsCanon(logs.entries) !== before) { persistLogs(false); if (ui.tab === 'logs' && !$('#scrim')) render(); }
        if (logsCanon(remote) === logsCanon(logs.entries) && (r.sha || !Object.keys(logs.entries).length)) return 200;
        return ghPutLogs(r.sha, logsToList(logs.entries));
      }).then(function (code) {
        if (code === 409 && attempt++ < 2) return step();
        if (code === 409) throw mkErr('Sync conflict, will retry', false);
        sync.logsLast = Date.now(); saveSync();
      });
    };
    return step();
  }
  // Progress is one tab holding two views: Trends (charts, readings) and Insights (forecast, patterns).
  function viewProgress(A) {
    if (!A.series || !A.series.length) return emptyState('Progress');
    var h = header('Progress');
    h += '<div class="seg prog-seg" role="tablist" aria-label="Progress view">' +
      ['trends', 'insights'].map(function (k) { return '<button role="tab" data-tab="' + k + '" aria-selected="' + (ui.ptab === k) + '" class="' + (ui.ptab === k ? 'on' : '') + '">' + (k === 'trends' ? 'Trends' : 'Insights') + '</button>'; }).join('') + '</div>';
    inProgress = true;
    try { h += (ui.ptab === 'insights' ? viewInsights : viewTrends)(A); } finally { inProgress = false; }
    return h;
  }
  var VIEWS = { summary: viewSummary, progress: viewProgress, logs: viewLogs, settings: viewSettings };

  function render() {
    var A = lastA || analyze(), v = $('#view'), c = $('#content');
    var y = window.scrollY, cy = c ? c.scrollTop : 0;
    builders = {};
    v.innerHTML = VIEWS[ui.tab](A);
    $$('.tab[data-tab]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === ui.tab); });
    markDates(); hints(); drawCharts(); C.animateRings(v); updateChip(); updateWhatIf();
    window.scrollTo(0, y); if (c) c.scrollTop = cy;
  }
  function hints() { $$('#view input[id^="f-"], #view input[id^="y-"]').forEach(function (el) { el.setAttribute('enterkeyhint', 'done'); }); }
  function markDates() { $$('input[type=date]').forEach(function (el) { el.classList.toggle('is-empty', !el.value); }); }
  function updateWhatIf() {
    var el = $('#wi'); if (!el) return;
    var out = $('#wi-out'), rate = fromDsp(parseFloat(el.value)), level = +el.dataset.level, goal = +el.dataset.goal, last = +el.dataset.last, tgt = +el.dataset.target;
    var days = (level - goal) / (rate / 7), v = $('#wi-v');
    if (v) v.textContent = dsp(rate).toFixed(2) + ' ' + unit() + '/wk';
    el.setAttribute('aria-valuetext', dsp(rate).toFixed(2) + ' ' + unit() + ' per week');
    out.textContent = (v ? 'Goal ' : dsp(rate).toFixed(2) + ' ' + unit() + '/wk reaches goal ') + (days > 730 ? 'more than 2 years away' : 'around ' + fdate(S.dayStr(last + Math.ceil(days)), true) + ' (' + plural(Math.ceil(days / 7), 'week') + ')') +
      (tgt ? (rate >= tgt * 0.995 ? '. At or above your ' : '. Below your ') + dsp(tgt).toFixed(2) + ' ' + unit() + '/wk target.' : '');
  }

  /* ---------------------------------------------------------------- events */
  function goTab(t) { if (t === 'trends' || t === 'insights') { ui.ptab = t; t = 'progress'; } ui.tab = t; ui.showAll = false; ui.showAllBody = false; ui.lshow = 20; render(); window.scrollTo(0, 0); var c = $('#content'); if (c) c.scrollTop = 0; }
  document.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-toast]'); if (tb) { var fn = toastFn; $('#toast').classList.remove('show'); toastFn = null; if (fn) fn(); return; }
    var tp = e.target.closest('[data-theme-pick]'); if (tp) { var pk = tp.dataset.themePick; applyTheme(pk); render(); var again2 = $('.daynight [data-theme-pick="' + pk + '"]') || $('.theme-opt[data-theme-pick="' + pk + '"]'); if (again2) again2.focus({ preventScroll: true }); return; }
    var t = e.target.closest('[data-action],[data-tab],[data-range]'); if (!t) return;
    if (t.dataset.tab) { goTab(t.dataset.tab); return; }
    if (t.dataset.range) { ui.range = t.dataset.range; ui.fresh = true; render(); return; }
    var a = t.dataset.action;
    if (a === 'log') openLog();
    else if (a === 'rd') { ui.rd = !ui.rd; render(); }
    else if (a === 'wsel') { ui.wsel = ui.wsel === t.dataset.d ? null : t.dataset.d; render(); }
    else if (a === 'bsel') { ui.bsel = t.dataset.k; render(); var bs = $('[data-action="bsel"][data-k="' + t.dataset.k + '"]'); if (bs) bs.focus({ preventScroll: true }); }
    else if (a === 'babout') { ui.babout = !ui.babout; render(); var ba = $('[data-action="babout"]'); if (ba) ba.focus({ preventScroll: true }); }
    else if (a === 'bopen') { ui.bopen = ui.bopen === t.dataset.k ? null : t.dataset.k; render(); var bb = $('[data-action="bopen"][data-k="' + t.dataset.k + '"]'); if (bb) bb.focus({ preventScroll: true }); }
    else if (a === 'whrcut') { state.settings.whrCut = t.dataset.v; state.st = Date.now(); persist(); render(); var wb = $('[data-action="whrcut"][data-v="' + t.dataset.v + '"]'); if (wb) wb.focus({ preventScroll: true }); }
    else if (a === 'theme-toggle') { applyTheme(theme === 'dark' ? 'light' : 'dark'); render(); var tb2 = $('[data-action="theme-toggle"]'); if (tb2) tb2.focus({ preventScroll: true }); }
    else if (a === 'sheet-weight') { closeSheet(); openLog(); }
    else if (a === 'sheet-body') { closeSheet(); openBody(); }
    else if (a === 'sheet-cal') { closeSheet(); openCal(); }
    else if (a === 'cal') openCal(t.dataset.date);
    else if (a === 'cal-day') { ui.cday = ui.cday === t.dataset.d ? null : t.dataset.d; render(); var cb2 = $('[data-action="cal-day"][data-d="' + t.dataset.d + '"]'); if (cb2) cb2.focus({ preventScroll: true }); }
    else if (a === 'cal-prev' || a === 'cal-next') { var mm = calMonth(); mm.setUTCMonth(mm.getUTCMonth() + (a === 'cal-prev' ? -1 : 1)); ui.cmonth = mm.toISOString().slice(0, 7); ui.cday = null; render(); }
    else if (a === 'body') openBody(t.dataset.date);
    else if (a === 'showallbody') { ui.showAllBody = !ui.showAllBody; render(); }
    else if (a === 'fc') { ui.fc = !ui.fc; ui.fresh = ui.fc; render(); }
    else if (a === 'edit') openLog(t.dataset.date);
    else if (a === 'del') deleteEntry(t.dataset.date);
    else if (a === 'showall') { ui.showAll = !ui.showAll; render(); }
    else if (a === 'pick-import') $('#file-import').click();
    else if (a === 'pick-restore') $('#file-restore').click();
    else if (a === 'export-csv') exportCSV();
    else if (a === 'export-xlsx') exportXLSX();
    else if (a === 'backup') backup();
    else if (a === 'clear-date') { var gdI = $('#f-gd'); if (gdI) { gdI.value = ''; markDates(); saveProfile(); } }
    else if (a === 'to-maintain') {
      state.settings.mode = 'maintain'; state.settings.goalDate = ''; state.st = Date.now(); persist(); analyze(); render(); toast('Now keeping weight steady around ' + fw(state.settings.goalKg) + ' ' + unit());
    }
    else if (a === 'erase') {
      openSheet('<h2>Erase all readings?</h2><div class="sub">This clears every weight reading, body measurement and calorie total on this device, and the sync file in your repo is overwritten with an empty one. Older versions stay in the private repo git history until you delete the repo. A backup file first is a good idea.</div>' +
        '<div class="row-btns"><button class="btn danger" id="erase-go">Erase everything</button><button class="btn" id="erase-no">Cancel</button></div>', function (el) {
        $('#erase-no', el).addEventListener('click', closeSheet);
        $('#erase-go', el).addEventListener('click', function () { slowGo(this, 'Erasing…', function () {
          var now = Date.now(); Object.keys(state.entries).forEach(function (k) { state.entries[k] = { kg: 0, t: now, del: true }; });
          Object.keys(state.body || {}).forEach(function (k) { state.body[k] = { w: null, h: null, t: now, del: true }; });
          Object.keys(state.cal || {}).forEach(function (k) { state.cal[k] = { k: 0, b: 0, t: now, del: true }; });
          persist(); closeSheet(); analyze(); render(); toast('All readings erased');
        }); });
      });
    }
    else if (a === 'lg-day') { ui.ld = t.dataset.d; render(); }
    else if (a === 'lg-prev') { ui.lend = S.dayStr(S.dayNum(ui.lend || S.localToday()) - 7); render(); }
    else if (a === 'lg-next') { var tn2 = S.dayNum(S.localToday()); ui.lend = S.dayStr(Math.min(tn2, S.dayNum(ui.lend || S.localToday()) + 7)); render(); }
    else if (a === 'lg-cal') { var gi = $('#lg-date'); if (gi) { try { gi.showPicker(); } catch (e3) { gi.focus(); gi.click(); } } }
    else if (a === 'lg-add') { var ty = t.dataset.type, dd = ui.ld || S.localToday(), exl = LT[ty].one ? findOne(ty, dd) : null; openLogEditor(ty, dd, exl ? exl.id : null); }
    else if (a === 'lg-open') { var le = logs.entries[t.dataset.id]; if (le && !le.deleted) openLogEditor(le.type, le.date, le.id); }
    else if (a === 'lg-filter') { ui.lf = t.dataset.f; ui.lshow = 20; render(); }
    else if (a === 'lg-more') { ui.lshow = (ui.lshow || 20) + 20; render(); }
    else if (a === 'erase-logs') {
      openSheet('<h2>Erase all logs?</h2><div class="sub">This clears every moment log, evening log and weekly review on this device. The next sync clears them in your repo too. Older versions stay in the private repo git history until you delete the repo.</div>' +
        '<div class="row-btns"><button class="btn danger" id="elog-go">Erase all logs</button><button class="btn" id="elog-no">Cancel</button></div>', function (el) {
        $('#elog-no', el).addEventListener('click', closeSheet);
        $('#elog-go', el).addEventListener('click', function () { slowGo(this, 'Erasing…', function () {
          Object.keys(logs.entries).forEach(function (k) { logs.entries[k] = tombstone(logs.entries[k]); });
          persistLogs(); closeSheet(); render(); toast('All logs erased');
        }); });
      });
    }
    else if (a === 'sync-on') saveSyncForm();
    else if (a === 'sync-off') { sync.on = false; sync.token = ''; saveSync(); setStatus('Disconnected. Local data kept.'); render(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target, id = t.id || '';
    if (id === 'f-u') {
      var nu = t.value;
      if (!saveProfile()) { t.value = unit(); return; }
      state.settings.unit = nu; state.st = Date.now(); persist(); analyze(); render(); return;
    }
    if (id === 'f-hu') { state.settings.hunit = t.value; state.st = Date.now(); persist(); render(); return; }
    if (id === 'f-m') {
      var m = t.value === 'maintain'; $('#row-gd').classList.toggle('hide', m); $('#row-band').classList.toggle('hide', !m);
      $('#f-g-l').textContent = (m ? 'Target weight' : 'Goal weight') + ' (' + unit() + ')';
    }
    if (id.indexOf('f-') === 0) { saveProfile(); return; }
    if (id.indexOf('y-') === 0) { var key = { 'y-o': 'owner', 'y-r': 'repo', 'y-p': 'path', 'y-t': 'token' }[id]; if (key) { sync[key] = t.value.trim(); if (key === 'path' && !sync.path) sync.path = 'data.json'; saveSync(); } }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'wi') updateWhatIf(); if (e.target.type === 'date') markDates(); });
  document.addEventListener('change', function (e) { if (e.target.type === 'date') markDates(); });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'lg-date') return;
    var v = e.target.value, today = S.localToday();
    if (!v || v > today || v < MINDATE) return;
    ui.ld = v; ui.lend = S.dayStr(Math.min(S.dayNum(today), S.dayNum(v) + 3)); render();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { var gb = $('#scrim .sheet.full #lg-back'); if (gb) gb.click(); else closeSheet(); return; }
    if (e.key === 'Tab' && $('#scrim')) {
      var f = $$('button, input, select, textarea, [href]', $('#scrim')).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (f.length) {
        var first = f[0], last = f[f.length - 1];
        if (!$('#scrim').contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !$('#scrim')) {
      var iid = e.target.id || '';
      if (iid.indexOf('f-') === 0) { e.preventDefault(); saveProfile(); return; }
      if (iid.indexOf('y-') === 0) { e.preventDefault(); saveSyncForm(); return; }
    }
    var tag = (e.target.tagName || '').toLowerCase();
    if ((e.key === 'l' || e.key === 'L') && !e.metaKey && !e.ctrlKey && !e.altKey && tag !== 'input' && tag !== 'select' && tag !== 'textarea' && !$('#scrim')) { e.preventDefault(); openLog(); }
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { pull(); pullLogs(); analyze(); render(); doSync(); } });
  window.addEventListener('storage', function (e) {
    if (e.key === LKEY) { if (pullLogs() && ui.tab === 'logs' && !$('#scrim')) render(); return; }
    if (e.key !== KEY || !pull()) return;
    analyze();
    var ae = document.activeElement;
    if (ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName) && $('#view').contains(ae)) return; // do not wipe a half-typed form
    render();
  });

  function init() {
    ['import', 'restore'].forEach(function (k) {
      var f = document.createElement('input'); f.type = 'file'; f.id = 'file-' + k; f.className = 'hide';
      f.accept = k === 'import' ? '.xlsx,.xls,.csv,.txt,.json' : '.json';
      f.addEventListener('change', function () { if (f.files[0]) { if (k === 'import') handleImportFile(f.files[0]); else restoreBackup(f.files[0]); } f.value = ''; });
      document.body.appendChild(f);
    });
    analyze(); render();
    // charts are drawn at real pixel width, so redraw when the window or frame changes size
    var c = $('#content'); lastW = c.clientWidth;
    var pending = false, onSize = function () {
      var w = c.clientWidth; if (Math.abs(w - lastW) < 2 || pending) return; lastW = w; pending = true;
      requestAnimationFrame(function () { pending = false; drawCharts(); });
    };
    if (window.ResizeObserver) new ResizeObserver(onSize).observe(c); else window.addEventListener('resize', onSize);
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && !DEMO) {
      var hadSW = !!navigator.serviceWorker.controller, reloaded = false;
      // when a new version takes over, reload once so you are never stuck on old files
      navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadSW && !reloaded) { reloaded = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) { r.update(); }).catch(function () { /* offline cache is optional */ });
    }
    doSync();
    var dayNow = S.localToday();
    setInterval(function () { var d2 = S.localToday(); if (d2 !== dayNow) { dayNow = d2; analyze(); render(); } }, 60000);
  }
  init();
  window.__wt = { state: function () { return state; }, setTab: function (t) { goTab(t); }, ui: ui, render: render, analyze: function () { return lastA; }, rerun: function () { return analyze(); } };
})();
