/* ===== Pure logic: no DOM here, so it can be tested in Node ===== */
var DATA = __DATA__;
var EX = DATA.ex;
var BYNAME = {};
EX.forEach(function (e, i) { e.id = i; e.eq = (e.q === 'body only' || e.q === 'none') ? 'Bodyweight' : e.q; e.gear = (e.e && e.e.length) ? e.e : ['bodyweight']; BYNAME[e.n] = e; });
var ITEMS = DATA.items, ITEM_BY = {};
ITEMS.forEach(function (it) { ITEM_BY[it.id] = it; });
var ITEM_GROUPS = ['Bodyweight & bars', 'Free weights', 'Benches & racks', 'Cables', 'Machines', 'Small gear'];
var GYM_GEAR = ITEMS.map(function (it) { return it.id; });
var HOME_GEAR = ['bodyweight', 'pullup_bar', 'dumbbell', 'bench', 'bands', 'kettlebell', 'foam_roller', 'stability_ball'];
function gearMap(list) { var m = {}; (list || []).forEach(function (g) { m[g] = 1; }); return m; }
function available(e, gm) { for (var i = 0; i < e.gear.length; i++) if (e.gear[i] !== 'bodyweight' && !gm[e.gear[i]]) return false; return true; }
function gearNames(e) { return e.gear.map(function (g) { return ITEM_BY[g] ? ITEM_BY[g].n : g; }); }

