/* ===== programs: multi-week blocks that plan your weights =====
   Main lifts follow a percentage of your estimated 1-rep max that climbs week by week, with an easy week built in; the
   helper exercises go up on their own as you hit the top of their rep range. The program moves on when a session is done,
   not by the calendar. Progress is worked out from the workouts themselves (each carries pg: program, week, day). */
var PG = {   // per week: sets, reps, share of est. 1RM; e = easy week, t = top set (last set: as many reps as you can)
  str: { n: 'Strength', d: 'Heavier weights, fewer reps. Ends with a top set to see your new max.', rest: 180,
    wk: [[4, 6, .72], [4, 5, .77], [4, 4, .81], [3, 5, .62, 'e'], [4, 3, .86], [3, 3, .9, 't']] },
  size: { n: 'Muscle', d: 'More sets and reps at medium weights, to grow.', rest: 120,
    wk: [[3, 10, .65], [3, 10, .68], [4, 8, .72], [4, 8, .74], [2, 8, .6, 'e'], [3, 10, .7], [4, 8, .75], [4, 8, .77, 't']] },
  mix: { n: 'Strength + size', d: 'Medium-heavy main lifts, then higher-rep helpers.', rest: 150,
    wk: [[4, 7, .7], [4, 6, .75], [4, 5, .79], [3, 6, .62, 'e'], [4, 5, .82], [3, 5, .84, 't']] }
};
var PG_LIFTS = {
  squat: ['Squat', ['Barbell Squat', 'Barbell Full Squat', 'Front Barbell Squat', 'Smith Machine Squat', 'Hack Squat', 'Leg Press', 'Dumbbell Squat', 'Goblet Squat']],
  bench: ['Bench', ['Barbell Bench Press - Medium Grip', 'Dumbbell Bench Press', 'Barbell Incline Bench Press - Medium Grip', 'Smith Machine Bench Press', 'Machine Bench Press']],
  hinge: ['Deadlift', ['Barbell Deadlift', 'Romanian Deadlift', 'Sumo Deadlift', 'Trap Bar Deadlift', 'Barbell Hip Thrust', 'Stiff-Legged Dumbbell Deadlift', 'Kettlebell Deadlift']],
  press: ['Shoulder press', ['Standing Military Press', 'Barbell Shoulder Press', 'Dumbbell Shoulder Press', 'Seated Dumbbell Press', 'Machine Shoulder (Military) Press']],
  row: ['Row', ['Bent Over Barbell Row', 'One-Arm Dumbbell Row', 'Bent Over Two-Dumbbell Row', 'Seated Cable Rows']]
};
var PG_DAYS = {   // focus, main lifts; * = the lift's lighter day of the week (10% less)
  2: [['Full body', 'squat', 'bench'], ['Full body', 'hinge', 'press', 'row']],
  3: [['Full body', 'squat', 'bench'], ['Full body', 'hinge', 'press'], ['Full body', 'row', 'bench*']],
  4: [['Upper', 'bench', 'row'], ['Lower', 'squat'], ['Upper', 'press', 'bench*'], ['Lower', 'hinge', 'squat*']],
  5: [['Push', 'bench'], ['Pull', 'row'], ['Legs', 'squat'], ['Upper', 'press', 'bench*'], ['Lower', 'hinge', 'squat*']]
};
function pgCands(slot) { var gm = gearMap(gearList()); return PG_LIFTS[slot][1].filter(function (n) { var e = BYNAME[n]; return e && available(e, gm) && !injuryBlocked(e) && !isBW(e); }); }
function pgStartMax(n) { var wb = workBest(exHistory(realWorkouts(), n), Date.now(), 'rb'); return wb ? wb.best : 0; }
function pgDefaultLift(slot) {   // the one you do most, else the usual choice for your gear
  var c = pgCands(slot), H = allHistories(realWorkouts()), cut = Date.now() - 120 * DAY;
  var cnt = function (n) { return (H[n] || []).filter(function (h) { return h.t > cut; }).length; };
  return c.slice().sort(function (a, b) { return cnt(b) - cnt(a) || c.indexOf(a) - c.indexOf(b); })[0] || null;
}
function pgStep() { return unit() === 'kg' ? 2.5 * LB : 5; }
function pgRound(w) { var i = pgStep(); return Math.max(i, Math.round(w / i) * i); }
/* planned weight and reps; when your closest dumbbell isn't the planned weight, the reps change so the set is just as hard */
function pgLoad(n, w, r) {
  var x = BYNAME[n], t = pgRound(w), o = ownedFor(x) ? snapW(x, w) : t; if (o > t * 1.04 && repsAt(w, r, 0, o) < Math.max(2, r - 2)) o = snapW(x, w, -1);   // too heavy for the planned reps: the lighter one, more reps
  if (Math.abs(o - t) <= t * .04) return { w: o, r: r };
  return { w: o, r: clamp(Math.round(repsAt(w, r, 0, o)), Math.max(1, r - 3), r + 8), near: 1 };
}

