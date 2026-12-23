/* ===== the weights you own: picked per place (home / gym), so suggestions only use what is there ===== */
var OWN = {
  db: { n: 'dumbbells', one: 'dumbbell', item: 'dumbbell',
    lb: [2, 3, 5, 7.5, 8, 10, 12, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100],
    kg: [1, 2, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 16, 17.5, 18, 20, 22, 22.5, 24, 25, 26, 27.5, 28, 30, 32, 32.5, 34, 35, 36, 38, 40, 42.5, 45, 50],
    sets: { lb: [['5 to 50 by 5s', [5, 10, 15, 20, 25, 30, 35, 40, 45, 50]], ['5 to 100 by 5s', [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100]], ['Adjustable 5 to 52.5', [5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50, 52.5]]],
      kg: [['2 to 20 by 2s', [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]], ['2 to 40 by 2s', [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40]], ['Adjustable 2.5 to 25', [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25]]] } },
  kb: { n: 'kettlebells', one: 'kettlebell', item: 'kettlebell',
    lb: [5, 9, 10, 13, 15, 18, 20, 25, 26, 30, 35, 40, 44, 45, 50, 53, 55, 60, 62, 70, 80, 88, 97, 106],
    kg: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48], sets: { lb: [], kg: [] } }
};
function ownStore() { var o = S.settings.own; return o && typeof o === 'object' ? o : {}; }
function ownList(kind, prof) { var P = ownStore()[prof || S.settings.profile], L = P && P[kind]; return Array.isArray(L) && L.length ? L : null; }
ownedWeights = function (kind) { return S.settings ? ownList(kind) : null; };
function ownSet(kind, list) {
  var o = JSON.parse(JSON.stringify(ownStore())), pr = S.settings.profile; o[pr] = o[pr] || {};
  var seen = {}; list = list.filter(function (w) { var k = Math.round(w * 10); if (!(w > 0 && w <= 700) || seen[k]) return false; seen[k] = 1; return true; }).sort(function (a, b) { return a - b; });
  if (list.length) o[pr][kind] = list; else delete o[pr][kind];
  S.settings.own = o; persist({ settings: true });
}
function ownTxt(kind) {
  var L = ownList(kind); if (!L) return 'Any weight';
  var d = L.map(function (w) { return toDisp(w, unit()); }); return (d.length > 8 ? d.slice(0, 3).join(', ') + ' … ' + d[d.length - 1] + ' (' + d.length + ' sizes)' : d.join(', ')) + ' ' + uLabel();
}
function ownUnit() { return unit() === 'kg' ? 'kg' : 'lb'; }
function ownVal(v) { return ownUnit() === 'kg' ? v * LB : v; }
function ownSheet(kind) {
  var O = OWN[kind], u = ownUnit(), L = ownList(kind) || [], has = function (v) { return L.some(function (w) { return Math.abs(w - ownVal(v)) < WEPS; }); };
  var all = O[u].slice(); L.forEach(function (w) { var v = +toDisp(w, unit()); if (!all.some(function (x) { return Math.abs(x - v) < .26; })) all.push(v); }); all.sort(function (a, b) { return a - b; });
  U.ownKind = kind;
  openSheet('Your ' + profName().toLowerCase() + ' ' + O.n, '<div class="note">Tap every size you can use at your <b>' + profName().toLowerCase() + '</b>, in ' + uLabel() + ' per ' + O.one + '. Suggested weights then only use these. Leave them all off for any weight.</div>' +
    (O.sets[u].length ? '<div><span class="field-label">Quick fill</span><div class="chips">' + O.sets[u].map(function (q, i) { return '<button class="chip" data-act="xoFill" data-i="' + i + '">' + q[0] + '</button>'; }).join('') + '</div></div>' : '') +
    '<div><span class="field-label">' + (L.length ? L.length + ' picked' : 'None picked: any weight') + (L.length ? ' · <button class="linkbtn accent" data-act="xoClear">Clear</button>' : '') + '</span><div class="chips ownchips">' + all.map(function (v) { return '<button class="chip" aria-pressed="' + has(v) + '" data-act="xoTap" data-v="' + v + '">' + v + '</button>'; }).join('') + '</div></div>' +
    '<div class="row" style="gap:8px"><input class="input grow" id="xocust" inputmode="decimal" placeholder="Another size (' + uLabel() + ')" aria-label="Another size"><button class="btn" data-act="xoAdd">Add</button></div>' +
    '<button class="btn primary block" data-act="close">Done</button>');
}
function ownSettingsHTML() {
  var g = gearList(), rows = ['db', 'kb'].filter(function (k) { return g.indexOf(OWN[k].item) >= 0; }).map(function (k) {
    return '<div class="lrow"><div class="grow"><div class="xname" style="font-size:16px">' + (k === 'db' ? 'Dumbbells' : 'Kettlebells') + '</div><div class="xmeta">' + esc(ownTxt(k)) + '</div></div><button class="btn small" data-act="xoOpen" data-k="' + k + '">' + (ownList(k) ? 'Change' : 'Choose sizes') + '</button></div>';
  }).join('');
  return rows ? '<div class="card" style="padding:0 14px">' + rows + '</div><div class="note">The sizes you have at your ' + profName().toLowerCase() + '. Workouts and programs only suggest weights from this list.</div>' : '';
}
function ownPrompt() {   // asked once, for home
  var st = S.settings; if (S.draft || st.profile !== 'home' || st.ownNo || ownList('db') || gearList().indexOf('dumbbell') < 0) return '';
  return '<div class="card section" style="gap:10px"><div><div class="xname">Which dumbbells do you have?</div><div class="note">Pick your sizes and the app only suggests weights you own.</div></div><div class="row" style="gap:8px"><button class="btn small primary grow" data-act="xoOpen" data-k="db">Choose sizes</button><button class="btn small ghost grow" data-act="xoNo">Not now</button></div></div>';
}