var GROUPS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'];
var GROUP_ORDER = ['Quads', 'Back', 'Chest', 'Hamstrings', 'Glutes', 'Shoulders', 'Triceps', 'Biceps', 'Calves', 'Forearms', 'Core'];
var PRESETS = [
  { n: 'Push', g: ['Chest', 'Shoulders', 'Triceps'] },
  { n: 'Pull', g: ['Back', 'Biceps', 'Forearms'] },
  { n: 'Legs', g: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] },
  { n: 'Upper', g: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'] },
  { n: 'Full body', g: ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings', 'Core'] }
];
var EQUIP_LABEL = { dumbbell: 'Dumbbell', Bodyweight: 'Bodyweight', barbell: 'Barbell', cable: 'Cable', machine: 'Machine', kettlebells: 'Kettlebell', bands: 'Bands', 'e-z curl bar': 'EZ bar', 'medicine ball': 'Med ball', 'exercise ball': 'Stability ball', 'foam roll': 'Foam roller', other: 'Other' };
var CATS = { strength: 'Strength', powerlifting: 'Powerlifting', 'olympic weightlifting': 'Olympic', strongman: 'Strongman', plyometrics: 'Plyometric', stretching: 'Stretching', cardio: 'Cardio' };
var LEVEL_RANK = { beginner: 1, intermediate: 2, expert: 3 };
var GOALS = {
  strength: { n: 'Strength', cLo: 5, cHi: 8, cSets: 3, cRest: 120, aLo: 8, aHi: 12, aSets: 3, aRest: 75 },
  size: { n: 'Size', cLo: 8, cHi: 12, cSets: 3, cRest: 90, aLo: 10, aHi: 15, aSets: 3, aRest: 60 },
  lean: { n: 'Lean', cLo: 10, cHi: 15, cSets: 3, cRest: 60, aLo: 12, aHi: 20, aSets: 3, aRest: 45 }
};
var LB = 2.20462;
var ISO_NAME = /fly|flye|raise|curl|extension|kickback|shrug|crunch|calf|wrist|side bend|pullover|pushdown/i;
function isComp(e) { return e.m === 'compound' && !ISO_NAME.test(e.n); }

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function round1(v) { return Math.round(v * 10) / 10; }

/* ---------- units ---------- */
function toDisp(lb, unit) { if (lb == null || lb === '') return ''; var v = unit === 'kg' ? lb / LB : lb; return String(Math.round(v * 2) / 2); }
function fromDisp(txt, unit) { var v = parseFloat(String(txt).replace(',', '.')); if (isNaN(v)) return null; return unit === 'kg' ? v * LB : v; }
function fmtW(lb, unit) { if (!lb) return '0'; return toDisp(lb, unit); }

/* ---------- strength metric ---------- */
/* bodyweight = tracked in reps: no-equipment moves, plus anything rated against a reps standard (ring dips, weighted pull-ups, ab wheel) */
/* stretches: 'dyn' = moving warm-ups (reps), 'static' = held stretches, 'roll' = foam rolling (both timed) */
var DYN_RE = /dynamic|circles|swings?\b|leg raises|elbows back|frog hops|march|kicks?\b|skip|inchworm|crossover|toe touch|side to side|lunge|walk|jacks|rotation|twist/i;
function stretchKind(e) { if (!e || e.c !== 'stretching') return null; if (/SMR/.test(e.n)) return 'roll'; return DYN_RE.test(e.n) ? 'dyn' : 'static'; }
/* held for time instead of counted in reps: the set's "reps" number is seconds */
var TIMED_RE = /\b(plank|wall sit|isometric|l-sit|hollow body hold|dead hang|static hold|goblet carry|overhead dumbbell carry)\b/i;
function isTimed(e) {
  if (!e) return false;
  if (e.cu) return !!e.tmd;   // your own exercise: you said how it is counted
  var k = stretchKind(e); if (k === 'static' || k === 'roll') return true;
  return TIMED_RE.test(e.n) && !/wipers|push up to side plank|plank (jacks|to push|pull)/i.test(e.n);
}
/* distance cardio (running, cycling, rowing...): each set holds d (km) and tm (seconds); r is 1 so it counts as a set */
var DIST_SKIP = /rope|stair|step mill|prowler/i, KM_MI = 1.609344;
function isDist(e) { return !!e && e.c === 'cardio' && !DIST_SKIP.test(e.n); }
function distTotals(sets) { var d = 0, t = 0; (sets || []).forEach(function (s) { d += +s.d || 0; t += +s.tm || 0; }); return { d: d, tm: t }; }
function isBW(ex) { return !!ex && (ex.eq === 'Bodyweight' || ex.bwk === 1); }
/* weighted bodyweight work: added weight is turned into "bodyweight-equivalent reps" so a vest, belt or plate counts.
   BW_FRAC is roughly how much of your bodyweight each movement moves. */
var BW_FRAC = { pullup: 1, dip: 0.95, pushup: 0.65, situp: 0.35, calfbw: 1, hangleg: 0.35 };
var metricBW = function (t) { return 0; };   // the UI points this at your body weight (lb) at time t (now when t is missing)
function bwFrac(ex) { var k = parseK(ex && ex.k); return (k && (BW_FRAC[k.cls] || (DATA.std[k.cls] && DATA.std[k.cls].bf))) || 0.6; }
function bwEqReps(ex, w, r, t) { var B = metricBW(t); if (!(w > 0) || !(B > 0)) return r; var base = bwFrac(ex) * B; return Math.min(300, 30 * w / base + r * (base + w) / base); }
function repsAtLoad(ex, eqReps, w, t) { var B = metricBW(t); if (!(w > 0) || !(B > 0)) return eqReps; var base = bwFrac(ex) * B; return (eqReps - 30 * w / base) * base / (base + w); }
/* tempo reps count for more: a slow, controlled rep is harder than a normal one (about 2.5 s).
   Each rep counts as sqrt(seconds per rep / 2.5) reps, from 1x up to 1.6x: 3-0-1-0 (4 s) = 1.26 reps, 4-1-2-0 (7 s) = 1.6. */
function tempoF(tp) { tp = +tp || 0; return tp > 2.5 ? Math.min(1.6, Math.sqrt(tp / 2.5)) : 1; }
function setMetric(ex, s, t) {
  if (isDist(ex)) return +s.d || (+s.tm || 0) / 60;   // distance (or minutes when no distance was entered)
  var r = (+s.r || 0) * tempoF(s.tp), w = +s.w || 0;
  if (r <= 0) return 0;
  if (isBW(ex)) return w > 0 ? bwEqReps(ex, w, r, t) : r;   // bodyweight work is tracked in (equivalent) reps
  if (w <= 0) return 0;
  return w * (1 + Math.min(r, 15) / 30);   // Epley estimated 1RM
}
function sessionBest(ex, sets, t) {
  var b = 0;
  for (var i = 0; i < sets.length; i++) { var m = setMetric(ex, sets[i], t); if (m > b) b = m; }
  return b;
}
/* the same for ranks: the formula overrates sets above 10 reps compared with a true 1-rep max (what the rank tables use),
   so those count up to 10% less (20+ reps); warm-ups are skipped */
function sessionBestRank(ex, sets, t) {
  var b = 0;
  for (var i = 0; i < sets.length; i++) {
    var s = sets[i]; if (s.wu) continue;
    var m = setMetric(ex, s, t), r = +s.r || 0;
    if (!isBW(ex) || +s.w > 0) m *= 1 - clamp((r - 10) * 0.01, 0, 0.1);
    if (m > b) b = m;
  }
  return b;
}
/* history: [{t, best, vol, topW, topR}] for an exercise, oldest first */
function histEntry(ex, e, t) {
  if (isDist(ex)) {   // runs, rides, rows: the session's totals
    var dt = distTotals(e.sets); if (!dt.d && !dt.tm) return null;
    return { t: t, best: dt.d || dt.tm / 60, dist: dt.d, sec: dt.tm, vol: 0, topW: 0, topR: 0 };
  }
  var best = sessionBest(ex, e.sets, t);
  if (!best) return null;
  var rb = sessionBestRank(ex, e.sets, t) || best;
  var vol = 0, topW = 0, topR = 0;
  e.sets.forEach(function (s) { vol += (+s.w || 0) * (+s.r || 0); if ((+s.w || 0) > topW || ((+s.w || 0) === topW && (+s.r || 0) > topR)) { topW = +s.w || 0; topR = +s.r || 0; } });
  return { t: t, best: best, rb: rb, vol: vol, topW: topW, topR: topR };
}
function exHistory(workouts, name) {
  var ex = BYNAME[name], out = [];
  workouts.forEach(function (w) { w.ex.forEach(function (e) { if (e.n === name) { var h = histEntry(ex, e, w.t); if (h) { if (w.easy) h.easy = 1; out.push(h); } } }); });
  out.sort(function (a, b) { return a.t - b.t; });
  return out;
}
function allHistories(workouts) {
  var res = {};   // one pass over your workouts
  workouts.forEach(function (w) { w.ex.forEach(function (e) { var ex = BYNAME[e.n]; if (!ex) return; var h = histEntry(ex, e, w.t); if (h) { if (w.easy) h.easy = 1; (res[e.n] = res[e.n] || []).push(h); } }); });
  Object.keys(res).forEach(function (n) { res[n].sort(function (a, b) { return a.t - b.t; }); });
  return res;
}
var DAY = 86400000;
/* where an exercise's index starts: your first session, or your second if it came within two weeks and was better
   (a light first day spent finding your weights shouldn't inflate everything after it) */
function exBase(h) {
  if (!h.length) return 0;
  var b = h[0].best;
  if (h.length > 1 && h[1].t - h[0].t <= 14 * DAY && h[1].best > b) b = h[1].best;
  return b;
}
/* lifts you haven't done in a while count for less in the muscle and overall scores: full weight for 6 weeks, then fading to a quarter */
function staleW(lastT, t) { var d = (t - lastT) / DAY; return d <= 42 ? 1 : Math.max(0.25, 1 - (d - 42) / 120); }
/* What you can do on a lift right now, for ranks and the strength index:
   the best of your last 3 sessions in the 2 months up to t, so one easier day doesn't drag your rank down.
   If you haven't done it in 2 months, your latest session stands (and staleW fades its weight).
   A session far above everything else you've logged (a typo like 1000 for 100) is ignored. */
function workBest(h, t, key) {
  key = key || 'best';
  var last = -1, i; for (i = 0; i < h.length; i++) if (h[i].t <= t) last = i;
  if (last < 0) return null;
  var cand = [];
  for (i = last; i >= 0 && cand.length < 3; i--) if (!h[i].easy && h[i].t >= t - 60 * DAY) cand.push(h[i][key] || h[i].best);
  if (!cand.length) cand.push(h[last][key] || h[last].best);
  cand.sort(function (a, b) { return b - a; });
  var others = []; for (i = Math.max(0, last - 8); i <= last; i++) others.push(h[i][key] || h[i].best);
  others.sort(function (a, b) { return b - a; });
  var best = cand[0];
  if (others.length >= 4 && best === others[0] && best > others[1] * 1.6) best = cand[1] || others[1];   // looks like a typo
  return { best: best, last: last, lt: h[last].t };
}
/* index of an exercise at time t: what you can do now (workBest) / starting strength (exBase), as a percentage */
function exIndexAt(h, t) {
  var wb = workBest(h, t); if (!wb) return null;
  var base = exBase(h);
  if (!base) return null;
  return { idx: clamp(wb.best / base * 100, 40, 300), n: wb.last + 1, lt: wb.lt };
}
/* muscle group score at time t from histories */
function groupScoreAt(hists, group, t) {
  var num = 0, den = 0, cnt = 0;
  Object.keys(hists).forEach(function (n) {
    var ex = BYNAME[n]; if (!ex || ex.c === 'cardio') return;   // cardio distance isn't strength
    var w = ex.p.indexOf(group) >= 0 ? 1 : (ex.s.indexOf(group) >= 0 ? 0.35 : 0);
    if (!w) return;
    var r = exIndexAt(hists[n], t); if (!r) return;
    var ww = w * Math.min(r.n, 4) * staleW(r.lt, t);
    num += r.idx * ww; den += ww; cnt++;
  });
  return den ? { score: num / den, n: cnt } : null;
}
function groupSeries(hists, group, endT, weeks) {
  var pts = [];
  for (var k = weeks; k >= 0; k--) {
    var t = endT - k * 7 * DAY;
    var g = groupScoreAt(hists, group, t);
    if (g) pts.push({ t: t, v: g.score });
  }
  return pts;
}
function overallScore(hists, t) {
  var tot = 0, n = 0;
  GROUPS.forEach(function (g) { var s = groupScoreAt(hists, g, t); if (s) { tot += s.score; n++; } });
  return n ? tot / n : null;
}

/* ---------- progression ---------- */
function lastSession(workouts, name) {
  for (var i = workouts.length - 1; i >= 0; i--) {
    var w = workouts[i];
    for (var j = 0; j < w.ex.length; j++) if (w.ex[j].n === name && w.ex[j].sets.length) return { w: w, e: w.ex[j] };
  }
  return null;
}
function incrementLb(ex, unit) { return unit === 'kg' ? 2.5 * LB : 5; }

/* ---------- the dumbbells and kettlebells you own ----------
   ownedWeights('db' | 'kb') gives the weights available where you train, in lb and sorted, or null for "any weight". */
var ownedWeights = function (kind) { return null; };   // the UI points this at Settings
function loadKind(ex) {
  if (!ex || isBW(ex)) return null;
  var g = ex.gear || [], has = function (x) { return g.indexOf(x) >= 0; };
  if (ex.q === 'dumbbell' || (has('dumbbell') && !has('barbell') && !has('ezbar'))) return 'db';
  if (ex.q === 'kettlebells' || (has('kettlebell') && !has('barbell'))) return 'kb';
  return null;
}
function ownedFor(ex) { var k = loadKind(ex), L = k && ownedWeights(k); return L && L.length ? L : null; }
var WEPS = 0.3;
function stepUp(ex, w, unit) { var L = ownedFor(ex); if (!L) return w + incrementLb(ex, unit); for (var i = 0; i < L.length; i++) if (L[i] > w + WEPS) return L[i]; return null; }
function stepDown(ex, w, unit) { var L = ownedFor(ex), inc = incrementLb(ex, unit); if (!L) return w - inc >= inc - WEPS ? w - inc : null; for (var i = L.length - 1; i >= 0; i--) if (L[i] < w - WEPS) return L[i]; return null; }
/* the closest weight you own; dir -1 = never heavier than asked (unless there is nothing lighter) */
function snapW(ex, w, dir) {
  var L = ownedFor(ex); if (!L || !(w > 0)) return w;
  var b = L[0]; L.forEach(function (x) { if (dir < 0 ? x <= w + WEPS : Math.abs(x - w) < Math.abs(b - w) - 1e-6) b = x; });
  return b;
}
/* reps you could do at another weight, from w x r with "left" reps still in the tank */
function repsAt(w, r, left, w2) { return 30 * (w * (1 + (r + (left || 0)) / 30) / w2 - 1); }
/* effort, tapped after a set: 1 easy (3 or more reps left), 2 = one or two left, 3 = nothing left */
var EF_LEFT = { 1: 3, 2: 1.5, 3: 0 };
/* extra pieces of a set: 'd' = drop set (lighter, no rest), 'r' = rest-pause (short rest, same weight) */
function isWork(s) { return !s.wu && !s.k; }
function dropW(ex, w, unit) {
  var L = ownedFor(ex), t = w * 0.78, inc = incrementLb(ex, unit);
  if (L) { var b = null; L.forEach(function (x) { if (x < w - WEPS && (b == null || Math.abs(x - t) < Math.abs(b - t))) b = x; }); return b; }
  var v = Math.round(t / inc) * inc; if (v > w - inc + WEPS) v = w - inc; return v >= inc - WEPS ? v : null;
}

/* suggested weight (lb) and reps for next time, with a few words on why when the weight changes */
function suggest(workouts, name, lo, hi, unit) {
  var ex = BYNAME[name], ls = lastSession(workouts.filter(function (w) { return !w.easy; }), name) || lastSession(workouts, name);   // easy weeks don't lower what comes next
  if (!ls) return { w: isBW(ex) ? 0 : null, r: lo };
  var sets = ls.e.sets.filter(function (s) { return !s.k; }), top = 0; if (!sets.length) sets = ls.e.sets;
  sets.forEach(function (s) { if ((+s.w || 0) > top) top = +s.w || 0; });
  var atTop = sets.filter(function (s) { return (+s.w || 0) === top; });
  var rated = atTop.map(function (s) { return +s.ef || 0; }).filter(Boolean), easy = rated.length > 0 && rated.every(function (e) { return e === 1; }), maxed = rated.indexOf(3) >= 0;
  var mn = Math.min.apply(null, atTop.map(function (s) { return +s.r || 0; })) || lo;
  if (isBW(ex)) {
    // reps from the sets done at that weight; aim one past your weakest of them, never below what you did
    var up1 = isTimed(ex) ? 5 : easy ? 3 : 1;
    return { w: top || 0, r: Math.max(lo, mn + (mn < hi ? up1 : easy && !isTimed(ex) ? 1 : 0)) };
  }
  if (!top) return { w: null, r: lo };   // logged with no weight: we don't know what to load
  if (isTimed(ex)) { var tu = mn >= hi ? stepUp(ex, top, unit) : null; return tu ? { w: tu, r: lo } : { w: snapW(ex, top, -1), r: Math.max(lo, mn + 5) }; }
  var L = ownedFor(ex), left = easy ? EF_LEFT[1] : 0, say = function (w) { return toDisp(w, unit); }, u = unit === 'kg' ? ' kg' : ' lb';
  if (L && Math.abs(snapW(ex, top) - top) > WEPS) {   // last done with a weight you don't have here: the closest one, reps to match
    var c = snapW(ex, top, -1), r0 = Math.floor(repsAt(top, mn, left, c));
    if (c > top) r0 = Math.max(1, r0);
    return { w: c, r: clamp(r0, 4, hi + 8), hint: 'Last time was ' + say(top) + u + '. ' + say(c) + ' is the closest you have here, so the reps are matched to it.' };
  }
  var allHit = atTop.every(function (s) { return (+s.r || 0) >= hi; }), nx = stepUp(ex, top, unit);
  if (allHit || (easy && mn >= lo)) {
    if (nx == null) return { w: top, r: clamp(mn + 1, lo, Math.max(hi + 8, 20)), hint: 'This is your heaviest. To keep it hard: more reps, a slow tempo, or a drop or rest-pause set at the end.' };
    var pred = repsAt(top, mn, left, nx), need = Math.ceil(repsAt(nx, Math.max(1, lo - 2), 0, top) - 1e-6);
    if (L ? mn + left >= need : (allHit || pred >= lo)) {
      if (easy && allHit) { var n2 = stepUp(ex, nx, unit); if (n2 != null && repsAt(top, mn, left, n2) >= lo + 1) nx = n2; }
      return { w: nx, r: allHit && !easy && !L ? lo : clamp(Math.round(repsAt(top, mn, left, nx)), Math.max(1, lo - 2), hi), hint: 'Up from ' + say(top) + ': ' + (easy ? 'last time felt easy.' : 'you hit all your reps.') };
    }
    if (need > 30) return { w: top, r: clamp(mn + 1, lo, 30), hint: 'Your next one up is ' + say(nx) + ', too big a jump for now. Add reps, slow the tempo, or finish with a drop or rest-pause set.' };
    return { w: top, r: Math.max(mn + 1, lo), hint: 'Your next one up is ' + say(nx) + ', a big jump. Get ' + need + ' reps at ' + say(top) + ' first.' };
  }
  if (maxed && mn < lo) {
    var dn = stepDown(ex, top, unit);
    if (dn != null) return { w: dn, r: clamp(Math.floor(repsAt(top, mn, 0, dn)), Math.max(1, lo - 1), hi), hint: 'Down from ' + say(top) + ': last time you ran out before ' + lo + ' reps.' };
  }
  return { w: top, r: clamp(mn + (mn < hi ? 1 : 0), lo, hi) };
}
/* a tap on how the set felt adjusts the sets still to come (only ones the app filled in) */
function effortAdjust(ex, e, si, unit) {
  var s = e.sets[si], out = null; if (!s || isTimed(ex)) return null;
  for (var i = si + 1; i < e.sets.length; i++) {
    var q = e.sets[i]; if (q.done || q.wu || q.k || !q.sug) continue;
    if (q.o) { q.w = q.o[0]; q.r = q.o[1]; delete q.o; }   // undo an earlier tap before applying this one
    if (e.pgn || !(+s.r > 0)) continue;                    // a program plans its own weights
    var w = +s.w || 0, was = [q.w, q.r];
    if (isBW(ex)) { if (+s.ef === 1) { q.o = was; q.r = +s.r + 2; } else if (+s.ef === 3 && s.r > 3) { q.o = was; q.r = Math.max(1, s.r - 1); } if (q.o && !out) out = { w: 0, r: q.r }; continue; }
    var t = null;
    if (+s.ef === 1 && s.r >= e.lo) { t = stepUp(ex, w, unit); if (t != null && repsAt(w, +s.r, EF_LEFT[1], t) < e.lo) t = null; if (t == null && w > 0) { q.o = was; q.w = w; q.r = +s.r + 2; if (!out) out = { w: q.w, r: q.r }; continue; } }   // no weight in between: more reps instead
    else if (+s.ef === 3 && s.r < e.lo) t = stepDown(ex, w, unit);
    if (t == null) continue;
    q.o = was; q.w = t; q.r = clamp(Math.floor(repsAt(w, +s.r, EF_LEFT[s.ef], t)), e.lo, Math.max(e.lo, e.hi)); if (!out) out = { w: q.w, r: q.r };
  }
  return out;
}

/* ---------- workout generator ---------- */
var ENAME_WORDS = /\b(dumbbell|dumbbells|barbell|cable|machine|kettlebell|band|bands|ez|e-z|bar|smith|one|arm|two|alternate|alternating|seated|standing|lying|incline|decline|flat|with|on|the|a|an|and|to|grip|neutral|narrow|wide|close|stance|single|leg|off|of|using)\b/g;
function nameKey(n) {
  return n.toLowerCase().replace(/[^a-z ]/g, ' ').replace(ENAME_WORDS, ' ').split(/\s+/).filter(Boolean);
}
function similar(a, b) {
  var ka = nameKey(a), kb = nameKey(b); if (!ka.length || !kb.length) return false;
  var inter = ka.filter(function (x) { return kb.indexOf(x) >= 0; }).length;
  if (inter / Math.max(ka.length, kb.length) >= 0.6) return true;
  // "Dumbbell Bench Press" and "Dumbbell Bench Press with a Twist": one name is the other plus extras, same equipment
  var ea = BYNAME[a], eb = BYNAME[b];
  return inter === Math.min(ka.length, kb.length) && inter >= 2 && !!ea && !!eb && ea.q === eb.q;
}
function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; }; }
function exTimeSec(sets, rest, work) { return sets * (work + rest) + 45; }