/* ----- building ----- */
function pgBuild(o) {
  var P = PG[o.k], days = [], hist = realWorkouts().slice(), e0 = {}, seed = Date.now() % 100003;
  Object.keys(o.lift).forEach(function (s) { if (o.lift[s] && o.max[o.lift[s]] > 0) e0[o.lift[s]] = o.max[o.lift[s]]; });
  PG_DAYS[o.n].forEach(function (D, i) {
    var mains = D.slice(1).map(function (s) { var lt = /\*$/.test(s); s = s.replace('*', ''); return o.lift[s] ? { s: s, n: o.lift[s], lt: lt ? 1 : 0 } : null; }).filter(Boolean);
    var names = Object.keys(o.lift).map(function (s) { return o.lift[s]; }).filter(Boolean), used = 0;
    mains.forEach(function () { used += exTimeSec(4, P.rest, 40); });
    var left = Math.round(o.min - used / 60), acc = [];
    // helpers go to the muscles the main lifts don't already cover that day
    var cov = {}; mains.forEach(function (m) { BYNAME[m.n].p.forEach(function (g) { cov[g] = 1; }); if (m.s === 'hinge') cov.Hamstrings = cov.Glutes = 1; });
    var grp = WK_FOCUS[D[0]].filter(function (g) { return !cov[g]; }); if (!grp.length) grp = WK_FOCUS[D[0]];
    if (left >= 8) {
      for (var k = 0; k < 6; k++) {   // a few tries: keep the one with the most helpers that aren't just another version of a main lift
        var r = generateWorkout({ minutes: Math.max(15, left + 6), groups: grp, gear: gearList(), level: S.settings.level, goal: 'size', now: Date.now() + (i + 1) * 2 * DAY }, hist, seed + i * 31 + k * 7 + 1);
        var a = r.items.filter(function (it) { return names.indexOf(it.n) < 0 && !isDist(BYNAME[it.n]) && !mains.some(function (m) { return similar(m.n, it.n); }); });
        if (a.length > acc.length) acc = a;
      }
      var sec = left * 60 + 120, fit = []; acc.forEach(function (it) { var t = exTimeSec(it.sets, it.rest, 40); if (t <= sec || !fit.length) { fit.push(it); sec -= t; } }); acc = fit;
    }
    days.push({ f: D[0], m: mains, a: acc });
    hist = hist.concat([{ id: 'pg' + i, t: Date.now() + (i + 1) * 2 * DAY, dur: 3600, ex: acc.map(function (it) { return { n: it.n, sets: [{ w: 0, r: it.lo }] }; }) }]);
  });
  return { id: 'p' + Date.now(), k: o.k, t: Date.now(), min: o.min, days: days, e: e0, skip: {} };
}

