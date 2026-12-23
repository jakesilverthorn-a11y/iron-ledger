/* ===== recap (week / month / year), records and easy weeks ===== */

/* every new best, in order: a session that beat everything before it on that exercise (the first time on a lift doesn't count) */
function prTimeline(W) {
  var best = {}, out = [];
  W.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (w) {
    var seen = {};
    w.ex.forEach(function (e) {
      var x = BYNAME[e.n]; if (!x || isDist(x) || x.c === 'stretching') return;
      var b = sessionBest(x, e.sets, w.t); if (b > (seen[e.n] || 0)) seen[e.n] = b;
    });
    Object.keys(seen).forEach(function (n) {
      if (best[n] > 0 && seen[n] > best[n] * 1.0001) out.push({ n: n, t: w.t, v: seen[n], prev: best[n] });
      if (!(best[n] >= seen[n])) best[n] = seen[n];
    });
  });
  return out;
}
function recapSpan(kind, back) {   // the period 'back' steps before now
  var n = new Date(), a, b, name;
  if (kind === 'week') { a = weekStart(Date.now()); for (var i = 0; i < back; i++) a = weekStart(a - 3 * DAY); b = weekStart(a + 10 * DAY); name = back === 0 ? 'This week' : back === 1 ? 'Last week' : 'Week of ' + fmtDate(a); }
  else if (kind === 'month') { a = new Date(n.getFullYear(), n.getMonth() - back, 1); b = new Date(n.getFullYear(), n.getMonth() - back + 1, 1).getTime(); name = MON_FULL(a.getMonth()) + (a.getFullYear() !== n.getFullYear() ? ' ' + a.getFullYear() : ''); a = a.getTime(); }
  else { var y = n.getFullYear() - back; a = new Date(y, 0, 1).getTime(); b = new Date(y + 1, 0, 1).getTime(); name = 'Your ' + y; }
  return { a: a, b: b, name: name };
}
function recapData(W, kind, back, prs) {
  var P = recapSpan(kind, back), L = W.filter(function (w) { return w.t >= P.a && w.t < P.b; }), ms = weekSets(L, P.a, P.b), ex = {}, r = { span: P, kind: kind, back: back, n: L.length, sets: 0, vol: 0, dur: 0, km: 0 };
  L.forEach(function (w) {
    r.sets += workoutSets(w); r.vol += workoutVolume(w); r.dur += w.dur || 0;
    var one = {}; w.ex.forEach(function (e) { var x = BYNAME[e.n]; if (!x) return; if (isDist(x)) r.km += distTotals(e.sets).d; if (x.c !== 'stretching' && !one[e.n]) { one[e.n] = 1; ex[e.n] = (ex[e.n] || 0) + 1; } });
  });
  r.days = daysTrained(L, P.a, P.b);
  r.mus = GROUPS.map(function (g) { return { g: g, v: ms[g] }; }).filter(function (m) { return m.v > 0; }).sort(function (a, b) { return b.v - a.v; });
  r.top = Object.keys(ex).sort(function (a, b) { return ex[b] - ex[a]; }).slice(0, 3).map(function (n) { return { n: n, c: ex[n] }; });
  // one line per lift: from where it stood before the period to its best in it
  var by = {}; (prs || prTimeline(W)).forEach(function (p) { if (p.t < P.a || p.t >= P.b) return; if (!by[p.n]) by[p.n] = { n: p.n, prev: p.prev, v: p.v, t: p.t }; else { by[p.n].v = p.v; by[p.n].t = p.t; } });
  r.prs = Object.keys(by).map(function (n) { var p = by[n]; p.up = (p.v / p.prev - 1) * 100; return p; }).sort(function (a, b) { return b.up - a.up; });
  return r;
}
function recMetric(n, v) { var x = BYNAME[n]; return isTimed(x) ? Math.round(v) + ' s' : isBW(x) ? Math.round(v) + ' reps' : toDisp(v, unit()) + ' ' + uLabel() + loadSuffix(BYNAME[n]); }
function recapDelta(now, was, kind) {
  if (!was) return '';
  var d = Math.round((now / was - 1) * 100); if (!d) return 'same as the ' + kind + ' before';
  return (d > 0 ? '+' : '−') + Math.abs(d) + '% vs the ' + kind + ' before';
}
function hoursTxt(sec) { var m = Math.round(sec / 60); return m < 60 ? m + ' min' : (Math.round(m / 6) / 10) + ' h'; }
function recapSheet(kind, back) {
  U.recap = { k: kind, b: back };
  var W = realWorkouts(), prs = prTimeline(W), r = recapData(W, kind, back, prs), p = recapData(W, kind, back + 1, prs), first = W.length ? W[0].t : Date.now();
  var fair = back > 0;   // a period still under way isn't compared with a finished one
  var seg = '<div class="seg" role="group" aria-label="Recap length">' + [['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(function (k) { return '<button aria-pressed="' + (kind === k[0]) + '" data-act="rcKind" data-k="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>';
  var nav = '<div class="row" style="gap:10px"><button class="btn small ghost" data-act="rcMove" data-d="1" aria-label="Earlier"' + (r.span.a <= first ? ' disabled' : '') + '>‹</button><div class="grow" style="text-align:center;font-weight:600">' + esc(r.span.name) + '</div><button class="btn small ghost" data-act="rcMove" data-d="-1" aria-label="Later"' + (back ? '' : ' disabled') + '>›</button></div>';
  var body;
  if (!r.n) body = '<div class="empty"><h3>No workouts</h3>Nothing logged in this ' + kind + '.</div>';
  else {
    var tile = function (v, l, sub) { return '<div class="rctile"><div class="num">' + v + '</div><div class="note">' + l + '</div>' + (sub ? '<div class="rcsub">' + sub + '</div>' : '') + '</div>'; };
    var mx = r.mus.length ? r.mus[0].v : 1;
    body = '<div class="rcgrid">' + tile(r.n, r.n === 1 ? 'workout' : 'workouts', fair ? recapDelta(r.n, p.n, kind) : '') + tile(hoursTxt(r.dur), 'training', fair ? recapDelta(r.dur, p.dur, kind) : '') + tile(r.sets, 'sets', fair ? recapDelta(r.sets, p.sets, kind) : '') + tile(volDisp(r.vol), uLabel() + ' moved', fair ? recapDelta(r.vol, p.vol, kind) : '') + '</div>' +
      (r.km > 0 ? '<div class="note">Plus ' + dToDisp(r.km) + ' ' + dU() + ' of cardio.</div>' : '') +
      '<div class="section"><h3 style="font-size:20px">New bests' + (r.prs.length ? ' · ' + r.prs.length : '') + '</h3>' + (r.prs.length ? '<div>' + r.prs.slice(0, 6).map(function (q) { return '<button class="lrow" style="width:100%;text-align:left" data-act="openLift" data-n="' + esc(q.n) + '"><span class="grow">' + esc(q.n) + '</span><span class="num" style="font-size:18px">' + recMetric(q.n, q.v) + '</span>' + deltaHTML(q.up, '%') + '</button>'; }).join('') + '</div>' + (r.prs.length > 6 ? '<div class="note">and ' + (r.prs.length - 6) + ' more</div>' : '') : '<div class="note">None in this ' + kind + '.</div>') + '</div>' +
      (r.mus.length ? '<div class="section"><h3 style="font-size:20px">What you trained</h3><div class="wsl">' + r.mus.slice(0, 6).map(function (m) { return '<div class="wsrow"><span class="wsn">' + m.g + '</span><span class="wsbar"><i class="v ok" style="width:' + (m.v / mx * 100) + '%"></i></span><span class="num wsv">' + Math.round(m.v) + '</span><span class="wsp faint">sets</span></div>'; }).join('') + '</div></div>' : '') +
      (r.top.length && kind !== 'week' ? '<div class="note">Done most: ' + r.top.map(function (t) { return esc(t.n) + ' (' + t.c + '×)'; }).join(', ') + '.</div>' : '') +
      '<button class="btn primary block" data-act="rcShare">Share as a picture</button>';
  }
  openSheet('Recap', seg + nav + body);
}
/* a card on Train: last week's recap on Monday and Tuesday, and the year's from mid December to mid January */
function recapPrompt() {
  var W = realWorkouts(); if (!W.length || S.draft) return '';
  var d = new Date(), m = d.getMonth(), day = d.getDate(), hid = S.settings.rcHide || {};
  var yb = m === 11 && day >= 15 ? 0 : m === 0 && day <= 15 ? 1 : -1;
  if (yb >= 0) {
    var y = d.getFullYear() - yb, sp = recapSpan('year', yb), n = W.filter(function (w) { return w.t >= sp.a && w.t < sp.b; }).length;
    if (n >= 5 && hid.y !== y) return rcCard('Your ' + y + ' in the gym', n + ' workouts so far. See your totals and new bests.', 'year', yb, 'y', y);
  }
  if ((d.getDay() + 6) % 7 <= 1) {
    var lw = recapSpan('week', 1), k = W.filter(function (w) { return w.t >= lw.a && w.t < lw.b; }).length;
    if (k && hid.w !== lw.a) return rcCard('Last week\'s recap', k + ' workout' + (k > 1 ? 's' : '') + '. See how it compared.', 'week', 1, 'w', lw.a);
  }
  return '';
}
function rcCard(t, s, kind, back, hk, hv) {
  return '<div class="card row rccard" style="gap:12px"><button class="grow" style="text-align:left" data-act="rcOpen" data-k="' + kind + '" data-b="' + back + '"><div class="xname">' + esc(t) + '</div><div class="xmeta">' + esc(s) + '</div></button><button class="btn small" data-act="rcOpen" data-k="' + kind + '" data-b="' + back + '">Open</button><button class="icon-btn" data-act="rcHide" data-k="' + hk + '" data-v="' + hv + '" aria-label="Hide this card">' + ico('x') + '</button></div>';
}
function recapImage(r) {
  var c = document.createElement('canvas'), W = 1080, H = 1350; c.width = W; c.height = H;
  var x = c.getContext('2d'), Y = '#f2c230', fd = '"Barlow Condensed", "Arial Narrow", sans-serif', fb = 'Barlow, Helvetica, Arial, sans-serif';
  x.fillStyle = '#0f1113'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#171a1e'; x.beginPath(); if (x.roundRect) x.roundRect(48, 48, W - 96, H - 96, 40); else x.rect(48, 48, W - 96, H - 96); x.fill();
  x.fillStyle = Y; x.font = '700 44px ' + fd; x.fillText('IRON LEDGER', 100, 136);
  x.fillStyle = '#eceae4'; x.font = '700 112px ' + fd; x.fillText(r.span.name, 100, 262, W - 200);
  [[r.n + '', r.n === 1 ? 'workout' : 'workouts'], [hoursTxt(r.dur), 'training'], [r.sets + '', 'sets'], [volDisp(r.vol), uLabel() + ' moved']].forEach(function (s, i) {
    var px = 100 + (i % 2) * 450, py = 400 + (i > 1 ? 180 : 0);
    x.fillStyle = '#eceae4'; x.font = '700 108px ' + fd; x.fillText(s[0], px, py, 420); x.fillStyle = '#99a0a9'; x.font = '500 34px ' + fb; x.fillText(s[1], px, py + 48);
  });
  x.fillStyle = '#2a2f36'; x.fillRect(100, 680, W - 200, 3);
  var rows = r.prs.slice(0, 5).map(function (p) { return [p.n, recMetric(p.n, p.v)]; }), ttl = r.prs.length ? r.prs.length + (r.prs.length === 1 ? ' new best' : ' new bests') : 'Trained most';
  if (!rows.length) rows = r.mus.slice(0, 5).map(function (m) { return [m.g, Math.round(m.v) + ' sets']; });
  x.fillStyle = Y; x.font = '700 60px ' + fd; x.fillText(ttl, 100, 770);
  rows.forEach(function (q, i) { var yy = 850 + i * 78; x.fillStyle = '#eceae4'; x.font = '600 38px ' + fb; x.fillText(q[0].length > 32 ? q[0].slice(0, 31) + '…' : q[0], 100, yy, 640); x.textAlign = 'right'; x.fillStyle = '#99a0a9'; x.font = '600 38px ' + fb; x.fillText(q[1], W - 100, yy); x.textAlign = 'left'; });
  return c;
}
async function recapShare() {
  var u = U.recap; if (!u) return; var r = recapData(realWorkouts(), u.k, u.b);
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  var c = recapImage(r), blob = await new Promise(function (ok) { c.toBlob(ok, 'image/png'); }); if (!blob) { toast('Could not make the picture.'); return; }
  try {
    var file = new File([blob], 'iron-ledger-recap.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: r.span.name }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  openSheet('Your recap', '<img src="' + URL.createObjectURL(blob) + '" alt="Recap picture" style="width:100%;border-radius:16px"><div class="note">Press and hold the picture to save or share it.</div>');
}

/* ----- records: your best ever on every lift, and the set that did it ----- */
function recordsOf(W) {
  var R = {};
  W.forEach(function (w) {
    w.ex.forEach(function (e) {
      var x = BYNAME[e.n]; if (!x || isDist(x) || x.c === 'stretching') return;
      e.sets.forEach(function (s) {
        var m = setMetric(x, s, w.t); if (!(m > 0)) return;
        var r = R[e.n] || (R[e.n] = { n: e.n, v: 0, hw: 0, hr: 0, days: {} }); r.days[w.t] = 1;
        if (m > r.v * 1.0001) { r.v = m; r.s = s; r.t = w.t; }
        if ((+s.w || 0) > r.hw || ((+s.w || 0) === r.hw && (+s.r || 0) > r.hr)) { r.hw = +s.w || 0; r.hr = +s.r || 0; }
      });
    });
  });
  return Object.keys(R).map(function (n) { var r = R[n]; r.c = Object.keys(r.days).length; return r; }).sort(function (a, b) { return b.t - a.t; });
}
function progRecords(W) {
  var g = U.recG || '', L = recordsOf(W); if (!L.length) return '<div class="empty"><h3>No records yet</h3>Your best on each lift shows up here.</div>';
  var have = GROUPS.filter(function (q) { return L.some(function (r) { return BYNAME[r.n].p.indexOf(q) >= 0; }); }), now = Date.now();
  if (g && have.indexOf(g) < 0) g = '';
  var F = L.filter(function (r) { return !g || BYNAME[r.n].p.indexOf(g) >= 0; });
  return '<div class="chips">' + [''].concat(have).map(function (q) { return '<button class="chip" aria-pressed="' + (q === g) + '" data-act="recG" data-g="' + q + '">' + (q || 'All') + '</button>'; }).join('') + '</div>' +
    '<div class="card" style="padding:0 14px">' + F.map(function (r) {
      var x = BYNAME[r.n], plain = isBW(x) || isTimed(x), extra = !plain && r.hw > (+r.s.w || 0) ? ' · heaviest ' + toDisp(r.hw, unit()) + ' × ' + r.hr : '';
      return '<button class="xrow" data-act="openLift" data-n="' + esc(r.n) + '"><div class="grow"><div class="xname">' + esc(r.n) + '</div><div class="xmeta">' + setTxt(x, r.s) + ' on ' + fmtDate(r.t) + (new Date(r.t).getFullYear() !== new Date().getFullYear() ? ' ' + new Date(r.t).getFullYear() : '') + extra + '</div></div><div style="text-align:right"><div class="num" style="font-size:22px">' + recMetric(r.n, r.v) + '</div><div class="note" style="margin:0">' + (r.c > 1 && now - r.t < 14 * DAY ? '<b style="color:var(--up)">new</b>' : plain ? 'best' : 'est. 1RM') + '</div></div></button>';
    }).join('') + '</div>';
}

/* ----- easy week: after a long run of hard weeks, lift 10% less and do one set fewer, then carry on where you left off ----- */
function easyOn() { return S.settings.easyWs === weekStart(Date.now()); }
function hardWeeks(W) {   // weeks in a row, up to last week, without a clear break or a light week
  var ws = weekStart(Date.now()), n = 0, S0 = [], cur = weekStart(ws - 3 * DAY);
  for (var i = 0; i < 16; i++) { var a = cur, b = weekStart(cur + 10 * DAY), L = W.filter(function (w) { return w.t >= a && w.t < b; }); S0.push({ s: L.reduce(function (t, w) { return t + workoutSets(w); }, 0), e: L.some(function (w) { return w.easy; }) }); cur = weekStart(cur - 3 * DAY); }
  var act = S0.map(function (q) { return q.s; }).filter(Boolean).sort(function (a, b) { return a - b; }), med = act.length ? act[act.length >> 1] : 0;
  for (i = 0; i < 16; i++) { if (S0[i].e || !S0[i].s || S0[i].s < med * 0.6) break; n++; }
  return n;
}
function easyCard() {
  if (S.draft) return '';
  if (easyOn()) return '<div class="card section" style="gap:8px"><div class="xname">Easy week</div><div class="note">New workouts start 10% lighter with one set fewer. Next week picks up from your normal weights, and easy sessions don\'t count against your ranks.</div><button class="btn small" data-act="easyEnd">End the easy week</button></div>';
  if (pgCur() && pgState(pgCur()).next) return '';   // a program has its own easy week
  var W = realWorkouts(); if (S.settings.easyNo && Date.now() - S.settings.easyNo < 21 * DAY) return '';
  var n = hardWeeks(W); if (n < 5) return '';
  var st = stalledList(allHistories(W)).length; if (n < 8 && st < 2) return '';
  return '<div class="card section" style="gap:10px"><div><div class="xname">Time for an easy week?</div><div class="note">You\'ve trained ' + (n >= 16 ? '16+' : n) + ' weeks without a lighter one' + (st ? ', and ' + st + ' lift' + (st > 1 ? 's have' : ' has') + ' stalled' : '') + '. A week at 10% less weight and one set fewer helps you recover and move up again.</div></div><div class="row" style="gap:8px"><button class="btn small grow" data-act="easyGo">Make this week easy</button><button class="btn small ghost grow" data-act="easyNo">Not now</button></div></div>';
}
function easyItem(e) {   // lighten one exercise of a new workout
  var x = BYNAME[e.n]; if (!x || isDist(x) || x.c === 'stretching') return e;
  if (e.sets.length > 2) e.sets.pop(); delete e.hint;
  var inc = unit() === 'kg' ? 2.5 * LB : 5;
  e.sets.forEach(function (s) { if (+s.w > 0) s.w = ownedFor(x) ? snapW(x, s.w * 0.9, -1) : Math.max(inc, Math.floor(s.w * 0.9 / inc + 1e-6) * inc); else if (isBW(x) && +s.r > 3) s.r = Math.max(3, Math.round(s.r * 0.8)); });
  return e;
}

function easyMk(e) { return S.draft && S.draft.easy ? easyItem(e) : e; }

function recapClick(a, d) {
  if (a === 'rcOpen') { recapSheet(d.k, +d.b); return true; }
  if (a === 'rcKind') { recapSheet(d.k, 0); return true; }
  if (a === 'rcMove') { recapSheet(U.recap.k, Math.max(0, U.recap.b + +d.d)); return true; }
  if (a === 'rcShare') { recapShare(); return true; }
  if (a === 'rcHide') { var h = Object.assign({}, S.settings.rcHide); h[d.k] = +d.v; S.settings.rcHide = h; persist({ settings: true }); render(); return true; }
  if (a === 'recG') { U.recG = d.g; render(); return true; }
  if (a === 'easyGo') { S.settings.easyWs = weekStart(Date.now()); U.plan = null; persist({ settings: true }); render(); toast('Easy week on. New workouts start lighter.'); return true; }
  if (a === 'easyEnd') { S.settings.easyWs = 0; S.settings.easyNo = Date.now(); persist({ settings: true }); render(); return true; }
  if (a === 'easyNo') { S.settings.easyNo = Date.now(); persist({ settings: true }); render(); return true; }
  return false;
}