/* ===== how hard was that? one tap after a set ===== */
var EF = [[1, 'Easy', '3+ left'], [2, '1–2 left', 'just right'], [3, 'Nothing left', 'all out']];
function efOn() { return S.settings.effort !== false; }
function efRow(e, xi, si) {
  var s = e.sets[si], x = BYNAME[e.n]; if (!efOn() || !U.ef || U.ef.id !== S.draft.id || U.ef.x !== xi || U.ef.s !== si || !s.done || !isWork(s) || isTimed(x) || isDist(x) || x.c === 'stretching') return '';
  return '<div class="efrow" role="group" aria-label="How hard was set ' + (si + 1) + '"><span class="efq">How many more reps did you have left?</span><div class="efb">' + EF.map(function (q) { return '<button data-act="xeSet" data-x="' + xi + '" data-s="' + si + '" data-v="' + q[0] + '" aria-pressed="' + (+s.ef === q[0]) + '" class="ef' + q[0] + '">' + (q[0] === 1 ? '3 or more' : q[0] === 2 ? '1–2' : 'None') + '</button>'; }).join('') + '</div></div>';
}
function efTxt(s) { return s.ef ? { 1: 'easy', 2: '1–2 left', 3: 'all out' }[s.ef] || '' : ''; }
function kTxt(s) { return s.k === 'd' ? 'Drop set' : s.k === 'r' ? 'Rest-pause' : ''; }
function efSet(xi, si, v) {
  var e = S.draft && S.draft.ex[xi], s = e && e.sets[si]; if (!s) return;
  if (+s.ef === v) delete s.ef; else s.ef = v;
  var x = BYNAME[e.n], ch = effortAdjust(x, e, si, unit()); haptic('tap'); persist({ draft: true }); render();
  if (!s.ef) return;
  if (ch) toast('Next set: ' + (isBW(x) ? ch.r + ' reps' : toDisp(ch.w, unit()) + ' ' + uLabel() + ' × ' + ch.r) + (v === 1 ? '. That one was easy.' : '. A bit lighter so you can finish it.'));
  else toast(v === 1 ? 'Got it. Easy sets move your weight up sooner.' : v === 2 ? 'Good. That is the right zone.' : 'Got it. Take your full rest.');
}