var WEIRD = /clean|snatch|jerk|iron cross|spell caster|crucifix|manual|bear crawl|\bjump|\bbound|sprint|drag|atlas|axle|log lift|tire|stone|yoke|farmer|conan|circus|dynamic|handstand|muscle.?up|clap|assisted|windmill|turkish|twist|rotation|pull.?over|\bpullover|pronation|supination|bent.?knee hip|leg lift|butt lift|spiderman|scorpion|frog|jackknife|pass|toss|throw|slam|wrestler|hanging|roll|v-sit|dead bug|gorilla|flutter|clock|hyperextension|reverse triceps bench|rear delt row|kneeling squat|cable lift|cocoon|one-legged|scapular|rocky|anti-gravity|bench press - with bands|v-bar pullup|wide-grip rear|guillotine|reverse band|calf-machine shoulder|middle back shrug|behind the back/i;
var CLASSIC = /\b(bench press|incline dumbbell press|barbell squat|goblet squat|leg press|romanian deadlift|barbell deadlift|pulldown|pullups|chin-up|bent over barbell row|one-arm dumbbell row|bent over two-dumbbell row|seated cable rows|shoulder press|military press|side lateral raise|pushdown|barbell curl|dumbbell bicep curl|hammer curls|leg curl|leg extensions|calf raise|hip thrust|crunches|cable crunch|lunges|face pull|cable crossover|butterfly|chest press|hack squat|pushups|dumbbell flyes|skullcrusher|ez-bar curl|dips)/i;
function famKey(n) {
  n = n.toLowerCase();
  if (/pull-?ups?|chin-?ups?|pullups|chinups/.test(n)) return 'pullup';
  if (/push[- ]?ups?|pushups/.test(n)) return 'pushup';
  if (/crunch|sit-?up|v-up/.test(n)) return 'crunch';
  if (/wrist/.test(n)) return 'wrist';
  if (/leg curl|hamstring curl/.test(n)) return 'legcurl';
  if (/leg extension/.test(n)) return 'legext';
  if (/hip extension|back extension|hyperextension|reverse hyper/.test(n)) return 'backext';
  if (/leg raise|knee raise|toes to bar|leg lift/.test(n)) return 'legraise';
  if (/glute.?ham/.test(n)) return 'ghr';
  if (/upright.*row/.test(n)) return 'upright';
  if (/leg press/.test(n)) return 'legpress';
  if (/curl/.test(n)) return 'curl';
  if (/calf/.test(n)) return 'calf';
  if (/squat/.test(n)) return 'squat';
  if (/deadlift/.test(n)) return 'deadlift';
  if (/lunge|split squat|step.?up/.test(n)) return 'lunge';
  if (/\brows?\b/.test(n)) return 'row';
  if (/raise/.test(n)) return 'raise';
  if (/fly|flye|crossover|butterfly/.test(n)) return 'fly';
  if (/pulldown|pull-down/.test(n)) return 'pulldown';
  if (/bench press|chest press|floor press/.test(n)) return 'bench';
  if (/shoulder press|military|overhead press/.test(n)) return 'ohp';
  if (/extension|skull|pushdown|kickback/.test(n)) return 'tri';
  if (/shrug/.test(n)) return 'shrug';
  if (/thrust|bridge/.test(n)) return 'bridge';
  return null;
}
var STAPLE = /bench press|shoulder press|overhead press|military press|incline (dumbbell )?press|row|squat|lunge|deadlift|romanian|curl|lateral raise|front raise|rear delt|flye|fly\b|extension|kickback|push.?up|pushup|pull.?up|pullup|chin.?up|dip|shrug|crunch|plank|hip thrust|glute bridge|calf raise|pulldown|step.?up|good morning|skull|press$/i;
/* ---------- injuries: which exercises load which joint ----------
   hi = puts a lot of load or awkward range on the area, md = some load. "careful" skips hi, "avoid" skips hi and md. */