/* ----- where you are ----- */
function pgCur() { var p = S.settings.prog; return p && PG[p.k] && Array.isArray(p.days) ? p : null; }
function pgSessions(p) { return realWorkouts().filter(function (w) { return w.pg && w.pg.id === p.id; }).sort(function (a, b) { return a.t - b.t; }); }
function pgState(p) {
  var done = {}, n = 0, tot = PG[p.k].wk.length * p.days.length, next = null;
  pgSessions(p).forEach(function (w) { done[w.pg.w + '-' + w.pg.d] = w; });
  for (var w = 0; w < PG[p.k].wk.length; w++) for (var d = 0; d < p.days.length; d++) { var k = w + '-' + d; if (done[k] || p.skip[k]) n++; else if (!next) next = { w: w, d: d }; }
  return { done: done, n: n, tot: tot, next: next };
}
/* the 1-rep max the weights are based on now: goes up when you beat it, down 5% when you miss reps by 2 or more */
function pgMax(p, n) {
  var E = p.e[n] || 0, x = BYNAME[n];
  pgSessions(p).forEach(function (w) {
    var Wk = PG[p.k].wk[w.pg.w]; if (!Wk || w.easy) return;
    w.ex.forEach(function (e) {
      if (e.n !== n) return;
      var b = sessionBestRank(x, e.sets, w.t); if (!(b > 0)) return;
      if (!E) { E = b * 1.06; return; }   // you were asked to leave about 2 reps in reserve
      if (b > E) { E = Math.min(b, E * 1.07); return; }
      var D = p.days[w.pg.d], m = D && D.m.filter(function (q) { return q.n === n; })[0], pl = m ? pgLoad(n, E * Wk[2] * (m.lt ? .9 : 1), Wk[1]) : null, plan = pl ? pl.w : 0;
      if (plan && e.sets.some(function (s) { return !s.k && +s.w >= plan * .98 && +s.w <= plan * 1.02 && +s.r <= pl.r - 2; })) E *= .95;
    });
  });
  return E;
}
function pgMain(p, w, m) {   // one main lift in one week
  var K = PG[p.k].wk[w], E = pgMax(p, m.n), q = E ? pgLoad(m.n, E * K[2] * (m.lt ? .9 : 1), K[1]) : null;
  return { n: m.n, sets: K[0], r: q ? q.r : K[1], w: q ? q.w : null, near: q && q.near, pct: Math.round(K[2] * (m.lt ? 90 : 100)), top: K[3] === 't' && !m.lt, easy: K[3] === 'e', lt: m.lt };
}
function pgMainTxt(q) { return q.sets + ' × ' + q.r + (q.top ? '+' : '') + (q.w ? ' at ' + toDisp(q.w, unit()) + ' ' + uLabel() + loadSuffix(BYNAME[q.n]) : ''); }