/* ===== drop sets and rest-pause ===== */
function dsSheet(xi) {
  var e = S.draft.ex[xi], x = BYNAME[e.n], last = e.sets.filter(isWork).slice(-1)[0], w = last ? +last.w || 0 : 0, d1 = w ? dropW(x, w, unit()) : null, d2 = d1 ? dropW(x, d1, unit()) : null;
  var f = function (v) { return toDisp(v, unit()) + ' ' + uLabel(); };
  openSheet('Make the last set harder', '<div class="note">Extra reps right after your last set of ' + esc(e.n) + '. Great when your weights are light for you. Once per exercise is plenty.</div>' +
    '<div class="card section" style="gap:10px"><div class="xname">Drop set</div><div class="note">Finish the set, pick up a lighter weight straight away and keep going. No rest.</div>' +
    (d1 ? '<button class="btn block" data-act="xdAdd" data-x="' + xi + '" data-k="d1">Drop once: ' + f(w) + ' → ' + f(d1) + '</button>' + (d2 ? '<button class="btn block" data-act="xdAdd" data-x="' + xi + '" data-k="d2">Drop twice: ' + f(w) + ' → ' + f(d1) + ' → ' + f(d2) + '</button>' : '')
      : '<div class="note faint">' + (isBW(x) ? 'Not for bodyweight moves. Use rest-pause.' : w ? 'There is no lighter weight on your list to drop to.' : 'Enter your working weight first.') + '</div>') + '</div>' +
    '<div class="card section" style="gap:10px"><div class="xname">Rest-pause</div><div class="note">Same weight. Rest 15 seconds, do a few more reps, and repeat.</div><button class="btn block" data-act="xdAdd" data-x="' + xi + '" data-k="r">Add 2 short bursts</button></div>');
}
function dsFill(x, prev, q) {   // numbers for a drop or rest-pause piece, from the set before it
  if (q.k === 'd') { var w = +prev.w ? dropW(x, +prev.w, unit()) : null; if (w != null) q.w = w; q.r = Math.max(4, +prev.r || 8); }
  else { q.w = prev.w; q.r = prev.k === 'r' ? Math.max(2, +prev.r || 3) : Math.max(2, Math.round((+prev.r || 8) * .35)); }
}
function dsAdd(xi, kind) {
  var e = S.draft.ex[xi], x = BYNAME[e.n], at = -1; e.sets.forEach(function (q, i) { if (isWork(q)) at = i; }); if (at < 0) return;
  for (var i = e.sets.length - 1; i > at; i--) if (e.sets[i].k && !e.sets[i].done) e.sets.splice(i, 1);   // picking again replaces the last choice
  at = e.sets.length - 1; var base = e.sets[at], n = kind === 'd1' ? 1 : 2, was = base.done;
  for (i = 0; i < n; i++) { var q = { w: null, r: null, done: false, sug: true, k: kind === 'r' ? 'r' : 'd' }; dsFill(x, base, q); e.sets.push(q); base = q; }
  if (was) U.rest = kind === 'r' ? { end: Date.now() + 15000, total: 15, end0: Date.now() } : null;
  persist({ draft: true }); closeSheet(); render(); tick();
  toast(kind === 'r' ? (was ? '15 seconds, then go again' : 'Added. Rest is 15 seconds between them.') : (was ? 'Go now: ' + toDisp(e.sets[at + 1].w, unit()) + ' ' + uLabel() : 'Added. No rest before the drop.'));
}
/* after ticking a set: is the next line part of the same set? returns true when it took care of the rest timer */
function dsNext(e, si, s) {
  var q = e.sets[si + 1]; if (s.wu || !q || !q.k || q.done) return false;
  if (q.sug) dsFill(BYNAME[e.n], s, q);
  U.rest = q.k === 'r' ? { end: Date.now() + 15000, total: 15, end0: Date.now() } : null; if (U.rest) unlockAudio();
  U.ef = null; persist({ draft: true }); render(); tick();
  toast(q.k === 'r' ? '15 seconds, then ' + (q.r || 'a few') + ' more reps' : q.w == null ? 'Drop to a lighter weight and keep going' : 'Drop to ' + toDisp(q.w, unit()) + ' ' + uLabel() + ' and keep going'); return true;
}