var INJ_AREAS = [['shoulder', 'Shoulder'], ['elbow', 'Elbow'], ['wrist', 'Wrist'], ['back', 'Lower back'], ['neck', 'Neck'], ['hip', 'Hip'], ['knee', 'Knee'], ['ankle', 'Ankle / foot']];
var INJ_RULES = {
  shoulder: { hi: { test: function (n) { return /overhead|military|shoulder press|push press|arnold|behind the neck|upright|row to neck|high pull|around the world|\bdips?\b|handstand|snatch|jerk|pull-?over|kipping|muscle.?up|bradford|cuban|seesaw|see-saw|landmine press|z press|neck press/i.test(n) || (/press/i.test(n) && !/leg|calf|bench|chest|floor|board|pin|close|incline|decline|tricep|jm |tate|hip|crunch|sit-?up|pallof|pec|machine fly/i.test(n)); } }, md: /front .*raise|front raise|\by[- ]raise|rear delt raise|bench press|board press|pin press|incline|decline|\bfly|flye|cross ?over|wipers|triceps? extension|tricep extension|triceps press|deltoid raise|side lateral|pec deck|butterfly|lateral raise|front raise|push[- ]?ups?|pushups|pull[- ]?ups?|pullups|chin|pulldown|skull|french press|lying triceps|floor press|chest press|face pull/i },
  elbow: { hi: /skull|french press|lying triceps|close-grip bench|\bdips?\b|preacher|triceps? extension|tricep.*extension|overhead triceps|jm press|tate press|spider curl/i, md: /curl|pushdown|press-?down|kickback|push[- ]?ups?|pushups|chin|pull[- ]?ups?|pullups|bench press|pulldown/i },
  wrist: { hi: /front squat|clean|push[- ]?ups?|pushups|handstand|wrist|reverse curl|snatch|plank|\bdips?\b|zottman|reverse grip/i, md: /bench press|curl|press|row|deadlift|farmer/i },
  back: { hi: /deadlift|good morning|bent over (barbell |two-dumbbell )?row|barbell row|pendlay|romanian|stiff|hyperext|back extension|barbell squat|back squat|front squat|\bclean|snatch|t-bar|jefferson|zercher|swing|sit-?up|v-up|superman|reverse hyper|rack pull|jackknife/i, md: /squat|lunge|\brow\b|leg press|standing.*press|military|push press|overhead press|crunch|leg raise|hip thrust|glute bridge|shrug|step.?up|kettlebell/i },
  neck: { hi: /\bneck\b|shrug|upright row|behind the neck|headstand/i, md: /crunch|sit-?up|deadlift|overhead|military|bridge|farmer/i },
  hip: { hi: /squat|lunge|deadlift|good morning|split|pistol|abduct|adduct|step.?up|sumo|hanging leg raise|leg raise|thruster/i, md: /leg press|hip thrust|glute bridge|swing|hyperext|kickback|leg curl|crunch/i },
  knee: { hi: /squat|lunge|leg extension|jump|box|step.?up|pistol|sissy|hack|split|leg press|thruster/i, md: /deadlift|leg curl|swing|wall sit|calf.*leg press|good morning|hip thrust/i },
  ankle: { hi: /jump|lunge|calf raise|calf press|step.?up|box|run|sprint|skip|pistol|hop|split squat/i, md: /squat|deadlift|thruster|swing|farmer/i }
};
var injuryList = function () { return []; };   // the UI points this at Settings → Injuries: [{a: area, s: 'careful'|'avoid'}]
function injuryHits(e) {
  var out = [], nm = e ? e.n + ' | ' + e.n.replace(/-/g, ' ').replace(/\brows\b/gi, 'row').replace(/\braises\b/gi, 'raise') : '';
  injuryList().forEach(function (inj) { var R = INJ_RULES[inj.a]; if (!R || !e) return; var lv = R.hi.test(nm) ? 'hi' : R.md.test(nm) ? 'md' : null; if (lv) out.push({ a: inj.a, s: inj.s, lv: lv, block: lv === 'hi' || inj.s === 'avoid' }); });
  return out;
}
function injuryBlocked(e) { return injuryHits(e).some(function (h) { return h.block; }); }
/* how recently and how often each exercise was done: { name: { d: days since last time, n: times in the last 14 days } } */
function recency(workouts, now) {
  var out = {}; now = now || Date.now();
  workouts.forEach(function (w) {
    var d = (now - w.t) / DAY;
    w.ex.forEach(function (x) {
      var r = out[x.n] || (out[x.n] = { d: 999, n: 0 }); if (d < r.d) r.d = d; if (d <= 14) r.n++;
      var f = famKey(x.n); if (f) { var k = 'fam:' + f; if (!(out[k] < d)) out[k] = d; }
    });
  });
  return out;
}
/* variety: a big push away from what you did in the last few days, a small one for anything frequent */
function recencyPenalty(r) {
  if (!r) return 0;
  var p = r.d < 2.5 ? 3.2 : r.d < 4.5 ? 2.2 : r.d < 7.5 ? 1.1 : 0;
  return p + Math.max(0, r.n - 1) * 0.6;
}
/* pick from the strongest few, weighted toward the top, so the same favourite does not win every time */
function softPick(list, score, R, top) {
  if (!list.length) return null;
  var sc = list.map(function (e) { return { e: e, s: score(e) }; }).sort(function (a, b) { return b.s - a.s; }).slice(0, top || 5);
  var best = sc[0].s, ws = sc.map(function (x) { return Math.exp((x.s - best) * 1.1); }), tot = ws.reduce(function (a, b) { return a + b; }, 0), r = R() * tot;
  for (var i = 0; i < sc.length; i++) { r -= ws[i]; if (r <= 0) return sc[i].e; }
  return sc[0].e;
}
/* how alike two exercises are: same muscles first, then the same kind of lift, equipment and movement */
function exSimilarity(a, b) {
  var s = 0;
  if (a.p[0] === b.p[0]) s += 5; else if (a.p.some(function (g) { return b.p.indexOf(g) >= 0; })) s += 2.5;
  if (a.pm && b.pm && a.pm[0] && a.pm[0] === b.pm[0]) s += 2;
  var ka = parseK(a.k), kb = parseK(b.k); if (ka && kb && ka.cls === kb.cls) s += 3;
  var fa = famKey(a.n); if (fa && fa === famKey(b.n)) s += 2;
  if (a.m && a.m === b.m) s += 1;
  if (a.q === b.q) s += 1.5;
  var sa = a.s || [], sb = b.s || []; sa.forEach(function (g) { s += sb.indexOf(g) >= 0 ? 0.5 : -0.25; }); sb.forEach(function (g) { if (sa.indexOf(g) < 0) s -= 0.25; });
  var na = nameKey(a.n), nb = nameKey(b.n);
  if (na.length && nb.length) s += 3 * na.filter(function (x) { return nb.indexOf(x) >= 0; }).length / Math.max(na.length, nb.length);
  return s;
}
/* alternatives to one exercise, most similar first. opts: { gear, exclude: [names] } */
function similarExercises(name, opts) {
  var a = BYNAME[name]; if (!a) return [];
  var gm = gearMap(opts.gear), ex = opts.exclude || [];
  return EX.filter(function (e) {
    if (e.n === name || ex.indexOf(e.n) >= 0) return false;
    if (e.c !== 'strength' && e.c !== 'powerlifting' && e.c !== a.c) return false;
    if (!available(e, gm) || WEIRD.test(e.n) || injuryBlocked(e)) return false;
    return e.p.some(function (g) { return a.p.indexOf(g) >= 0 || a.s.indexOf(g) >= 0; });
  }).map(function (e) { return { e: e, s: exSimilarity(a, e) }; }).sort(function (x, y) { return y.s - x.s; });
}
function candidatePool(opts) {
  var gm = gearMap(opts.gear);
  var maxL = LEVEL_RANK[opts.level] || 2;
  return EX.filter(function (e) {
    if (e.c !== 'strength' && e.c !== 'powerlifting') return false;
    if (!available(e, gm)) return false;
    if (e.gear.indexOf('other_gear') >= 0 || e.gear.indexOf('cardio') >= 0) return false;
    if ((LEVEL_RANK[e.l] || 2) > maxL) return false;
    if (WEIRD.test(e.n) && !e.cur) return false;
    if (injuryBlocked(e)) return false;
    if (e.gear.length === 1 && e.gear[0] === 'bodyweight') { var txt = e.i.join(' ').toLowerCase(); if (!gm.smith && /smith machine/.test(txt)) return false; if (!gm.cable && /pulley|cable/.test(txt)) return false; if (!gm.barbell && /barbell|power rack|squat rack/.test(txt)) return false;
      var nl = e.n.toLowerCase();
      if (!gm.bench && /\bbench\b|decline/.test(nl)) return false;
      if (!gm.stability_ball && /exercise ball|stability ball|swiss ball/.test(nl + ' ' + txt)) return false;
      if (!gm.dumbbell && /dumbbell/.test(nl + ' ' + txt)) return false;
      if (!gm.barbell && !gm.pullup_bar && /\bbar\b/.test(txt)) return false; }
    return e.p.some(function (g) { return opts.groups.indexOf(g) >= 0; });
  });
}
var COMBO = /to press|to row|devil press|man maker|clean and press|jump squat|renegade|gorilla|squeeze press|high pull|b-stance|heels-elevated/i;
/* how many workouts ago you last did an exercise for the very first time (0 = in your last workout) */
function sinceNew(workouts) {
  var seen = {}, last = -1, list = workouts.slice().sort(function (a, b) { return a.t - b.t; });
  list.forEach(function (w, i) { w.ex.forEach(function (x) { if (!seen[x.n]) { seen[x.n] = 1; last = i; } }); });
  return list.length - 1 - last;
}
function generateWorkout(opts, workouts, seed) {
  var G = GOALS[opts.goal] || GOALS.strength, R = rng(seed || 1);
  var groups = GROUP_ORDER.filter(function (g) { return opts.groups.indexOf(g) >= 0; });
  var pool = candidatePool(opts);
  var hist = allHistories(workouts), rec = recency(workouts, opts.now);
  var budget = opts.minutes * 60 - (opts.minutes >= 30 ? 240 : 120);
  var chosen = [], counts = {}, used = 0;
  var known = {}; groups.forEach(function (g) { known[g] = 0; });
  Object.keys(hist).forEach(function (n) { BYNAME[n].p.forEach(function (g) { if (known[g] != null) known[g]++; }); });
  groups.forEach(function (g) { counts[g] = 0; });
  function weightOf(e, g, wantCompound) {
    var s = R() * 2.2, r = rec[e.n];
    if (hist[e.n] && (!r || r.d >= 7.5)) s += 0.9;   // familiar, but not done this week
    if (!hist[e.n]) s -= 3 * Math.min(1, known[g] / 4);   // stick to lifts you have numbers for; new ones get their own slot below
    else if (wantCompound) s += Math.min(1.2, hist[e.n].length * 0.3);   // the main lifts repeat the most, so progress is easy to see
    if (wantCompound && COMBO.test(e.n)) s -= 2.5;        // good helpers, but not something to load heavy as a main lift
    if (e.cur && !hist[e.n] && WEIRD.test(e.n)) s -= 4;   // fun extras: only offered in the new slot
    s -= recencyPenalty(r);
    var fk0 = famKey(e.n), fd = fk0 ? rec['fam:' + fk0] : null;
    if (fd != null && fd < 3.5) s -= 1.2;            // same kind of move (e.g. any crunch) in the last few days
    if (e.k) s += 0.6;                              // counts toward your strength rank
    if (wantCompound) s += isComp(e) ? 2.5 : 0; else s += !isComp(e) ? 1 : 0;
    if (e.p[0] === g) s += 1.2;
    if (STAPLE.test(e.n)) s += 2.2;
    if (CLASSIC.test(e.n)) s += 2.5;
    if (e.q === 'bands') s -= 1.2;
    if (e.p.length > 3) s -= 1.5;
    return s;
  }
  function plan(e, wantCompound) {
    if (isTimed(e)) { var ti = timedItem(e); ti.sets = opts.minutes <= 20 ? 2 : ti.sets; return ti; }
    var comp = isComp(e) && wantCompound, bw = isBW(e);
    // short sessions start every move at 2 sets so a second exercise fits; spare time is added back as sets below
    return { n: e.n, sets: opts.minutes <= 20 ? 2 : comp ? G.cSets : G.aSets, lo: bw ? Math.max(10, comp ? G.cLo : G.aLo) : (comp ? G.cLo : G.aLo), hi: bw ? Math.max(15, comp ? G.cHi : G.aHi) : (comp ? G.cHi : G.aHi), rest: comp ? G.cRest : G.aRest, comp: comp, g: null };
  }
  // one or two small muscles (e.g. just Biceps) only have a few kinds of move, so allow more of each kind
  var narrow = groups.length <= 2 && groups.every(function (g) { return ['Biceps', 'Triceps', 'Forearms', 'Calves', 'Core', 'Shoulders'].indexOf(g) >= 0 || groups.length === 1; });
  function famCap(fk) { return fk === 'shrug' || fk === 'crunch' ? (narrow ? 2 : 1) : (narrow ? 4 : 2); }
  var famLimited = false;
  var maxEx = clamp(Math.round(opts.minutes / 7.5), 2, 9), guard = 0;
  while (guard++ < 60 && chosen.length < maxEx) {
    // pick the group with the fewest picks (ties follow the size order)
    var g = groups.slice().sort(function (a, b) { return counts[a] - counts[b] || groups.indexOf(a) - groups.indexOf(b); })[0];
    var wantCompound = counts[g] === 0 || (counts[g] === 1 && R() < 0.35);
    var cands = pool.filter(function (e) {
      if (e.p.indexOf(g) < 0) return false;
      if (chosen.some(function (c) { return c.n === e.n || similar(c.n, e.n); })) return false;
      var fk = famKey(e.n); if (fk && chosen.filter(function (c) { return famKey(c.n) === fk; }).length >= famCap(fk)) return false;
      return true;
    });
    if (!cands.length) {
      if (pool.some(function (e) { return e.p.indexOf(g) >= 0 && !chosen.some(function (c) { return c.n === e.n; }); })) famLimited = true;
      counts[g] += 99; if (groups.every(function (x) { return counts[x] >= 99; })) break; continue;
    }
    var e = softPick(cands, function (x) { return weightOf(x, g, wantCompound); }, R, 5), p = plan(e, wantCompound); p.g = g;
    var t = exTimeSec(p.sets, p.rest, 40);
    if (used + t > budget) {
      // try a smaller version: 2 sets, then an accessory-style slot with shorter rest; otherwise this group is done
      p.sets = 2; t = exTimeSec(2, p.rest, 40);
      if (used + t > budget && chosen.length) {
        var alt = softPick(cands, function (x) { return weightOf(x, g, false); }, R, 5), pa = plan(alt, false); pa.g = g; pa.sets = 2;
        var ta = exTimeSec(2, pa.rest, 40);
        if (used + ta <= budget) { e = alt; p = pa; t = ta; }
        else { counts[g] += 99; if (groups.every(function (x) { return counts[x] >= 99; })) break; continue; }
      }
    }
    chosen.push(p); used += t;
    e.p.forEach(function (pg) { if (counts[pg] != null && counts[pg] < 99) counts[pg] += (pg === g ? 1 : 0.5); });
  }
  /* something new now and then: one helper is traded for a move you have never logged. The main lifts are left alone.
     fresh 0 = never, 1 = about every other workout, 2 = every workout (two in longer ones) */
  if (opts.fresh && Object.keys(hist).length >= 6 && chosen.length >= 2) {
    var want = opts.fresh > 1 ? (chosen.length >= 5 ? 2 : 1) : R() < [0.35, 0.7][sinceNew(workouts)] || sinceNew(workouts) > 1 ? 1 : 0;
    want -= chosen.filter(function (c) { return !hist[c.n]; }).length;
    var slots = chosen.map(function (c, i) { return i; }).filter(function (i) { return hist[chosen[i].n] && !chosen[i].comp; });
    if (!slots.length && chosen[chosen.length - 1].g !== chosen[0].g && hist[chosen[chosen.length - 1].n]) slots = [chosen.length - 1];
    while (want > 0 && slots.length) {
      var si = slots.splice(Math.floor(R() * slots.length), 1)[0], old = chosen[si], rest = chosen.filter(function (c) { return c !== old; });
      var fresh = pool.filter(function (e) {
        if (hist[e.n] || e.p.indexOf(old.g) < 0 || (e.a == null && !e.cur && !e.fx)) return false;
        if (rest.some(function (c) { return similar(c.n, e.n); })) return false;
        var fk = famKey(e.n); return !fk || rest.filter(function (c) { return famKey(c.n) === fk; }).length < famCap(fk);
      });
      var ne = softPick(fresh, function (e) { return R() * 2.5 + (e.cur ? 1.4 : 0) + (e.k ? 0.5 : 0) + (STAPLE.test(e.n) ? 0.8 : 0) + (e.p[0] === old.g ? 1.2 : 0) + (isComp(e) ? 0 : 0.4) - (e.q === 'bands' ? 1.5 : 0) - recencyPenalty(rec[e.n]); }, R, 8);
      if (!ne) continue;
      var np = plan(ne, false), t0 = exTimeSec(old.sets, old.rest, 40); np.g = old.g; if (!isTimed(ne)) np.sets = Math.min(np.sets, old.sets);
      used += exTimeSec(np.sets, np.rest, 40) - t0; chosen[si] = np; want--;
    }
  }
  // fill remaining time by adding a set to compounds, then accessories
  var guard2 = 0;
  while (guard2++ < 30 && chosen.length) {
    var left = budget - used, added = false;
    for (var i = 0; i < chosen.length; i++) {
      var c = chosen[i], per = 40 + c.rest, max = c.comp ? 5 : 4;
      if (c.sets < max && left >= per) { c.sets++; used += per; left -= per; added = true; }
    }
    if (!added) break;
  }
  // order: compounds first, then by group size order
  chosen.sort(function (a, b) {
    return (b.comp ? 1 : 0) - (a.comp ? 1 : 0) || GROUP_ORDER.indexOf(a.g) - GROUP_ORDER.indexOf(b.g);
  });
  var core = chosen.filter(function (c) { return c.g === 'Core'; });
  chosen = chosen.filter(function (c) { return c.g !== 'Core'; }).concat(core);
  var secs = 0; chosen.forEach(function (c) { secs += exTimeSec(c.sets, c.rest, 40); });
  var est = Math.round((secs + (opts.minutes >= 30 ? 240 : 120)) / 60);
  var short = est < opts.minutes * 0.7;
  return { items: chosen, estMin: est, short: short, why: short ? (famLimited ? 'variety' : 'gear') : '' };
}
function swapExercise(opts, current, item, workouts, seed) {
  var R = rng(seed || 7), pool = candidatePool(opts);
  var g = item.g || opts.groups[0];
  var others = current.filter(function (c) { return c.n !== item.n; });
  var base = pool.filter(function (e) { return e.p.indexOf(g) >= 0 && !current.some(function (c) { return c.n === e.n || similar(c.n, e.n); }); });
  // keep the family limits the builder uses (e.g. one crunch), unless that leaves nothing
  var cands = base.filter(function (e) { var fk = famKey(e.n); return !fk || fk === famKey(item.n || '') || others.filter(function (c) { return famKey(c.n) === fk; }).length < (fk === 'shrug' || fk === 'crunch' ? 1 : 2); });
  if (!cands.length) cands = base;
  if (!cands.length) return null;
  var hasHist = {}; workouts.forEach(function (w) { w.ex.forEach(function (x) { hasHist[x.n] = 1; }); });
  var rec = recency(workouts), best = null, bs = -1e9;
  cands.forEach(function (e) {
    var s = R() * 2 + (item.comp ? (isComp(e) ? 1.5 : 0) : (!isComp(e) ? 1 : 0)) + (hasHist[e.n] ? 0.5 : 0) - recencyPenalty(rec[e.n]) * 0.5;
    if (s > bs) { bs = s; best = e; }
  });
  // a fresh rep range and rest for the new move (bodyweight moves get higher reps), keeping your set count
  var G = GOALS[opts.goal] || GOALS.strength, comp = !!item.comp && isComp(best), bw = isBW(best);
  return { n: best.n, sets: item.sets, lo: bw ? Math.max(10, comp ? G.cLo : G.aLo) : (comp ? G.cLo : G.aLo), hi: bw ? Math.max(15, comp ? G.cHi : G.aHi) : (comp ? G.cHi : G.aHi), rest: comp ? G.cRest : G.aRest, comp: comp, g: g };
}