/* ----- screens ----- */
function pgCard() {
  if (S.draft) return '';
  var p = pgCur();
  if (!p) return '<div class="card row rccard" style="gap:12px"><button class="grow" style="text-align:left" data-act="pgSetup"><div class="xname">Follow a program</div><div class="xmeta">6 to 8 weeks, with your weights planned for you.</div></button><button class="btn small" data-act="pgSetup">Choose</button></div>';
  var s = pgState(p), P = PG[p.k], bar = '<div class="pgbar"><i style="width:' + (s.n / s.tot * 100) + '%"></i></div>';
  if (!s.next) return '<div class="card section" style="gap:10px"><div class="xname">' + P.n + ' program finished 🎉</div>' + bar + pgResults(p) + '<div class="row" style="gap:8px"><button class="btn primary grow" data-act="pgSetup">Start another</button><button class="btn ghost grow" data-act="pgEnd2">Close</button></div></div>';
  var D = p.days[s.next.d];
  return '<div class="card section" style="gap:10px"><div class="row"><div class="grow"><div class="xname">' + P.n + ' program</div><div class="xmeta">Week ' + (s.next.w + 1) + ' of ' + P.wk.length + (P.wk[s.next.w][3] === 'e' ? ' (easy week)' : '') + ' · workout ' + (s.next.d + 1) + ' of ' + p.days.length + '</div></div><button class="btn small" data-act="pgOpen">View all</button></div>' + bar +
    '<div class="note">Next: <b>' + esc(D.f) + '</b>. ' + D.m.map(function (m) { return esc(m.n) + ' ' + pgMainTxt(pgMain(p, s.next.w, m)); }).join(', ') + (D.a.length ? ', plus ' + D.a.length + ' more' : '') + '.</div>' +
    '<button class="btn primary block" data-act="pgDay" data-w="' + s.next.w + '" data-d="' + s.next.d + '">Open next workout</button></div>';
}
function pgResults(p) {
  var seen = {}, out = [];
  p.days.forEach(function (D) { D.m.forEach(function (m) { if (seen[m.n]) return; seen[m.n] = 1; var best = 0; pgSessions(p).forEach(function (w) { w.ex.forEach(function (e) { if (e.n === m.n) best = Math.max(best, sessionBestRank(BYNAME[m.n], e.sets, w.t)); }); }); if (best) out.push('<div class="lrow"><span class="grow">' + esc(m.n) + '</span><span class="num" style="font-size:18px">' + (p.e[m.n] ? toDisp(p.e[m.n], unit()) + ' → ' : '') + toDisp(best, unit()) + ' ' + uLabel() + loadSuffix(BYNAME[m.n]) + '</span></div>'); }); });
  return out.length ? '<div><div class="note" style="margin:0">Est. 1RM, start to best</div>' + out.join('') + '</div>' : '';
}
/* what the number on a main lift means: one dumbbell, both, or the whole bar */
function pgPer(n, lb) {
  var x = BYNAME[n], s = loadInfo(x).s; if (!s) return '';
  if (loadSuffix(x)) return '<b>Per dumbbell</b>' + (lb > 0 ? ' · both together ' + Math.round(parseFloat(toDisp(lb, unit())) * 20) / 10 + ' ' + uLabel() : '');
  return '<b>' + esc(s) + '</b>';
}
document.addEventListener('input', function (ev) {   // keep the "both together" total in step while typing
  var t = ev.target, n = t && t.getAttribute && t.getAttribute('data-pgmax'); if (!n) return;
  var el = t.closest('.pglift').querySelector('.pgper'); if (el) el.innerHTML = pgPer(n, fromDisp(t.value, unit()) || 0);
});
function pgWhyNone(slot) {   // left out because of an injury setting, or because of the equipment
  var gm = gearMap(gearList()), ar = {};
  PG_LIFTS[slot][1].forEach(function (n) { var e = BYNAME[n]; if (e && available(e, gm) && !isBW(e)) injuryHits(e).forEach(function (h) { if (h.block) ar[h.a] = 1; }); });
  var nm = INJ_AREAS.filter(function (q) { return ar[q[0]]; }).map(function (q) { return q[1].toLowerCase(); });
  return nm.length ? 'Left out because of your ' + nm.join(' and ') + ' injury setting. Change it in Settings, under Injuries.' : 'Nothing fits your gear, so this one is left out';
}
function pgSetupSheet() {
  if (!U.pg) { U.pg = { k: 'str', n: clamp(S.settings.weekGoal || 3, 2, 5), min: clamp(Math.round(S.settings.minutes / 15) * 15, 45, 90), lift: {}, max: {} }; Object.keys(PG_LIFTS).forEach(function (s) { U.pg.lift[s] = pgDefaultLift(s); }); }
  var o = U.pg, need = {}, P = PG[o.k];
  PG_DAYS[o.n].forEach(function (D) { D.slice(1).forEach(function (s) { need[s.replace('*', '')] = 1; }); });
  var rows = Object.keys(PG_LIFTS).filter(function (s) { return need[s]; }).map(function (s) {
    var n = o.lift[s], many = pgCands(s).length > 1; if (!n) return '<div class="pglift"><div class="grow"><div class="note" style="margin:0">' + PG_LIFTS[s][0] + '</div><div class="faint">' + pgWhyNone(s) + '</div></div></div>';
    if (o.max[n] === undefined) o.max[n] = pgStartMax(n);
    return '<div class="pglift"><div class="grow"><div class="note" style="margin:0">' + PG_LIFTS[s][0] + (many ? ' · <button class="linkbtn accent" data-act="pgLift" data-s="' + s + '">Change</button>' : '') + '</div><div class="xname">' + esc(n) + '</div><div class="pgper">' + pgPer(n, o.max[n]) + '</div></div><label class="pgmax"><input class="input" inputmode="decimal" data-pgmax="' + esc(n) + '" value="' + (o.max[n] ? toDisp(o.max[n], unit()) : '') + '" placeholder="–" aria-label="Estimated 1-rep max for ' + esc(n) + ', ' + esc(loadInfo(BYNAME[n]).s.toLowerCase()) + '"><span class="note">' + uLabel() + loadSuffix(BYNAME[n]) + '</span></label></div>';
  }).join('');
  var any = Object.keys(need).some(function (s) { return o.lift[s]; });
  openSheet('Start a program', '<div class="seg" role="group" aria-label="Program">' + Object.keys(PG).map(function (k) { return '<button aria-pressed="' + (o.k === k) + '" data-act="pgKind" data-k="' + k + '">' + PG[k].n + '</button>'; }).join('') + '</div>' +
    '<div class="note">' + P.d + ' ' + P.wk.length + ' weeks, including an easy one.</div>' +
    '<div><span class="field-label">Workouts a week</span><div class="seg" role="group">' + [2, 3, 4, 5].map(function (n) { return '<button aria-pressed="' + (o.n === n) + '" data-act="pgN" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div></div>' +
    '<div><span class="field-label">Minutes per workout</span><div class="seg" role="group">' + [45, 60, 75, 90].map(function (n) { return '<button aria-pressed="' + (o.min === n) + '" data-act="pgMin" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div></div>' +
    '<div><span class="field-label">Main lifts and your est. 1-rep max</span><div>' + rows + '</div><div class="note">Filled in from your workouts, counted the same way you log them: for two dumbbells it is the weight of <b>one</b>, not both added up. Change a number if it looks off. If one is blank, you pick the weight the first time and the program takes it from there.</div></div>' +
    (pgCur() && pgState(pgCur()).next ? '<div class="banner"><span>This replaces the program you\'re on. Your logged workouts stay.</span></div>' : '') +
    '<button class="btn primary block" data-act="pgMake"' + (any ? '' : ' disabled') + '>Start the program</button>' + (any ? '' : '<div class="note">Programs need some weights or machines. Add your equipment in Settings.</div>'));
}
function pgSaveInputs() { document.querySelectorAll('[data-pgmax]').forEach(function (i) { var v = fromDisp(i.value, unit()), n = i.getAttribute('data-pgmax'), was = U.pg.max[n]; if (i.value.trim() !== String(was ? toDisp(was, unit()) : '')) U.pg.max[n] = v > 0 ? v : 0; }); }
function pgSheet() {
  var p = pgCur(); if (!p) return; var s = pgState(p), P = PG[p.k];
  openSheet(P.n + ' program', '<div class="note">' + s.n + ' of ' + s.tot + ' workouts done. Do them in order, on whichever days suit you.</div>' + P.wk.map(function (K, w) {
    return '<div class="section" style="gap:6px"><div class="row"><h3 class="grow" style="font-size:20px">Week ' + (w + 1) + (K[3] === 'e' ? ' · easy' : K[3] === 't' ? ' · top sets' : '') + '</h3><span class="note" style="margin:0">' + K[0] + ' × ' + K[1] + (K[3] === 't' ? '+' : '') + ' at ' + Math.round(K[2] * 100) + '%</span></div><div class="wklist">' + p.days.map(function (D, d) {
      var k = w + '-' + d, nx = s.next && s.next.w === w && s.next.d === d;
      return '<button class="wkrow' + (nx ? ' today' : '') + '" data-act="pgDay" data-w="' + w + '" data-d="' + d + '"><span class="wkd">' + (d + 1) + '</span><span class="grow"><b>' + esc(D.f) + '</b> · ' + D.m.map(function (m) { return PG_LIFTS[m.s][0].toLowerCase(); }).join(', ') + '</span>' + (s.done[k] ? '<span class="tag p">✓ Done</span>' : p.skip[k] ? '<span class="tag">Skipped</span>' : nx ? '<span class="tag p">Next</span>' : '') + '</button>';
    }).join('') + '</div></div>';
  }).join('') + (U.confirm === 'pgEnd' ? '<div class="banner"><span>End this program? Your logged workouts stay.</span><span class="row" style="gap:6px"><button class="btn small danger" data-act="pgEnd2">End it</button><button class="btn small" data-act="pgOpen">Keep</button></span></div>' : '<button class="btn block ghost danger" data-act="pgEnd">End program</button>'));
}
function pgDaySheet(w, d) {
  var p = pgCur(); if (!p) return; var D = p.days[d], K = PG[p.k].wk[w], s = pgState(p), k = w + '-' + d, dn = s.done[k]; U.pgd = { w: w, d: d };
  var item = function (n, meta, sw) { return '<div class="plan-item"><button class="thumb" data-act="openEx" data-n="' + esc(n) + '" aria-label="View ' + esc(n) + '">' + demoHTML(BYNAME[n], false) + '</button><div class="grow"><div class="xname">' + esc(n) + '</div><div class="xmeta">' + meta + '</div></div>' + (sw === undefined ? '' : '<button class="icon-btn" data-act="pgSwap" data-i="' + sw + '" aria-label="Swap ' + esc(n) + '">' + ico('shuffle') + '</button>') + '</div>'; };
  var rows = D.m.map(function (m) { var q = pgMain(p, w, m); return item(m.n, '<b>' + pgMainTxt(q) + '</b>' + (q.w ? ' · ' + q.pct + '% of your max' : ' · you pick the weight') + (q.lt ? ' (lighter day)' : '')); }).join('') +
    D.a.map(function (it, i) { return item(it.n, (K[3] === 'e' ? Math.min(it.sets, Math.max(2, it.sets - 1)) : it.sets) + ' × ' + it.lo + '–' + it.hi + (isTimed(BYNAME[it.n]) ? ' s' : '') + ' · rest ' + fmtDur(it.rest), i); }).join('');
  openSheet('Week ' + (w + 1) + ' · ' + D.f, (K[3] === 'e' ? '<div class="note">Easy week: lighter on purpose, so you recover before the heavy weeks.</div>' : K[3] === 't' ? '<div class="note">Top sets: on the last set of the main lift, do as many good reps as you can. Stop before your form breaks, and use a spotter or safety bars.</div>' : '') +
    (dn ? '<div class="banner"><span>Done on ' + fmtDate(dn.t) + '.</span></div>' : '') + '<div class="card" style="padding:0 14px">' + rows + '</div>' +
    (dn ? '<button class="btn block" data-act="openHist" data-id="' + esc(dn.id) + '">See that workout</button>' : '<button class="btn primary block" data-act="pgStart">Start this workout</button><button class="btn block ghost" data-act="pgSkip">' + (p.skip[k] ? 'Undo skip' : 'Skip this workout') + '</button>') + '<button class="btn block ghost" data-act="pgOpen">See the whole program</button>');
}
function pgStart(w, d) {
  var p = pgCur(); if (S.draft) { toast('Finish or discard the current workout first.'); return; }
  var D = p.days[d], K = PG[p.k].wk[w], Q = D.m.map(function (m) { return pgMain(p, w, m); });
  S.settings.easyWs = 0;   // the program has its own easy week
  newDraft(Q.map(function (q) { return { n: q.n, sets: q.sets, lo: q.r, hi: q.r, rest: PG[p.k].rest }; }).concat(D.a));
  S.draft.pg = { id: p.id, w: w, d: d };
  S.draft.ex.forEach(function (e, i) {
    var q = Q[i];
    if (!q) { if (K[3] === 'e') easyItem(e); return; }
    e.sets.forEach(function (s) { s.w = q.w; s.r = q.r; }); delete e.hint;
    e.pgn = !q.w ? 'Pick a weight you could lift for about 2 more reps than the target.' : (q.pct + '% of your est. 1RM' + (q.top ? '. Last set: as many good reps as you can.' : q.easy ? '. Easy on purpose.' : q.lt ? '. Lighter day.' : '.') + (q.near ? ' Closest weight you have, with the reps matched to it.' : ''));
    if (q.top) e.plus = 1;
  });
  if (K[3] === 'e') S.draft.easy = 1;
  persist({ draft: true, settings: true }); closeSheet(); U.tab = 'train'; render(); window.scrollTo(0, 0);
}
function pgClick(a, d) {
  if (a === 'pgSetup') { U.pg = null; pgSetupSheet(); return true; }
  if (a === 'pgKind' || a === 'pgN' || a === 'pgMin' || a === 'pgLift') {
    if (!U.pg) return true; pgSaveInputs();
    if (a === 'pgKind') U.pg.k = d.k; if (a === 'pgN') U.pg.n = +d.v; if (a === 'pgMin') U.pg.min = +d.v;
    if (a === 'pgLift') { var c = pgCands(d.s); U.pg.lift[d.s] = c[(c.indexOf(U.pg.lift[d.s]) + 1) % c.length]; }
    pgSetupSheet(); return true;
  }
  if (a === 'pgMake') { pgSaveInputs(); S.settings.prog = pgBuild(U.pg); U.pg = null; persist({ settings: true }); U.tab = 'train'; closeSheet(); render(); window.scrollTo(0, 0); toast('Program ready'); return true; }
  if (a === 'pgOpen') { U.confirm = null; pgSheet(); return true; }
  if (a === 'pgDay') { pgDaySheet(+d.w, +d.d); return true; }
  if (a === 'pgStart') { pgStart(U.pgd.w, U.pgd.d); return true; }
  if (a === 'pgSkip') { var p = pgCur(), k = U.pgd.w + '-' + U.pgd.d; if (p.skip[k]) delete p.skip[k]; else p.skip[k] = 1; persist({ settings: true }); render(); pgSheet(); return true; }
  if (a === 'pgSwap') {
    var q = pgCur(), D = q.days[U.pgd.d], it = D.a[+d.i], cur = D.a.concat(D.m.map(function (m) { return { n: m.n }; }));
    var n = swapExercise({ minutes: q.min, groups: WK_FOCUS[D.f], gear: gearList(), level: S.settings.level, goal: 'size' }, cur, it, realWorkouts(), Date.now() % 9973);
    if (n) { D.a[+d.i] = n; persist({ settings: true }); pgDaySheet(U.pgd.w, U.pgd.d); } else toast('No other matching exercise.');
    return true;
  }
  if (a === 'pgEnd') { U.confirm = 'pgEnd'; pgSheet(); return true; }
  if (a === 'pgEnd2') { U.confirm = null; S.settings.prog = null; persist({ settings: true }); closeSheet(); render(); return true; }
  return false;
}