/* ===== your own exercises ===== */
var CX_EQ = [['Dumbbells, one in each hand', 'dumbbell', ['dumbbell']], ['One dumbbell', 'dumbbell', ['dumbbell'], 1], ['Barbell', 'barbell', ['barbell']], ['EZ bar', 'e-z curl bar', ['ezbar']], ['Kettlebell', 'kettlebells', ['kettlebell']], ['Cable', 'cable', ['cable']], ['Smith machine', 'machine', ['smith']], ['Machine', 'machine', ['machine_other']], ['Bands', 'bands', ['bands']], ['Medicine ball', 'medicine ball', ['med_ball']], ['Bodyweight', 'body only', []], ['Something else', 'other', []]];
var CX_PM = { Core: 'abdominals', Hamstrings: 'hamstrings', Glutes: 'glutes', Quads: 'quadriceps', Biceps: 'biceps', Shoulders: 'shoulders', Chest: 'chest', Back: 'lats', Calves: 'calves', Triceps: 'triceps', Forearms: 'forearms' };
var CX_N = 0;   // how many were added to EX
function cxBuild(c, hidden) {
  var q = CX_EQ[c.q] || CX_EQ[CX_EQ.length - 1], p = (c.p || []).filter(function (g) { return GROUPS.indexOf(g) >= 0; }), s = (c.s || []).filter(function (g) { return GROUPS.indexOf(g) >= 0 && p.indexOf(g) < 0; });
  return { n: c.n, q: q[1], e: q[2].slice(), gear: q[2].length ? q[2].slice() : hidden ? ['other_gear'] : ['bodyweight'], eq: q[1] === 'body only' ? 'Bodyweight' : q[1], one: q[3] || 0, l: 'beginner', m: s.length ? 'compound' : 'isolation', c: 'strength',
    p: p, s: s, pm: p.map(function (g) { return CX_PM[g]; }), i: String(c.i || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean), cu: 1, cur: 1, like: c.like && BYNAME[c.like] && !BYNAME[c.like].cu ? c.like : null, tmd: c.t ? 1 : 0, ql: q[0], gone: hidden ? 1 : 0 };
}
/* put your exercises into the library; anything else named in your log stays known by name, so old workouts always open */
function cxSync() {
  if (CX_N) { EX.splice(EX.length - CX_N, CX_N); CX_N = 0; }
  Object.keys(BYNAME).forEach(function (n) { if (BYNAME[n].cu) delete BYNAME[n]; });
  (S.settings.custom || []).forEach(function (c) {
    if (!c || typeof c.n !== 'string' || BYNAME[c.n]) return;
    var e = cxBuild(c, c.del); e.id = EX.length + 1; BYNAME[c.n] = e; if (!c.del) { EX.push(e); CX_N++; }
  });
  var seen = function (n) { if (typeof n === 'string' && n && !BYNAME[n]) { var e = cxBuild({ n: n, q: 11, p: cxGuess(n).p, s: [] }, 1); e.id = 0; BYNAME[n] = e; } };
  S.workouts.forEach(function (w) { (w.ex || []).forEach(function (x) { seen(x.n); }); });
  if (S.draft) (S.draft.ex || []).forEach(function (x) { seen(x.n); });
}
/* the exercise whose demo is shown: your own ones borrow it from the one you said is similar */
function demoEx(ex) { return ex && ex.cu ? (ex.like && BYNAME[ex.like]) || null : ex; }
/* muscles from the name, as a starting point */
function cxGuess(n) {
  n = n.toLowerCase(); var T = [[/leg curl|hamstring|nordic/, 'Hamstrings'], [/romanian|rdl|stiff|good morning/, 'Hamstrings', ['Glutes', 'Back']], [/deadlift/, 'Back', ['Hamstrings', 'Glutes']], [/calf|calves/, 'Calves'], [/hip thrust|glute|bridge|abduct|kickback.*glute|donkey/, 'Glutes', ['Hamstrings']], [/leg ext|quad/, 'Quads'], [/squat|lunge|leg press|step.?up|split/, 'Quads', ['Glutes', 'Hamstrings']],
    [/wrist|forearm|farmer|grip/, 'Forearms'], [/tricep|pushdown|skull|kickback|dip\b|dips/, 'Triceps'], [/curl|bicep/, 'Biceps', ['Forearms']], [/shrug|\brow|pulldown|pull.?up|chin.?up|pullover|\blat\b|lats|face pull|back ext/, 'Back', ['Biceps']], [/lateral raise|front raise|shoulder|overhead press|military|arnold|delt|raise/, 'Shoulders', ['Triceps']], [/bench|chest|push.?up|fly|flye|pec|press/, 'Chest', ['Triceps', 'Shoulders']], [/crunch|plank|sit.?up|\bab|core|twist|oblique|leg raise|hollow|dead bug|v.?up/, 'Core']];
  for (var i = 0; i < T.length; i++) if (T[i][0].test(n)) return { p: [T[i][1]], s: T[i][2] || [] };
  return { p: [], s: [] };
}
function cxGuessQ(n) { n = n.toLowerCase(); var R = [[/barbell|\bbar\b/, 2], [/dumbbell|\bdb\b/, 0], [/kettlebell|\bkb\b/, 4], [/cable|pulley|rope/, 5], [/smith/, 6], [/machine|lever/, 7], [/band/, 8], [/medicine|med ball/, 9], [/bodyweight|push.?up|pull.?up|chin.?up|plank|crunch|sit.?up/, 10]]; for (var i = 0; i < R.length; i++) if (R[i][0].test(n)) return R[i][1]; return 11; }
function cxOpen(name, o) {
  var c = name && (S.settings.custom || []).filter(function (x) { return x.n === name && !x.del; })[0];
  U.cx = c ? { orig: c.n, n: c.n, q: c.q, p: c.p.slice(), s: (c.s || []).slice(), like: c.like || '', t: c.t || 0, i: c.i || '' } : Object.assign({ orig: '', n: '', q: 0, p: [], s: [], like: '', t: 0, i: '', lq: '' }, o || {});
  cxSheet(true);
}
function cxKeep() { var C = U.cx; if (!C) return; [['cxn', 'n'], ['cxi', 'i'], ['cxl', 'lq']].forEach(function (k) { var el = $('#' + k[0]); if (el) C[k[1]] = el.value; }); var q = $('#cxq'); if (q) C.q = +q.value; }
function cxSimilar() {
  var C = U.cx, t = (C.lq || '').trim(); if (!t) return '';
  return filterEx(t, [], 'all', 'all', 'all').filter(function (e) { return !e.cu; }).slice(0, 6).map(function (e) { return '<button class="lrow" style="width:100%;text-align:left" data-act="xcLike" data-n="' + esc(e.n) + '"><span class="thumb" style="width:56px">' + demoHTML(e, false) + '</span><span class="grow">' + esc(e.n) + '</span><span class="note">Use</span></button>'; }).join('') || '<div class="note">No matches.</div>';
}
function cxSheet(first) {
  var C = U.cx, L = C.like && BYNAME[C.like];
  openSheet(C.orig ? 'Edit your exercise' : 'Create an exercise', '<div><span class="field-label">Name</span><input class="input" id="cxn" maxlength="60" value="' + esc(C.n) + '" placeholder="e.g. Couch Hamstring Curl" autocomplete="off"></div>' +
    '<div><span class="field-label">Looks like (optional)</span>' + (L ? '<div class="card row" style="gap:12px;padding:10px 12px"><span class="thumb" style="width:70px">' + demoHTML(L, false) + '</span><span class="grow">' + esc(L.n) + '</span><button class="btn small" data-act="xcUnlike">Remove</button></div><div class="note" style="margin-top:6px">Yours shows this one\'s demo.</div>'
      : '<input class="input" id="cxl" type="search" placeholder="Search a similar exercise for its demo" value="' + esc(C.lq || '') + '" autocomplete="off"><div id="cxls">' + cxSimilar() + '</div>') + '</div>' +
    '<div><span class="field-label">Muscles: tap once for main, twice for helps</span><div class="chips">' + GROUPS.map(function (g) { var m = C.p.indexOf(g) >= 0, h = C.s.indexOf(g) >= 0; return '<button class="chip' + (h ? ' helps' : '') + '" aria-pressed="' + m + '" data-act="xcG" data-g="' + g + '">' + g + (h ? ' · helps' : '') + '</button>'; }).join('') + '</div></div>' +
    '<div><span class="field-label">Equipment</span><select class="input" id="cxq">' + CX_EQ.map(function (q, i) { return '<option value="' + i + '"' + (+C.q === i ? ' selected' : '') + '>' + q[0] + '</option>'; }).join('') + '</select></div>' +
    '<div><span class="field-label">Counted in</span><div class="seg" role="group"><button aria-pressed="' + !C.t + '" data-act="xcT" data-v="0">Reps</button><button aria-pressed="' + !!C.t + '" data-act="xcT" data-v="1">Seconds</button></div></div>' +
    '<div><span class="field-label">How to do it (optional)</span><textarea class="input" id="cxi" rows="3" maxlength="800" style="padding:10px 14px;min-height:84px" placeholder="One step per line">' + esc(C.i) + '</textarea></div>' +
    '<div class="note" id="cxerr" style="color:var(--down);min-height:0"></div><button class="btn primary block" data-act="xcSave">' + (C.orig ? 'Save changes' : C.mode ? 'Save and add' : 'Save exercise') + '</button>' +
    (C.orig ? (U.confirm === 'cxdel' ? '<div class="banner"><span>Delete this exercise? Sets you logged with it stay in your history.</span><span class="row" style="gap:6px"><button class="btn small danger" data-act="xcDel2">Delete</button><button class="btn small" data-act="xcKeep">Keep</button></span></div>' : '<button class="btn block ghost danger" data-act="xcDel">Delete exercise</button>') : ''), first && !C.n ? { focus: '#cxn' } : {});
}
function cxSave() {
  cxKeep(); var C = U.cx, err = function (m) { var x = $('#cxerr'); if (x) x.textContent = m; }, n = C.n.replace(/\s+/g, ' ').trim(), st = S.settings;
  if (n.length < 3) return err('Give it a name.');
  if (!C.p.length) return err('Pick at least one main muscle.');
  var low = n.toLowerCase(), hit = Object.keys(BYNAME).filter(function (k) { return k.toLowerCase() === low && k !== C.orig && !BYNAME[k].gone; })[0];
  if (hit) return err('There is already an exercise called ' + hit + '.');
  var c = { n: n, q: +C.q, p: C.p, s: C.s, like: C.like || '', t: C.t ? 1 : 0, i: C.i.trim() };
  var list = (st.custom || []).filter(function (x) { return x.n !== n && x.n !== C.orig; }); list.push(c);
  if (list.filter(function (x) { return !x.del; }).length > 200) return err('That is the limit: 200 of your own exercises.');
  st.custom = list;
  if (C.orig && C.orig !== n) cxRename(C.orig, n);
  cxSync(); persist({ settings: true, draft: !!S.draft });
  var mode = C.mode; U.cx = null; U.confirm = null;
  if (mode) { U.pickMode = mode; addExerciseTo(n); return; }
  closeSheet(); render(); toast(C.orig ? 'Saved' : n + ' is in your library'); exerciseSheet(n);
}
function cxRename(a, b) {
  S.workouts.forEach(function (w) { var ch = false; w.ex.forEach(function (e) { if (e.n === a) { e.n = b; ch = true; } }); if (ch) { w.ed = Date.now(); persist({ month: w.t }); } });
  [S.draft && S.draft.ex, U.plan && U.plan.items].forEach(function (L) { (L || []).forEach(function (e) { if (e.n === a) e.n = b; }); });
  (S.settings.saved || []).forEach(function (w) { w.x.forEach(function (r) { if (r[0] === a) r[0] = b; }); });
  if (S.settings.notes[a]) { S.settings.notes[b] = S.settings.notes[a]; delete S.settings.notes[a]; }
}
function cxDelete() {
  var n = U.cx.orig, st = S.settings; if (S.draft && S.draft.ex.some(function (e) { return e.n === n; })) { toast('It is in your current workout. Remove it there first.'); return; }
  var used = S.workouts.some(function (w) { return w.ex.some(function (e) { return e.n === n; }); });
  st.custom = used ? st.custom.map(function (c) { return c.n === n ? Object.assign({}, c, { del: 1 }) : c; }) : st.custom.filter(function (c) { return c.n !== n; });
  (st.saved || []).forEach(function (w) { w.x = w.x.filter(function (r) { return r[0] !== n; }); }); st.saved = (st.saved || []).filter(function (w) { return w.x.length; });
  if (U.plan) U.plan.items = U.plan.items.filter(function (it) { return it.n !== n; });
  U.cx = null; U.confirm = null; cxSync(); persist({ settings: true }); closeSheet(); render(); toast('Deleted');
}