/* ---------- stretches before (moving warm-ups, foam rolling) or after (held stretches) a workout ---------- */
function stretchesFor(groups, when, gear, have, n) {
  var gm = gearMap(gear), out = [], used = {};
  (have || []).forEach(function (x) { used[x] = 1; });
  var ok = function (e) { return e.c === 'stretching' && available(e, gm) && !used[e.n] && !injuryBlocked(e) && (when === 'pre' ? stretchKind(e) !== 'static' : stretchKind(e) === 'static'); };
  var score = function (e) { var s = 0; if (stretchKind(e) === 'dyn') s += 1; if (/dynamic/i.test(e.n)) s += 1; if (/SMR/.test(e.n)) s += 0.5; if (e.l === 'beginner') s += 0.5; return s + (e.id % 7) / 10; };
  var round = 0;
  while (out.length < n && round < 3) {
    groups.forEach(function (g) {
      if (out.length >= n) return;
      var c = EX.filter(function (e) { return ok(e) && e.p.indexOf(g) >= 0; }).sort(function (a, b) { return score(b) - score(a); })[0];
      if (c) { out.push(c); used[c.n] = 1; }
    });
    round++;
  }
  if (out.length < n) EX.filter(ok).sort(function (a, b) { return score(b) - score(a); }).slice(0, n - out.length).forEach(function (e) { out.push(e); });
  return out;
}

/* ---------- building a live workout from a plan ---------- */
function makeWorkoutEx(workouts, item, unit) {
  if (isDist(BYNAME[item.n])) return { n: item.n, lo: 1, hi: 1, rest: 0, sets: [{ w: 0, r: null, d: null, tm: null, done: false }] };
  var sg = suggest(workouts, item.n, item.lo, item.hi, unit);
  var sets = [];
  for (var i = 0; i < item.sets; i++) sets.push({ w: sg.w, r: sg.r, done: false, sug: true });
  var out = { n: item.n, lo: item.lo, hi: item.hi, rest: item.rest, sets: sets }; if (sg.hint) out.hint = sg.hint;
  return out;
}
function timedItem(e) {
  var k = stretchKind(e);
  if (k === 'static') return { n: e.n, sets: 2, lo: 30, hi: 30, rest: 15, comp: false, g: e.p[0] };
  if (k === 'roll') return { n: e.n, sets: 1, lo: 45, hi: 60, rest: 15, comp: false, g: e.p[0] };
  return { n: e.n, sets: 3, lo: 30, hi: 60, rest: 60, comp: false, g: e.p[0] };
}
function defaultItem(name, goal) {
  var e = BYNAME[name], G = GOALS[goal] || GOALS.strength, comp = e && isComp(e), bw = e && isBW(e);
  if (isTimed(e)) return timedItem(e);
  if (isDist(e)) return { n: name, sets: 1, lo: 1, hi: 1, rest: 0, comp: false, g: e.p[0] };
  if (stretchKind(e) === 'dyn') return { n: name, sets: 1, lo: 10, hi: 12, rest: 15, comp: false, g: e.p[0] };
  return { n: name, sets: comp ? G.cSets : G.aSets, lo: bw ? Math.max(10, comp ? G.cLo : G.aLo) : (comp ? G.cLo : G.aLo), hi: bw ? Math.max(15, comp ? G.cHi : G.aHi) : (comp ? G.cHi : G.aHi), rest: comp ? G.cRest : G.aRest, comp: comp, g: e && e.p[0] };
}