/* ===== clicks and typing ===== */
function extrasClick(a, d) {
  if (a === 'xoOpen') { ownSheet(d.k); return true; }
  if (a === 'xoNo') { S.settings.ownNo = 1; persist({ settings: true }); render(); toast('You can set this any time in Settings, under Equipment'); return true; }
  if (a === 'xoTap' || a === 'xoAdd' || a === 'xoClear' || a === 'xoFill') {
    var k = U.ownKind, L = ownList(k) || [], v = a === 'xoTap' ? +d.v : a === 'xoAdd' ? parseFloat(String(($('#xocust') || {}).value).replace(',', '.')) : 0;
    if (a === 'xoAdd' && !(v > 0 && v <= 300)) { toast('Type a weight first.'); return true; }
    if (a === 'xoClear') L = [];
    else if (a === 'xoFill') L = OWN[k].sets[ownUnit()][+d.i][1].map(ownVal);
    else { var w = ownVal(v), at = -1; L = L.slice(); L.forEach(function (x, i) { if (Math.abs(x - w) < WEPS) at = i; }); if (at >= 0) { if (a === 'xoTap') L.splice(at, 1); } else L.push(w); }
    ownSet(k, L); render(); ownSheet(k); return true;
  }
  if (a === 'xeSet') { efSet(+d.x, +d.s, +d.v); return true; }
  if (a === 'xeOpt') { S.settings.effort = d.k === 'on'; persist({ settings: true }); render(); return true; }
  if (a === 'xdOpen') { dsSheet(+d.x); return true; }
  if (a === 'xdAdd') { dsAdd(+d.x, d.k); return true; }
  if (a === 'xcNew') { var pm = U.pickMode, qn = d.q ? titleCase(d.q) : '', gs = qn ? cxGuess(qn) : { p: [], s: [] }; cxOpen(null, { n: qn, p: gs.p, s: gs.s, q: qn ? cxGuessQ(qn) : 0, mode: pm || '' }); return true; }
  if (a === 'xcEdit') { U.confirm = null; cxOpen(d.n); return true; }
  if (a.indexOf('xc') === 0 && U.cx) {
    cxKeep(); var C = U.cx;
    if (a === 'xcG') { var g = d.g, pi = C.p.indexOf(g), si = C.s.indexOf(g); if (pi >= 0) { C.p.splice(pi, 1); C.s.push(g); } else if (si >= 0) C.s.splice(si, 1); else C.p.push(g); }
    if (a === 'xcT') C.t = +d.v;
    if (a === 'xcUnlike') C.like = '';
    if (a === 'xcLike') { var e = BYNAME[d.n]; C.like = e.n; C.lq = ''; if (!C.p.length) { C.p = e.p.slice(); C.s = e.s.slice(); } var gi = -1; CX_EQ.forEach(function (q, i) { if (gi < 0 && q[1] === e.q && (!q[2].length || e.gear.indexOf(q[2][0]) >= 0)) gi = i; }); if (gi >= 0) C.q = e.q === 'dumbbell' && !loadSuffix(e) ? 1 : gi; if (isTimed(e)) C.t = 1; }
    if (a === 'xcSave') { cxSave(); return true; }
    if (a === 'xcDel') U.confirm = 'cxdel'; if (a === 'xcKeep') U.confirm = null;
    if (a === 'xcDel2') { cxDelete(); return true; }
    cxSheet(); return true;
  }
  if (a.indexOf('xi') === 0) return importClick(a, d);
  return false;
}
document.addEventListener('input', function (ev) {
  var t = ev.target; if (t.id === 'cxl' && U.cx) { U.cx.lq = t.value; var l = $('#cxls'); if (l) l.innerHTML = cxSimilar(); }
});