/* ---------- finishing: turn a draft into a saved workout ---------- */
function finishDraft(draft, now) {
  var ex = [];
  draft.ex.forEach(function (e) {
    var sets = e.sets.filter(function (s) { return s.done && !s.wu && (+s.r > 0); }).map(function (s) {
      var o = { w: +s.w || 0, r: +s.r || 0 }; if (+s.d > 0) o.d = +s.d; if (+s.tm > 0) o.tm = +s.tm; if (+s.tp > 0) o.tp = +s.tp; if (+s.ef > 0) o.ef = +s.ef; if (s.k) o.k = s.k; return o;
    });
    if (sets.length) ex.push({ n: e.n, sets: sets });
  });
  var out = { id: draft.id, t: draft.t, dur: Math.max(60, Math.round((now - draft.t) / 1000)), ex: ex };
  if (draft.easy) out.easy = 1;
  if (draft.pg) out.pg = draft.pg;
  return out;
}
function workoutVolume(w) { var v = 0; w.ex.forEach(function (e) { if (isDist(BYNAME[e.n])) return; e.sets.forEach(function (s) { v += (+s.w || 0) * (+s.r || 0); }); }); return v; }
function workoutSets(w) { var n = 0; w.ex.forEach(function (e) { n += e.sets.filter(isWork).length; }); return n; }
function findPRs(prior, w) {
  var res = [], seen = {};
  w.ex.forEach(function (e) {
    if (seen[e.n]) return; seen[e.n] = 1;
    if (isDist(BYNAME[e.n])) return;   // runs and rides have no strength best
    var ex = BYNAME[e.n], h = exHistory(prior, e.n), best = 0, prev = 0;
    w.ex.forEach(function (o) { if (o.n === e.n) best = Math.max(best, sessionBest(ex, o.sets, w.t)); });
    h.forEach(function (x) { if (x.best > prev) prev = x.best; });
    if (best > 0 && prev > 0 && best > prev * 1.0001) res.push({ n: e.n, best: best, prev: prev });
  });
  return res;
}
function groupsHit(w) {
  var s = {};
  w.ex.forEach(function (e) { var x = BYNAME[e.n]; if (x && x.c !== 'stretching') x.p.forEach(function (g) { s[g] = 1; }); });
  return GROUPS.filter(function (g) { return s[g]; });
}

/* ---------- example history shown until the first real workout ---------- */
function sampleWorkouts(now) {
  var plans = [
    { day: 0, ex: [['Dumbbell Bench Press', 55, 8], ['Seated Dumbbell Press', 35, 8], ['Side Lateral Raise', 15, 12], ['Tricep Dumbbell Kickback', 15, 12], ['Crunches', 0, 20]] },
    { day: 2, ex: [['One-Arm Dumbbell Row', 60, 10], ['Bent Over Two-Dumbbell Row', 45, 10], ['Dumbbell Bicep Curl', 25, 10], ['Hammer Curls', 25, 10]] },
    { day: 4, ex: [['Goblet Squat', 55, 10], ['Romanian Deadlift', 95, 10], ['Dumbbell Lunges', 30, 10], ['Standing Dumbbell Calf Raise', 55, 15]] }
  ];
  var out = [], weeks = 10, wk, p, start = now - weeks * 7 * DAY;
  for (wk = 0; wk < weeks; wk++) {
    for (p = 0; p < plans.length; p++) {
      var t = start + (wk * 7 + plans[p].day) * DAY + 17 * 3600000;
      if (t > now) continue;
      if ((wk * 3 + p) % 11 === 5) continue;
      var ex = plans[p].ex.map(function (x, i) {
        var bw = x[1] === 0, step = x[1] <= 25 ? 5 : 4;
        var w = bw ? 0 : x[1] + 5 * Math.floor(wk / step);
        var dip = ((wk + i + p) % 5 === 4) ? -5 : 0;
        var sets = [];
        for (var s = 0; s < 3; s++) {
          var r = bw ? x[2] + Math.floor(wk / 2) - s : x[2] + (wk % 4 === 3 ? 1 : 0) - (s === 2 ? 1 : 0);
          sets.push({ w: bw ? 0 : Math.max(5, w + dip), r: r });
        }
        return { n: x[0], sets: sets };
      });
      out.push({ id: 'sample' + wk + p, t: t, dur: 3000 + ((wk * 7 + p) % 5) * 300, ex: ex, sample: true });
    }
  }
  return out;
}


/* ---------- body profile & rank (1-100 vs lifters of your bodyweight and sex, per Strength Level's tables) ---------- */
var CLASS_NAME = { bench: 'Bench press', squat: 'Squat', deadlift: 'Deadlift', ohp: 'Overhead press', incline: 'Incline bench press', frontsquat: 'Front squat', rdl: 'Romanian deadlift', hipthrust: 'Hip thrust', bbrow: 'Barbell row', bbcurl: 'Barbell curl', bbshrug: 'Barbell shrug', dbbench: 'Dumbbell bench press', dbpress: 'Dumbbell shoulder press', dbcurl: 'Dumbbell curl', hammer: 'Hammer curl', dbtri: 'Dumbbell triceps extension', dbfly: 'Dumbbell fly', dbshrug: 'Dumbbell shrug', dbfront: 'Dumbbell front raise', dblat: 'Lateral raise', dbrow: 'Dumbbell row', dblunge: 'Dumbbell lunge', pulldown: 'Lat pulldown', cablerow: 'Seated cable row', pushdown: 'Triceps pushdown', legpress: 'Leg press', hack: 'Hack squat', chestpress: 'Chest press machine', legcurl: 'Leg curl', legext: 'Leg extension', calfmach: 'Weighted calf raise', cablecrunch: 'Cable crunch', wristcurl: 'Wrist curl', pullup: 'Pull-ups', pushup: 'Push-ups', dip: 'Dips', situp: 'Sit-ups', calfbw: 'Bodyweight calf raise', hangleg: 'Hanging leg raise' };
var Z5 = [-1.6449, -0.8416, 0, 0.8416, 1.6449];
function normCdf(z) {
  var t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function parseK(k) { if (!k) return null; var a = String(k).split('*'); return { cls: a[0], m: a[1] ? +a[1] : 1 }; }
function ft2cm(ft, inch) { return ((+ft || 0) * 12 + (+inch || 0)) * 2.54; }
function cm2ftin(cm) { var tot = Math.round(cm / 2.54); return { ft: Math.floor(tot / 12), inch: tot % 12 }; }
/* the stats entered in Settings: sex 'M'|'F', height in cm, weigh-in log [{t, w(lb)}] */
function bodyReady(b) { return !!(b && (b.sex === 'M' || b.sex === 'F') && b.h > 90 && curWeightLb(b)); }
function curWeightLb(b) { if (!b) return 0; if (b.log && b.log.length) return b.log[b.log.length - 1].w; return +b.w || 0; }
function bwAt(b, t) {
  var log = b.log || [];
  if (!log.length) return +b.w || 0;
  var v = log[0].w;
  for (var i = 0; i < log.length; i++) if (log[i].t <= t) v = log[i].w;
  return v;
}
/* Published standards are by bodyweight only, so rank against them at your actual bodyweight.
   (An earlier version nudged this for height; that made targets drift a few % from the published tables.) */
function effBW(sex, hCm, wLb) { return wLb; }
/* standard anchors (Beginner..Elite = 5/20/50/80/95th percentile) for a lift at a bodyweight, log-log interpolated */
function stdName(cls) { return CLASS_NAME[cls] || (DATA.std[cls] && DATA.std[cls].name) || cls; }
/* The published tables come from keen lifters logging their own bests, so Iron Ledger sets every level a bit easier,
   most at the bottom (so people starting out aren't discouraged) and least at the top (Elite still means elite).
   Weights: Beginner 80% of the published number, Novice 85%, Intermediate 90%, Advanced 93%, Elite 95%. Reps: 70 / 80 / 85 / 88 / 90%. */
var EASE = { w: [0.8, 0.85, 0.9, 0.93, 0.95], reps: [0.7, 0.8, 0.85, 0.88, 0.9] };
var STD_MEMO = {};
function stdAt(cls, sex, bw) {
  var mk = cls + '|' + sex + '|' + Math.round(bw * 4), hit = STD_MEMO[mk]; if (hit) return hit.slice();
  var r = stdAtRaw(cls, sex, bw); if (!r) return r;
  var f = DATA.std[cls].u === 'reps' ? EASE.reps : EASE.w;
  r = r.map(function (x, i) { return x * f[i]; });
  STD_MEMO[mk] = r.slice(); return r;
}
/* the published numbers, unchanged */
function stdAtRaw(cls, sex, bw) { return stdAt0(cls, sex, Math.round(bw * 4) / 4); }
function stdAt0(cls, sex, bw) {
  var st = DATA.std[cls]; if (!st) return null;
  var rows = st[sex], keys = Object.keys(rows).map(Number).sort(function (a, b) { return a - b; });
  var x = Math.log(clamp(bw, keys[0] * 0.7, keys[2] * 1.5)), xs = keys.map(Math.log), out = [];
  for (var i = 0; i < 5; i++) {
    var ys = keys.map(function (k) { return Math.log(Math.max(rows[k][i], 0.3)); });
    var j = x <= xs[1] ? 0 : 1;
    var y = ys[j] + (ys[j + 1] - ys[j]) * (x - xs[j]) / (xs[j + 1] - xs[j]);
    out.push(Math.exp(y));
  }
  for (i = 1; i < 5; i++) if (out[i] <= out[i - 1]) out[i] = out[i - 1] * 1.02;
  return out;
}
/* z-score (rank among peers) of performance v against the anchors */
function zOf(a, v) {
  if (!(v > 0)) return -3;
  var lv = Math.log(v), la = a.map(function (x, i) { return Math.log(x) + i * 0.004; }), i;
  if (lv <= la[0]) return Math.max(-3, Z5[0] - (la[0] - lv) / (la[1] - la[0]) * (Z5[1] - Z5[0]));
  if (lv >= la[4]) return Math.min(3, Z5[4] + (lv - la[4]) / (la[4] - la[3]) * (Z5[4] - Z5[3]));
  for (i = 0; i < 4; i++) if (lv <= la[i + 1]) return Z5[i] + (lv - la[i]) / (la[i + 1] - la[i]) * (Z5[i + 1] - Z5[i]);
  return 0;
}
function pctOfZ(z) { return normCdf(z) * 100; }
function scoreOfZ(z) { return clamp(Math.round(pctOfZ(z)), 1, 100); }
function tierOf(score) { return score >= 95 ? 'Elite' : score >= 80 ? 'Advanced' : score >= 50 ? 'Intermediate' : score >= 20 ? 'Novice' : 'Beginner'; }
/* rank of one exercise at time t (workBest: best of your last 3 sessions in 2 months), or null if it has no standard */
function exerciseRank(name, h, B, t) {
  var ex = BYNAME[name], k = ex && parseK(ex.k); if (!k || !DATA.std[k.cls] || !B) return null;
  var wb = workBest(h, t, 'rb'); if (!wb) return null;
  var last = wb.last, best = wb.best;
  var bw = bwAt(B, t); if (!bw) return null;
  var a = stdAt(k.cls, B.sex, effBW(B.sex, B.h, bw)); if (!a) return null;
  var z = zOf(a, best / k.m);
  return { z: z, pct: pctOfZ(z), score: scoreOfZ(z), est: !!ex.ke, cls: k.cls, n: last + 1, eq: best / k.m, anchors: a, lt: h[last].t };
}
function groupRankAt(hists, group, B, t) {
  var num = 0, den = 0, cnt = 0;
  Object.keys(hists).forEach(function (n) {
    var ex = BYNAME[n]; if (!ex) return;
    var w = ex.p.indexOf(group) >= 0 ? 1 : (ex.s.indexOf(group) >= 0 ? 0.35 : 0); if (!w) return;
    var r = exerciseRank(n, hists[n], B, t); if (!r) return;
    var ww = w * Math.min(r.n, 4) * (r.est ? 0.6 : 1) * staleW(r.lt, t);
    num += r.z * ww; den += ww; cnt++;
  });
  if (!den) return null;
  var z = num / den;
  return { z: z, pct: pctOfZ(z), score: scoreOfZ(z), n: cnt };
}
function groupRankSeries(hists, group, B, endT, weeks) {
  var pts = [];
  for (var k = weeks; k >= 0; k--) { var t = endT - k * 7 * DAY, g = groupRankAt(hists, group, B, t); if (g) pts.push({ t: t, v: g.pct }); }
  return pts;
}
function overallRankAt(hists, B, t) {
  var tot = 0, n = 0;
  GROUPS.forEach(function (g) { var r = groupRankAt(hists, g, B, t); if (r) { tot += r.z; n++; } });
  if (!n) return null;
  var z = tot / n;
  return { z: z, pct: pctOfZ(z), score: scoreOfZ(z), groups: n };
}


/* ---------- recovery: which muscles are tired, which are fresh ---------- */
var recMult = function () { return 1; };   // the UI points this at today's readiness (sleep, resting HR, HRV): >1 = slower recovery
var REC_BASE = { Chest: 72, Back: 72, Quads: 72, Hamstrings: 72, Glutes: 72, Shoulders: 48, Biceps: 48, Triceps: 48, Forearms: 36, Calves: 36, Core: 36 };
/* How hard one set was, in "hard-set" units (a set taken close to failure = 1).
   Uses the weight and reps against your own best on that exercise (estimated 1-rep max, so 10 reps at 70% counts as
   a hard set and a light warm-up doesn't), more reps add a little more, tempo reps count extra, holds and cardio go by time. */
function setDose(x, s, best) {
  if (isDist(x)) return clamp(((+s.tm || 0) / 60 || (+s.d || 0) * 6) / 20, 0.2, 3);   // minutes of cardio, ~20 min = 1
  if (isTimed(x)) return clamp((+s.r || +s.tm || 0) / 45, 0.25, 1.5);                    // seconds held, ~45 s = 1
  var m = setMetric(x, s), r = (+s.r || 0) * tempoF(s.tp);
  if (m <= 0 || r <= 0) return 0.3;
  var rel = best > 0 ? Math.min(1.05, m / best) : 1;           // 1 = as hard as your best on this exercise
  var effort = 0.25 + 0.75 * rel * rel;                       // warm-ups and light sets count much less
  var reps = clamp(0.8 + r / 40, 0.85, 1.3);                  // high-rep sets tire a muscle a bit more
  if (+s.ef === 1) effort *= 0.8; else if (+s.ef === 3) effort = Math.min(1.1, effort * 1.12);   // how it felt, when you said so
  return effort * reps * (s.k ? 0.6 : 1);                     // a drop or rest-pause piece is part of a set
}
/* the best estimated max you'd shown on each exercise up to time t (last 120 days), so each set is judged against you */
function recBests(workouts) {
  var H = {};
  workouts.forEach(function (w) {
    w.ex.forEach(function (e) { var x = BYNAME[e.n]; if (!x) return; var b = sessionBest(x, e.sets, w.t); if (b > 0) (H[e.n] = H[e.n] || []).push([w.t, b]); });
  });
  return function (n, t) {
    var a = H[n], b = 0; if (!a) return 0;
    for (var i = 0; i < a.length; i++) if (a[i][0] <= t + 6 * 3600000 && a[i][0] >= t - 120 * DAY && a[i][1] > b) b = a[i][1];
    return b;
  };
}
function recLoads(w, bestAt) {
  var L = {};
  w.ex.forEach(function (e) {
    var x = BYNAME[e.n]; if (!x || x.c === 'stretching') return;   // stretching doesn't tire a muscle
    var best = bestAt ? bestAt(e.n, w.t) : sessionBest(x, e.sets, w.t), dose = 0;
    e.sets.forEach(function (st) { dose += setDose(x, st, best); });
    GROUPS.forEach(function (g) {
      var wt = x.p.indexOf(g) >= 0 ? 1 : (x.s.indexOf(g) >= 0 ? 0.4 : 0);
      if (wt) L[g] = (L[g] || 0) + wt * dose;
    });
  });
  return L;
}
function recPrep(workouts) {   // work out each session's load once, not once per hour per muscle
  var bestAt = recBests(workouts);
  return workouts.map(function (w) { return { t: w.t, end: w.t + (w.dur || 3600) * 1000, L: recLoads(w, bestAt) }; });
}
/* fatigue 0..1 per group at time t: each workout leaves fatigue that fades over a recovery window scaled by how much work was done */
function fatigueAt(workouts, g, t, pre) {
  var f = 0, P = pre || recPrep(workouts);
  P.forEach(function (w) {
    if (w.t > t) return;
    var end = Math.min(t, w.end); if (t - end > 7 * DAY) return;
    var load = w.L[g]; if (!load) return;
    // more hard sets = more tired to start with (about 4 hard sets = fully tired) and a longer recovery
    var peak = clamp(load / 4, 0.25, 1), need = REC_BASE[g] * clamp(0.45 + 0.14 * load, 0.5, 1.7) * recMult();
    f += peak * Math.max(0, 1 - ((t - end) / 3600000) / need);
  });
  return Math.min(1, f);
}
function recoveryState(workouts, now) {
  var res = {}, pre = recPrep(workouts);
  GROUPS.forEach(function (g) {
    var f = fatigueAt(workouts, g, now, pre), last = null, sets = 0;
    pre.forEach(function (w) { var l = w.L[g]; if (l && w.t <= now && (last == null || w.t > last)) last = w.t; if (l && now - w.t < 4 * DAY) sets += l; });
    var ready = 0;
    if (f >= 0.2) { for (var h = 1; h <= 168; h++) { if (fatigueAt(workouts, g, now + h * 3600000, pre) < 0.2) { ready = h; break; } ready = 168; } }
    res[g] = { fatigue: f, level: f >= 0.6 ? 2 : (f >= 0.2 ? 1 : 0), readyH: ready, last: last, sets: Math.round(sets), load: sets };
  });
  return res;
}
function readyText(h) { return h < 2 ? 'under 2 h' : h < 36 ? Math.round(h) + ' h' : (Math.round(h / 24 * 2) / 2) + ' days'; }
var LEVEL_TXT = ['Fresh', 'Recovering', 'Tired'];

/* ---------- misc ---------- */
function fmtDur(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; var h = Math.floor(m / 60); if (h) return h + ':' + String(m % 60).padStart(2, '0') + ':' + String(s).padStart(2, '0'); return m + ':' + String(s).padStart(2, '0'); }
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function fmtDate(t) { var d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate(); }
function fmtDateLong(t) { var d = new Date(t); return DOW[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate(); }
function monthKey(t) { var d = new Date(t); return 'm_' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function titleCase(s) { return String(s).replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
