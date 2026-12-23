/* ===== App state & persistence ===== */
var LS_KEY = 'ironledger.v1';
function defaults() { return { unit: 'lb', profile: 'gym', gear: { gym: GYM_GEAR.slice(), home: HOME_GEAR.slice() }, body: { sex: null, h: null, w: null, log: [] }, level: 'intermediate', goal: 'strength', minutes: 45, groups: ['Chest', 'Shoulders', 'Triceps'], deleted: [], friends: [], cfriends: [], handle: '', injuries: [], saved: [], notes: {}, weekGoal: 3, bar: null, lift: !!window.claude, lastBackup: 0 }; }
var S = { settings: defaults(), workouts: [], draft: null, at: { settings: 0, draft: 0 } };
injuryList = function () { return (S.settings && S.settings.injuries) || []; };
metricBW = function (t) { var B = S.settings && profB(); return B ? (t ? bwAt(B, t) : curWeightLb(B)) : 0; };
var U = { tab: 'train', seg: 'muscles', libQ: '', libGroups: [], libGear: 'all', libCat: 'all', libItem: 'all', bsex: null, libShown: 40, plan: null, seed: 1, hist: null, pickQ: '', pickGroups: [], pickMode: null, rest: null, openHist: null, confirm: null };
var dbCol = null, dbState = 'pending', dirtySettings = false, dirtyDraft = false, dirtyMonths = {}, pushing = false, again = false, syncTimer = null;

function normSettings(st) {
  var d = defaults();
  if (!st.gear || !st.gear.gym || !st.gear.home) st.gear = d.gear;
  if (st.profile !== 'home' && st.profile !== 'gym') st.profile = 'gym';
  if (!st.body || !Array.isArray(st.body.log)) st.body = d.body;
  if (!Array.isArray(st.friends)) st.friends = [];
  if (!Array.isArray(st.cfriends)) st.cfriends = [];
  if (typeof st.handle !== 'string') st.handle = '';
  if (!st.notes || typeof st.notes !== 'object') st.notes = {};
  if (!Array.isArray(st.injuries)) st.injuries = [];
  if (!Array.isArray(st.saved)) st.saved = [];
  if (!Array.isArray(st.custom)) st.custom = [];
  st.custom = st.custom.filter(function (c) { return c && typeof c.n === 'string' && Array.isArray(c.p); });
  if (!(st.weekGoal >= 1 && st.weekGoal <= 7)) st.weekGoal = 3;
  delete st.lift;
  delete st.equip;
  return st;
}
/* ----- accounts: on the web app each person signs in, and this phone keeps a copy per account ----- */
function acctMode() { return !window.claude && typeof SRV !== 'undefined' && !!SRV.url; }
var GUEST = false;   // "Continue as guest": everything works, nothing is saved anywhere
function needGate() { return acctMode() && !srvOn() && !GUEST; }
function guestStart() { GUEST = true; dbCol = null; applyLS(null); U.tab = 'train'; U.plan = null; if (typeof photosInit === 'function') photosInit(); render(); window.scrollTo(0, 0); toast('Guest mode: nothing is saved'); }
function guestLeave() {
  if (S.workouts.length && !confirm('Leave guest mode? The workouts you logged as a guest will be lost.')) return;
  endSession(); GUEST = false; applyLS(null); U.tab = 'train'; closeSheet(); render(); window.scrollTo(0, 0);
}
function lsKey() { return (!window.claude && typeof SRV !== 'undefined' && SRV.uid) ? LS_KEY + ':' + SRV.uid : LS_KEY; }
function readLS(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function applyLS(j) { S.settings = normSettings(Object.assign(defaults(), (j && j.settings) || {})); S.workouts = (j && j.workouts) || []; S.draft = (j && j.draft) || null; S.at = (j && j.at) || { settings: 0, draft: 0 }; S.health = (j && j.health) || null; S.hlast = (j && j.hlast) || null; cxSync(); }
function hasData(j) { return !!(j && (((j.workouts || []).length) || (j.settings && j.settings.body && j.settings.body.sex))); }
function loadLocal() { var j = readLS(lsKey()); if (j) applyLS(j); }
/* what this phone saved before sign-in existed becomes this account's (keeps its own timestamps, so newer data elsewhere still wins) */
function acctAdoptLegacy() {
  var L = readLS(LS_KEY); if (!hasData(L)) return false;
  var have = {}; S.workouts.forEach(function (w) { have[w.id] = 1; });
  (L.workouts || []).forEach(function (w) { if (w && !have[w.id]) { S.workouts.push(w); dirtyMonths[monthKey(w.t)] = 1; } });
  S.workouts.sort(function (a, b) { return a.t - b.t; });
  var la = L.at || {};
  if (L.settings && (la.settings || 1) > (S.at.settings || 0)) { S.settings = normSettings(Object.assign(defaults(), L.settings)); S.at.settings = la.settings || 1; dirtySettings = true; }
  if (L.draft && !S.draft) { S.draft = L.draft; S.at.draft = la.draft || 1; dirtyDraft = true; }
  cxSync();
  try { localStorage.removeItem(LS_KEY); } catch (e) { }
  if (typeof photosAdoptLegacy === 'function') photosAdoptLegacy();
  if (typeof aiKeyAdoptLegacy === 'function') aiKeyAdoptLegacy();
  return true;
}
function acctSignedIn(prev) {
  GUEST = false;
  dbCol = null; dirtySettings = false; dirtyDraft = false; dirtyMonths = {};
  var acct = readLS(lsKey()); applyLS(acct);
  var L = readLS(LS_KEY);
  if (!acct && hasData(L)) {
    var n = (L.workouts || []).length;
    if (confirm('This phone has ' + (n ? n + ' workout' + (n > 1 ? 's' : '') : 'body stats and settings') + ' saved from before you signed in. Add ' + (n > 1 ? 'them' : 'it') + ' to ' + SRV.name + '\'s account?\n\nChoose Cancel if this isn\'t your data.')) acctAdoptLegacy();
  }
  S.settings.handle = SRV.name; saveLocal();   // no new timestamp: settings saved in the account still win
  U.plan = null; U.confirm = null; U.tab = 'train';
  if (typeof photosInit === 'function') photosInit();
  if (typeof aiDetect === 'function') aiDetect();
  render(); acctSync();
}
var ACCT = { last: 0, busy: false };
async function acctSync() {
  if (!acctMode() || !srvOn() || ACCT.busy) return;
  ACCT.busy = true; var uid = SRV.uid;
  if (!dbCol) { dbCol = srvPrivCol(); dbState = 'pending'; }
  try { var snap = await dbCol.get(); if (SRV.uid === uid) { mergeRemote(snap); ACCT.last = Date.now(); if (typeof socPublishSoon === 'function' && SOC.db) socPublishSoon(); } }
  catch (e) { if (SRV.uid === uid) { dbState = 'error'; if (U.tab === 'settings') render(); } }
  ACCT.busy = false;
}
/* changes from another phone: add workouts the server has that this phone doesn't */
function acctAdoptMonth(doc) {
  if (!doc || !Array.isArray(doc.w)) return;
  var del = {}; (S.settings.deleted || []).forEach(function (i) { del[i] = 1; });
  var by = {}, ch = false; S.workouts.forEach(function (w) { by[w.id] = w; });
  doc.w.forEach(function (w) { if (!w || w.id == null || del[w.id]) return; var o = by[w.id]; if (!o || (w.ed || 0) > (o.ed || 0)) { by[w.id] = w; ch = true; } });
  if (!ch) return;
  S.workouts = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.t - b.t; }); cxSync(); saveLocal();
  var a = document.activeElement; if (!(a && a.tagName === 'INPUT') && !sheetOpen()) render();
}
/* forget this account on this phone (after pushing what's left) */
async function acctSignOut() {
  for (var i = 0; i < 50 && pushing; i++) await new Promise(function (r) { setTimeout(r, 200); });
  if (dbCol && dbCol.srv) await pushDb();
  if ((dirtySettings || dirtyDraft || Object.keys(dirtyMonths).length) && !confirm('Some changes have not reached your account yet (no connection?). Sign out anyway and lose them?')) return;
  acctReset(); toast('Signed out');
}
function acctReset() {
  endSession();
  try { localStorage.removeItem(lsKey()); } catch (e) { }
  srvSignOut(); dbCol = null; dbState = 'local'; clearTimeout(syncTimer); syncTimer = null; syncDue = 0;
  dirtySettings = false; dirtyDraft = false; dirtyMonths = {};
  applyLS(null); U.plan = null; U.tab = 'train'; U.confirm = null;
  if (typeof photosInit === 'function') photosInit();
  if (typeof aiDetect === 'function') aiDetect();
  closeSheet(); render(); window.scrollTo(0, 0);
}
function viewGate() {
  return '<div class="screen gate"><div class="screen-head"><div><div class="sub">Your workout log</div><h1>Iron Ledger</h1></div></div>' +
    '<div class="card section"><h2>Sign in</h2><div class="note">Your workouts, settings and progress are saved to your own account, so only you see your log and you can use it on any phone. Friends only see the strength scores you choose to share.</div>' +
    '<input class="input" id="su" maxlength="16" autocapitalize="none" autocomplete="username" autocorrect="off" spellcheck="false" placeholder="Username" aria-label="Username">' +
    '<input class="input" id="sp" type="password" autocomplete="current-password" placeholder="Password (6+ characters)" aria-label="Password">' +
    (SRV.mail ? '<input class="input" id="se" type="email" autocapitalize="none" autocomplete="email" placeholder="Email (optional, for password resets)" aria-label="Email, optional">' : '') +
    '<div class="note" id="s-err" style="color:var(--down);min-height:0"></div>' +
    '<div class="row"><button class="btn primary grow" data-act="srvIn">Sign in</button><button class="btn grow" data-act="srvUp">Create account</button></div>' +
        '<div class="note">New here? Type a username and password' + (SRV.mail ? ' (and an email if you want to be able to reset it)' : '') + ', then tap <b>Create account</b>.' + (SRV.mail ? ' <button class="linkbtn" data-act="srvForgot">Forgot password?</button>' : ' Pick a password you will remember.') + '</div></div>' +
    '<button class="btn block ghost" data-act="guestGo">Continue as guest</button><div class="note" style="text-align:center">As a guest nothing is saved: your workouts are gone when you close the app.</div></div>';
}
function saveLocal() {
  if (GUEST) return;
  try { localStorage.setItem(lsKey(), JSON.stringify({ settings: S.settings, workouts: S.workouts, draft: S.draft, at: S.at, health: S.health || null, hlast: S.hlast || null })); saveLocal.warned = false; }
  catch (e) { if (!saveLocal.warned) { saveLocal.warned = true; setTimeout(function () { toast('Your phone is out of storage for this app. Save a backup file in Settings, and free up space.'); }, 50); } }
}
function persist(o) {
  o = o || {};
  if (o.settings) { S.at.settings = Date.now(); dirtySettings = true; }
  if (o.draft) { S.at.draft = Date.now(); dirtyDraft = true; }
  if (o.month != null) dirtyMonths[monthKey(o.month)] = 1;
  saveLocal();
  // to your account: the workout in progress goes up every 15 s at most (fewer server writes); finished workouts and settings right away
  schedulePush(dbCol && dbCol.srv && !dirtySettings && !Object.keys(dirtyMonths).length ? 15000 : 900);
  if (typeof socPublishSoon === 'function' && SOC.db) { socPublishSoon(); socProgressSoon(); }
  if (o.draft && typeof tgSoon === 'function') tgSoon();
}
var syncDue = 0;
function schedulePush(ms) {
  var due = Date.now() + ms; if (syncTimer && syncDue && syncDue <= due) return;
  clearTimeout(syncTimer); syncDue = due; syncTimer = setTimeout(function () { syncTimer = null; syncDue = 0; pushDb(); }, ms);
}
async function pushDb() {
  if (!dbCol) return;
  if (pushing) { again = true; return; }
  pushing = true;
  var keys = Object.keys(dirtyMonths), ds = dirtySettings, dd = dirtyDraft;
  dirtyMonths = {}; dirtySettings = false; dirtyDraft = false;
  try {
    if (ds) await dbCol.doc('settings').set({ v: 1, at: S.at.settings, settings: S.settings });
    if (dd) await dbCol.doc('draft').set({ v: 1, at: S.at.draft, draft: S.draft || null });
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], ws = S.workouts.filter(function (w) { return monthKey(w.t) === k; });
      if (ws.length) await dbCol.doc(k).set({ v: 1, w: ws }); else await dbCol.doc(k).delete();
    }
    dbState = 'synced'; acctWiping = false;
  } catch (e) {
    dbState = 'error'; dirtySettings = dirtySettings || ds; dirtyDraft = dirtyDraft || dd; keys.forEach(function (k) { dirtyMonths[k] = 1; });
    clearTimeout(syncTimer); syncTimer = null; schedulePush(20000);
  }
  pushing = false;
  if (again) { again = false; pushDb(); }
}
async function initDb() {
  try {
    var cl = window.claude;
    if (!cl || !cl.use) { dbState = 'local'; srvBoot(); if (acctMode() && srvOn()) acctSync().then(function () { if (typeof nativeHealthSync === 'function') nativeHealthSync(false); }); if (U.tab === 'friends') render(); return; }
    var user = await cl.use('user'), db = await cl.use('db');
    var id = user ? await user.id() : null;
    if (!db || !id) { dbState = 'local'; if (U.tab === 'settings') render(); return; }
    dbCol = db.collection('data/users/' + id);
    socInit(db, user, id);
    mergeRemote(await dbCol.get());
  } catch (e) { dbState = 'local'; }
}
/* combine what's saved in the account with what's on this phone */
function mergeRemote(snap) {
    var remoteW = [], rs = null, rd = null;
    snap.docs.forEach(function (d) {
      var x = d.data(); if (!x) return;
      if (d.id === 'settings') rs = x; else if (d.id === 'draft') rd = x; else if (d.id === 'health') S.health = x; else if (d.id === 'hlast') S.hlast = x; else if (d.id.indexOf('m_') === 0) remoteW = remoteW.concat(x.w || []);
    });
    var del = {}; (S.settings.deleted || []).forEach(function (i) { del[i] = 1; });
    ((rs && rs.settings && rs.settings.deleted) || []).forEach(function (i) { del[i] = 1; });
    // workouts brought back from a backup override older deletions (on either side)
    (S.settings.undel || []).concat((rs && rs.settings && rs.settings.undel) || []).forEach(function (i) { delete del[i]; });
    var byId = {}, push = false;
    remoteW.forEach(function (w) { byId[w.id] = w; });
    // keep whichever copy was edited last, so an edit made offline isn't replaced by the older copy
    S.workouts.forEach(function (w) { var r = byId[w.id]; if (!r || (w.ed || 0) > (r.ed || 0)) { byId[w.id] = w; dirtyMonths[monthKey(w.t)] = 1; push = true; } });
    S.workouts = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (w) { return !del[w.id]; }).sort(function (a, b) { return a.t - b.t; });
    if (rs && (rs.at || 0) > (S.at.settings || 0)) { S.settings = normSettings(Object.assign(defaults(), rs.settings)); S.at.settings = rs.at; }
    else if ((S.at.settings || 0) > ((rs && rs.at) || 0)) { dirtySettings = true; push = true; }
    S.settings.deleted = Object.keys(del).slice(-200);
    // weigh-ins sent from Apple Health join your body log
    if (typeof hApplyWeights === 'function' && hApplyWeights()) { S.at.settings = Date.now(); dirtySettings = true; push = true; }
    if (rd && (rd.at || 0) > (S.at.draft || 0)) { S.draft = rd.draft || null; S.at.draft = rd.at; }
    else if ((S.at.draft || 0) > ((rd && rd.at) || 0)) { dirtyDraft = true; push = true; }
    cxSync();   // exercises made on another device
    dbState = 'synced'; saveLocal();
    if (push) pushDb();
    var a = document.activeElement;
    if (!(a && a.tagName === 'INPUT')) render();
}

/* ===== helpers ===== */
var $ = function (s, r) { return (r || document).querySelector(s); };
var unit = function () { return S.settings.unit; };
var uLabel = function () { return S.settings.unit === 'kg' ? 'kg' : 'lb'; };
function realWorkouts() { return S.workouts; }
function statWorkouts() { return S.workouts.length ? S.workouts : sampleWorkouts(Date.now()); }
function isSample() { return !S.workouts.length; }
function volDisp(lb) { var v = unit() === 'kg' ? lb / LB : lb; return v >= 10000 ? (Math.round(v / 100) / 10) + 'k' : Math.round(v).toLocaleString('en-US'); }
function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2200); }
function ico(name) {
  var P = {
    train: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    lib: '<rect x="3.5" y="4" width="7" height="7" rx="1.5"/><rect x="13.5" y="4" width="7" height="7" rx="1.5"/><rect x="3.5" y="14" width="7" height="6" rx="1.5"/><rect x="13.5" y="14" width="7" height="6" rx="1.5"/>',
    prog: '<path d="M3.5 19.5h17M6 16l4-5 3.5 3L19 7"/>',
    set: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    up: '<path d="M12 5l-6 7h12z"/>',
    pick: '<path d="M4 6.5h9M4 12h7M4 17.5h5"/><circle cx="17" cy="14" r="3.2"/><path d="M19.4 16.4L21.5 18.5"/>',
    shuffle: '<path d="M3.5 7H7c3 0 4.5 2 5.5 5s2.5 5 5.5 5H20M3.5 17H7c1.6 0 2.8-.7 3.7-1.8M13.3 8.8C14.2 7.7 15.4 7 17 7h3"/><path d="M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/>',
    body: '<circle cx="12" cy="4.8" r="2.3"/><path d="M6 8.5h12M12 8.5v6.5M12 15l-3 5.5M12 15l3 5.5"/>',
    eat: '<path d="M7 3v7.5M4.5 3v5a2.5 2.5 0 005 0V3M7 10.5V21"/><path d="M17 21V3c-2.2 1.2-3.5 3.6-3.5 7 0 2 1 3.2 3.5 3.5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.2 2.7-5 6-5s6 1.8 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.6 0 4 1.5 4 4"/>'
  };
  return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>';
}
function hasPhoto(ex) { return !!ex && ex.a != null && !!DATA.atlas[ex.a]; }
/* the 3D figure covers every exercise; without WebGL the flat drawing covers most and photos the rest */
function fig3On(ex) { return !!ex && FIG3.ok() && FIG3.has(ex); }
function noDemo(ex, extra) { return '<div class="demo cxph' + (extra ? ' ' + extra : '') + '" role="img" aria-label="' + esc(ex ? ex.n : '') + '">' + esc((ex && ex.n || '?').trim().charAt(0).toUpperCase()) + '</div>'; }
function photoHTML(ex, anim, extra) {
  if (ex && ex.cu) { var dm0 = demoEx(ex); if (!dm0) return noDemo(ex, extra); ex = dm0; }
  if (!hasPhoto(ex)) { var T0 = fig3On(ex) || FIG.forEx(ex); return '<div class="demo cg' + (extra ? ' ' + extra : '') + '" role="img" aria-label="' + esc(ex ? ex.n : '') + ' demonstration">' + (T0 ? (FIG3.ok() ? FIG3.thumb(ex) : FIG.thumb(T0)) : '') + '</div>'; }
  var a = anim ? DATA.atlas2[ex.a2] : DATA.atlas[ex.a], r = anim ? ex.r2 : ex.r, rows = a[1], y = rows > 1 ? (r / (rows - 1) * 100) : 0;
  return '<div class="demo' + (anim ? ' anim' : '') + (extra ? ' ' + extra : '') + '" role="img" aria-label="' + esc(ex.n) + ' demonstration" style="background-image:url(' + a[0] + ');background-size:' + (anim ? 200 : 100) + '% ' + (rows * 100) + '%;background-position-x:0%;background-position-y:' + y + '%"></div>';
}
/* small picture used in lists: the cartoon figure when we have one, otherwise the photo */
function demoHTML(ex, anim, extra) {
  if (ex && ex.cu) { var dm = demoEx(ex); if (!dm) return noDemo(ex, extra); ex = dm; }
  var T = !anim && (fig3On(ex) || FIG.forEx(ex));
  if (T) return '<div class="demo cg' + (extra ? ' ' + extra : '') + '" role="img" aria-label="' + esc(ex.n) + ' demonstration">' + (FIG3.ok() ? FIG3.thumb(ex) : FIG.thumb(T)) + '</div>';
  return photoHTML(ex, anim, extra);
}
function demoInner(ex) {
  if (ex.cu) { var dm = demoEx(ex); return dm ? demoInner(dm) + '<div class="note">This is the demo for ' + esc(dm.n) + ', the exercise you said is similar.</div>' : '<div class="note">No demo for this one. Edit it and pick a similar exercise to show that one\'s demo.</div>'; }
  var T = fig3On(ex) || FIG.forEx(ex), mode = T && (U.demoMode !== 'photo' || !hasPhoto(ex)) ? 'cartoon' : 'photo';
  var tog = T && hasPhoto(ex) ? '<div class="seg" role="group" aria-label="Demo style"><button aria-pressed="' + (mode === 'cartoon') + '" data-act="demoMode" data-m="cartoon" data-n="' + esc(ex.n) + '">' + (FIG3.ok() ? '3D' : 'Cartoon') + '</button><button aria-pressed="' + (mode === 'photo') + '" data-act="demoMode" data-m="photo" data-n="' + esc(ex.n) + '">Photos</button></div>' : '';
  if (mode === 'cartoon' && FIG3.ok()) {
    var stp = FIG3.steps(ex);
    return '<div class="demo cg big live3" role="img" aria-label="' + esc(ex.n) + ' animated demonstration"><canvas id="fig3live" width="900" height="600"></canvas><span class="turnhint">↔ Drag to turn</span></div>' +
      (stp.length > 1 ? '<div class="steps3 n' + stp.length + '">' + stp.map(function (q, i) { return '<button class="step3" data-act="fig3Step" data-i="' + i + '" aria-label="Show step ' + (i + 1) + '"><canvas width="' + (stp.length > 2 ? 420 : 520) + '" height="' + (stp.length > 2 ? 280 : 347) + '"></canvas><span class="s3n">' + (i + 1) + '</span><span class="s3c">' + esc(q.c) + '</span></button>'; }).join('') + '</div>' : stp.length ? '<div class="note s3one">' + esc(stp[0].c) + '</div>' : '') +
      '<div class="note">Red: the muscles doing the work. Orange: the ones helping.' + (stp.length > 1 ? ' Tap a step to freeze on it.' : '') + '</div>' + tog;
  }
  var two = mode === 'cartoon' && FIG.frontOK(T);
  var pic = mode === 'cartoon' ? (two
      ? '<div class="figpair" role="img" aria-label="' + esc(ex.n) + ' animated demonstration, side and front"><div class="demo cg"><svg class="fig" id="figlive" viewBox="0 0 300 200" aria-hidden="true"></svg><span class="figlab">Side</span></div><div class="demo cg"><svg class="fig" id="figfront" viewBox="80 0 140 200" aria-hidden="true"></svg><span class="figlab">Front</span></div></div>'
      : '<div class="demo cg big" role="img" aria-label="' + esc(ex.n) + ' animated demonstration"><svg class="fig" id="figlive" viewBox="0 0 300 200" aria-hidden="true"></svg></div>') + '<div class="note">' + (T.top ? 'Seen from above, lying on the bench. ' : '') + 'Red marks the muscles doing the work.</div>' : photoHTML(ex, true, 'big') + '<div class="note">' + 'Photos flip between the start and end of the move.' + '</div>';
  return pic + tog;
}
function startDemo(ex) {
  ex = demoEx(ex); if (!ex) return;
  var T = FIG.forEx(ex), s = $('#figlive');
  // same rule as demoInner: the cartoon shows when chosen, or when there is no photo to show instead
  var c3 = $('#fig3live'); if (c3 && FIG3.ok()) { U.live3 = FIG3.live(c3, ex); FIG3.drawSteps(ex, document.querySelectorAll('.steps3 canvas')); U.step3 = FIG3.steps(ex); return; }
  if (T && s && (U.demoMode !== 'photo' || !hasPhoto(ex))) { var t0 = Date.now(), f = $('#figfront'); FIG.live(s, T, 'side', t0); if (f) FIG.live(f, T, 'front', t0); }
}
/* the muscles an exercise works, in plain words: main ones first, then the ones that help */
var MDETAIL = { lats: 'Back (lats)', 'middle back': 'Mid back', 'lower back': 'Lower back', traps: 'Traps', adductors: 'Inner thighs', abductors: 'Outer hips', neck: 'Neck', abdominals: 'Abs' };
function muscleInfo(ex) {
  var main = [], d = MDETAIL[(ex.pm || [])[0]];
  ex.p.forEach(function (g) { var n = (d && ((g === 'Back' && /back|lats|Traps/i.test(d)) || (g === 'Core' && d === 'Abs'))) ? d : g; if (main.indexOf(n) < 0) main.push(n); });
  if (d && main.indexOf(d) < 0 && d !== 'Abs') main.push(d);
  return { main: main, also: ex.s.filter(function (g) { return ex.p.indexOf(g) < 0; }) };
}
function muscleTxt(ex) { var m = muscleInfo(ex); return m.main.join(', ') + (m.also.length ? ' · also ' + m.also.join(', ') : ''); }
/* "New" marks exercises you have never logged, once there is some history to compare with */
function freshLv() { var f = S.settings.fresh; return f == null ? 1 : +f; }
function newMap() { var W = realWorkouts(), m = {}; if (W.length < 3) return null; W.forEach(function (w) { w.ex.forEach(function (x) { m[x.n] = 1; }); }); return m; }
function newTag(m, n) { return m && !m[n] ? '<span class="newtag">New</span>' : ''; }
function muscleLine(ex) { return ex ? '<div class="muscles">🎯 <b>' + esc(muscleInfo(ex).main.join(', ')) + '</b>' + (muscleInfo(ex).also.length ? ' <span class="faint">· also ' + esc(muscleInfo(ex).also.join(', ')) + '</span>' : '') + '</div>' : ''; }
function tagsHTML(ex) {
  return ex.p.map(function (g) { return '<span class="tag p">' + esc(g) + '</span>'; }).join('') + ex.s.map(function (g) { return '<span class="tag">' + esc(g) + '</span>'; }).join('');
}
function gearList() { return S.settings.gear[S.settings.profile] || GYM_GEAR; }
function profName() { return S.settings.profile === 'home' ? 'Home' : 'Gym'; }
function exMeta(ex) { var gn = gearNames(ex).filter(function (n) { return n !== 'Bodyweight'; }); return (gn.length ? gn.slice(0, 2).join(' + ') + (gn.length > 2 ? ' +' + (gn.length - 2) : '') : 'Bodyweight'); }
function gearTile(it, on, stat) {
  var ph = photoHTML(EX[it.ph], false);
  if (stat) return '<div class="gtile static">' + ph + '<span class="gl">' + esc(it.n) + '</span></div>';
  return '<button class="gtile" aria-pressed="' + on + '" data-act="gear" data-k="' + it.id + '">' + ph + '<span class="gl">' + esc(it.n) + '</span><span class="gck">' + ico('check') + '</span></button>';
}
function gearGrid() {
  var cur = gearMap(gearList());
  return ITEM_GROUPS.map(function (g) {
    var its = ITEMS.filter(function (i) { return i.g === g; }), n = its.filter(function (i) { return cur[i.id]; }).length;
    return '<div class="section" style="gap:8px"><div class="row" style="gap:6px"><span class="field-label grow" style="margin:0">' + esc(g) + ' · ' + n + '/' + its.length + '</span><button class="btn small ghost" style="min-height:32px;padding:0 10px" data-act="gearAll" data-g="' + esc(g) + '">All</button><button class="btn small ghost" style="min-height:32px;padding:0 10px" data-act="gearNone" data-g="' + esc(g) + '">None</button></div><div class="gear-grid">' + its.map(function (i) { return gearTile(i, !!cur[i.id]); }).join('') + '</div></div>';
  }).join('');
}
/* ---- body stats ---- */
function profB() { return bodyReady(S.settings.body) ? S.settings.body : null; }
function fmtHeight(cm) { if (unit() === 'kg') return Math.round(cm) + ' cm'; var f = cm2ftin(cm); return f.ft + "'" + f.inch + '"'; }
function bodyText(B) { return fmtHeight(B.h) + ' · ' + toDisp(curWeightLb(B), unit()) + ' ' + uLabel() + ' · ' + (B.sex === 'M' ? 'Male' : 'Female'); }

/* ===== charts ===== */
function niceTicks(lo, hi, n) {
  var span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  var step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag, a = Math.floor(lo / step) * step, out = [];
  for (var v = a; v <= hi + step * 0.001; v += step) out.push(+v.toFixed(6));
  return out;
}
function lineChart(pts, o) {
  o = o || {};
  var W = 360, H = o.h || 200, pl = 40, pr = 14, pt = 12, pb = 24, fmt = o.fmt || function (v) { return Math.round(v); };
  if (!pts.length) return '';
  var t0 = o.t0 != null ? Math.min(o.t0, pts[0].t) : pts[0].t, t1 = o.t1 != null ? Math.max(o.t1, pts[pts.length - 1].t) : pts[pts.length - 1].t, lo = Infinity, hi = -Infinity;
  var dl = (t1 - t0) > 300 * DAY ? function (t) { var d = new Date(t); return MON[d.getMonth()] + ' ' + d.getFullYear(); } : fmtDate;
  pts.forEach(function (p) { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); });
  if (o.base != null) { lo = Math.min(lo, o.base); hi = Math.max(hi, o.base); }
  var padv = (hi - lo) * 0.12 || Math.max(1, hi * 0.05); lo -= padv; hi += padv;
  if (o.min != null) lo = Math.max(lo, o.min); if (o.max != null) hi = Math.min(hi, o.max);
  if (hi <= lo) hi = lo + 1;
  var ticks = niceTicks(lo, hi, 4);
  if (o.min != null) ticks = ticks.filter(function (v) { return v >= o.min - 1e-9; }); if (o.max != null) ticks = ticks.filter(function (v) { return v <= o.max + 1e-9; });
  if (!ticks.length) ticks = [lo, hi];
  lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]);
  var X = function (t) { return t1 === t0 ? (pl + (W - pl - pr) / 2) : pl + (t - t0) / (t1 - t0) * (W - pl - pr); };
  var Y = function (v) { return pt + (hi - v) / (hi - lo) * (H - pt - pb); };
  var g = '', i;
  ticks.forEach(function (tv) { var y = Y(tv); g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" style="stroke:var(--grid)" stroke-width="1"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(fmt(tv)) + '</text>'; });
  if (o.base != null) { var yb = Y(o.base); g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yb + '" y2="' + yb + '" style="stroke:var(--faint)" stroke-width="1" stroke-dasharray="4 4"/>'; }
  var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join(' ');
  if (pts.length > 1) {
    g += '<path d="' + d + ' L' + X(pts[pts.length - 1].t).toFixed(1) + ' ' + (H - pb) + ' L' + X(pts[0].t).toFixed(1) + ' ' + (H - pb) + ' Z" style="fill:var(--accent)" fill-opacity=".13"/>';
    g += '<path d="' + d + '" fill="none" style="stroke:var(--accent-ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  }
  if (pts.length <= 14) pts.forEach(function (p) { g += '<circle cx="' + X(p.t).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3" style="fill:var(--bg);stroke:var(--accent-ink)" stroke-width="2"/>'; });
  var last = pts[pts.length - 1];
  g += '<circle cx="' + X(last.t).toFixed(1) + '" cy="' + Y(last.v).toFixed(1) + '" r="5" style="fill:var(--accent-ink);stroke:var(--bg)" stroke-width="2"/>';
  g += '<text x="' + pl + '" y="' + (H - 6) + '" text-anchor="start">' + esc(dl(t0)) + '</text>';
  if (t1 !== t0) { g += '<text x="' + (W - pr) + '" y="' + (H - 6) + '" text-anchor="end">' + esc(o.t1 != null && Date.now() - t1 < DAY ? 'Today' : dl(t1)) + '</text>'; if (o.t0 != null) g += '<text x="' + ((pl + W - pr) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(dl((t0 + t1) / 2)) + '</text>'; }
  // every point, for tap-to-read (see chartTip)
  var tipPts = pts.map(function (p) { return [+X(p.t).toFixed(1), +Y(p.v).toFixed(1), fmt(p.v) + (o.unit || ''), (o.tipDate || fmtDate)(p.t)]; });
  return '<svg class="chart tappable" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Trend chart') + '. Tap to read a point." data-w="' + W + '" data-top="' + pt + '" data-bot="' + (H - pb) + '" data-pts="' + esc(JSON.stringify(tipPts)) + '">' + g + '</svg>';
}
/* tap (or hover with a mouse) on a chart: shows the nearest point's value and date */
function chartTip(svg, clientX, toggle) {
  var pts; try { pts = JSON.parse(svg.getAttribute('data-pts')); } catch (e) { return; }
  if (!pts || !pts.length) return;
  var r = svg.getBoundingClientRect(), W = +svg.getAttribute('data-w') || 360;
  var x = r.width ? (clientX - r.left) / r.width * W : 0, best = 0;
  pts.forEach(function (p, i) { if (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x)) best = i; });
  var old = svg.querySelector('.ctip');
  if (old) { if (toggle && old.getAttribute('data-i') === String(best)) { old.remove(); return; } old.remove(); }
  var p = pts[best], top = +svg.getAttribute('data-top') || 12, bot = +svg.getAttribute('data-bot') || 176;
  var v = String(p[2]), dt = String(p[3]);
  var bw = Math.max(v.length * 8.2, dt.length * 6.2) + 18, bh = 38;
  var bx = Math.min(Math.max(p[0] - bw / 2, 2), W - bw - 2), by = p[1] - bh - 12;
  if (by < 0) by = p[1] + 12;
  var NS = 'http://www.w3.org/2000/svg', gEl = document.createElementNS(NS, 'g');
  gEl.setAttribute('class', 'ctip'); gEl.setAttribute('data-i', best);
  gEl.innerHTML = '<line x1="' + p[0] + '" x2="' + p[0] + '" y1="' + top + '" y2="' + bot + '" class="ctip-line"/>' +
    '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" class="ctip-dot"/>' +
    '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh + '" rx="8" class="ctip-box"/>' +
    '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (by + 16).toFixed(1) + '" text-anchor="middle" class="ctip-v">' + esc(v) + '</text>' +
    '<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (by + 30).toFixed(1) + '" text-anchor="middle" class="ctip-d">' + esc(dt) + '</text>';
  svg.appendChild(gEl);
}
document.addEventListener('click', function (ev) {
  var svg = ev.target.closest && ev.target.closest('svg.chart.tappable');
  document.querySelectorAll('svg.chart .ctip').forEach(function (t) { if (!svg || t.ownerSVGElement !== svg) t.remove(); });
  if (svg) chartTip(svg, ev.clientX, ev.pointerType !== 'mouse');   // a second tap on the same point hides it
});
document.addEventListener('pointermove', function (ev) {
  if (ev.pointerType !== 'mouse') return;
  var svg = ev.target.closest && ev.target.closest('svg.chart.tappable');
  if (svg) chartTip(svg, ev.clientX, false);
});
/* ===== chart time windows ===== */
var RANGES = [['1M', 30], ['3M', 91], ['6M', 182], ['1Y', 365], ['All', 0]];
function curRange() {
  var k = S.settings.chartRange; if (RANGES.some(function (r) { return r[0] === k; })) return k;
  var W = realWorkouts(); return W.length && Date.now() - W[0].t > 35 * DAY ? '3M' : '1M';   // new users start on the month view
}
function rangeBounds(firstT) {
  var k = curRange(), now = Date.now(), days = RANGES.filter(function (r) { return r[0] === k; })[0][1];
  var t0 = days ? now - days * DAY : Math.min(firstT || now, now - 14 * DAY);
  return { t0: t0, t1: now, k: k };
}
/* sample fn(t) across the window: daily for a month, up to ~60 points for longer windows */
function seriesOver(fn, b) {
  var span = b.t1 - b.t0, step = Math.max(DAY, Math.ceil(span / 60 / DAY) * DAY), out = [];
  for (var t = b.t0; t < b.t1 - step / 2; t += step) { var v = fn(t); if (v != null) out.push({ t: t, v: v }); }
  var vl = fn(b.t1); if (vl != null) out.push({ t: b.t1, v: vl });
  return out;
}
function rangeSeg() {
  var k = curRange();
  return '<div class="seg rangeseg" role="group" aria-label="Time window">' + RANGES.map(function (r) { return '<button aria-pressed="' + (r[0] === k) + '" data-act="chartRange" data-k="' + r[0] + '">' + r[0] + '</button>'; }).join('') + '</div>';
}
function firstWorkoutT(W) { return W.length ? W[0].t : Date.now(); }
/* change of a series over the window, as a small line under the chart */
function rangeNote(pts, unitTxt) {
  if (!pts.length) return '<div class="note">No data in this window yet.</div>';
  if (pts.length === 1) return '<div class="note">Only one data point so far. The line fills in as you keep logging.</div>';
  var a = pts[0], z = pts[pts.length - 1], d = z.v - a.v, lo = Math.min.apply(null, pts.map(function (p) { return p.v; })), hi = Math.max.apply(null, pts.map(function (p) { return p.v; }));
  return '<div class="note">' + (Math.abs(d) < 0.5 ? 'No change' : (d > 0 ? '▲ +' : '▼ ') + Math.round(d) + (unitTxt || '')) + ' since ' + esc(fmtDate(a.t)) + ' · low ' + Math.round(lo) + ', high ' + Math.round(hi) + '</div>';
}
function spark(pts, base) {
  if (pts.length < 2) return '<svg class="spark" viewBox="0 0 300 34" aria-hidden="true"></svg>';
  var lo = Infinity, hi = -Infinity; pts.forEach(function (p) { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); });
  if (base != null) { lo = Math.min(lo, base); hi = Math.max(hi, base); }
  var span = hi - lo || 1, t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  var X = function (t) { return 6 + (t - t0) / ((t1 - t0) || 1) * 288; }, Y = function (v) { return 4 + (hi - v) / span * 24; };
  var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join(' ');
  var l = pts[pts.length - 1], up = l.v >= pts[0].v, col = up ? 'var(--up)' : 'var(--down)';
  var bl = base != null ? '<line x1="6" x2="294" y1="' + Y(base) + '" y2="' + Y(base) + '" style="stroke:var(--line2)" stroke-dasharray="3 4"/>' : '';
  return '<svg class="spark" viewBox="0 0 300 34" aria-hidden="true">' + bl + '<path d="' + d + '" fill="none" style="stroke:' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="' + X(l.t).toFixed(1) + '" cy="' + Y(l.v).toFixed(1) + '" r="3.4" style="fill:' + col + '"/></svg>';
}
function deltaHTML(d, suffix) {
  if (d == null) return '<span class="delta flat">new</span>';
  var r = Math.round(d * 10) / 10;
  if (Math.abs(r) < 0.5) return '<span class="delta flat">±0' + (suffix || '') + '</span>';
  return '<span class="delta ' + (r > 0 ? 'up' : 'down') + '">' + (r > 0 ? '▲ +' : '▼ ') + Math.round(r) + (suffix || '') + '</span>';
}

/* ===== sheets ===== */
function openSheet(title, body, opts) {
  opts = opts || {}; U.tgSheet = false; U.tgSheetOpen = false;
  var root = $('#sheet-root'), was = $('.sheet', root), ob = $('#sheet-body'), keepY = was && ob && was.getAttribute('aria-label') === title ? ob.scrollTop : 0;
  root.innerHTML = '<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="panel"><div class="grab"></div><div class="head"><h2>' + esc(title) + '</h2><button class="icon-btn" data-act="close" aria-label="Close">' + ico('x') + '</button></div><div class="body" id="sheet-body">' + body + '</div></div></div>';
  document.body.style.overflow = 'hidden';
  var b = $('#sheet-body'); if (keepY && !opts.top) b.scrollTop = keepY; if (opts.focus) { var f = $(opts.focus, b); if (f) f.focus({ preventScroll: !!keepY }); }
}
function closeSheet() { if (typeof tmStop === 'function') tmStop(); $('#sheet-root').innerHTML = ''; document.body.style.overflow = ''; U.pickMode = null; U.socSheet = null; U.eatSheet = null; U.tgSheet = false; U.tgSheetOpen = false; U.chartRedraw = null; U.nhSheet = false; }
function sheetOpen() { return !!$('#sheet-root').firstChild; }

/* ===== exercise detail ===== */
function exerciseSheet(name, ctx) {
  var ex = BYNAME[name]; if (!ex) return;
  var h = exHistory(realWorkouts(), name), extra = '';
  if (h.length) {
    var best = Math.max.apply(null, h.map(function (x) { return x.best; })), bw = isBW(ex);
    extra = '<div class="section"><h3 style="font-size:20px">Your progress</h3>' + lineChart(h.map(function (x) { return { t: x.t, v: bw ? x.best : (unit() === 'kg' ? x.best / LB : x.best) }; }), { unit: bw ? ' reps' : ' ' + uLabel(), label: 'Progress for ' + name, fmt: function (v) { return Math.round(v); } }) +
      '<div class="note">' + (bw ? 'Best set: ' + Math.round(best) + ' reps' : 'Best estimated 1-rep max: ' + toDisp(best, unit()) + ' ' + uLabel() + loadSuffix(ex)) + ' · ' + h.length + ' session' + (h.length > 1 ? 's' : '') + '</div></div>';
  }
  var add = '';
  if (S.draft) {
    var dxi = -1; S.draft.ex.forEach(function (x, j) { if (dxi < 0 && x.n === name) dxi = j; });
    add = dxi < 0 ? '<button class="btn primary block" data-act="addToDraft" data-n="' + esc(name) + '">Add to workout</button>'
      : (S.draft.ex[dxi].sets.some(function (q) { return q.done; }) ? '' : '<div class="row" style="gap:8px"><button class="btn grow" data-act="altEx" data-x="' + dxi + '">' + ico('pick') + ' Choose a different one</button><button class="btn grow" data-act="swapEx" data-x="' + dxi + '">' + ico('shuffle') + ' Random swap</button></div>');
  }
  else if (U.plan) add = '<button class="btn primary block" data-act="addToPlan" data-n="' + esc(name) + '">Add to today\'s plan</button>';
  var lv = loadInfo(ex), logBox = lv.l ? '<div class="card section loadbox"><div class="xname">⚖️ How to log the weight' + (lv.s ? ': ' + esc(lv.s.toLowerCase()) : '') + '</div><div class="note" style="font-size:14.5px">' + esc(lv.l) + '</div></div>' : '';
  var lk = ex.cu && !ex.i.length && demoEx(ex), how = lk ? lk.i : ex.i;
  var body = injSheetNote(ex) + '<div class="demo-wrap" id="demowrap">' + demoInner(ex) + '</div>' + (S.draft ? logBox : '') +
    '<div class="section" style="gap:4px"><h3 style="font-size:20px">Muscles worked</h3><div><b>Main:</b> ' + esc(muscleInfo(ex).main.join(', ')) + '</div>' + (muscleInfo(ex).also.length ? '<div class="faint"><b>Also helps:</b> ' + esc(muscleInfo(ex).also.join(', ')) + '</div>' : '') + '</div>' + '<div>' + tagsHTML(ex) + '<span class="tag">' + (ex.cu ? 'Your exercise' : esc(titleCase(ex.l))) + '</span>' + (ex.m ? '<span class="tag">' + esc(titleCase(ex.m)) + '</span>' : '') + '</div>' + (ex.al ? '<div class="note">Also called ' + esc(ex.al.join(', ')) + '</div>' : '') + add +
    liftRankCard(name, allHistories(realWorkouts())[name]) + '<div class="section"><h3 style="font-size:20px">Equipment</h3><div class="gear-grid">' + ex.gear.map(function (g) { return ITEM_BY[g] ? gearTile(ITEM_BY[g], true, true) : ''; }).join('') + '</div></div>' +
    '<div class="section"><h3 style="font-size:20px">Your notes</h3><textarea class="input" id="exnote" data-n="' + esc(name) + '" rows="2" maxlength="200" style="padding:10px 14px;min-height:64px" placeholder="Seat height, grip, cues… shows up during workouts">' + esc(S.settings.notes[name] || '') + '</textarea></div>' + (how.length ? '<div class="section"><h3 style="font-size:20px">How to do ' + (lk ? esc(lk.n) : 'it') + '</h3><ol class="steps">' + how.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' : '') + (S.draft ? '' : logBox) + extra + (ex.cu && !ex.gone ? '<button class="btn block" data-act="xcEdit" data-n="' + esc(name) + '">Edit this exercise</button>' : '');
  openSheet(ex.n, body); startDemo(ex);
}

/* ===== library list & filtering ===== */
function filterEx(q, groups, gear, cat, item) {
  var toks = q.toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean), mg = gearMap(gearList());
  var L = EX.filter(function (e) {
    if (gear === 'mine' && !available(e, mg)) return false;
    if (item && item !== 'all' && e.gear.indexOf(item) < 0) return false;
    if (cat !== 'all' && e.c !== cat) return false;
    if (groups.length && !groups.some(function (g) { return e.p.indexOf(g) >= 0; })) return false;
    if (toks.length) { var hay = (e.n + ' ' + (e.al || []).join(' ') + ' ' + e.pm.join(' ') + ' ' + gearNames(e).join(' ')).toLowerCase().replace(/-/g, ' '); for (var i = 0; i < toks.length; i++) if (hay.indexOf(toks[i]) < 0) return false; }
    return true;
  });
  return CX_N ? L.filter(function (e) { return e.cu; }).concat(L.filter(function (e) { return !e.cu; })) : L;   // your own first
}
function groupChips(sel, act) {
  return '<div class="chips">' + GROUPS.map(function (g) { return '<button class="chip" aria-pressed="' + (sel.indexOf(g) >= 0) + '" data-act="' + act + '" data-g="' + g + '">' + g + '</button>'; }).join('') + '</div>';
}
function xrow(e, act) {
  return '<button class="xrow" data-act="' + act + '" data-n="' + esc(e.n) + '"><div class="thumb">' + demoHTML(e, false) + '</div><div class="grow"><div class="xname">' + esc(e.n) + '</div>' + muscleLine(e) + '<div class="xmeta">' + esc(exMeta(e)) + '</div>' + injBadge(e) + '</div></button>';
}
function libList(list, shown, act) {
  if (!list.length) return '<div class="empty"><h3>No matches</h3>Try fewer filters, or switch gear to All.</div>';
  var h = list.slice(0, shown).map(function (e) { return xrow(e, act); }).join('');
  if (list.length > shown) h += '<button class="btn block" style="margin-top:12px" data-act="libMore">Show more (' + (list.length - shown) + ' left)</button>';
  return h;
}


/* ===== recovery body picture ===== */
function bodyFigure(rec, any) {
  var cls = function (g) { return 'rg r-' + (any ? rec[g].level : 'n'); };
  var R = function (g, shape) { return shape.replace('<', '<' ).replace(/^<(\w+)/, '<$1 class="' + cls(g) + '" data-act="recTap" data-g="' + g + '"'); };
  var mir = function (g, f) { return R(g, f(0)) + R(g, f(1)); };
  var fx = function (cx, cy, rx, ry, o) { return function (m) { var x = m ? 2 * o - cx : cx; return '<ellipse cx="' + x + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>'; }; };
  var fr = function (x, y, w, h, r, o) { return function (m) { var xx = m ? 2 * o - x - w : x; return '<rect x="' + xx + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>'; }; };
  var fp = function (d, o) { return function (m) { return m ? '<path transform="translate(' + (2 * o) + ' 0) scale(-1 1)" d="' + d + '"/>' : '<path d="' + d + '"/>'; }; };
  var out = '';
  function view(o, back) {
    var base = '<g class="bfbase"><ellipse cx="' + o + '" cy="17" rx="11" ry="13"/><rect x="' + (o - 6) + '" y="27" width="12" height="12" rx="4"/><rect x="' + (o - 28) + '" y="38" width="56" height="86" rx="16"/><rect x="' + (o - 45) + '" y="42" width="18" height="84" rx="9"/><rect x="' + (o + 27) + '" y="42" width="18" height="84" rx="9"/><rect x="' + (o - 23) + '" y="116" width="22" height="116" rx="11"/><rect x="' + (o + 1) + '" y="116" width="22" height="116" rx="11"/></g>';
    var g = '';
    g += mir('Shoulders', fx(o - 30, 49, 9, 10, o));
    g += mir('Forearms', fr(o - 43, 88, 13, 34, 6, o));
    if (!back) {
      g += mir('Chest', fp('M' + (o - 25) + ' 45 Q' + (o - 12) + ' 41 ' + (o - 1) + ' 47 L' + (o - 1) + ' 67 Q' + (o - 14) + ' 71 ' + (o - 25) + ' 63 Z', o));
      g += mir('Biceps', fr(o - 38, 57, 12, 29, 6, o));
      g += R('Core', '<path d="M' + (o - 14) + ' 71 L' + (o + 14) + ' 71 L' + (o + 12) + ' 112 Q' + o + ' 118 ' + (o - 12) + ' 112 Z"/>');
      g += mir('Quads', fr(o - 22, 119, 20, 54, 9, o));
      g += mir('Calves', fr(o - 20, 178, 16, 50, 7, o));
    } else {
      g += R('Back', '<path d="M' + (o - 26) + ' 44 Q' + o + ' 38 ' + (o + 26) + ' 44 L' + (o + 22) + ' 72 Q' + (o + 17) + ' 100 ' + (o + 8) + ' 106 L' + (o - 8) + ' 106 Q' + (o - 17) + ' 100 ' + (o - 22) + ' 72 Z"/>');
      g += mir('Triceps', fr(o - 38, 57, 12, 29, 6, o));
      g += mir('Glutes', fx(o - 11, 124, 11, 12, o));
      g += mir('Hamstrings', fr(o - 22, 139, 20, 36, 9, o));
      g += mir('Calves', fr(o - 20, 179, 16, 49, 7, o));
    }
    return base + g;
  }
  out = '<svg class="bodyfig" viewBox="0 0 250 248" role="img" aria-label="Muscle recovery map, front and back">' + view(62, false) + view(188, true) +
    '<text x="62" y="244" text-anchor="middle">FRONT</text><text x="188" y="244" text-anchor="middle">BACK</text></svg>';
  return out;
}
function recoveryHTML(compact) {
  var W = realWorkouts(), any = W.length > 0, rec = recoveryState(W, Date.now());
  var order = GROUPS.slice().sort(function (a, b) { return rec[b].fatigue - rec[a].fatigue || GROUPS.indexOf(a) - GROUPS.indexOf(b); });
  var rows = order.map(function (g) {
    var r = rec[g], txt = !any ? '–' : r.level === 0 ? 'Fresh' : LEVEL_TXT[r.level] + ' · ' + readyText(r.readyH);
    return '<button class="rrow" data-act="recTap" data-g="' + g + '"><span class="dot r-' + (any ? r.level : 'n') + '"></span><span class="rn">' + g + '</span><span class="rt">' + esc(txt) + '</span></button>';
  }).join('');
  return (typeof readinessNote === 'function' ? readinessNote() : '') + bodyFigure(rec, any) +
    '<div class="rleg"><span><i class="dot r-0"></i>Fresh</span><span><i class="dot r-1"></i>Recovering</span><span><i class="dot r-2"></i>Tired</span></div>' +
    (any ? (compact ? '<div class="rlist">' + rows + '</div>' : '<details class="rdet"><summary>Muscle by muscle</summary><div class="rlist">' + rows + '</div></details>') : '<div class="note" style="text-align:center">Finish a workout and this map shows which muscles need rest.</div>') +
    (compact ? '' : '<div class="note">Worked out from every set of every exercise you logged: the weight and reps compared with your best on that lift (a hard set counts fully, a light warm-up much less), with tempo reps counting extra. Bigger muscles take longer. The time shown is roughly when the muscle is ready to train hard again.</div>');
}

/* ===== views ===== */
function render() {
  var y = window.scrollY, v = $('#view');
  if (needGate()) { document.body.classList.add('gated'); v.innerHTML = viewGate(); return; }
  document.body.classList.remove('gated');
  var guestBar = GUEST ? '<button class="banner" style="width:100%;text-align:left;margin-top:10px" data-act="guestOut"><span><b>Guest mode</b> · nothing is saved. Tap to sign in or create an account.</span></button>' : '';
  // a focused box is about to be replaced: close the keyboard first, or iPhone can leave the tab bar stuck where the keyboard was
  var ae = document.activeElement; if (ae && ae !== document.body && v.contains(ae) && ae.blur) { ae.blur(); fixViewport(); }
  var map = { train: viewTrain, lib: viewLib, prog: viewProg, body: viewBody, eat: viewEat, friends: viewFriends, settings: viewSettings };
  var html = map[U.tab]();
  if (S.draft && U.tab !== 'train') html = '<div class="screen" style="padding-bottom:0"><button class="banner" style="width:100%;text-align:left" data-act="tab" data-t="train"><span><b>Workout in progress</b> · tap to continue</span><span class="num" style="font-size:20px" id="clock2"></span></button></div>' + html;
  v.innerHTML = guestBar + html;
  document.querySelectorAll('#tabs button').forEach(function (b) { if (b.dataset.t === U.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  window.scrollTo(0, y);
  tick();
}

function viewTrain() {
  if (S.draft) return viewWorkout();
  var st = S.settings, sel = st.groups, gl = gearList();
  var d = new Date(), head = '<div class="screen-head"><div><div class="sub">' + DOW[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate() + '</div><h1>Train</h1></div></div>';
  var builder = '<div class="card section" style="gap:16px">' +
    '<div><span class="field-label">Time you have</span><div class="timebox"><span class="big" id="timebig">' + st.minutes + '</span><span class="unit">min</span></div>' +
    '<input type="range" id="time" min="15" max="120" step="5" value="' + st.minutes + '" aria-label="Minutes available"><div class="ticks"><span>15</span><span>45</span><span>75</span><span>120</span></div></div>' +
    '<div><span class="field-label">Quick picks</span><div class="chips">' + PRESETS.map(function (p) { return '<button class="chip" data-act="preset" data-i="' + PRESETS.indexOf(p) + '">' + p.n + '</button>'; }).join('') + '</div></div>' +
    '<div><span class="field-label">Muscle groups</span>' + groupChips(sel, 'toggleGroup') + '</div>' +
    '<div><span class="field-label">Goal</span><div class="seg" role="group" aria-label="Goal">' + Object.keys(GOALS).map(function (k) { return '<button aria-pressed="' + (st.goal === k) + '" data-act="goal" data-k="' + k + '">' + GOALS[k].n + '</button>'; }).join('') + '</div></div>' +
    '<div><span class="field-label">Where are you training?</span><div class="seg" role="group" aria-label="Where you train"><button aria-pressed="' + (st.profile === 'gym') + '" data-act="profile" data-k="gym">Gym</button><button aria-pressed="' + (st.profile === 'home') + '" data-act="profile" data-k="home">Home</button></div><div class="note" style="margin-top:8px">' + gl.length + ' of ' + ITEMS.length + ' equipment types ticked · <button style="color:var(--accent-ink);font-weight:600" data-act="gearEdit">Edit gear</button></div>' + (gl.indexOf('dumbbell') >= 0 ? '<div class="note" style="margin-top:4px">Dumbbells: ' + esc(ownTxt('db').toLowerCase()) + ' · <button class="linkbtn accent" data-act="xoOpen" data-k="db">' + (ownList('db') ? 'Change' : 'Choose yours') + '</button></div>' : '') + '</div>' +
    (st.injuries.length ? '<div class="note">🩹 Working around: ' + st.injuries.map(function (j) { return injName(j.a).toLowerCase() + (j.s === 'avoid' ? ' (avoid)' : ' (careful)'); }).join(', ') + '. <button class="linkbtn accent" data-act="tab" data-t="settings">Edit</button></div>' : '') +
    '<button class="btn primary block" data-act="generate"' + (sel.length ? '' : ' disabled') + '>' + (U.plan ? 'Rebuild workout' : 'Build my workout') + '</button></div>';
  var recCard = '<div class="card section" style="gap:12px"><div class="row"><h2 class="grow" style="font-size:24px">Recovery</h2>' + (realWorkouts().length ? '<button class="btn small" data-act="trainFresh">Train fresh muscles</button>' : '') + '</div>' + recoveryHTML(false) + '</div>';
  var plan = U.plan ? planHTML() : '';
  var recent = '';
  var rw = realWorkouts().slice(-3).reverse();
  if (rw.length) recent = '<div class="section"><h2>Recent</h2><div class="card" style="padding:0 14px">' + rw.map(histRow).join('') + '</div></div>';
  var nudge = (dbState === 'local' && realWorkouts().length >= 3 && Date.now() - (st.lastBackup || 0) > 14 * DAY) ? '<button class="banner" style="width:100%;text-align:left" data-act="tab" data-t="settings"><span><b>Back up your workouts</b> · they live only on this phone. Tap to save a backup file.</span></button>' : '';
  var nextWk = typeof wkPlan === 'function' && wkPlan() && wkPlan().ws !== weekStart(Date.now()) ? weekPlanCard() : '';
  return '<div class="screen">' + head + nudge + '<div class="cols"><div class="col">' + recapPrompt() + weekCard() + pgCard() + easyCard() + nextWk + tgJoinCard() + ownPrompt() + builder + plan + '<button class="btn block" data-act="startEmpty">Start an empty workout</button>' +
    '<div class="card section" style="gap:10px"><div><h2 style="font-size:20px">Stretch session</h2><div class="note">Head-to-toe held stretches with a timer, no weights. Good for rest days or after training.</div></div><div class="row" style="gap:8px">' + [10, 15, 20].map(function (m) { return '<button class="btn small grow" data-act="stretchGo" data-m="' + m + '">' + m + ' min</button>'; }).join('') + '</div></div></div>' +
    '<div class="col">' + recCard + savedWorkoutsHTML() + recent + '</div></div></div>';
}
function planHTML() {
  var p = U.plan, items = p.items, nm = newMap();
  var rows = items.map(function (it, i) {
    var ex = BYNAME[it.n], ls = lastSession(realWorkouts(), it.n), last = '';
    if (ls) { var top = ls.e.sets.slice().sort(function (a, b) { return (b.w - a.w) || (b.r - a.r); })[0]; last = ' · last ' + (isDist(ex) ? distSetTxt(distTotals(ls.e.sets)) : isBW(ex) && !top.w ? top.r + ' reps' : fmtW(top.w, unit()) + '×' + top.r); }
    return '<div class="plan-item"><button class="thumb" data-act="openEx" data-n="' + esc(it.n) + '" aria-label="View ' + esc(it.n) + '">' + demoHTML(ex, false) + '</button><div class="grow"><div class="xname">' + esc(it.n) + newTag(nm, it.n) + '</div>' + muscleLine(ex) + '<div class="xmeta">' + it.sets + ' × ' + it.lo + '–' + it.hi + ' · rest ' + fmtDur(it.rest) + last + '</div></div><div class="plan-actions"><button class="icon-btn" data-act="swap" data-i="' + i + '" aria-label="Swap for a random exercise">' + ico('shuffle') + '</button><button class="icon-btn" data-act="altPlan" data-i="' + i + '" aria-label="Choose a different exercise">' + ico('pick') + '</button><button class="icon-btn" data-act="rmPlan" data-i="' + i + '" aria-label="Remove exercise">' + ico('x') + '</button></div></div>';
  }).join('');
  var short = p.short ? '<div class="banner"><span>' + (p.why === 'variety' ? 'Only a few different moves train these muscles, so this plan is under ' + S.settings.minutes + ' min. Add another muscle group, or add sets.' : 'Not enough matching exercises to fill ' + S.settings.minutes + ' min with your gear. Add equipment in Settings for more.') + '</span></div>' : '';
  var secs = 0; items.forEach(function (it) { secs += exTimeSec(it.sets, it.rest, 40); });
  var estMin = items.length ? Math.round((secs + (S.settings.minutes >= 30 ? 240 : 120)) / 60) : 0;
  return '<div class="section"><div class="row"><h2 class="grow">Today\'s workout</h2><span class="num" style="font-size:22px">~' + estMin + ' min</span></div>' + short +
    '<div class="card" style="padding:0 14px">' + (rows || '<div class="empty">Nothing left in the plan.</div>') + '</div>' +
    '<div class="row"><button class="btn grow" data-act="pickPlan">' + ico('plus').replace('<svg', '<svg width="18" height="18"') + ' Add exercise</button><button class="btn grow" data-act="generate">Shuffle</button></div>' +
    stretchButtons('plan', items) +
    '<button class="btn primary block" data-act="startPlan"' + (items.length ? '' : ' disabled') + '>Start workout</button>' + (items.length ? '<div class="row" style="gap:8px"><button class="btn grow" data-act="wkSendPlan">👥 Send to a friend</button><button class="btn grow" data-act="wkSavePlan">☆ Save</button></div>' : '') + '</div>';
}

/* ===== distance cardio (running, cycling, rowing): distance + time, pace and speed worked out ===== */
function dU() { return unit() === 'kg' ? 'km' : 'mi'; }
function dToDisp(km) { return Math.round(km / (dU() === 'mi' ? KM_MI : 1) * 100) / 100; }
function dFromDisp(v) { var n = parseFloat(String(v).replace(',', '.')); return n > 0 ? n * (dU() === 'mi' ? KM_MI : 1) : null; }
/* "25" = 25 min, "25.5" = 25 and a half min, "25:30" = 25 min 30 s, "1:05:00" = 1 h 5 min */
function parseClock(v) {
  v = String(v == null ? '' : v).trim().replace(',', '.'); if (!v) return null;
  var p = v.split(':').map(Number); if (p.some(function (x) { return isNaN(x) || x < 0; }) || p.length > 3) return null;
  var sec = p.length === 1 ? p[0] * 60 : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  return sec > 0 ? Math.round(sec) : null;
}
function paceSec(km, sec) { return km > 0 && sec > 0 ? sec / dToDisp(km) : 0; }   // seconds per km or mile
function paceTxt(km, sec) { var p = paceSec(km, sec); return p ? fmtDur(p) + ' /' + dU() : ''; }
function speedVal(km, sec) { return km > 0 && sec > 0 ? Math.round(dToDisp(km) / (sec / 3600) * 10) / 10 : 0; }
function speedTxt(km, sec) { var v = speedVal(km, sec); return v ? v + (dU() === 'mi' ? ' mph' : ' km/h') : ''; }
function distSetTxt(s) { if (!s) return '–'; var a = []; if (+s.d > 0) a.push(dToDisp(+s.d) + ' ' + dU()); if (+s.tm > 0) a.push(fmtDur(+s.tm)); return a.join(' · ') || '–'; }
function distSummary(sets) {
  var t = distTotals(sets); if (!t.d && !t.tm) return '';
  var p = paceTxt(t.d, t.tm); return distSetTxt(t) + (p ? ' · pace ' + p + ' · ' + speedTxt(t.d, t.tm) : '');
}
/* one logged set in words, for any exercise */
function setTxt(ex, s) {
  if (isDist(ex)) return distSetTxt(s);
  return (isBW(ex) && !s.w ? s.r + (isTimed(ex) ? ' s' : ' reps') : toDisp(s.w, unit()) + ' ' + uLabel() + loadSuffix(ex) + ' × ' + s.r) + (+s.tp > 0 ? ' <span class="faint" style="font-size:13px">tempo</span>' : '') + (s.ef ? ' <span class="faint" style="font-size:13px">' + efTxt(s) + '</span>' : '');
}
function distRows(e, xi, ls) {
  var rows = '<div class="hd">SET</div><div class="hd">PREVIOUS</div><div class="hd">' + dU().toUpperCase() + '</div><div class="hd">TIME</div><div class="hd"></div>';
  e.sets.forEach(function (s, si) {
    var pv = ls && ls.e.sets[si];
    rows += '<div class="sn">' + (si + 1) + '</div><div class="prev">' + (pv ? distSetTxt(pv) : '–') + '</div>' +
      '<div class="' + (s.done ? 'done' : '') + '"><input inputmode="decimal" data-k="d" data-x="' + xi + '" data-s="' + si + '" value="' + (+s.d > 0 ? dToDisp(+s.d) : '') + '" placeholder="0.0" aria-label="Set ' + (si + 1) + ' distance in ' + (dU() === 'mi' ? 'miles' : 'kilometres') + '"></div>' +
      '<div class="' + (s.done ? 'done' : '') + '"><input data-k="tm" data-x="' + xi + '" data-s="' + si + '" value="' + (+s.tm > 0 ? fmtDur(+s.tm) : '') + '" placeholder="mm:ss" autocomplete="off" aria-label="Set ' + (si + 1) + ' time, minutes or minutes:seconds"></div>' +
      '<button class="ck' + (s.done ? ' on' : '') + '" data-act="toggleSet" data-x="' + xi + '" data-s="' + si + '" aria-pressed="' + !!s.done + '" aria-label="Mark set ' + (si + 1) + ' done">' + ico('check') + '</button>';
  });
  return rows;
}
var DIST_HINT = 'Enter distance, time or both. Time can be minutes (25) or minutes:seconds (25:30).';

/* --- active workout --- */
function viewWorkout() {
  var d = S.draft, unitL = uLabel(), totalDone = 0, vol = 0, nmW = newMap();
  d.ex.forEach(function (e) { e.sets.forEach(function (s) { if (s.done && !s.wu) { if (!s.k) totalDone++; vol += (+s.w || 0) * (+s.r || 0); } }); });
  // supersets: an exercise marked ss runs straight into the next one; label the runs A1, A2, B1…
  var ssLab = [], letter = 0;
  for (var q = 0; q < d.ex.length; q++) { if (d.ex[q].ss && q + 1 < d.ex.length) { var ssL = String.fromCharCode(65 + letter++), k2 = 1; ssLab[q] = ssL + k2; while (d.ex[q].ss && q + 1 < d.ex.length) { q++; ssLab[q] = ssL + (++k2); } } }
  var cards = d.ex.map(function (e, xi) {
    var ex = BYNAME[e.n], ls = lastSession(realWorkouts(), e.n), bw = isBW(ex);
    var tmd = isTimed(ex), li = loadInfo(ex), rows = '<div class="hd">SET</div><div class="hd">PREVIOUS</div><div class="hd">' + esc(li.h) + '</div><div class="hd">' + (tmd ? 'SEC' : 'REPS') + '</div><div class="hd"></div>';
    var wi = -1, dst = isDist(ex), pvs = ls ? ls.e.sets.filter(isWork) : [];
    if (dst) rows = distRows(e, xi, ls);
    else e.sets.forEach(function (s, si) {
      if (isWork(s)) wi++;
      var pv = isWork(s) && pvs[wi] ? pvs[wi] : null, pt = pv ? ((bw && !pv.w) ? pv.r + (tmd ? ' s' : ' reps') : fmtW(pv.w, unit()) + ' × ' + pv.r + (tmd ? ' s' : '')) : s.k ? (s.k === 'd' ? 'drop, no rest' : 'rest 15 s') : '–';
      rows += '<div class="sn' + (s.wu ? ' wu' : s.k ? ' k' : '') + '">' + (s.wu ? 'W' : s.k ? (s.k === 'd' ? 'D' : 'RP') : wi + 1) + '</div><div class="prev">' + pt + '</div>' +
        '<div class="' + (s.done ? 'done' : '') + '"><input inputmode="decimal" data-k="w" data-x="' + xi + '" data-s="' + si + '" class="' + (s.sug && !s.done ? 'sug' : '') + '" value="' + (s.w == null ? '' : toDisp(s.w, unit())) + '" placeholder="' + (bw ? '0' : '–') + '" aria-label="Set ' + (si + 1) + ' weight"></div>' +
        '<div class="' + (s.done ? 'done' : '') + '"><input inputmode="numeric" data-k="r" data-x="' + xi + '" data-s="' + si + '" class="' + (s.sug && !s.done ? 'sug' : '') + '" value="' + (s.r == null ? '' : s.r) + '" placeholder="0" aria-label="Set ' + (si + 1) + ' reps"></div>' +
        '<button class="ck' + (s.done ? ' on' : '') + '" data-act="toggleSet" data-x="' + xi + '" data-s="' + si + '" aria-pressed="' + !!s.done + '" aria-label="Mark set ' + (si + 1) + ' done">' + ico('check') + '</button>' + efRow(e, xi, si);
    });
    return '<div class="wkc">' + (ssLab[xi] ? '<div class="sslab">Superset ' + ssLab[xi] + (e.ss ? ' · no rest, go straight to the next' : ' · then rest') + '</div>' : '') + '<div class="xcard' + (ssLab[xi] ? ' ss' : '') + '"><div class="xcard-head"><button class="thumb" data-act="openEx" data-n="' + esc(e.n) + '" aria-label="View ' + esc(e.n) + '">' + demoHTML(ex, false) + '</button><div class="grow"><button class="xname xlink" data-act="openEx" data-n="' + esc(e.n) + '">' + esc(e.n) + newTag(nmW, e.n) + ' <span class="info-i" aria-hidden="true">i</span></button><div class="target">' + (dst ? 'Distance and time · pace and speed are worked out' : 'Target ' + e.sets.filter(isWork).length + ' × ' + e.lo + (e.hi > e.lo ? '–' + e.hi : e.plus ? '+' : '') + ' · <button class="linkbtn" data-act="restCycle" data-x="' + xi + '" aria-label="Change rest time">rest ' + fmtDur(e.rest) + '</button>') + (isBarbell(ex) ? ' · <button class="linkbtn accent" data-act="plates" data-x="' + xi + '">Plates</button>' : '') + '</div>' + (e.pgn ? '<div class="note" style="margin:0">' + esc(e.pgn) + '</div>' : '') + muscleLine(ex) + injBadge(ex) + (li.s ? '<button class="loadhint" data-act="loadInfo" data-n="' + esc(e.n) + '">⚖️ ' + esc(li.s) + '</button>' : '') + (S.settings.notes[e.n] ? '<div class="xnote">' + esc(S.settings.notes[e.n]) + '</div>' : '') + '</div><button class="icon-btn" data-act="swapEx" data-x="' + xi + '" aria-label="Swap ' + esc(e.n) + ' for a random similar exercise">' + ico('shuffle') + '</button><button class="icon-btn" data-act="altEx" data-x="' + xi + '" aria-label="Choose a different exercise">' + ico('pick') + '</button><button class="icon-btn" data-act="rmEx" data-x="' + xi + '" aria-label="Remove ' + esc(e.n) + '">' + ico('x') + '</button></div>' +
      (e.hint && !e.pgn ? '<div class="note hintline">' + esc(e.hint) + '</div>' : '') + '<div class="sets">' + rows + '</div>' + (dst ? '<div class="note dsum" id="dsum' + xi + '">' + (distSummary(e.sets) || DIST_HINT) + '</div>' : '') + (tmd ? '<button class="btn small block" data-act="holdGo" data-x="' + xi + '">▶ Hold timer</button>' : '') + '<div class="row xacts"><button class="btn small ghost grow" data-act="addSet" data-x="' + xi + '" aria-label="Add a set">+ Set</button>' + (!bw && !dst && !e.sets.some(function (q) { return q.wu; }) && !e.sets.some(function (q) { return q.done; }) ? '<button class="btn small ghost grow" data-act="warmup" data-x="' + xi + '">+ Warm-up</button>' : '') + (d.ex.length > 1 ? '<button class="btn small ghost grow" data-act="moveEx" data-x="' + xi + '" aria-label="Move ' + esc(e.n) + ' to another position">⇅ Move</button>' : '') + (e.sets.length > 1 ? '<button class="btn small ghost grow" data-act="rmSet" data-x="' + xi + '" aria-label="Remove a set">– Set</button>' : '') + (xi < d.ex.length - 1 && !dst ? '<button class="btn small ghost grow" data-act="ssToggle" data-x="' + xi + '" aria-pressed="' + !!e.ss + '">' + (e.ss ? '✓ Superset' : '⇄ Superset') + '</button>' : '') + (!tmd && !dst && ex.c !== 'stretching' ? '<button class="btn small ghost grow" data-act="tempoGo" data-x="' + xi + '" aria-label="Tempo timer">⏱ Tempo</button>' + '<button class="btn small ghost grow" data-act="xdOpen" data-x="' + xi + '" aria-label="Add a drop set or rest-pause">🔥 Drop set</button>' : '') + '</div></div></div>';
  }).join('');
  return '<div class="screen" style="gap:14px;padding-top:0"><div class="wk-top"><div><div class="clock" id="clock">0:00</div></div><div class="grow note" id="wk-stats">' + totalDone + (totalDone === 1 ? ' set' : ' sets') + ' · ' + volDisp(vol) + ' ' + unitL + '</div><button class="btn primary small" data-act="finish">Finish</button></div>' + restAlertTip() + tgBox() +
    (cards ? '<div class="wkgrid">' + cards + '</div>' : '<div class="empty"><h3>Empty workout</h3>Add your first exercise.</div>') +
    tgWorkoutButtons() +
    stretchButtons('draft', d.ex) +
    '<button class="btn block" data-act="pickDraft">' + ico('plus').replace('<svg', '<svg width="18" height="18"') + ' Add exercise</button>' +
    (U.confirm === 'finishOpen' ? '<div class="banner" id="finishask"><span>' + U.openSets + ' set' + (U.openSets > 1 ? 's have' : ' has') + ' numbers but ' + (U.openSets > 1 ? 'aren\'t' : 'isn\'t') + ' ticked.</span><span class="row" style="gap:6px"><button class="btn small primary" data-act="finishTick">Count them</button><button class="btn small" data-act="finishAnyway">Skip them</button></span></div>' : '') +
    (U.confirm === 'discard' ? '<div class="banner"><span>Discard this workout? Nothing will be saved.</span><span class="row"><button class="btn small danger" data-act="discard2">Discard</button><button class="btn small" data-act="noconfirm">Keep</button></span></div>' : '<button class="btn block ghost danger" data-act="discard">Discard workout</button>') + '</div>';
}

/* --- library --- */
function viewLib() {
  var list = filterEx(U.libQ, U.libGroups, U.libGear, U.libCat, U.libItem);
  var cats = '<option value="all">All types</option>' + Object.keys(CATS).map(function (k) { return '<option value="' + k + '"' + (U.libCat === k ? ' selected' : '') + '>' + CATS[k] + '</option>'; }).join('');
  var itemOpts = '<option value="all">Any equipment</option>' + ITEM_GROUPS.map(function (g) { return '<optgroup label="' + esc(g) + '">' + ITEMS.filter(function (i) { return i.g === g; }).map(function (i) { return '<option value="' + i.id + '"' + (U.libItem === i.id ? ' selected' : '') + '>' + esc(i.n) + '</option>'; }).join('') + '</optgroup>'; }).join('');
  return '<div class="screen"><div class="screen-head"><div><div class="sub">' + EX.length + ' exercises</div><h1>Library</h1></div></div>' +
    '<input class="input" id="libq" type="search" placeholder="Search exercises" value="' + esc(U.libQ) + '" aria-label="Search exercises">' +
    groupChips(U.libGroups, 'libGroup') +
    '<div class="seg" role="group" aria-label="Gear"><button aria-pressed="' + (U.libGear === 'mine') + '" data-act="libGear" data-k="mine">My ' + profName().toLowerCase() + ' gear</button><button aria-pressed="' + (U.libGear === 'all') + '" data-act="libGear" data-k="all">All gear</button></div>' +
    '<div class="row"><select class="input grow" id="libitem" aria-label="Equipment">' + itemOpts + '</select><select class="input grow" id="libcat" aria-label="Exercise type">' + cats + '</select></div>' +
    '<div class="note" id="libcount">' + list.length + ' match' + (list.length === 1 ? '' : 'es') + '</div><button class="btn block" data-act="xcNew">' + ico('plus').replace('<svg', '<svg width="18" height="18"') + ' Create your own exercise</button><div id="liblist">' + libList(list, U.libShown, 'openEx') + '</div></div>';
}
function refreshLibList() {
  var list = filterEx(U.libQ, U.libGroups, U.libGear, U.libCat, U.libItem);
  var c = $('#libcount'), l = $('#liblist'); if (c) c.textContent = list.length + ' match' + (list.length === 1 ? '' : 'es'); if (l) l.innerHTML = libList(list, U.libShown, 'openEx');
}

/* --- progress --- */
function histRow(w) {
  var g = groupsHit(w).slice(0, 3).join(' · ') || 'Workout';
  return '<button class="hrow" data-act="openHist" data-id="' + esc(w.id) + '"><div class="d">' + fmtDate(w.t).split(' ')[1] + '<small>' + fmtDate(w.t).split(' ')[0] + '</small></div><div class="grow"><div class="xname">' + esc(g) + '</div><div class="xmeta">' + workoutSets(w) + ' sets · ' + volDisp(workoutVolume(w)) + ' ' + uLabel() + ' · ' + Math.round(w.dur / 60) + ' min</div></div></button>';
}
function viewProg() {
  var seg = U.seg, W = statWorkouts(), sample = isSample();
  var head = '<div class="screen-head"><div><div class="sub">Strength over time</div><h1>Progress</h1></div></div>' +
    '<div class="seg" role="tablist"><button role="tab" aria-selected="' + (seg === 'muscles') + '" data-act="seg" data-k="muscles">Muscles</button><button role="tab" aria-selected="' + (seg === 'lifts') + '" data-act="seg" data-k="lifts">Lifts</button><button role="tab" aria-selected="' + (seg === 'history') + '" data-act="seg" data-k="history">History</button><button role="tab" aria-selected="' + (seg === 'records') + '" data-act="seg" data-k="records">Records</button></div>' +
    (sample ? '<div class="banner"><span><b>Example data.</b> Finish your first workout and this is replaced by your own.</span></div>' : '');
  var body;
  if (seg === 'muscles') body = progMuscles(W);
  else if (seg === 'lifts') body = progLifts(W);
  else if (seg === 'records') body = progRecords(W);
  else body = progHistory(W);
  return '<div class="screen">' + head + body + '</div>';
}
function bodyPrompt() {
  return '<div class="card section" style="gap:12px"><h3 style="font-size:22px">See how you rank</h3><div class="note">Add your height, weight and sex to get a 1–100 rank for every muscle group, where 100 is the strongest of people your size.</div><button class="btn primary block" data-act="bodyEdit">Add height &amp; weight</button></div>';
}
function progMuscles(W) {
  var B = profB();
  if (!B) return bodyPrompt() + progMusclesIndex(W);
  var H = allHistories(W), now = Date.now(), ov = overallRankAt(H, B, now), ov30 = overallRankAt(H, B, now - 30 * DAY);
  var chip = '<button class="chip" style="min-height:32px;font-size:13px" data-act="bodyEdit">' + esc(bodyText(B)) + ' · edit</button>';
  if (!ov) return '<div class="empty"><h3>No rank yet</h3>Log sets with weight and reps. Each lift is compared with people who are ' + esc(bodyText(B)) + '.</div>' + chip;
  var rb = rangeBounds(firstWorkoutT(W)), series = seriesOver(function (t) { var o = overallRankAt(H, B, t); return o ? o.pct : null; }, rb);
  var idx = overallScore(H, now), idx30 = overallScore(H, now - 30 * DAY);
  var hero = '<div class="card section"><div class="field-label" style="margin:0">Overall strength rank</div><div class="score-hero"><div class="big">' + ov.score + '</div><div style="padding-bottom:4px"><div class="tier">' + tierOf(ov.score) + '</div><div>' + deltaHTML(ov30 ? ov.score - ov30.score : null, ' pts') + '</div></div></div>' +
    '<div class="note">Stronger than about ' + Math.round(ov.pct) + '% of lifters your size. 100 is the strongest of lifters with your bodyweight and sex. Based on ' + ov.groups + ' of ' + GROUPS.length + ' muscle groups.</div>' + rangeSeg() + lineChart(series, { base: 50, min: 0, max: 100, t0: rb.t0, t1: rb.t1, label: 'Overall rank over time', fmt: function (v) { return Math.round(v); } }) + rangeNote(series, ' pts') + '<div>' + chip + '</div></div>';
  var rows = GROUPS.map(function (g) {
    var cur = groupRankAt(H, g, B, now), old = groupRankAt(H, g, B, now - 30 * DAY);
    return { g: g, cur: cur, d: cur && old ? cur.score - old.score : null, ser: groupRankSeries(H, g, B, now, 12) };
  }).sort(function (a, b) { return (b.cur ? b.cur.score : -1) - (a.cur ? a.cur.score : -1); });
  var cards = rows.map(function (r) {
    if (!r.cur) return '<div class="gcard empty"><div class="gn">' + r.g + '</div><div class="gs">–</div><div class="note" style="grid-column:1/-1">No ranked lifts logged yet</div></div>';
    return '<button class="gcard" data-act="openGroup" data-g="' + r.g + '"><div><div class="gn">' + r.g + ' <span class="faint" style="font-weight:500;font-size:13px">· ' + tierOf(r.cur.score) + '</span></div>' + deltaHTML(r.d, ' pts') + '</div><div class="gs">' + r.cur.score + '</div>' + spark(r.ser, 50) + '</button>';
  }).join('');
  var idxLine = idx == null ? '' : '<div class="card row" style="gap:12px"><div class="grow"><div class="xname">Progress vs. your own start</div><div class="xmeta">100 is where you began on each lift</div></div><div class="num" style="font-size:30px">' + Math.round(idx) + '</div>' + deltaHTML(idx30 == null ? null : idx - idx30, '') + '</div>';
  return '<div class="cols"><div class="col">' + hero + weeklySetsCard() + '</div><div class="col">' + stalledCard(allHistories(realWorkouts())) + '<div class="section"><h2>Muscle groups</h2>' + cards + '</div>' + idxLine + '</div></div>' + '<div class="note">Rank compares your best set of the last 4 weeks with strength standards for lifters of your sex and size, then averages the lifts for each muscle. Dumbbell lifts: enter the weight of one dumbbell. It is an estimate against people who train, not the general public.</div>';
}
function progMusclesIndex(W) {
  var H = allHistories(W), now = Date.now(), ov = overallScore(H, now), ov30 = overallScore(H, now - 30 * DAY);
  if (ov == null) return '<div class="empty"><h3>No scores yet</h3>Log sets with weight and reps, and each muscle group gets a score.</div>';
  var series = []; for (var k = 12; k >= 0; k--) { var t = now - k * 7 * DAY, s = overallScore(H, t); if (s != null) series.push({ t: t, v: s }); }
  var hero = '<div class="card section"><div class="score-hero"><div class="big">' + Math.round(ov) + '</div><div style="padding-bottom:4px"><div>' + deltaHTML(ov30 == null ? null : ov - ov30, ' pts') + '</div><div class="note">last 30 days</div></div></div><div class="note">Strength index. 100 is where you started on each lift; 120 means 20% stronger. Lifts you have not done for 6 weeks count for less.</div>' + lineChart(series, { base: 100, min: 0, label: 'Overall strength index' }) + '</div>';
  var rows = GROUPS.map(function (g) {
    var cur = groupScoreAt(H, g, now), old = groupScoreAt(H, g, now - 30 * DAY);
    return { g: g, cur: cur, d: cur && old ? cur.score - old.score : null, ser: groupSeries(H, g, now, 12) };
  }).sort(function (a, b) { return (b.cur ? b.cur.score : -1) - (a.cur ? a.cur.score : -1); });
  var cards = rows.map(function (r) {
    if (!r.cur) return '<div class="gcard empty"><div class="gn">' + r.g + '</div><div class="gs">–</div><div class="note" style="grid-column:1/-1">No lifts logged yet</div></div>';
    return '<button class="gcard" data-act="openGroup" data-g="' + r.g + '"><div><div class="gn">' + r.g + '</div>' + deltaHTML(r.d, '') + '</div><div class="gs">' + Math.round(r.cur.score) + '</div>' + spark(r.ser, 100) + '</button>';
  }).join('');
  return hero + weeklySetsCard() + '<div class="section"><h2>Muscle groups</h2>' + cards + '</div>';
}
function progLifts(W) {
  var H = allHistories(W), names = Object.keys(H).sort(function (a, b) { return H[b][H[b].length - 1].t - H[a][H[a].length - 1].t; });
  if (!names.length) return '<div class="empty"><h3>No lifts yet</h3>Your exercises show up here after your first workout.</div>';
  return (isSample() ? '' : stalledCard(H)) + '<div class="card" style="padding:0 14px">' + names.map(function (n) {
    var h = H[n], ex = BYNAME[n], bw = isBW(ex), first = h[0].best, cur = h[h.length - 1].best, best = Math.max.apply(null, h.map(function (x) { return x.best; }));
    if (isDist(ex)) {
      var lx = h[h.length - 1], lp = paceTxt(lx.dist, lx.sec);
      return '<button class="xrow" style="flex-wrap:wrap" data-act="openLift" data-n="' + esc(n) + '"><div class="grow"><div class="xname">' + esc(n) + '</div><div class="xmeta">Last ' + distSetTxt({ d: lx.dist, tm: lx.sec }) + (lp ? ' · ' + lp : '') + ' · ' + h.length + ' session' + (h.length > 1 ? 's' : '') + '</div></div><div style="flex-basis:100%">' + spark(h.map(function (x) { return { t: x.t, v: x.best }; }), first) + '</div></button>';
    }
    var pct = first ? (cur / first - 1) * 100 : 0;
    var pts = h.map(function (x) { return { t: x.t, v: x.best }; });
    return '<button class="xrow" style="flex-wrap:wrap" data-act="openLift" data-n="' + esc(n) + '"><div class="grow"><div class="xname">' + esc(n) + '</div><div class="xmeta">' + (bw ? 'Best ' + Math.round(best) + ' reps' : 'Est. 1RM ' + toDisp(cur, unit()) + ' ' + uLabel() + loadSuffix(BYNAME[n])) + ' · ' + h.length + ' session' + (h.length > 1 ? 's' : '') + '</div></div>' + deltaHTML(h.length > 1 ? pct : null, '%') + '<div style="flex-basis:100%">' + spark(pts, first) + '</div></button>';
  }).join('') + '</div>';
}
function progHistory(W) {
  if (!W.length) return '';
  var list = W.slice().reverse();
  return (isSample() ? '' : '<button class="btn block" data-act="rcOpen" data-k="month" data-b="0">See your recap</button>') + calendarHTML(W) + '<div class="card" style="padding:0 14px">' + list.map(histRow).join('') + '</div>';
}
/* runs, rides and rows: distance, pace and speed over time */
function cardioSheet(name, metric) {
  metric = metric === 'pace' || metric === 'speed' ? metric : 'dist';
  var ex = BYNAME[name], H = allHistories(statWorkouts())[name]; if (!H) return;
  U.chartRedraw = function () { cardioSheet(name, metric); };
  var rb = rangeBounds(H[0].t), inR = H.filter(function (x) { return x.t >= rb.t0; });
  var timed = H.filter(function (x) { return x.dist > 0 && x.sec > 0; });
  var pts = (metric === 'dist' ? inR.filter(function (x) { return x.dist > 0; }).map(function (x) { return { t: x.t, v: dToDisp(x.dist) }; })
    : inR.filter(function (x) { return x.dist > 0 && x.sec > 0; }).map(function (x) { return { t: x.t, v: metric === 'pace' ? paceSec(x.dist, x.sec) / 60 : speedVal(x.dist, x.sec) }; }));
  var tot = H.reduce(function (a, x) { return a + (x.dist || 0); }, 0), totT = H.reduce(function (a, x) { return a + (x.sec || 0); }, 0);
  var longest = Math.max.apply(null, H.map(function (x) { return x.dist || 0; }));
  var bestPace = timed.length ? Math.min.apply(null, timed.map(function (x) { return paceSec(x.dist, x.sec); })) : 0;
  var seg = function (k, l) { return '<button aria-pressed="' + (metric === k) + '" data-act="liftMetric" data-n="' + esc(name) + '" data-k="' + k + '">' + l + '</button>'; };
  var spd = dU() === 'mi' ? 'mph' : 'km/h';
  var chart = pts.length ? lineChart(pts, metric === 'pace'
      ? { unit: ' /' + dU(), label: name + ' pace', fmt: function (v) { return fmtDur(v * 60); }, t0: rb.t0, t1: rb.t1 }
      : { unit: metric === 'dist' ? ' ' + dU() : ' ' + spd, label: name + (metric === 'dist' ? ' distance' : ' speed'), fmt: function (v) { return Math.round(v * 10) / 10; }, t0: rb.t0, t1: rb.t1 })
    : '<div class="note">' + (metric === 'dist' ? 'No distances' : 'No sessions with both distance and time') + ' in this window.</div>';
  var body = '<div class="seg" role="group">' + seg('dist', 'Distance') + seg('pace', 'Pace') + seg('speed', 'Speed') + '</div>' + rangeSeg() + chart +
    (metric === 'pace' ? '<div class="note">Minutes per ' + (dU() === 'mi' ? 'mile' : 'km') + ': lower is faster.</div>' : '') +
    '<div class="grid2"><div class="stat"><div class="v">' + (tot ? dToDisp(tot) + ' ' + dU() : '–') + '</div><div class="k">Total distance</div></div>' +
    '<div class="stat"><div class="v">' + (totT ? fmtDur(totT) : '–') + '</div><div class="k">Total time</div></div>' +
    '<div class="stat"><div class="v">' + (longest ? dToDisp(longest) + ' ' + dU() : '–') + '</div><div class="k">Longest</div></div>' +
    '<div class="stat"><div class="v">' + (bestPace ? fmtDur(bestPace) + ' /' + dU() : '–') + '</div><div class="k">Best pace</div></div></div>' +
    '<div class="section"><h3 style="font-size:20px">Recent sessions</h3><div>' + H.slice(-8).reverse().map(function (x) {
      var p = paceTxt(x.dist, x.sec);
      return '<div class="lrow"><span>' + fmtDateLong(x.t) + '</span><span class="num" style="font-size:16px;text-align:right">' + distSetTxt({ d: x.dist, tm: x.sec }) + (p ? '<br><span class="faint" style="font-size:13px">' + p + ' · ' + speedTxt(x.dist, x.sec) + '</span>' : '') + '</span></div>';
    }).join('') + '</div></div>' +
    '<button class="btn block" data-act="openEx" data-n="' + esc(name) + '">About this exercise</button>';
  openSheet(name, body);
}
function liftSheet(name, metric) {
  if (isDist(BYNAME[name])) return cardioSheet(name, metric);
  metric = metric || 'e1rm';
  var ex = BYNAME[name], H = allHistories(statWorkouts())[name]; if (!H) return;
  var bw = isBW(ex), u = unit(), conv = function (lb) { return u === 'kg' ? lb / LB : lb; };
  var allPts = H.map(function (x) { return { t: x.t, v: metric === 'vol' ? conv(x.vol) : metric === 'top' ? (bw ? x.topR : conv(x.topW)) : (bw ? x.best : conv(x.best)) }; });
  var rb = rangeBounds(H[0].t), pts = allPts.filter(function (p) { return p.t >= rb.t0; });
  U.chartRedraw = function () { liftSheet(name, metric); };
  var first = H[0].best, cur = H[H.length - 1].best, best = Math.max.apply(null, H.map(function (x) { return x.best; }));
  var wtd = bw && H.some(function (x) { return x.topW > 0; });
  var fmtv = function (lb) { return bw ? (wtd ? '≈' : '') + Math.round(lb) + ' reps' : toDisp(lb, u) + ' ' + uLabel() + loadSuffix(ex); };
  var segs = bw ? '' : '<div class="seg" role="group"><button aria-pressed="' + (metric === 'e1rm') + '" data-act="liftMetric" data-n="' + esc(name) + '" data-k="e1rm">Est. 1RM</button><button aria-pressed="' + (metric === 'top') + '" data-act="liftMetric" data-n="' + esc(name) + '" data-k="top">Top weight</button><button aria-pressed="' + (metric === 'vol') + '" data-act="liftMetric" data-n="' + esc(name) + '" data-k="vol">Volume</button></div>';
  var body = (isSample() ? '' : plateauBanner(name, H)) + segs + rangeSeg() + (pts.length ? '' : '<div class="note">No sessions in this window. Your last one was ' + esc(fmtDate(H[H.length - 1].t)) + '.</div>') + lineChart(pts, { unit: bw && metric !== 'vol' ? ' reps' : ' ' + uLabel(), t0: rb.t0, t1: rb.t1, label: name + ' trend', fmt: function (v) { return metric === 'vol' ? (v >= 1000 ? Math.round(v / 100) / 10 + 'k' : Math.round(v)) : Math.round(v * 10) / 10; } }) +
    '<div class="grid2"><div class="stat"><div class="v">' + fmtv(best) + '</div><div class="k">Best' + (bw ? '' : ' (est. 1RM)') + '</div></div><div class="stat"><div class="v">' + (H.length > 1 ? (cur >= first ? '+' : '') + Math.round((cur / first - 1) * 100) + '%' : '–') + '</div><div class="k">Since first session</div></div><div class="stat"><div class="v">' + fmtv(first) + '</div><div class="k">First session</div></div><div class="stat"><div class="v">' + H.length + '</div><div class="k">Sessions</div></div></div>' +
    '<div class="section"><h3 style="font-size:20px">Recent sessions</h3><div>' + H.slice(-6).reverse().map(function (x) { return '<div class="lrow"><span>' + fmtDateLong(x.t) + '</span><span class="num" style="font-size:18px">' + (bw && !x.topW ? x.topR + ' reps' : toDisp(x.topW, u) + ' ' + uLabel() + loadSuffix(ex) + ' × ' + x.topR) + (x.best >= best - 1e-6 && H.length > 1 ? '<span class="pr">BEST</span>' : '') + '</span></div>'; }).join('') + '</div></div>' +
    (bw ? '' : pctTable(cur, loadSuffix(ex))) + liftRankCard(name, H) +
    '<button class="btn block" data-act="openEx" data-n="' + esc(name) + '">How to do this exercise</button>';
  openSheet(name, body);
}
function liftRankCard(name, H) {
  var ex = BYNAME[name], k = parseK(ex.k); if (!k || !DATA.std[k.cls]) return '<div class="note">This exercise has no strength standard for your size, so it does not affect your rank.</div>';
  var B = profB();
  if (!B) return '<div class="card section" style="gap:10px"><div class="xname">Targets for your size</div><div class="note">Add your height, weight and sex to see what novice to elite looks like for someone your size on this lift.</div><button class="btn small" data-act="bodyEdit">Add height &amp; weight</button></div>';
  var now = Date.now(), r = H && H.length ? exerciseRank(name, H, B, now) : null;
  var a = r ? r.anchors : stdAt(k.cls, B.sex, effBW(B.sex, B.h, curWeightLb(B))); if (!a) return '';
  var rep = DATA.std[k.cls].u === 'reps', lbls = ['Novice', 'Intermediate', 'Advanced', 'Elite'], pd = DATA.std[k.cls].pd;
  var each = loadSuffix(ex), u = uLabel();
  // weight used last time, for "reps at your weight" on weighted bodyweight moves
  var lastW = 0; if (rep && H && H.length) lastW = H[H.length - 1].topW || 0;
  var tbl = lbls.map(function (l, i) {
    var v = a[i + 1] * k.m, right;
    if (rep) {
      var rr = Math.max(1, Math.round(v));
      right = rr + ' reps' + (lastW > 0 ? '<span class="faint" style="font-size:13px;display:block;text-align:right">or ' + Math.max(1, Math.round(repsAtLoad(ex, v, lastW))) + ' reps with +' + toDisp(lastW, unit()) + ' ' + u + '</span>' : '');
    } else {
      var rw = function (lb) { var st = unit() === 'kg' ? 2.5 : 5, d = unit() === 'kg' ? lb / LB : lb; return Math.round(d / st) * st; };
      right = rw(v) + ' ' + u + each + '<span class="faint" style="font-size:13px;display:block;text-align:right">≈ ' + rw(v / (1 + 8 / 30)) + ' ' + u + each + ' × 8</span>';
    }
    var hit = r && r.eq * k.m >= v;
    return '<div class="lrow"><span>' + (hit ? '✓ ' : '') + l + '</span><span class="num" style="font-size:18px">' + right + '</span></div>';
  }).join('');
  var head = r ? '<div class="row" style="gap:14px"><div class="num" style="font-size:52px;line-height:.9">' + (r.est ? '≈' : '') + r.score + '</div><div class="grow"><div class="xname">' + tierOf(r.score) + ' for your size</div><div class="note">Stronger than about ' + Math.round(r.pct) + '% of ' + esc(bodyText(B)) + '.' + '</div></div></div>'
    : '<div class="xname">Targets for your size</div><div class="note">For ' + esc(bodyText(B)) + '. Log this lift once to get your own rank.</div>';
  var bwNote = rep && isBW(ex) ? '<div class="note">Added weight counts. A vest, belt or plate turns into extra bodyweight reps, e.g. ' + (function () { var w = unit() === 'kg' ? 10 * LB : 25, r0 = 10, eq = Math.round(bwEqReps(ex, w, r0)); return '+' + toDisp(w, unit()) + ' ' + u + ' × ' + r0 + ' counts as about ' + eq + ' reps'; })() + ' for you.</div>' : '';
  var srcNote = '<div class="note">' + (ex.ke ? '≈ No published standard for this exact exercise, so it is estimated from Strength Level\'s ' + esc(stdName(k.cls)) + ' standard' + (k.m !== 1 ? ' (× ' + k.m + ')' : '') + ' and counts for less in your muscle ranks.' : 'Strength Level\'s published ' + esc(stdName(k.cls)) + ' standard, for your bodyweight and sex.') + '</div>';
  return '<div class="card section" style="gap:10px">' + head +
    '<div><span class="field-label" style="margin-bottom:2px">' + (r ? 'Targets for your size' : 'Levels') + (rep ? ' (reps in one set)' : ' (est. 1-rep max, and what that means for 8 reps)') + '</span>' + tbl + '</div>' + bwNote + srcNote + '</div>';
}
function groupSheet(g) {
  var B = profB();
  if (B) return groupRankSheet(g, B);
  var W = statWorkouts(), H = allHistories(W), now = Date.now(), cur = groupScoreAt(H, g, now);
  var rb = rangeBounds(firstWorkoutT(W)), ser = seriesOver(function (t) { var r = groupScoreAt(H, g, t); return r ? r.score : null; }, rb), rows = [];
  U.chartRedraw = function () { groupSheet(g); };
  Object.keys(H).forEach(function (n) {
    var ex = BYNAME[n], w = ex.p.indexOf(g) >= 0 ? 'Primary' : (ex.s.indexOf(g) >= 0 ? 'Secondary' : null); if (!w) return;
    var r = exIndexAt(H[n], now); if (r) rows.push({ n: n, idx: r.idx, role: w });
  });
  rows.sort(function (a, b) { return (a.role === 'Primary' ? 0 : 1) - (b.role === 'Primary' ? 0 : 1) || b.idx - a.idx; });
  var body = '<div class="score-hero"><div class="big">' + Math.round(cur.score) + '</div><div class="note" style="padding-bottom:6px">strength index</div></div>' + rangeSeg() + lineChart(ser, { base: 100, min: 0, t0: rb.t0, t1: rb.t1, label: g + ' strength index' }) + rangeNote(ser, '') +
    '<div class="section"><h3 style="font-size:20px">What counts toward it</h3><div>' + rows.map(function (r) { return '<button class="lrow" style="width:100%;text-align:left" data-act="openLift" data-n="' + esc(r.n) + '"><span>' + esc(r.n) + ' <span class="faint">· ' + r.role + '</span></span><span class="num" style="font-size:18px">' + Math.round(r.idx) + '</span></button>'; }).join('') + '</div></div><div class="note">Each lift is compared with your first session on it, using estimated 1-rep max (reps for bodyweight moves). Secondary muscles count for less.</div>';
  openSheet(g, body);
}
function groupRankSheet(g, B) {
  var W = statWorkouts(), H = allHistories(W), now = Date.now(), cur = groupRankAt(H, g, B, now); if (!cur) return;
  var old = groupRankAt(H, g, B, now - 30 * DAY), rb = rangeBounds(firstWorkoutT(W)), ser = seriesOver(function (t) { var r = groupRankAt(H, g, B, t); return r ? r.pct : null; }, rb), idx = groupScoreAt(H, g, now), rows = [];
  U.chartRedraw = function () { groupRankSheet(g, B); };
  Object.keys(H).forEach(function (n) {
    var ex = BYNAME[n], role = ex.p.indexOf(g) >= 0 ? 'Primary' : (ex.s.indexOf(g) >= 0 ? 'Secondary' : null); if (!role) return;
    var r = exerciseRank(n, H[n], B, now), ix = exIndexAt(H[n], now); rows.push({ n: n, role: role, r: r, idx: ix ? ix.idx : null });
  });
  rows.sort(function (a, b) { return (a.role === 'Primary' ? 0 : 1) - (b.role === 'Primary' ? 0 : 1) || (b.r ? b.r.score : -1) - (a.r ? a.r.score : -1); });
  var body = '<div class="score-hero"><div class="big">' + cur.score + '</div><div style="padding-bottom:4px"><div class="tier">' + tierOf(cur.score) + '</div>' + deltaHTML(old ? cur.score - old.score : null, ' pts') + '</div></div>' +
    '<div class="note">Stronger than about ' + Math.round(cur.pct) + '% of lifters who are ' + esc(bodyText(B)) + '.</div>' + rangeSeg() + lineChart(ser, { base: 50, min: 0, max: 100, t0: rb.t0, t1: rb.t1, label: g + ' rank over time', fmt: function (v) { return Math.round(v); } }) + rangeNote(ser, ' pts') +
    (idx ? '<div class="grid2"><div class="stat"><div class="v">' + (idx.score >= 100 ? '+' : '') + Math.round(idx.score - 100) + '%</div><div class="k">Stronger than your first sessions</div></div><div class="stat"><div class="v">' + cur.n + '</div><div class="k">Ranked lifts</div></div></div>' : '') +
    '<div class="section"><h3 style="font-size:20px">What counts toward it</h3><div>' + rows.map(function (r) { return '<button class="lrow" style="width:100%;text-align:left" data-act="openLift" data-n="' + esc(r.n) + '"><span>' + esc(r.n) + ' <span class="faint">· ' + r.role + '</span></span><span class="num" style="font-size:18px">' + (r.r ? (r.r.est ? '≈' : '') + r.r.score : '<span class="faint">no rank</span>') + '</span></button>'; }).join('') + '</div></div>' +
    '<div class="note">Each lift is ranked against standards for your sex and body size. A lift marked ≈ has no exact standard, so it is estimated from a similar lift and counts for less. Secondary muscles count for less too.</div>';
  openSheet(g, body);
}
function histSheet(id) {
  var w = statWorkouts().filter(function (x) { return x.id === id; })[0]; if (!w) return;
  var prior = S.workouts.filter(function (x) { return x.t < w.t; }), prs = findPRs(prior, w).map(function (p) { return p.n; });
  var body = '<div class="grid2"><div class="stat"><div class="v">' + Math.round(w.dur / 60) + ' min</div><div class="k">Duration</div></div><div class="stat"><div class="v">' + volDisp(workoutVolume(w)) + ' ' + uLabel() + '</div><div class="k">Volume</div></div></div>' + (w.sample ? '' : coachHTML(w, prior)) +
    w.ex.map(function (e) { var ex = BYNAME[e.n]; return '<div class="section"><div class="row"><div class="thumb" style="width:64px">' + demoHTML(ex, false) + '</div><div class="xname grow">' + esc(e.n) + (prs.indexOf(e.n) >= 0 ? '<span class="pr">PR</span>' : '') + '</div></div><div>' + e.sets.map(function (s, i) { return '<div class="lrow"><span class="muted">' + (s.k ? kTxt(s) : 'Set ' + e.sets.slice(0, i + 1).filter(isWork).length) + '</span><span class="num" style="font-size:18px">' + setTxt(ex, s) + '</span></div>'; }).join('') + (isDist(ex) && distSummary(e.sets).indexOf('pace') > 0 ? '<div class="note">' + esc(distSummary(e.sets)) + '</div>' : '') + '</div></div>'; }).join('') +
    (w.sample ? '' : (U.confirm === 'delhist' ? '<div class="banner"><span>Delete this workout?</span><span class="row"><button class="btn small danger" data-act="delhist2" data-id="' + esc(w.id) + '">Delete</button><button class="btn small" data-act="histCancel" data-id="' + esc(w.id) + '">Keep</button></span></div>' : '<button class="btn block ghost danger" data-act="delhist" data-id="' + esc(w.id) + '">Delete workout</button>'));
  if (!S.draft) body = '<button class="btn primary block" data-act="repeatW" data-id="' + esc(w.id) + '">Do this workout again</button>' + body;
  if (!w.sample) body = body + '<div class="row" style="gap:8px"><button class="btn grow" data-act="wkSendHist" data-id="' + esc(w.id) + '">👥 Send</button><button class="btn grow" data-act="wkSaveHist" data-id="' + esc(w.id) + '">☆ Save</button></div>';
  if (!w.sample) body = body + '<div class="row"><button class="btn grow" data-act="editW" data-id="' + esc(w.id) + '">Edit</button><button class="btn grow" data-act="shareW" data-id="' + esc(w.id) + '">Share</button></div>';
  openSheet(fmtDateLong(w.t), body);
}

/* --- settings --- */
function bodyCard() {
  var B = S.settings.body, ok = bodyReady(B);
  return '<div class="card" style="display:flex;flex-direction:column;gap:10px">' + (ok ? '<div class="row"><div class="grow"><div class="xname">' + esc(bodyText(B)) + '</div><div class="xmeta">Used for your 1–100 strength rank</div></div><button class="btn small" data-act="bodyEdit">Edit</button></div>' : '<div class="note">Enter your height, weight and sex. Your strength rank compares you with people your size.</div><button class="btn primary block" data-act="bodyEdit">Add height &amp; weight</button>') + '</div>';
}
function bodySheet() {
  var b = S.settings.body, u = unit(), cw = curWeightLb(b), hf = b.h ? cm2ftin(b.h) : { ft: '', inch: '' };
  U.bsex = b.sex;
  var hfield = u === 'lb' ? '<div class="row"><input class="input" id="b-ft" inputmode="numeric" placeholder="ft" value="' + hf.ft + '" aria-label="Height feet"><input class="input" id="b-in" inputmode="numeric" placeholder="in" value="' + hf.inch + '" aria-label="Height inches"></div>' : '<input class="input" id="b-cm" inputmode="numeric" placeholder="cm" value="' + (b.h ? Math.round(b.h) : '') + '" aria-label="Height in centimetres">';
  var log = (b.log || []).slice(-6).reverse().map(function (x) { return '<div class="lrow"><span>' + fmtDateLong(x.t) + '</span><span class="row" style="gap:8px"><span class="num" style="font-size:18px">' + toDisp(x.w, u) + ' ' + uLabel() + '</span><button class="icon-btn" style="width:30px;height:30px" data-act="bodyDel" data-t="' + x.t + '" aria-label="Delete weigh-in">' + ico('x') + '</button></span></div>'; }).join('');
  openSheet('Your body', '<div><span class="field-label">Sex</span><div class="seg" role="group" aria-label="Sex"><button id="bs-M" aria-pressed="' + (b.sex === 'M') + '" data-act="bodySex" data-k="M">Male</button><button id="bs-F" aria-pressed="' + (b.sex === 'F') + '" data-act="bodySex" data-k="F">Female</button></div></div>' +
    '<div><span class="field-label">Height</span>' + hfield + '</div>' +
    '<div><span class="field-label">Body weight (' + uLabel() + ')</span><input class="input" id="b-w" inputmode="decimal" placeholder="' + uLabel() + '" value="' + (cw ? toDisp(cw, u) : '') + '" aria-label="Body weight"></div>' +
    '<div class="note" id="b-err" style="color:var(--down);min-height:0"></div><button class="btn primary block" data-act="bodySave">Save</button>' +
    '<div class="note">Rank is an estimate: it compares your lifts with strength standards for people of your sex and body size who train. Log a new weight any time and your rank updates.</div>' +
    (log ? '<div class="section"><h3 style="font-size:20px">Weigh-ins</h3><div>' + log + '</div></div>' : ''));
}
function bodySave() {
  var u = unit(), err = function (m) { var e = $('#b-err'); if (e) e.textContent = m; }, b = S.settings.body;
  var h = u === 'lb' ? ft2cm($('#b-ft').value, $('#b-in').value) : parseFloat($('#b-cm').value), w = fromDisp($('#b-w').value, u);
  if (U.bsex !== 'M' && U.bsex !== 'F') return err('Pick male or female.');
  if (!(h >= 120 && h <= 230)) return err(u === 'lb' ? 'Enter a height between 4 ft and 7 ft 6 in.' : 'Enter a height between 120 and 230 cm.');
  if (!(w >= 70 && w <= 600)) return err('Enter your body weight.');
  b.sex = U.bsex; b.h = Math.round(h * 10) / 10;
  var cur = curWeightLb(b), typed = String($('#b-w').value).trim();
  if (!cur || (typed !== String(toDisp(cur, u)) && Math.abs(cur - w) > 0.05)) {
    var d = new Date(), t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    b.log = (b.log || []).filter(function (x) { return x.t < t0; }); b.log.push({ t: Date.now(), w: Math.round(w * 10) / 10 });
    b.log = b.log.slice(-300);
  }
  b.w = curWeightLb(b);
  persist({ settings: true }); closeSheet(); render(); toast('Saved');
}

function viewSettings() {
  var st = S.settings;
  var srvAcct = dbCol && dbCol.srv;
  var status = srvAcct ? (dbState === 'synced' ? 'Saved to your account and this phone.' : dbState === 'error' ? 'Could not reach your account just now. Saved on this phone and retrying.' : 'Connecting to your account…') : dbState === 'synced' ? 'Saved to your Claude account and this device.' : dbState === 'error' ? 'Could not reach your account just now. Saved on this device and retrying.' : dbState === 'pending' ? 'Connecting…' : 'Saved on this device only. Back up regularly.';
  var acctCard = acctMode() && srvOn() ? '<div class="card section"><div class="row" style="gap:12px"><div class="grow"><div class="xname">' + esc(SRV.name) + '</div><div class="note">Signed in. Your workouts are saved to this account. Sign in with the same username on another phone to see them there.</div></div><button class="btn small" data-act="srvOut">Sign out</button></div>' + (SRV.mail || SRV.email ? '<div class="row" style="gap:10px"><div class="grow"><div class="note" style="margin:0">Email for password resets</div><div>' + (SRV.email ? esc(SRV.email) : '<span class="faint">None yet: add one so you can reset a forgotten password</span>') + '</div></div><button class="btn small" data-act="srvEmail">' + (SRV.email ? 'Change' : 'Add') + '</button></div>' : '') + '<button class="btn block ghost danger" data-act="srvDel">Delete my account</button><div class="note">Deletes your account, your synced workouts and your friend profile from the server for good.</div></div>' : '';
  return '<div class="screen"><div class="screen-head"><h1>Settings</h1></div>' +
    '<div class="cols"><div class="col">' +
    (acctCard ? '<div class="sgroup"><div class="sghead"><h2>Account</h2></div>' + acctCard + '</div>' : '') +
    '<div class="sgroup"><div class="sghead"><h2>You</h2><div class="note">Used for your strength rank and calorie targets.</div></div>' + '<div class="section">' + bodyCard() + '</div>' + '<div class="section"><span class="field-label">Weight units</span><div class="seg" role="group"><button aria-pressed="' + (st.unit === 'lb') + '" data-act="unit" data-k="lb">Pounds</button><button aria-pressed="' + (st.unit === 'kg') + '" data-act="unit" data-k="kg">Kilograms</button></div></div>' + '</div>' +
    '<div class="sgroup"><div class="sghead"><h2>Training</h2><div class="note">What the workout builder may use.</div></div>' + '<div class="section"><h2>Equipment</h2><div class="seg" role="group" aria-label="Which place to edit"><button aria-pressed="' + (st.profile === 'gym') + '" data-act="profile" data-k="gym">Gym</button><button aria-pressed="' + (st.profile === 'home') + '" data-act="profile" data-k="home">Home</button></div><div class="note">Tick what is available at your ' + profName().toLowerCase() + '. Built workouts only use ticked equipment; the Train tab switches between Gym and Home.</div><details class="card gdet"' + (U.gearOpen ? ' open' : '') + '><summary>Edit ' + profName().toLowerCase() + ' equipment · ' + gearList().length + ' of ' + ITEMS.length + ' ticked</summary>' + gearGrid() + '</details>' + ownSettingsHTML() + '</div>' + '<div class="section"><span class="field-label">Exercise difficulty</span><div class="seg" role="group"><button aria-pressed="' + (st.level === 'beginner') + '" data-act="level" data-k="beginner">Beginner</button><button aria-pressed="' + (st.level === 'intermediate') + '" data-act="level" data-k="intermediate">Intermediate</button><button aria-pressed="' + (st.level === 'expert') + '" data-act="level" data-k="expert">Advanced</button></div></div>' + '<div class="section"><span class="field-label">Try new exercises</span><div class="seg" role="group" aria-label="Try new exercises">' + [[0, 'Rarely'], [1, 'Sometimes'], [2, 'Every time']].map(function (o) { return '<button aria-pressed="' + (freshLv() === o[0]) + '" data-act="freshOpt" data-k="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div><div class="note">Your main lifts keep repeating so you can track them. <b>Sometimes</b> swaps one smaller exercise for one you have never done in about every other workout; <b>Every time</b> adds one or two to each. They are marked <span class="newtag" style="margin-left:0">New</span></div></div>' + '<div class="section"><span class="field-label">Ask how hard each set was</span><div class="seg" role="group" aria-label="Ask how hard each set was"><button aria-pressed="' + efOn() + '" data-act="xeOpt" data-k="on">On</button><button aria-pressed="' + !efOn() + '" data-act="xeOpt" data-k="off">Off</button></div><div class="note">One tap after a set. Easy sets move your weight up sooner, and it backs off when you run out of reps. Always optional.</div></div>' + injurySettingsHTML() + '</div>' +
    '</div><div class="col">' +
    '<div class="sgroup"><div class="sghead"><h2>Workout alerts</h2></div>' + '<div class="section"><span class="field-label">Rest timer chime</span><div class="seg" role="group" aria-label="Rest timer chime"><button aria-pressed="' + (st.chime !== false && !chimeLoud()) + '" data-act="chimeOpt" data-k="on">With my music</button><button aria-pressed="' + (st.chime !== false && chimeLoud()) + '" data-act="chimeOpt" data-k="loud">Even on silent</button><button aria-pressed="' + (st.chime === false) + '" data-act="chimeOpt" data-k="off">Off</button></div><div class="note">A short chime when rest is over, through your headphones or speaker. ' + (typeof NATIVE !== 'undefined' && NATIVE.on ? 'In the iPhone app both choices keep your music playing; <b>Even on silent</b> also sounds with the ring switch on silent.' : '<b>With my music</b> plays over your music without stopping it, but iPhone keeps it quiet when the ring switch is on silent: rest alerts below can make the phone buzz instead. <b>Even on silent</b> sounds on silent too, but iPhone pauses your music for it. (The iPhone app does both: sound on silent, music still playing.) ') + 'Keep the app open on screen (it stays awake during workouts); iPhones pause web apps that are in the background.</div></div>' + restAlertCard() + '<div class="section"><span class="field-label">Voice cues for timers</span><div class="seg" role="group" aria-label="Voice cues"><button aria-pressed="' + (st.voice !== false) + '" data-act="voiceOpt" data-k="on">On</button><button aria-pressed="' + (st.voice === false) + '" data-act="voiceOpt" data-k="off">Off</button></div><div class="note">The hold and tempo timers talk you through it: the tempo timer says "down" and counts the seconds down, then "up".</div></div>' + '</div>' +
    (foldOfferable() ? '<div class="sgroup"><div class="sghead"><h2>Screen</h2></div><div class="section"><span class="field-label">Foldable phone layout</span><div class="seg" role="group" aria-label="Foldable phone layout">' + [['auto', 'Automatic'], ['on', 'On'], ['off', 'Off']].map(function (o) { return '<button aria-pressed="' + (foldPref() === o[0]) + '" data-act="foldOpt" data-k="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div><div class="note">For iPhone Duo. When the phone is open, screens split into two columns either side of the fold, and held sideways, pop-ups open on the right half like a book page. Closed, it looks like any iPhone. Automatic turns it on only on a foldable; this setting is for this device only.</div></div></div>' : '') +
    ((typeof healthSettingsCard === 'function' && healthSettingsCard()) ? '<div class="sgroup"><div class="sghead"><h2>Apple Health</h2></div>' + healthSettingsCard() + '</div>' : '') +
    '<div class="sgroup"><div class="sghead"><h2>Your data</h2></div>' + '<div class="section"><div class="note">' + status + '</div>' +
    '<div class="card section" style="gap:10px"><div class="xname">Backup file</div><div class="note">' + (st.lastBackup ? 'Last file saved ' + fmtDateLong(st.lastBackup) + '. ' : 'No backup file saved yet. ') + 'One file with everything: workouts, equipment, body stats. On iPhone it opens the share sheet. Choose <b>Save to Files</b> (iCloud Drive, or Google Drive if you have the app), or send it to yourself.</div><button class="btn primary block" data-act="exportFile">Save backup file</button><label class="btn block" for="restorefile" style="cursor:pointer">Restore from a backup file…</label><input type="file" id="restorefile" accept=".json,application/json,text/plain" hidden></div>' +
    '<div class="card section" style="gap:10px"><div class="xname">Spreadsheet</div><div class="note">Every set you have logged, ready for Excel, Numbers or Google Sheets.</div><button class="btn block" data-act="exportCsv">Export to spreadsheet (CSV)</button></div>' + importCard() +
    '<details class="card"><summary style="cursor:pointer;font-weight:600">Copy as text instead</summary><div class="section" style="gap:10px;margin-top:10px"><button class="btn block" data-act="exportCopy">Copy backup text</button><textarea class="input" id="restore" rows="3" style="padding:10px 14px;min-height:80px" placeholder="Paste backup text here to restore"></textarea><button class="btn block" data-act="restore">Restore from pasted text</button></div></details>' +
    (U.confirm === 'wipe' ? '<div class="banner"><span>Delete every workout and setting?</span><span class="row"><button class="btn small danger" data-act="wipe2">Delete all</button><button class="btn small" data-act="noconfirm">Keep</button></span></div>' : '<button class="btn block ghost danger" data-act="wipe">Delete all data</button>') + '</div>' + '</div>' +
    '</div></div>' +
    '<div class="note">Strength is estimated with the Epley formula: weight × (1 + reps ÷ 30). Each lift counts your best of the last 3 times you did it in the past 2 months, so an easier day does not drop your rank (sets above 10 reps count a little less, since the formula overrates them). Ranks compare that with strength standards from strengthlevel.com, set a little easier (most at Beginner and Novice) because those tables come from keen lifters logging their own bests. Exercise demos come from the open Free Exercise DB (public domain).</div>'
}

/* ===== timers ===== */
var tickT = null;
function tick() {
  nativeTick();
  var c = $('#clock'), c2 = $('#clock2');
  if (S.draft) { var s = fmtDur((Date.now() - S.draft.t) / 1000); if (c) c.textContent = s; if (c2) c2.textContent = s; }
  var rb = $('#restbar');
  if (!rb) return;
  document.body.classList.toggle('resting', !!U.rest);
  if (!U.rest) { if (!rb.hidden || rb.innerHTML) { rb.hidden = true; rb.dataset.k = ''; rb.innerHTML = ''; } return; }
  var left = Math.ceil((U.rest.end - Date.now()) / 1000);
  if (left <= 0 && !U.rest.done) { U.rest.done = true; U.rest.doneAt = Date.now(); beep(); haptic('done'); if (typeof webRestFg === 'function' && left > -3) webRestFg(); }
  if (U.rest.done && Date.now() - U.rest.doneAt > 9000) { U.rest = null; rb.hidden = true; rb.dataset.k = ''; rb.innerHTML = ''; document.body.classList.remove('resting'); return; }
  var key = (U.rest.done ? 'd' : 'r') + U.rest.end0;
  if (rb.dataset.k !== key || rb.hidden) {
    rb.hidden = false; rb.dataset.k = key;
    rb.innerHTML = '<div class="in"><div class="t" id="rt"></div><div class="l"><span id="rl"></span><div class="bar"><div id="rbar" style="height:100%;background:var(--on-accent);opacity:.7"></div></div></div>' +
      (U.rest.done ? '' : '<button data-act="restAdd" data-v="-15" aria-label="15 seconds less">-15</button><button data-act="restAdd" data-v="15" aria-label="15 seconds more">+15</button>') + '<button data-act="restSkip">' + (U.rest.done ? 'Dismiss' : 'Skip') + '</button></div>';
  }
  var pct = U.rest.done ? 100 : Math.max(0, Math.min(100, (1 - left / U.rest.total) * 100));
  $('#rt').textContent = U.rest.done ? 'GO' : fmtDur(left); $('#rl').textContent = U.rest.done ? 'Rest is over' : 'Rest'; $('#rbar').style.width = pct + '%';
}
/* rest-over chime: a short three-note bell rendered to a WAV once, played through an <audio> element
   (that plays through headphones and, unlike Web Audio, is not silenced by the iPhone ring/silent switch) */
var CHIME = { el: null, url: null, unlocked: false };
function chimeURL() {
  if (CHIME.url) return CHIME.url;
  var sr = 22050, dur = 1.1, n = Math.floor(sr * dur), data = new Int16Array(n);
  var notes = [[0, 1318.5], [0.14, 1760], [0.28, 2093]];
  for (var i = 0; i < n; i++) {
    var t = i / sr, v = 0;
    notes.forEach(function (nt) { var dt = t - nt[0]; if (dt < 0) return; var env = Math.min(1, dt / 0.006) * Math.exp(-dt * 5.5); v += env * (Math.sin(2 * Math.PI * nt[1] * dt) * 0.7 + Math.sin(4 * Math.PI * nt[1] * dt) * 0.18); });
    data[i] = Math.max(-1, Math.min(1, v * 0.42)) * 32767;
  }
  var buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
  function str(o, s2) { for (var k = 0; k < s2.length; k++) dv.setUint8(o + k, s2.charCodeAt(k)); }
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
  for (var m = 0; m < n; m++) dv.setInt16(44 + m * 2, data[m], true);
  CHIME.url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return CHIME.url;
}
function chimeEl() { if (!CHIME.el) { try { CHIME.el = new Audio(chimeURL()); CHIME.el.preload = 'auto'; CHIME.el.setAttribute('playsinline', ''); } catch (e) { CHIME.el = null; } } return CHIME.el; }
function unlockAudio() {
  // called from a tap: lets the chime play later without a tap (iOS rule)
  if (S.settings.chime === false) return;
  var el = chimeEl(); if (!el || CHIME.unlocked) return;
  try { el.muted = true; var pr = el.play(); if (pr && pr.then) pr.then(function () { el.pause(); el.currentTime = 0; el.muted = false; CHIME.unlocked = true; }, function () { el.muted = false; }); } catch (e) { }
}
/* sound through the silent switch? On the web that means iPhone pauses your music for it, so it is off unless chosen.
   The iPhone app can do both at once (sounds on silent and keeps your music playing), so there it is on unless turned off. */
function chimeLoud() {
  var st = S.settings, nat = typeof NATIVE !== 'undefined' && NATIVE.on;
  return nat ? st.chimeSilent !== false : st.chimeSilent === true;
}
function beep() {
  if (S.settings.chime === false) return;
  // 'playback' is the only kind of sound iPhone lets through the silent switch; 'transient' mixes with music but obeys it
  var loud = chimeLoud();
  // the iPhone app (1.2+) plays the chime itself: through the silent switch AND alongside your music
  if (typeof NATIVE !== 'undefined' && NATIVE.on && !beep.noNative) { nativeCall('chime', { loud: loud }).catch(function () { beep.noNative = true; beep(); }); return; }
  /* With my music: the sound is marked as a short "transient" sound, which iPhone plays over other apps' audio without
     stopping it (and keeps quiet on silent). The chime file is tried first, as it was before "Even on silent" existed,
     because a Web Audio context can be asleep by the time a long rest ends; Web Audio is the fallback. */
  if (!loud) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch (e) { }
    var e0 = chimeEl();
    if (e0) { try { e0.muted = false; e0.currentTime = 0; var p0 = e0.play(); if (p0 && p0.catch) p0.catch(beepWA); return; } catch (e) { } }
    beepWA(); return;
  }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  if (loud) { clearTimeout(beep.rel); beep.rel = setTimeout(function () { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { } }, 2500); }   // hand the audio back to your music
  var el = chimeEl();
  if (el) { try { el.muted = false; el.currentTime = 0; var pr = el.play(); if (pr && pr.catch) pr.catch(beepWA); return; } catch (e) { } }
  beepWA();
}
function beepWA() {
  try {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    beep.ctx = beep.ctx || new AC(); var c = beep.ctx; if (c.state !== 'running') { try { c.resume(); } catch (e) { } }
    [[0, 1318.5], [0.14, 1760], [0.28, 2093]].forEach(function (nt) { var o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + nt[0]; o.frequency.value = nt[1]; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.75); });
  } catch (e) { }
}
var wakeLock = null;
async function keepAwake() { try { if (S.draft && navigator.wakeLock && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', function () { wakeLock = null; }); } } catch (e) { wakeLock = null; } }

/* ===== workout actions ===== */
function newDraft(items) {
  var now = Date.now();
  S.draft = { id: 'w' + now, t: now, ex: items.map(function (it) { return makeWorkoutEx(realWorkouts(), it, unit()); }) };
  if (easyOn()) { S.draft.easy = 1; S.draft.ex.forEach(easyItem); }
  U.rest = null; U.confirm = null; persist({ draft: true }); keepAwake();
}
/* warm-up and cool-down stretches for the muscles in a plan or the live workout */
function stretchButtons(where, list) {
  var hasPre = list.some(function (it) { var e = BYNAME[it.n]; return e && e.c === 'stretching' && stretchKind(e) !== 'static'; });
  var hasPost = list.some(function (it) { var e = BYNAME[it.n]; return e && stretchKind(e) === 'static'; });
  if (!list.length) return '';
  return '<div class="row">' + (hasPre ? '' : '<button class="btn small ghost grow" data-act="stretchAdd" data-k="pre" data-w="' + where + '">+ Warm-up stretches</button>') +
    (hasPost ? '' : '<button class="btn small ghost grow" data-act="stretchAdd" data-k="post" data-w="' + where + '">+ Cool-down stretches</button>') + '</div>';
}
function stretchAdd(when, where) {
  var list = where === 'draft' ? (S.draft && S.draft.ex) : (U.plan && U.plan.items); if (!list) return;
  var groups = [];
  list.forEach(function (it) { var e = BYNAME[it.n]; if (e && e.c !== 'stretching') e.p.forEach(function (g) { if (groups.indexOf(g) < 0) groups.push(g); }); });
  if (!groups.length) groups = S.settings.groups.slice();
  var gear = gearList().concat(['bodyweight']);
  var picks = stretchesFor(groups.slice(0, 5), when, gear, list.map(function (it) { return it.n; }), when === 'pre' ? 3 : 4);
  if (!picks.length) { toast('No matching stretches for your equipment.'); return; }
  var items = picks.map(function (e) { return defaultItem(e.n, S.settings.goal); });
  if (where === 'draft') {
    var made = items.map(function (it) { return makeWorkoutEx(realWorkouts(), it, unit()); });
    if (when === 'pre') { var at = 0; while (at < S.draft.ex.length && S.draft.ex[at].sets.some(function (q) { return q.done; })) at++; S.draft.ex.splice.apply(S.draft.ex, [at, 0].concat(made)); }
    else S.draft.ex = S.draft.ex.concat(made);
    persist({ draft: true });
  } else if (when === 'pre') U.plan.items = items.concat(U.plan.items); else U.plan.items = U.plan.items.concat(items);
  render(); toast('Added ' + picks.length + (when === 'pre' ? ' warm-up' : ' cool-down') + ' stretches');
}
/* tick a set: check it has numbers, start the rest timer, look for a new best */
function markSetDone(xi, si) {
  var ex = S.draft.ex[xi], s = ex.sets[si], X = BYNAME[ex.n], bw = isBW(X);
  if (isDist(X)) {   // runs and rides: no rest timer, no strength PR
    if (!(+s.d > 0 || +s.tm > 0)) { toast('Enter the distance or time first.'); return false; }
    s.w = 0; s.r = 1; s.done = true; s.sug = false; persist({ draft: true }); render();
    var pc = paceTxt(+s.d, +s.tm); if (pc) toast('Pace ' + pc + ' · ' + speedTxt(+s.d, +s.tm));
    return true;
  }
  if (!(+s.r > 0)) { toast(isTimed(X) ? 'Enter the seconds first, or use the hold timer.' : 'Enter the reps first.'); return false; }
  if (!bw && !(+s.w > 0)) { toast('Enter the weight first.'); return false; }
  s.done = true; s.sug = false; U.ef = isWork(s) ? { id: S.draft.id, x: xi, s: si } : null;
  if (dsNext(ex, si, s)) return true;
  var nx = ex.sets[si + 1]; if (nx && !nx.done && nx.sug && !nx.k && (nx.w == null)) nx.w = s.w;
  var rs = s.wu ? 45 : (ex.rest || 90), nxt = S.draft.ex[xi + 1];
  if (ex.ss && !s.wu && nxt && nxt.sets.some(function (q) { return !q.done && !q.wu; })) {
    // superset: no rest yet, go straight to the next exercise
    U.rest = null; persist({ draft: true }); render();
    var nc = document.querySelectorAll('.xcard')[xi + 1]; if (nc) nc.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (isWork(s)) livePR(ex, s, 'Superset: now ' + nxt.n); else toast('Superset: now ' + nxt.n); return true;
  }
  U.rest = { end: Date.now() + rs * 1000, total: rs, end0: Date.now() }; unlockAudio();
  if (isWork(s)) livePR(ex, s);
  persist({ draft: true }); render(); return true;
}
/* the live workout is over: stop the live session, rest timer and screen wake lock */
function endSession() {
  try { tgEnd(); } catch (e) { }
  U.rest = null;
  try { if (wakeLock) wakeLock.release(); } catch (e) { } wakeLock = null;
}
function finishAskSheet(w, open) {
  var n = workoutSets(w), mins = Math.max(1, Math.round((Date.now() - S.draft.t) / 60000));
  openSheet('Finish workout?', '<div class="note">' + w.ex.length + ' exercise' + (w.ex.length === 1 ? '' : 's') + ' · ' + n + ' set' + (n === 1 ? '' : 's') + ' ticked · ' + mins + ' min</div>' +
    (open ? '<div class="banner"><span>' + open + ' set' + (open > 1 ? 's have' : ' has') + ' numbers but ' + (open > 1 ? 'aren\'t' : 'isn\'t') + ' ticked.</span></div>' +
      '<button class="btn primary block" data-act="finishTick">Count ' + (open > 1 ? 'them' : 'it') + ' and finish</button>' + (w.ex.length ? '<button class="btn block" data-act="finishAnyway">Finish without ' + (open > 1 ? 'them' : 'it') + '</button>' : '')
      : '<button class="btn primary block" data-act="finishAnyway">Finish and save</button>') +
    '<button class="btn block ghost" data-act="close">Keep going</button>');
}
function finishWorkout(force) {
  // sets with weight and reps typed in but never ticked: ask instead of silently dropping them
  var open = 0; S.draft.ex.forEach(function (e) { e.sets.forEach(function (q) { if (!q.done && !q.wu && !q.sug && +q.r > 0) open++; }); });
  var w = finishDraft(S.draft, Date.now());
  if (!w.ex.length && !open) { toast('Check off at least one set first.'); return; }
  // always ask first, so a stray tap on Finish doesn't end the workout
  if (!force) { finishAskSheet(w, open); return; }
  if (!w.ex.length) { closeSheet(); toast('Check off at least one set first.'); return; }
  closeSheet();
  endSession();
  var prs = findPRs(realWorkouts(), w), ranges = {}, coach; S.draft.ex.forEach(function (e) { ranges[e.n] = { lo: e.lo, hi: e.hi }; });
  coach = coachHTML(w, realWorkouts().filter(function (x) { return x.t < w.t; }), ranges);
  S.workouts.push(w); S.workouts.sort(function (a, b) { return a.t - b.t; });
  S.draft = null; U.rest = null; U.plan = null; U.confirm = null; tick();
  persist({ draft: true, month: w.t });
  if (typeof NATIVE !== 'undefined' && NATIVE.on) nativeSaveWorkout(w);
  try { if (wakeLock) wakeLock.release(); } catch (e) { } wakeLock = null;
  var body = '<div class="grid2"><div class="stat"><div class="v">' + Math.round(w.dur / 60) + ' min</div><div class="k">Time</div></div><div class="stat"><div class="v">' + workoutSets(w) + '</div><div class="k">Sets</div></div><div class="stat"><div class="v">' + volDisp(workoutVolume(w)) + '</div><div class="k">Volume (' + uLabel() + ')</div></div><div class="stat"><div class="v">' + prs.length + '</div><div class="k">New bests</div></div></div>' + coach +
    (prs.length ? '<div class="section"><h3 style="font-size:20px">New bests</h3>' + prs.map(function (p) { var ex = BYNAME[p.n]; return '<div class="lrow"><span>' + esc(p.n) + '</span><span class="num up" style="color:var(--up);font-size:18px">' + (isBW(ex) ? Math.round(p.best) + ' reps' : toDisp(p.best, unit()) + ' ' + uLabel()) + '</span></div>'; }).join('') + '</div>' : '') +
    '<div class="section"><h3 style="font-size:20px">Muscles now</h3>' + recoveryHTML(true) + '</div><div class="row"><button class="btn grow" data-act="shareW" data-id="' + esc(w.id) + '">Share</button><button class="btn primary grow" data-act="doneSummary">Done</button></div>';
  render(); openSheet('Workout saved', body);
}

/* ===== events ===== */
document.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-act]'); if (!el) return;
  var a = el.dataset.act, d = el.dataset, st = S.settings;
  if (a.charAt(0) === 'x' && extrasClick(a, d)) return;
  if (a.indexOf('eat') === 0 && eatClick(a, d, el)) return;
  if ((a.indexOf('tg') === 0 || a.indexOf('safari') === 0) && tgClick(a, d)) return;
  if (a.indexOf('body') === 0 && a !== 'bodyEdit' && a !== 'bodySave' && a !== 'bodySex' && bodyClick(a, d)) return;
  if (a.indexOf('hk') === 0 && typeof healthClick === 'function' && healthClick(a, d)) return;
  if (a.indexOf('nh') === 0 && typeof nativeClick === 'function' && nativeClick(a, d)) return;
  if (typeof timerClick === 'function' && timerClick(a, d)) return;
  if (a === 'stretchAdd') { stretchAdd(d.k, d.w); return; }
  if (a === 'gearEdit') { U.gearOpen = true; U.tab = 'settings'; render(); var gd = $('.gdet'); if (gd) gd.scrollIntoView({ block: 'start' }); return; }
  if (a === 'voiceOpt') { st.voice = d.k === 'on'; persist({ settings: true }); render(); return; }
  if (typeof insightsClick === 'function' && insightsClick(a, d)) return;
  if (typeof recapClick === 'function' && recapClick(a, d)) return;
  if (a.indexOf('pg') === 0 && pgClick(a, d)) return;
  if (a === 'ssToggle') { var sx = S.draft.ex[+d.x]; sx.ss = !sx.ss; persist({ draft: true }); render(); toast(sx.ss ? 'Superset: no rest between these two' : 'Superset removed'); return; }
  if ((a.indexOf('wk') === 0 || a === 'wpStart') && typeof plannerClick === 'function' && plannerClick(a, d)) return;
  if (/^push(On|Off|Test|TipNo|Fg)$/.test(a) && pushClick(a, d)) return;
  if (a === 'guestGo') { guestStart(); return; }
  if (a === 'guestOut') { guestLeave(); return; }
  if (a === 'close') { closeSheet(); U.confirm = null; return; }
  if (a === 'doneSummary') { closeSheet(); U.tab = 'prog'; U.seg = 'muscles'; render(); window.scrollTo(0, 0); return; }
  if (a === 'tab') { U.tab = d.t; U.confirm = null; closeSheet(); render(); window.scrollTo(0, 0); return; }
  if (a === 'seg') { U.seg = d.k; render(); return; }
  if (a === 'preset') { st.groups = PRESETS[+d.i].g.slice(); persist({ settings: true }); render(); return; }
  if (a === 'toggleGroup') { var i = st.groups.indexOf(d.g); if (i >= 0) st.groups.splice(i, 1); else st.groups.push(d.g); persist({ settings: true }); render(); return; }
  if (a === 'goal') { st.goal = d.k; persist({ settings: true }); render(); return; }
  if (a === 'generate') {
    var r = generateWorkout({ minutes: st.minutes, groups: st.groups, gear: gearList(), level: st.level, goal: st.goal, fresh: freshLv() }, realWorkouts(), (U.seed = (Date.now() % 1000003) + 1));
    if (!r.items.length) { U.plan = null; render(); toast('No exercises match your gear for those muscles. Add equipment in Settings.'); return; }
    U.plan = r; render(); var pl = $('.plan-item'); if (pl) pl.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
  }
  if (a === 'swap') { var it = U.plan.items[+d.i], n = swapExercise({ minutes: st.minutes, groups: st.groups, gear: gearList(), level: st.level, goal: st.goal }, U.plan.items, it, realWorkouts(), Date.now() % 9973); if (n) { U.plan.items[+d.i] = n; render(); } else toast('No other matching exercise for that muscle.'); return; }
  if (a === 'swapEx') {
    var xe = S.draft.ex[+d.x], xx = BYNAME[xe.n];
    if (xe.sets.some(function (s) { return s.done; })) { toast('You already logged sets on this one. Remove it to swap.'); return; }
    var g0 = xx && xx.p[0]; if (!g0) { toast('No other matching exercise for that muscle.'); return; }
    var itm = { n: xe.n, g: g0, comp: isComp(xx), sets: xe.sets.filter(isWork).length || 3, lo: xe.lo, hi: xe.hi, rest: xe.rest };
    var nw = swapExercise({ minutes: st.minutes, groups: [g0], gear: gearList(), level: st.level, goal: st.goal }, S.draft.ex.map(function (z) { return { n: z.n }; }), itm, realWorkouts(), (Date.now() % 99991) + 1);
    if (!nw) { toast('No other ' + g0.toLowerCase() + ' exercise fits your equipment.'); return; }
    S.draft.ex[+d.x] = easyMk(makeWorkoutEx(realWorkouts(), nw, unit())); persist({ draft: true }); if (sheetOpen()) closeSheet(); render(); toast('Swapped to ' + nw.n); return;
  }
  if (a === 'altEx') { altSheet('draft', +d.x); return; }
  if (a === 'altPlan') { altSheet('plan', +d.i); return; }
  if (a === 'altPick') { altPick(d.n); return; }
  if (a === 'altMore') { U.alt.shown += 25; altRefresh(); return; }
  if (a === 'altGear') { U.alt.all = d.k === 'all'; U.alt.shown = 25; altSheet(U.alt.mode, U.alt.i, true); return; }
  if (a === 'fig3Step') { var on3 = U.live3 && U.live3.hold(U.step3[+d.i].k); document.querySelectorAll('.step3').forEach(function (b, i) { b.classList.toggle('on', !!on3 && i === +d.i); }); return; }
  if (a === 'demoMode') { U.demoMode = d.m; var dw = $('#demowrap'), dx = BYNAME[d.n]; if (dw && dx) { dw.innerHTML = demoInner(dx); startDemo(dx); } return; }
  if (a === 'rmPlan') { U.plan.items.splice(+d.i, 1); render(); return; }
  if (a === 'startPlan') { newDraft(U.plan.items); U.plan = null; render(); window.scrollTo(0, 0); return; }
  if (a === 'stretchGo') {
    if (S.draft) { toast('Finish or discard your current workout first.'); return; }
    // about 1.6 minutes a stretch (2 holds of 30 s plus changeover); skip what the last stretch session used so it varies
    var sn = Math.max(4, Math.round((+d.m || 10) / 1.65)), lastS = realWorkouts().slice().reverse().filter(function (w) { return w.ex.length && w.ex.every(function (x) { return BYNAME[x.n] && BYNAME[x.n].c === 'stretching'; }); })[0];
    var sl = stretchesFor(['Hamstrings', 'Glutes', 'Back', 'Shoulders', 'Quads', 'Chest', 'Calves', 'Core', 'Triceps', 'Biceps', 'Forearms'], 'post', gearList(), lastS ? lastS.ex.map(function (x) { return x.n; }) : [], sn);
    if (!sl.length) { toast('No stretches found for your equipment.'); return; }
    newDraft(sl.map(function (e) { return defaultItem(e.n, st.goal); })); render(); window.scrollTo(0, 0); toast(sl.length + ' stretches · tap the timer on each one'); return;
  }
  if (a === 'startEmpty') { newDraft([]); render(); window.scrollTo(0, 0); openPicker('draft'); return; }
  if (a === 'pickPlan') { openPicker('plan'); return; }
  if (a === 'pickDraft') { openPicker('draft'); return; }
  if (a === 'pickRow') { addExerciseTo(d.n); return; }
  if (a === 'addToDraft' || a === 'addToPlan') { U.pickMode = a === 'addToDraft' ? 'draft' : 'plan'; addExerciseTo(d.n); return; }
  if (a === 'openEx') { exerciseSheet(d.n); return; }
  if (a === 'toggleSet') {
    var ex = S.draft.ex[+d.x], s = ex.sets[+d.s];
    if (!s.done) { markSetDone(+d.x, +d.s); return; }
    s.done = false;
    persist({ draft: true }); render(); return;
  }
  if (a === 'addSet' && isDist(BYNAME[S.draft.ex[+d.x].n])) { S.draft.ex[+d.x].sets.push({ w: 0, r: null, d: null, tm: null, done: false }); persist({ draft: true }); render(); return; }
  if (a === 'addSet') { var e2 = S.draft.ex[+d.x], l = e2.sets.filter(isWork).slice(-1)[0] || e2.sets[e2.sets.length - 1]; e2.sets.push({ w: l ? l.w : null, r: l ? l.r : e2.lo, done: false, sug: true }); persist({ draft: true }); render(); return; }
  if (a === 'rmSet') {
    var e3 = S.draft.ex[+d.x], work = e3.sets.filter(function (q) { return !q.wu; });
    if (work.length > 1) { var li = e3.sets.lastIndexOf(work[work.length - 1]); e3.sets.splice(li, 1); }
    else { var wi = -1; e3.sets.forEach(function (q, k) { if (q.wu) wi = k; }); if (wi >= 0) e3.sets.splice(wi, 1); else toast('Keep at least one set, or remove the exercise.'); }
    persist({ draft: true }); render(); return;
  }
  if (a === 'moveEx') { moveSheet(+d.x); return; }
  if (a === 'moveTo') {
    var from = +d.x, to = +d.to, L = S.draft.ex; if (from === to || !L[from]) { closeSheet(); return; }
    if (typeof tmStop === 'function' && typeof TM !== 'undefined' && TM) tmStop();
    var mv = L[from]; if (from > 0 && L[from - 1].ss) L[from - 1].ss = false; mv.ss = false;   // a moved exercise leaves its superset
    L.splice(from, 1); L.splice(to, 0, mv);
    persist({ draft: true }); closeSheet(); render(); toast(mv.n + ' is now #' + (to + 1));
    setTimeout(function () { var c = document.querySelectorAll('.xcard')[to]; if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80);
    return;
  }
  if (a === 'rmEx') { S.draft.ex.splice(+d.x, 1); persist({ draft: true }); render(); return; }
  if (a === 'finish') { finishWorkout(); return; }
  if (a === 'finishTick') { S.draft.ex.forEach(function (e) { e.sets.forEach(function (q) { if (!q.done && !q.wu && !q.sug && +q.r > 0) { q.done = true; } }); }); U.confirm = null; finishWorkout(true); return; }
  if (a === 'finishAnyway') { U.confirm = null; finishWorkout(true); return; }
  if (a === 'discard') { U.confirm = 'discard'; render(); return; }
  if (a === 'noconfirm') { U.confirm = null; render(); return; }
  if (a === 'discard2') { endSession(); S.draft = null; U.confirm = null; persist({ draft: true }); render(); tick(); return; }
  if (a === 'restAdd') { if (U.rest) { U.rest.end += +d.v * 1000; U.rest.total = Math.max(15, U.rest.total + +d.v); tick(); } return; }
  if (a === 'restSkip') { U.rest = null; tick(); return; }
  if (a === 'foldOpt') { try { if (d.k === 'auto') localStorage.removeItem('il-fold'); else localStorage.setItem('il-fold', d.k); } catch (e) { } foldApply(); render(); return; }
  if (a === 'chimeOpt') { st.chime = d.k !== 'off'; st.chimeSilent = d.k === 'loud'; delete st.chimeLoud; persist({ settings: true }); render(); if (st.chime) { unlockAudio(); setTimeout(beep, 120); } return; }
  if (a === 'libGroup') { var j = U.libGroups.indexOf(d.g); if (j >= 0) U.libGroups.splice(j, 1); else U.libGroups.push(d.g); U.libShown = 40; render(); return; }
  if (a === 'libGear') { U.libGear = d.k; U.libShown = 40; render(); return; }
  if (a === 'pickMore') { U.pickShown = (U.pickShown || 30) + 60; refreshPick(); return; }
  if (a === 'libMore') { U.libShown += 60; refreshLibList(); return; }
  if (a === 'pickGroup') { var k = U.pickGroups.indexOf(d.g); if (k >= 0) U.pickGroups.splice(k, 1); else U.pickGroups.push(d.g); openPicker(U.pickMode, true); return; }
  if (a === 'chartRange') {
    st.chartRange = d.k; persist({ settings: true });
    if (sheetOpen() && U.chartRedraw) { var sb = $('#sheet-body'), sy = sb ? sb.scrollTop : 0, f = U.chartRedraw; f(); sb = $('#sheet-body'); if (sb) sb.scrollTop = sy; } else render();
    return;
  }
  if (a === 'openGroup') { groupSheet(d.g); return; }
  if (a === 'openLift') { liftSheet(d.n); return; }
  if (a === 'liftMetric') { liftSheet(d.n, d.k); return; }
  if (a === 'openHist') { U.confirm = null; histSheet(d.id); return; }
  if (a === 'delhist') { U.confirm = 'delhist'; histSheet(d.id); return; }
  if (a === 'histCancel') { U.confirm = null; histSheet(d.id); return; }
  if (a === 'delhist2') {
    var w = S.workouts.filter(function (x) { return x.id === d.id; })[0];
    S.workouts = S.workouts.filter(function (x) { return x.id !== d.id; });
    st.deleted = (st.deleted || []).concat(d.id).slice(-200); U.confirm = null;
    persist({ settings: true, month: w ? w.t : Date.now() }); closeSheet(); render(); toast('Workout deleted'); return;
  }
  if (a === 'unit') { st.unit = d.k; persist({ settings: true }); render(); return; }
  if (a === 'freshOpt') { st.fresh = +d.k; persist({ settings: true }); render(); return; }
  if (a === 'level') { st.level = d.k; persist({ settings: true }); render(); return; }
  if (a === 'recTap') { var rr = recoveryState(realWorkouts(), Date.now())[d.g]; toast(d.g + ': ' + (!realWorkouts().length || rr.level === 0 ? 'fresh' : LEVEL_TXT[rr.level].toLowerCase() + ', ready in ~' + readyText(rr.readyH))); return; }
  if (a === 'trainFresh') {
    var rc = recoveryState(realWorkouts(), Date.now()), fresh = GROUPS.filter(function (g) { return rc[g].level === 0; });
    if (!fresh.length) { toast('Nothing is fully fresh yet. Rest up, or pick muscles yourself.'); return; }
    st.groups = fresh.slice(); persist({ settings: true }); render(); toast('Selected ' + fresh.length + ' fresh muscle group' + (fresh.length > 1 ? 's' : '')); return;
  }
  if (a === 'profile') { st.profile = d.k; U.plan = null; persist({ settings: true }); render(); return; }
  if (a === 'gear' || a === 'gearAll' || a === 'gearNone') U.gearOpen = true;
  if (a === 'gear') { var gl = st.gear[st.profile], q = gl.indexOf(d.k); if (q >= 0) gl.splice(q, 1); else gl.push(d.k); persist({ settings: true }); render(); return; }
  if (a === 'gearAll' || a === 'gearNone') {
    var gl2 = st.gear[st.profile], ids = ITEMS.filter(function (i) { return i.g === d.g; }).map(function (i) { return i.id; });
    st.gear[st.profile] = gl2.filter(function (x) { return ids.indexOf(x) < 0; }).concat(a === 'gearAll' ? ids : []); persist({ settings: true }); render(); return;
  }
  if (a === 'bodyEdit') { bodySheet(); return; }
  if (a === 'bodySex') { U.bsex = d.k; ['M', 'F'].forEach(function (k) { var bt = $('#bs-' + k); if (bt) bt.setAttribute('aria-pressed', String(k === d.k)); }); return; }
  if (a === 'bodySave') { bodySave(); return; }
  if (a === 'bodyDel') {
    var bb = st.body, gone = (bb.log || []).filter(function (x) { return String(x.t) === d.t; })[0];
    if (gone && gone.h) bb.hdel = (bb.hdel || []).concat([dayKey(gone.t)]).slice(-200);   // a Health weigh-in you deleted doesn't come back
    bb.log = (bb.log || []).filter(function (x) { return String(x.t) !== d.t; }); bb.w = curWeightLb(bb) || null;
    persist({ settings: true }); bodySheet(); render(); return;
  }
  if (a === 'exportCopy') { copyText(backupText()); return; }
  if (a === 'exportFile') { saveBackup(); return; }
  if (a === 'exportCsv') { saveCsv(); return; }
  if (a === 'restore') { restoreFrom($('#restore').value); return; }
  if (a === 'codeShare') { codeShare(); return; }
  if (a === 'codeCopy') { copyText(myCode()); return; }
  if (a === 'codeAdd') {
    var ci = $('#codein'), fo = codeDecode(ci && ci.value);
    if (!fo) { toast('That does not look like an Iron Ledger code.'); return; }
    if (fo.i === myCid()) { toast('That is your own code.'); return; }
    var cl = codeFriends().filter(function (x) { return x.i !== fo.i; }); var had = cl.length !== codeFriends().length;
    cl.push(fo); st.cfriends = cl; persist({ settings: true }); render(); toast((had ? 'Updated ' : 'Added ') + fo.u); return;
  }
  if (a === 'srvIn' || a === 'srvUp') {
    var su = ($('#su') || {}).value || '', sp = ($('#sp') || {}).value || '', se = $('#s-err'); if (se) se.textContent = '';
    var sem = (($('#se') || {}).value || '').trim();
    el.disabled = true; srvAuth(a === 'srvUp' ? 'signup' : 'login', su.trim(), sp, sem).then(function (m) { el.disabled = false; if (m) { var e6 = $('#s-err'); if (e6) e6.textContent = m; } else { toast('Welcome, ' + SRV.name); render(); } }); return;
  }
  if (a === 'srvForgot') { srvForgotSheet(); return; }
  if (a === 'srvForgotGo') {
    var who = (($('#fp-who') || {}).value || '').trim(), fm = $('#fp-msg'); if (!who) { if (fm) fm.textContent = 'Type your username or email.'; return; }
    el.disabled = true; srvRaw('POST', '/reset/request', { who: who }, false).then(function (r) { el.disabled = false; if (fm) { fm.style.color = ''; fm.textContent = r.msg || 'Sent.'; } }, function (e) { el.disabled = false; if (fm) { fm.style.color = 'var(--down)'; fm.textContent = e.message || 'Could not reach the server.'; } });
    return;
  }
  if (a === 'srvResetGo') {
    var p1 = ($('#rp-1') || {}).value || '', p2 = ($('#rp-2') || {}).value || '', re = $('#rp-err');
    if (p1.length < 6) { if (re) re.textContent = 'Use at least 6 characters.'; return; }
    if (p1 !== p2) { if (re) re.textContent = 'The two passwords don\'t match.'; return; }
    el.disabled = true; srvRaw('POST', '/reset/confirm', { t: d.t, np: p1 }, false).then(function (r) { closeSheet(); srvResetDone(r); toast('Password changed. Welcome back, ' + r.name); render(); }, function (e) { el.disabled = false; if (re) re.textContent = e.message || 'Could not reach the server.'; });
    return;
  }
  if (a === 'srvEmail') {
    openSheet('Email for password resets', '<div class="note">Used only to send you a link if you forget your password. Friends never see it. Leave it empty to remove it.</div><input class="input" id="em-new" type="email" autocapitalize="none" autocomplete="email" placeholder="you@example.com" value="' + esc(SRV.email || '') + '"><div class="note" id="em-err" style="color:var(--down);min-height:0"></div><button class="btn primary block" data-act="srvEmailGo">Save</button>');
    return;
  }
  if (a === 'srvEmailGo') {
    var ne = (($('#em-new') || {}).value || '').trim();
    el.disabled = true; srvRaw('POST', '/email', { e: ne }).then(function (r) { SRV.email = r.email || ''; closeSheet(); toast(SRV.email ? 'Email saved' : 'Email removed'); render(); }, function (e) { el.disabled = false; var x = $('#em-err'); if (x) x.textContent = e.message || 'Could not save.'; });
    return;
  }
  if (a === 'srvCodes') { U.codes = true; render(); return; }
  if (a === 'srvBack') { U.codes = false; render(); return; }
  if (a === 'srvForget') { srvForget(); render(); return; }
  if (a === 'srvSaveUrl') { var sv = ($('#surl') || {}).value || ''; el.disabled = true; srvConnect(sv).then(function (m) { el.disabled = false; if (m) { var e7 = $('#surl-err'); if (e7) e7.textContent = m; } else { U.codes = false; render(); } }); return; }
  if (a === 'srvOut') { if (acctMode()) { acctSignOut(); return; } srvSignOut(); closeSheet(); render(); toast('Signed out'); return; }
  if (a === 'srvInvite') { copyText(srvInvite()); return; }
  if (a === 'srvPw') { U.confirm = 'pw'; manageSheet(); return; }
  if (a === 'srvDel') { U.confirm = 'delacct'; manageSheet(); return; }
  if (a === 'srvPwGo') { srvRaw('POST', '/password', { p: ($('#pw-old') || {}).value, np: ($('#pw-new') || {}).value }).then(function (r) { if (r && r.token) { SRV.token = r.token; srvSave(); } U.confirm = null; closeSheet(); toast('Password changed'); }, function (e) { var x = $('#pw-err'); if (x) x.textContent = e.message; }); return; }
  if (a === 'srvDelGo') { srvRaw('POST', '/delete-account', { p: ($('#pw-del') || {}).value }).then(function () { if (acctMode()) { dirtySettings = false; dirtyDraft = false; dirtyMonths = {}; acctReset(); toast('Account deleted'); return; } U.confirm = null; S.settings.handle = ''; persist({ settings: true }); srvSignOut(); closeSheet(); render(); toast('Account deleted'); }, function (e) { var x = $('#pw-err'); if (x) x.textContent = e.message; }); return; }
  if (a === 'plates') { var px = S.draft && S.draft.ex[+d.x], pset = px ? (px.sets.filter(function (q) { return !q.done && +q.w > 0; })[0] || px.sets.filter(function (q) { return +q.w > 0; }).slice(-1)[0]) : null; U.pcw = pset ? String(toDisp(pset.w, unit())) : ''; plateSheet(); return; }
  if (a === 'pcBar') { st.bar = +d.v; persist({ settings: true }); plateSheet(); return; }
  if (a === 'weekGoal') { st.weekGoal = st.weekGoal >= 6 ? 2 : st.weekGoal + 1; persist({ settings: true }); render(); return; }
  if (a === 'repeatW') { var rw0 = statWorkouts().filter(function (x) { return x.id === d.id; })[0]; if (!rw0 || S.draft) return; newDraft(rw0.ex.filter(function (e) { return BYNAME[e.n]; }).map(function (e) { var it = defaultItem(e.n, st.goal); it.sets = Math.max(1, Math.min(8, e.sets.filter(isWork).length)); return it; })); closeSheet(); U.tab = 'train'; render(); window.scrollTo(0, 0); toast('Same exercises, weights from last time'); return; }
  if (a === 'warmup') { addWarmups(S.draft.ex[+d.x]); return; }
  if (a === 'restCycle') { var rc = S.draft.ex[+d.x], opts = [45, 60, 75, 90, 120, 150, 180, 240], nxt = opts.filter(function (o) { return o > rc.rest; })[0]; rc.rest = nxt || opts[0]; persist({ draft: true }); render(); toast('Rest ' + fmtDur(rc.rest)); return; }
  if (a === 'editW') { var ew = statWorkouts().filter(function (x) { return x.id === d.id; })[0]; if (!ew) return; U.edit = JSON.parse(JSON.stringify(ew)); editSheet(); return; }
  if (a === 'editRm') { var er = U.edit.ex[+d.x]; er.sets.splice(+d.s, 1); if (!er.sets.length) U.edit.ex.splice(+d.x, 1); editSheet(); return; }
  if (a === 'editAdd') { var ea = U.edit.ex[+d.x], la = ea.sets[ea.sets.length - 1]; ea.sets.push(isDist(BYNAME[ea.n]) ? { w: 0, r: 0 } : { w: la ? la.w : 0, r: la ? la.r : 8 }); editSheet(); return; }
  if (a === 'editSave') { saveEdit(); return; }
  if (a === 'editCancel') { var ec = U.edit && U.edit.id; U.edit = null; histSheet(ec); return; }
  if (a === 'calMove') { U.calM = (U.calM || 0) + (+d.v); render(); return; }
  if (a === 'calDay') { histSheet(d.id); return; }
  if (a === 'shareW') { shareWorkout(d.id); return; }
  if (a === 'loadInfo') { var lx = BYNAME[d.n], lv = loadInfo(lx); openSheet('How to log ' + d.n, '<div class="card section loadbox"><div class="xname">⚖️ ' + esc(lv.s || 'Weight') + '</div><div class="note" style="font-size:15px">' + esc(lv.l) + '</div></div><button class="btn block" data-act="openEx" data-n="' + esc(d.n) + '">See how to do the exercise</button><button class="btn primary block" data-act="close">Got it</button>'); return; }
  if (a === 'injTap') { var ix = st.injuries.filter(function (j) { return j.a === d.k; })[0]; if (!ix) st.injuries.push({ a: d.k, s: 'careful' }); else if (ix.s === 'careful') ix.s = 'avoid'; else st.injuries = st.injuries.filter(function (j) { return j.a !== d.k; }); persist({ settings: true }); U.plan = null; render(); return; }
  if (a === 'wkSendDraft') { shareWorkoutLink(S.draft.ex.map(function (e) { return [e.n, e.sets.filter(isWork).length || 1, e.lo, e.hi, e.rest]; }), 'Workout together'); return; }
  if (a === 'wkSendPlan') { shareWorkoutLink(U.plan.items.map(function (it) { return [it.n, it.sets, it.lo, it.hi, it.rest]; }), planTitle(U.plan.items.map(function (it) { return it.n; }))); return; }
  if (a === 'wkSavePlan') { saveTemplate(U.plan.items.map(function (it) { return [it.n, it.sets, it.lo, it.hi, it.rest]; }), planTitle(U.plan.items.map(function (it) { return it.n; })), ''); return; }
  if (a === 'wkSendHist' || a === 'wkSaveHist') { var hw = statWorkouts().filter(function (x) { return x.id === d.id; })[0]; if (!hw) return; var hx = hw.ex.filter(function (e) { return BYNAME[e.n]; }).map(function (e) { var it = defaultItem(e.n, st.goal); return [e.n, e.sets.filter(isWork).length || 1, it.lo, it.hi, it.rest]; }), ht = planTitle(hw.ex.map(function (e) { return e.n; })); if (a === 'wkSendHist') shareWorkoutLink(hx, ht); else saveTemplate(hx, ht, ''); return; }
  if (a === 'wkStart') { var tw = d.id ? st.saved.filter(function (x) { return x.id === d.id; })[0] : U.inWk; if (!tw) return; if (S.draft) { toast('Finish or discard your current workout first.'); return; } newDraft(tw.x.filter(function (r) { return BYNAME[r[0]]; }).map(function (r) { return { n: r[0], sets: r[1], lo: r[2], hi: r[3], rest: r[4] }; })); U.inWk = null; closeSheet(); U.tab = 'train'; render(); window.scrollTo(0, 0); toast('Started. Weights are suggested from your own history.'); return; }
  if (a === 'wkKeep') { if (U.inWk) saveTemplate(U.inWk.x, U.inWk.t, U.inWk.f); U.inWk = null; closeSheet(); render(); return; }
  if (a === 'wkDel') { st.saved = st.saved.filter(function (x) { return x.id !== d.id; }); persist({ settings: true }); render(); return; }
  if (a === 'wkSendSaved') { var sv = st.saved.filter(function (x) { return x.id === d.id; })[0]; if (sv) shareWorkoutLink(sv.x, sv.t); return; }
  if (a === 'wkPaste') { var pv = ($('#wkcode') || {}).value || ''; if (!openPasted(pv)) toast('That is not a workout link or code.'); return; }
  if (a === 'boardMode') { st.boardMode = d.k === 'nightly' ? 'nightly' : 'live'; persist({ settings: true }); render(); return; }
  if (a === 'socCat') { SOC.cat = d.g; render(); return; }
  if (a === 'socChTab') { SOC.chTab = d.k; render(); return; }
  if (a === 'socCreate') {
    var hv = ($('#handle') || {}).value || '', he = $('#h-err'); if (he) he.textContent = '';
    el.disabled = true; socClaim(hv.trim()).then(function (m) { el.disabled = false; if (m) { var e5 = $('#h-err'); if (e5) e5.textContent = m; else toast(m); } else { toast('Welcome, ' + S.settings.handle); render(); } }); return;
  }
  if (a === 'socAdd') { if (st.friends.indexOf(d.id) < 0) st.friends.push(d.id); persist({ settings: true }); SOC.q = ''; render(); toast('Added ' + socName(d.id)); return; }
  if (a === 'socBlock') {
    if (U.confirm !== 'block:' + d.id) { U.confirm = 'block:' + d.id; toast('Tap Block again to block ' + (d.n || 'them')); return; }
    U.confirm = null; st.blocked = (st.blocked || []).concat([d.id]); st.friends = (st.friends || []).filter(function (x) { return x !== d.id; }); st.cfriends = codeFriends().filter(function (x) { return x.i !== d.id; });
    persist({ settings: true }); closeSheet(); toast((d.n || 'They') + ' is blocked'); render(); return;
  }
  if (a === 'socReport') {
    U.rep = { id: d.id, n: d.n || 'this person', why: '' };
    openSheet('Report ' + (d.n || ''), '<div class="note">Tell us what is wrong. We review every report within 24 hours and remove accounts that break the rules.</div>' +
      '<div class="chips">' + ['Offensive name', 'Harassment', 'Spam or fake account', 'Something else'].map(function (r) { return '<button class="chip" data-act="socRepWhy" data-k="' + r + '">' + r + '</button>'; }).join('') + '</div>' +
      '<textarea class="input" id="repwhy" rows="3" style="padding:10px" placeholder="Details (optional)"></textarea>' +
      '<button class="btn primary block" data-act="socRepSend">Send report</button><button class="btn block ghost danger" data-act="socBlock" data-id="' + esc(d.id) + '" data-n="' + esc(d.n || '') + '">Also block them</button>');
    return;
  }
  if (a === 'socRepWhy') { if (U.rep) U.rep.why = d.k; document.querySelectorAll('[data-act="socRepWhy"]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === d.k); }); return; }
  if (a === 'socRepSend') {
    var R = U.rep; if (!R) return;
    var txt = (R.why ? R.why + '. ' : '') + (($('#repwhy') || {}).value || '');
    var gh = function () { window.open('https://github.com/jakesilverthorn-a11y/iron-ledger/issues/new?title=' + encodeURIComponent('Report: ' + R.n) + '&body=' + encodeURIComponent(txt), '_blank'); };
    if (typeof srvOn === 'function' && srvOn()) srvRaw('POST', '/report', { who: R.id, why: txt.slice(0, 500) }).then(function () { closeSheet(); toast('Report sent. We will review it within 24 hours.'); }, function () { gh(); });
    else { gh(); closeSheet(); }
    return;
  }
  if (a === 'socUnfriend') { st.friends = st.friends.filter(function (x) { return x !== d.id; }); st.cfriends = codeFriends().filter(function (x) { return x.i !== d.id; }); persist({ settings: true }); closeSheet(); render(); return; }
  if (a === 'socCompare') { cmpSheet(d.id); return; }
  if (a === 'socManage') { U.confirm = null; manageSheet(); return; }
  if (a === 'socLeave') { U.confirm = 'leave'; manageSheet(); return; }
  if (a === 'socLeave2') { U.confirm = null; socLeave().then(function () { closeSheet(); render(); toast('Profile deleted'); }); return; }
  if (a === 'socNewChal') { U.nc = null; socNewSheet(d.id || null); return; }
  if (a === 'ncType') { U.nc.ty = d.k; U.nc.g = ''; var nn = $('#nc-name'); if (nn) U.nc.name = nn.value; socNewSheet(); return; }
  if (a === 'ncGroup') { U.nc.g = d.g; var n2 = $('#nc-name'); if (n2) U.nc.name = n2.value; socNewSheet(); return; }
  if (a === 'ncDays') { U.nc.days = +d.k; var n3 = $('#nc-name'); if (n3) U.nc.name = n3.value; socNewSheet(); return; }
  if (a === 'ncWho') { var iv = U.nc.inv, ix = iv.indexOf(d.id); if (ix >= 0) iv.splice(ix, 1); else iv.push(d.id); var n4 = $('#nc-name'); if (n4) U.nc.name = n4.value; socNewSheet(); return; }
  if (a === 'ncGo') {
    var q = U.nc, nm = $('#nc-name'); if (nm) q.name = nm.value.trim();
    var t0 = new Date(), start = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate()).getTime();
    var ch = { id: 'c' + Date.now().toString(36), n: q.name, ty: q.ty, g: q.ty === 'lift' ? '' : q.g, ex: q.ty === 'lift' ? q.ex : '', st: start, en: start + q.days * DAY - 1, inv: q.inv.slice(), t: Date.now() };
    el.disabled = true;
    socSaveChallenge(ch).then(function () { U.nc = null; closeSheet(); SOC.chTab = 'active'; U.tab = 'friends'; render(); toast('Challenge started'); }, function () { el.disabled = false; toast('Could not start the challenge. Check your connection.'); });
    return;
  }
  if (a === 'socJoin') { var jc = chalList().filter(function (x) { return x.id === d.id; })[0]; if (jc) socJoin(jc).then(function () { render(); if (sheetOpen() && U.socSheet) U.socSheet(); toast('You are in'); }, function () { toast('Could not join. Check your connection.'); }); return; }
  if (a === 'socChal') { chalSheet(d.id, d.by); return; }
  if (a === 'wipe') { U.confirm = 'wipe'; render(); return; }
  if (a === 'wipe2') {
    var months = {}; S.workouts.forEach(function (w) { months[monthKey(w.t)] = 1; });
    var ids = S.workouts.map(function (w) { return w.id; });
    endSession();
    S.workouts = []; S.draft = null; S.settings = normSettings(defaults()); S.settings.deleted = ids.slice(-200); cxSync(); U.confirm = null; U.plan = null; if (acctMode() && srvOn()) S.settings.handle = SRV.name;
    // photos, the AI key and the friends sign-in live outside the workout data: clear them too
    try { if (typeof photosWipe === 'function') photosWipe(); localStorage.removeItem('ironledger.ak'); } catch (e) { }
    if (acctMode()) acctWiping = true;   // clears these months in your account too
    else try { if (typeof srvSignOut === 'function' && srvOn()) srvSignOut(); } catch (e) { }
    Object.keys(months).forEach(function (m) { dirtyMonths[m] = 1; }); persist({ settings: true, draft: true }); render(); tick(); toast('All data deleted'); return;
  }
});
document.addEventListener('input', function (ev) {
  var t = ev.target;
  if (eatInput(t)) return;
  if (t.id === 'time') { S.settings.minutes = +t.value; var b = $('#timebig'); if (b) b.textContent = t.value; persist({ settings: true }); return; }
  if (t.id === 'libq') { U.libQ = t.value; U.libShown = 40; refreshLibList(); return; }
  if (t.id === 'pickq') { U.pickQ = t.value; U.pickShown = 30; refreshPick(); return; }
  if (t.id === 'altq' && U.alt) { U.alt.q = t.value; U.alt.shown = 25; altRefresh(); return; }
  if (t.dataset && t.dataset.ek && U.edit) { var es = U.edit.ex[+t.dataset.x].sets[+t.dataset.s]; if (t.dataset.ek === 'd' || t.dataset.ek === 'tm') { if (t.dataset.ek === 'd') es.d = dFromDisp(t.value) || 0; else es.tm = parseClock(t.value) || 0; es.w = 0; es.r = (es.d > 0 || es.tm > 0) ? 1 : 0; return; } if (t.dataset.ek === 'w') es.w = fromDisp(t.value, unit()) || 0; else es.r = Math.max(0, parseInt(t.value, 10) || 0); return; }
  if (t.id === 'exnote') { var nn = t.dataset.n, nv = t.value.slice(0, 200).trim(); if (nv) S.settings.notes[nn] = nv; else delete S.settings.notes[nn]; persist({ settings: true }); return; }
  if (t.id === 'pcw') { U.pcw = t.value; var pb = $('#pcbody'); if (pb) pb.innerHTML = plateBody(); return; }
  if (t.id === 'cname') { S.settings.handle = t.value.slice(0, 16); persist({ settings: true }); var mc = $('#mycode'); if (mc) mc.value = S.settings.handle ? myCode() : 'Enter your name to get a code.'; document.querySelectorAll('[data-act="codeShare"],[data-act="codeCopy"]').forEach(function (b2) { b2.disabled = !S.settings.handle; }); return; }
  if (t.id === 'fq') { SOC.q = t.value; var pl = $('#people-list'); if (pl) pl.innerHTML = peopleList(peopleAll()); return; }
  if (t.dataset && t.dataset.k && S.draft) {
    var s = S.draft.ex[+t.dataset.x].sets[+t.dataset.s]; s.sug = false; t.classList.remove('sug');
    if (t.dataset.k === 'd' || t.dataset.k === 'tm') {
      if (t.dataset.k === 'd') s.d = dFromDisp(t.value); else s.tm = parseClock(t.value);
      s.w = 0; s.r = (+s.d > 0 || +s.tm > 0) ? 1 : null;
      var ds = $('#dsum' + t.dataset.x); if (ds) ds.textContent = distSummary(S.draft.ex[+t.dataset.x].sets) || DIST_HINT;
      persist({ draft: true }); return;
    }
    if (t.dataset.k === 'w') s.w = fromDisp(t.value, unit()); else s.r = t.value === '' ? null : Math.max(0, parseInt(t.value, 10) || 0);
    persist({ draft: true });
  }
});
document.addEventListener('change', function (ev) {
  var t = ev.target;
  if (eatChange(t)) return;
  if (bodyChange(t)) return;
  if (t.id === 'libcat') { U.libCat = t.value; U.libShown = 40; refreshLibList(); }
  if (t.id === 'libitem') { U.libItem = t.value; U.libShown = 40; refreshLibList(); }
  if (t.id === 'nc-ex' && U.nc) { U.nc.ex = t.value; return; }
  if (t.id === 'restorefile' && t.files && t.files[0]) { var fr = new FileReader(); fr.onload = function () { restoreFrom(String(fr.result || '')); t.value = ''; }; fr.readAsText(t.files[0]); }
});
document.addEventListener('focusin', function (ev) {
  var t = ev.target;
  if (t && t.matches && t.matches('input[inputmode]')) {
    try { t.select(); } catch (e) { }
    setTimeout(function () { try { t.setSelectionRange(0, (t.value || '').length); } catch (e) { } }, 0);
  }
});
document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && sheetOpen()) closeSheet(); });
document.addEventListener('toggle', function (ev) { if (ev.target && ev.target.classList && ev.target.classList.contains('gdet')) U.gearOpen = ev.target.open; }, true);
/* iPhone keyboard: hide the tab bar while typing, and when the keyboard closes put the bottom bars back at the bottom
   (Safari / Home Screen apps can leave position:fixed bars floating where the top of the keyboard was) */
function isTyping(el) { return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|range)$/.test(el.type))); }
var fixT = 0;
function fixViewport() {
  clearTimeout(fixT);
  fixT = setTimeout(function () {
    if (isTyping(document.activeElement)) return;
    document.body.classList.remove('typing');
    var x = window.scrollX, y = window.scrollY;
    window.scrollTo(x, y + 1); window.scrollTo(x, y);   // makes iOS recompute where "bottom of the screen" is
    document.body.classList.add('vvfix'); void document.body.offsetHeight; document.body.classList.remove('vvfix');
  }, 120);
}
document.addEventListener('focusin', function (ev) { if (isTyping(ev.target) && !ev.target.closest('#sheet-root')) document.body.classList.add('typing'); });
document.addEventListener('focusout', function () { fixViewport(); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { if (!isTyping(document.activeElement)) fixViewport(); });
window.addEventListener('orientationchange', fixViewport);
/* Safety net for the tab bar. iPhone doesn't always report that a text box closed (the box was replaced while focused, the app
   was switched away, the phone was folded), which left the bar hidden. So check what is really going on: if nobody is typing,
   or the keyboard isn't up, show the bar; if it was pushed off the screen, put it back. */
var TABW = 0;
function tabWatch() {
  if (document.hidden) return;
  var t = document.getElementById('tabs'), b = document.body; if (!t || b.classList.contains('gated')) return;
  if (b.classList.contains('typing')) {
    var ae = document.activeElement, vv = window.visualViewport, kb = !vv || Math.max(innerHeight, document.documentElement.clientHeight) - vv.height > 110;
    if (isTyping(ae) && ae.isConnected && kb) { TABW = 0; return; }
    if (++TABW < 2) return;   // twice in a row, so a keyboard that is still sliding up isn't mistaken for a closed one
    TABW = 0; b.classList.remove('typing');
  }
  if (getComputedStyle(t).display === 'none' || t.offsetWidth < innerWidth * 0.6) return;
  var r = t.getBoundingClientRect(), vh = window.visualViewport ? window.visualViewport.offsetTop + window.visualViewport.height : innerHeight;
  if (r.top > vh - 20 || r.bottom < 60) { tabFixSet(0); fixViewport(); }
}
setInterval(tabWatch, 700);
document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(tabWatch, 300); });
window.addEventListener('pageshow', function () { setTimeout(tabWatch, 300); });
/* In the iPhone app and the Home Screen app there is no browser toolbar, so the page scrolls inside <body> instead of
   the window. The window then never scrolls, and the fixed tab bar cannot drift up the screen (iOS kept losing track of
   "the bottom" while the window scrolled). Window scrolling calls are pointed at <body> so the rest of the app is unchanged. */
(function () {
  var standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  var shell = !window.claude && (NATIVE.on || standalone);
  if (!shell) return;
  document.documentElement.classList.add('shell');
  var B = function () { return document.scrollingElement === document.body ? document.body : (document.body || document.documentElement); };
  try {
    window.scrollTo = function (x, y) { var b = document.body; if (!b) return; if (typeof x === 'object' && x) b.scrollTo(x); else b.scrollTo(x || 0, y || 0); };
    window.scrollBy = function (x, y) { var b = document.body; if (!b) return; if (typeof x === 'object' && x) b.scrollBy(x); else b.scrollBy(x || 0, y || 0); };
    Object.defineProperty(window, 'scrollY', { configurable: true, get: function () { return document.body ? document.body.scrollTop : 0; } });
    Object.defineProperty(window, 'pageYOffset', { configurable: true, get: function () { return document.body ? document.body.scrollTop : 0; } });
  } catch (e) { }
  var hook = function () { document.body.addEventListener('scroll', function () { window.dispatchEvent(new Event('scroll')); }, { passive: true }); };
  if (document.body) hook(); else document.addEventListener('DOMContentLoaded', hook);
})();
/* the bottom tab bar can get stuck partway up the screen on iPhone Duo (and now and then on other iPhones) after scrolling,
   folding or unfolding: iOS keeps an old idea of where "the bottom" is. Measure where the bar really sits and move it
   back to the bottom of what you can see. On a foldable this always runs; elsewhere only when the bar is clearly off. */
var TABFIX = { v: 0, raf: 0, t: 0 };
function tabFixSet(v) { TABFIX.v = v; document.documentElement.style.setProperty('--tabfix', v ? Math.round(v) + 'px' : '0px'); }
function tabCheck() {
  TABFIX.raf = 0;
  var t = document.getElementById('tabs'); if (!t) return;
  if (document.body.classList.contains('typing') || getComputedStyle(t).display === 'none') return;
  if (t.offsetWidth < innerWidth * 0.6) { if (TABFIX.v) tabFixSet(0); return; }   // side rail on wide screens: nothing to fix
  var vv = window.visualViewport; if (vv && Math.abs(vv.scale - 1) > 0.02) return;   // pinch-zoomed
  var bottom = vv ? vv.offsetTop + vv.height : innerHeight, r = t.getBoundingClientRect(), off = bottom - r.bottom;
  var duo = document.documentElement.classList.contains('duo');
  if (Math.abs(off) > (duo ? 1.5 : 40)) tabFixSet(TABFIX.v + off);
}
function tabSoon() { if (!TABFIX.raf) TABFIX.raf = requestAnimationFrame(tabCheck); clearTimeout(TABFIX.t); TABFIX.t = setTimeout(tabCheck, 350); }
window.addEventListener('scroll', tabSoon, { passive: true });
window.addEventListener('resize', tabSoon);
if (window.visualViewport) { window.visualViewport.addEventListener('resize', tabSoon); window.visualViewport.addEventListener('scroll', tabSoon); }
document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); keepAwake(); } });

/* ===== picker (add exercise) ===== */
function openPicker(mode, keep) {
  U.pickMode = mode; U.pickShown = 30; if (!keep) { U.pickQ = ''; U.pickGroups = []; }
  openSheet('Add exercise', '<input class="input" id="pickq" type="search" placeholder="Search exercises" value="' + esc(U.pickQ) + '" aria-label="Search exercises">' + groupChips(U.pickGroups, 'pickGroup') + '<div id="picklist">' + pickList() + '</div>', { focus: keep ? null : '#pickq' });
  U.pickMode = mode;
}
function pickList() { return pickRows() + '<button class="btn block" style="margin-top:12px" data-act="xcNew" data-q="' + esc(U.pickQ.trim()) + '">' + (U.pickQ.trim() ? 'Create “' + esc(U.pickQ.trim()) + '”' : 'Create your own exercise') + '</button>'; }
function pickRows() { return libList(filterEx(U.pickQ, U.pickGroups, U.pickQ ? 'all' : 'mine', 'all', 'all').slice(0, 400), U.pickShown || 30, 'pickRow').replace(/data-act="libMore"/, 'data-act="pickMore"'); }
function refreshPick() { var l = $('#picklist'); if (l) l.innerHTML = pickList(); }
function addExerciseTo(name) {
  var mode = U.pickMode || (S.draft ? 'draft' : 'plan'), it = defaultItem(name, S.settings.goal);
  if (mode === 'draft' && S.draft) { S.draft.ex.push(easyMk(makeWorkoutEx(realWorkouts(), it, unit()))); persist({ draft: true }); }
  else if (U.plan) { U.plan.items.push(it); }
  else { toast('Build a workout first.'); return; }
  closeSheet(); render(); toast('Added ' + name);
  if (mode === 'draft') { var cs = document.querySelectorAll('.xcard'); if (cs.length) cs[cs.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}

/* ===== choose a different exercise, most similar first ===== */
function altCurrent() { var A = U.alt; if (!A) return null; return A.mode === 'draft' ? (S.draft && S.draft.ex[A.i]) : (U.plan && U.plan.items[A.i]); }
function altSheet(mode, i, keep) {
  var prevQ = keep && U.alt ? U.alt.q : '', prevAll = keep && U.alt ? U.alt.all : false;
  U.alt = { mode: mode, i: i, q: prevQ, all: prevAll, shown: 25 };
  var cur = altCurrent(); if (!cur) return;
  if (mode === 'draft' && cur.sets.some(function (q) { return q.done; })) { toast('You already logged sets on this one. Remove it to swap.'); U.alt = null; return; }
  var others = (mode === 'draft' ? S.draft.ex : U.plan.items).map(function (x) { return x.n; });
  U.alt.list = similarExercises(cur.n, { gear: U.alt.all ? ITEMS.map(function (x) { return x.id; }) : gearList(), exclude: others });
  openSheet('Swap ' + cur.n, '<div class="note">Most similar first: same muscles, same kind of lift and equipment at the top.</div>' +
    '<input class="input" id="altq" type="search" placeholder="Search alternatives" value="' + esc(U.alt.q) + '" aria-label="Search alternatives" autocomplete="off">' +
    '<div class="seg" role="group" aria-label="Gear"><button aria-pressed="' + !U.alt.all + '" data-act="altGear" data-k="mine">My ' + profName().toLowerCase() + ' gear</button><button aria-pressed="' + U.alt.all + '" data-act="altGear" data-k="all">All gear</button></div>' +
    '<div id="altlist">' + altListHTML() + '</div>');
}
function altListHTML() {
  var A = U.alt, toks = A.q.toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  var list = A.list.filter(function (x) { if (!toks.length) return true; var e = x.e, hay = (e.n + ' ' + (e.al || []).join(' ') + ' ' + e.pm.join(' ') + ' ' + gearNames(e).join(' ')).toLowerCase().replace(/-/g, ' '); return toks.every(function (t) { return hay.indexOf(t) >= 0; }); });
  if (!list.length) return '<div class="empty"><h3>No matches</h3>' + (A.all ? 'Try a different search.' : 'Try All gear.') + '</div>';
  var top = A.list.length ? A.list[0].s : 1;
  var h = list.slice(0, A.shown).map(function (x) {
    var e = x.e, f = x.s / Math.max(top, 1), tag = f >= 0.85 ? 'Closest match' : f >= 0.65 ? 'Very similar' : f >= 0.45 ? 'Similar' : 'Same muscles';
    var last = lastSession(realWorkouts(), e.n);
    return '<button class="xrow" data-act="altPick" data-n="' + esc(e.n) + '"><div class="thumb">' + demoHTML(e, false) + '</div><div class="grow"><div class="xname">' + esc(e.n) + '</div>' + muscleLine(e) + '<div class="xmeta">' + esc(exMeta(e)) + '</div><div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap"><span class="tag' + (f >= 0.65 ? ' p' : '') + '">' + tag + '</span>' + (last ? '<span class="tag">Done ' + esc(fmtDate(last.w.t)) + '</span>' : '') + '</div>' + injBadge(e) + '</div></button>';
  }).join('');
  if (list.length > A.shown) h += '<button class="btn block" style="margin-top:12px" data-act="altMore">Show more (' + (list.length - A.shown) + ' left)</button>';
  return h;
}
function altRefresh() { var l = $('#altlist'); if (l) l.innerHTML = altListHTML(); }
function altPick(name) {
  var A = U.alt, cur = altCurrent(); if (!A || !cur) return;
  var nx = BYNAME[name], old = BYNAME[cur.n], it = defaultItem(name, S.settings.goal);
  if (A.mode === 'draft') {
    var n = cur.sets.filter(isWork).length || it.sets;
    var keepRange = isBW(nx) === isBW(old);
    S.draft.ex[A.i] = easyMk(makeWorkoutEx(realWorkouts(), { n: name, sets: n, lo: keepRange ? cur.lo : it.lo, hi: keepRange ? cur.hi : it.hi, rest: cur.rest }, unit()));
    persist({ draft: true });
  } else {
    var p = U.plan.items[A.i];
    U.plan.items[A.i] = { n: name, sets: p.sets, lo: isBW(nx) === isBW(old) ? p.lo : it.lo, hi: isBW(nx) === isBW(old) ? p.hi : it.hi, rest: p.rest, comp: p.comp && isComp(nx), g: p.g };
  }
  U.alt = null; closeSheet(); render(); toast('Swapped to ' + name);
}

/* ===== backup ===== */
function backupText() { return JSON.stringify({ app: 'iron-ledger', v: 1, exported: new Date().toISOString(), settings: S.settings, workouts: S.workouts }, null, 1); }
function copyText(txt, msg) {
  var done = function () { toast(msg || 'Copied.'); };
  var fallback = function () { var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove(); if (ok) done(); else toast('Could not copy here. Press and hold to copy instead.'); };
  try { navigator.clipboard.writeText(txt).then(done, fallback); } catch (e) { fallback(); }
}
async function saveFile(name, data, okMsg) {
  var mime = /\.csv$/.test(name) ? 'text/csv' : 'application/json';
  try {
    var dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (dl) { await dl.save({ filename: name, data: data }); toast(okMsg); return true; }
  } catch (e) { if (e && e.code === 'declined') return false; }
  try {
    var file = new File([data], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); toast(okMsg); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  try {
    var url = URL.createObjectURL(new Blob([data], { type: mime })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast(okMsg); return true;
  } catch (e) { toast('Could not save the file. Use Copy as text below.'); return false; }
}
async function saveBackup() {
  var ok = await saveFile('iron-ledger-backup-' + localDate(Date.now()) + '.json', backupText(), 'Backup ready. Choose where to keep it.');
  if (ok) { S.settings.lastBackup = Date.now(); persist({ settings: true }); if (U.tab === 'settings') render(); }
}
function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
async function saveCsv() {
  var rows = [['Date', 'Workout minutes', 'Exercise', 'Muscle', 'Set', 'Weight (' + uLabel() + ')', 'Reps', 'Est. 1RM (' + uLabel() + ')', 'Distance (' + dU() + ')', 'Time', 'Pace (per ' + dU() + ')', 'Type', 'Effort']];
  S.workouts.forEach(function (w) {
    var ds = localDate(w.t);
    w.ex.forEach(function (e) { var ex = BYNAME[e.n]; e.sets.forEach(function (s, i) {
      if (isDist(ex)) { rows.push([ds, Math.round((w.dur || 0) / 60), e.n, ex.p.join('/'), i + 1, '', '', '', +s.d > 0 ? dToDisp(+s.d) : '', +s.tm > 0 ? fmtDur(+s.tm) : '', paceSec(+s.d, +s.tm) ? fmtDur(paceSec(+s.d, +s.tm)) : '', '', '']); return; }
      var wt = +s.w || 0, rp = +s.r || 0; rows.push([ds, Math.round((w.dur || 0) / 60), e.n, ex ? ex.p.join('/') : '', i + 1, wt ? toDisp(wt, unit()) : '', rp, wt && rp ? toDisp(wt * (1 + rp / 30), unit()) : '', '', '', '', kTxt(s), efTxt(s)]);
    }); });
  });
  if (rows.length < 2) { toast('Log a workout first.'); return; }
  await saveFile('iron-ledger-workouts.csv', rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n'), 'Spreadsheet ready.');
}
/* settings nobody has touched yet (e.g. right after "Delete all data") */
function isFreshSettings() { var st = S.settings; return !st.body || !st.body.log || !st.body.log.length ? !(st.saved || []).length && !Object.keys(st.notes || {}).length : false; }
function localDate(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function restoreFrom(txt) {
  var j; try { j = JSON.parse(txt); } catch (e) { toast('That is not a valid backup.'); return; }
  if (!j || !Array.isArray(j.workouts)) { toast('That backup has no workouts.'); return; }
  var mineCx = S.settings.custom || [], addCx = function (L) { var h = {}; L.forEach(function (c) { h[c.n] = 1; }); return L.concat((j.settings && Array.isArray(j.settings.custom) ? j.settings.custom : []).filter(function (c) { return c && typeof c.n === 'string' && Array.isArray(c.p) && !h[c.n]; })); };
  var have = {}; S.workouts.forEach(function (w) { have[w.id] = 1; }); var added = 0, ids = [];
  j.workouts.forEach(function (w) {
    if (!w || !w.id || !Array.isArray(w.ex) || !w.t || have[w.id]) return;
    var ok = w.ex.every(function (e) { return e && typeof e.n === 'string' && e.n && Array.isArray(e.sets); }); if (!ok) return;
    S.workouts.push({ id: String(w.id), t: +w.t, dur: +w.dur || 3600, ex: w.ex.map(function (e) { return { n: e.n, sets: e.sets.map(function (s) { var o = { w: +s.w || 0, r: +s.r || 0 }; ['d', 'tm', 'tp'].forEach(function (k) { if (+s[k] > 0) o[k] = +s[k]; }); if (+s.ef >= 1 && +s.ef <= 3) o.ef = +s.ef; if (s.k === 'd' || s.k === 'r') o.k = s.k; return o; }) }; }), ed: Date.now() });
    if (w.easy) S.workouts[S.workouts.length - 1].easy = 1;
    if (w.pg && w.pg.id) S.workouts[S.workouts.length - 1].pg = { id: String(w.pg.id), w: +w.pg.w || 0, d: +w.pg.d || 0 };
    dirtyMonths[monthKey(+w.t)] = 1; added++; ids.push(String(w.id));
  });
  S.workouts.sort(function (a, b) { return a.t - b.t; });
  var setsBack = false;
  if (j.settings && typeof j.settings === 'object' && (!S.at.settings || isFreshSettings() || confirm('Also restore the settings from this backup (body stats, gear, saved workouts, notes)? This replaces your current settings.'))) {
    var keepDel = S.settings.deleted || []; S.settings = normSettings(Object.assign(defaults(), j.settings)); S.settings.deleted = keepDel; setsBack = true;
  }
  S.settings.custom = addCx(mineCx); cxSync();   // your own exercises come back either way
  // un-delete what came back, here and on other devices
  S.settings.deleted = (S.settings.deleted || []).filter(function (x) { return ids.indexOf(x) < 0; });
  S.settings.undel = (S.settings.undel || []).concat(ids).slice(-500);
  persist({ settings: true }); render(); toast((added ? 'Restored ' + added + ' workout' + (added > 1 ? 's' : '') : 'No new workouts') + (setsBack ? ' and your settings' : '') + '.');
}

/* ===== boot ===== */
if (!window.claude) srvLoad();   // which account is signed in on this phone
loadLocal();
if (acctMode() && srvOn() && !readLS(lsKey()) && acctAdoptLegacy()) saveLocal();   // first open after accounts arrived: your data on this phone is yours
document.addEventListener('visibilitychange', function () {
  if (!(dbCol && dbCol.srv)) return;
  if (document.hidden) pushDb(); else if (Date.now() - ACCT.last > 60000) acctSync();   // send what's pending; pick up other phones' changes
});
window.addEventListener('pagehide', function () { if (dbCol && dbCol.srv) pushDb(); });
document.body.classList.toggle('lift', !!window.claude);  // room for the artifact badge
/* foldable iPhones (iPhone Duo): a squarer, wider screen when open. Other phones, iPads and computers keep their layout.
   Detected from the screen's shape (a near-square touch screen under 520 points wide); Settings can force it on or off on this device. */
function foldPref() { try { return localStorage.getItem('il-fold') || 'auto'; } catch (e) { return 'auto'; } }
function foldDetected() {
  var a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height);
  var touch = window.matchMedia && matchMedia('(any-pointer: coarse)').matches;
  return !!(touch && a > 0 && a < 520 && b / a < 1.6);
}
function foldApply() {
  var p = foldPref(), on = p === 'on' || (p === 'auto' && foldDetected());
  document.documentElement.classList.toggle('duo', on);
  document.documentElement.classList.toggle('duo-open', on && innerWidth >= 600);
}
function foldOfferable() { return foldDetected() || foldPref() !== 'auto' || (window.matchMedia && matchMedia('(any-pointer: coarse)').matches && innerWidth >= 600); }
foldApply();
window.addEventListener('resize', foldApply);
window.addEventListener('orientationchange', function () { setTimeout(foldApply, 120); });
document.querySelectorAll('#tabs button').forEach(function (b) { b.insertAdjacentHTML('afterbegin', ico({ train: 'train', lib: 'lib', prog: 'prog', body: 'body', eat: 'eat', friends: 'users', settings: 'set' }[b.dataset.t])); });
render();
setInterval(tick, 1000);
keepAwake();
initDb();
if (typeof photosInit === 'function') photosInit();
if (typeof webPushRefresh === 'function') setTimeout(webPushRefresh, 1500);
setTimeout(function () { aiDetect().then(function () { if (U.tab === 'body') render(); }); }, 50);
try { if (!window.claude && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js'); } catch (e) { }

/* ===== this week, live bests, plate math ===== */
function weekStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }
function daysTrained(W, a, b) { var c = {}; W.forEach(function (w) { if (w.t >= a && w.t < b) c[new Date(w.t).toDateString()] = 1; }); return Object.keys(c).length; }
/* This week: days trained, your goal and streak, and the week's plan (focus under each day) in one card */
function weekCard() {
  var W = realWorkouts(), P = typeof wkPlan === 'function' ? wkPlan() : null;
  if (P && P.ws !== weekStart(Date.now())) P = null;   // a plan for next week shows in its own card
  if (!W.length && !P) return typeof weekPlanCard === 'function' ? weekPlanCard() : '';
  var goal = S.settings.weekGoal || 3, ws = weekStart(Date.now()), we = weekStart(ws + 10 * DAY), days = [0, 0, 0, 0, 0, 0, 0], sets = 0;
  W.forEach(function (w) { if (w.t >= ws && w.t < we) { days[(new Date(w.t).getDay() + 6) % 7]++; sets += workoutSets(w); } });
  var n = days.filter(Boolean).length, today = (new Date().getDay() + 6) % 7, L = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  var dots = days.map(function (c, i) {
    var pd = P && P.days[i], tag = pd ? '<em>' + esc(pd.f === 'Full body' ? 'Full' : pd.f === 'Core & mobility' ? 'Core' : pd.f) + '</em>' : '<em class="faint">' + (P ? 'Rest' : '') + '</em>';
    return '<' + (pd ? 'button data-act="wkDay" data-i="' + i + '"' : 'div') + ' class="wd' + (c ? ' on' : '') + (i === today ? ' today' : '') + (pd ? ' planned' : '') + '"><span>' + L[i] + '</span><i></i>' + (P ? tag : '') + '</' + (pd ? 'button' : 'div') + '>';
  }).join('');
  var pt = P && P.days[today] && !days[today] && !S.draft ? '<button class="btn primary block" data-act="wpStart" data-i="' + today + '">Start today\'s ' + esc(P.days[today].f) + ' workout · ~' + P.days[today].est + ' min</button>' : '';
  var planBtn = '<button class="linkbtn accent" data-act="wkSetup">' + (P ? 'Edit plan' : 'Plan my week') + '</button>';
  var streak = 0, cur = weekStart(ws - 3 * DAY);
  for (var g = 0; g < 104 && daysTrained(W, cur, weekStart(cur + 10 * DAY)) >= goal; g++) { streak++; cur = weekStart(cur - 3 * DAY); }
  if (n >= goal) streak++;
  var msg = n >= goal ? 'Goal hit' : (goal - n) + ' more to hit your goal';
  return '<div class="card section week"><div class="row"><div class="grow"><div class="xname">This week</div><div class="xmeta">' + msg + ' · ' + sets + ' sets' + (streak > 1 ? ' · ' + streak + '-week streak' : '') + '</div></div><button class="btn small ghost" data-act="weekGoal" aria-label="Weekly goal, tap to change">' + n + ' of ' + goal + ' days</button></div><div class="wdots">' + dots + '</div>' + pt +
    '<div class="note">' + (P ? 'Tap a day to see or change its workout. Each muscle gets 2–3 days of rest. ' : 'Plan the week to get a workout for each training day, spaced so every muscle rests. ') + planBtn + '</div></div>';
}
/* after every set: that set's estimated 1-rep max, against your best on the lift (or "new best" when you beat it) */
function moveSheet(xi) {
  var L = S.draft.ex, cur = L[xi];
  openSheet('Move ' + cur.n, '<div class="note">Tap where it should go.</div><div class="card" style="padding:4px 0">' + L.map(function (e, i) {
    var me = i === xi;
    return '<button class="lrow" style="width:100%;text-align:left;padding:12px 14px;gap:12px' + (me ? ';background:var(--surface2)' : '') + '" data-act="moveTo" data-x="' + xi + '" data-to="' + i + '"' + (me ? ' aria-current="true"' : '') + '><span class="num" style="min-width:26px;font-size:20px">' + (i + 1) + '</span><span class="grow">' + esc(e.n) + '</span><span class="note">' + (me ? 'here now' : i < xi ? 'move up here' : 'move down here') + '</span></button>';
  }).join('') + '</div><button class="btn block ghost" data-act="close">Cancel</button>');
}
function livePR(dx, s, pre) {
  pre = pre || U.prePR; U.prePR = null;
  var ex = BYNAME[dx.n]; if (!ex || isDist(ex) || isTimed(ex)) { if (pre) toast(pre); return; }
  var h = exHistory(realWorkouts(), dx.n), prev = 0; h.forEach(function (x) { if (x.best > prev) prev = x.best; });
  var setM = setMetric(ex, s), now = sessionBest(ex, dx.sets.filter(function (q) { return q.done && !q.wu; }));
  var reps = isBW(ex) && !(+s.w > 0), fmt = function (v) { return reps ? Math.round(v) + ' reps' : toDisp(v, unit()) + ' ' + uLabel() + loadSuffix(ex); };
  var lab = reps ? '' : 'Est. 1RM ', msg;
  if (!(setM > 0)) { if (pre) toast(pre); return; }
  if (prev > 0 && now > prev * 1.0001 && now > (dx.prShown || 0)) {
    dx.prShown = now; haptic('tap');
    msg = 'New best! ' + lab + fmt(setM) + ' (was ' + fmt(prev) + ')';
  } else if (prev > 0) msg = lab + fmt(setM) + ' · your best ' + fmt(Math.max(prev, now));
  else { var nDone = dx.sets.filter(function (q) { return q.done && !q.wu; }).length; msg = lab + fmt(setM) + (now > setM ? ' · best today ' + fmt(now) : nDone > 1 ? ' · best today' : ' · first time logged'); }
  if (+s.tp > 0 && tempoF(s.tp) > 1) msg += ' · tempo';
  toast((pre ? pre + ' · ' : '') + msg);
}
function isBarbell(ex) { return !!(ex && ex.gear && (ex.gear.indexOf('barbell') >= 0 || ex.gear.indexOf('trapbar') >= 0 || ex.gear.indexOf('ezbar') >= 0) && !isBW(ex)); }
function barList() { return unit() === 'kg' ? [20, 15, 10] : [45, 35, 25]; }
function barW() { var b = barList(); return b.indexOf(S.settings.bar) >= 0 ? S.settings.bar : b[0]; }
function plateBody() {
  var kg = unit() === 'kg', bar = barW(), tot = parseFloat(String(U.pcw || '').replace(',', '.'));
  var plates = kg ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
  if (!(tot > 0)) return '<div class="note">Type the total weight on the bar.</div>';
  if (tot < bar) return '<div class="note">That is less than the bar (' + bar + ' ' + uLabel() + ').</div>';
  var side = (tot - bar) / 2, left = side, out = [];
  plates.forEach(function (p) { while (left >= p - 1e-6) { out.push(p); left -= p; } });
  left = Math.round(left * 100) / 100;
  var col = kg ? { 25: '#d64545', 20: '#3a7bd5', 15: '#e3b341', 10: '#3fa66b', 5: '#ececec', 2.5: '#8b8f96', 1.25: '#8b8f96' } : { 45: '#3a7bd5', 35: '#e3b341', 25: '#3fa66b', 10: '#ececec', 5: '#d64545', 2.5: '#8b8f96' };
  var vis = out.map(function (p) { var h = 30 + Math.min(1, p / (kg ? 25 : 45)) * 66; return '<i class="pl" style="height:' + h.toFixed(0) + 'px;background:' + (col[p] || '#888') + '"><b>' + p + '</b></i>'; }).join('');
  return '<div class="pcviz" aria-hidden="true"><span class="pcbar"></span>' + (vis || '<span class="note" style="margin-left:10px">Empty bar</span>') + '<span class="pccollar"></span></div>' +
    '<div class="lrow"><span>Each side</span><span class="num" style="font-size:22px">' + (out.length ? out.join(' + ') : 'nothing') + '</span></div>' +
    (left > 0 ? '<div class="note">Can\'t load that exactly with standard plates. Closest: ' + (Math.round((tot - left * 2) * 100) / 100) + ' ' + uLabel() + '.</div>' : '<div class="note">' + bar + ' ' + uLabel() + ' bar + ' + Math.round((tot - bar) * 100) / 100 + ' ' + uLabel() + ' of plates.</div>');
}
function plateSheet() {
  var bars = barList(), cur = barW();
  openSheet('Plate calculator', '<input class="input" id="pcw" inputmode="decimal" placeholder="Total weight (' + uLabel() + ')" value="' + esc(U.pcw || '') + '" aria-label="Total weight">' +
    '<div><span class="field-label">Bar</span><div class="seg" role="group" aria-label="Bar weight">' + bars.map(function (b) { return '<button aria-pressed="' + (b === cur) + '" data-act="pcBar" data-v="' + b + '">' + b + ' ' + uLabel() + '</button>'; }).join('') + '</div></div>' +
    '<div id="pcbody" class="section" style="gap:8px">' + plateBody() + '</div>');
}

/* ===== warm-ups ===== */
function addWarmups(e) {
  var ex = BYNAME[e.n], work = e.sets.filter(function (q) { return !q.wu && +q.w > 0; })[0];
  if (!work) { toast('Enter your working weight first.'); return; }
  var kg = unit() === 'kg', step = kg ? 2.5 : 5, W = +work.w, dispW = kg ? W / LB : W;
  var bar = isBarbell(ex) ? barW() : 0, plan = [];
  if (bar && dispW > bar * 1.6) plan.push([bar, 10]);
  [[.5, 8], [.7, 5], [.85, 3]].forEach(function (p) { if (p[0] === .85 && dispW < (kg ? 60 : 135)) return; plan.push([p[0] * dispW, p[1]]); });
  var seen = {}, sets = [];
  plan.forEach(function (p) {
    var v = Math.max(bar || 0, Math.round(p[0] / step) * step); if (ownedFor(ex)) v = +toDisp(snapW(ex, kg ? p[0] * LB : p[0], -1), unit()); if (v <= 0 || v >= dispW || seen[v]) return; seen[v] = 1;
    sets.push({ w: kg ? v * LB : v, r: p[1], done: false, sug: false, wu: true });
  });
  if (!sets.length) { toast('This weight is light enough to start without a warm-up.'); return; }
  e.sets = sets.concat(e.sets); persist({ draft: true }); render();
  toast(sets.length + ' warm-up set' + (sets.length > 1 ? 's' : '') + ' added. They don\'t count toward your stats.');
}

/* ===== editing a saved workout ===== */
function editSheet() {
  var w = U.edit, bwOf = function (n) { return isBW(BYNAME[n]); };
  var body = w.ex.map(function (e, xi) {
    if (isDist(BYNAME[e.n])) return '<div class="card section" style="gap:8px"><div class="xname">' + esc(e.n) + '</div><div class="esets">' +
      '<div class="hd">SET</div><div class="hd">' + dU().toUpperCase() + '</div><div class="hd">TIME</div><div class="hd"></div>' +
      e.sets.map(function (s, si) {
        return '<div class="sn">' + (si + 1) + '</div><input class="input" inputmode="decimal" data-ek="d" data-x="' + xi + '" data-s="' + si + '" value="' + (+s.d > 0 ? dToDisp(+s.d) : '') + '" placeholder="0.0" aria-label="Set ' + (si + 1) + ' distance">' +
          '<input class="input" data-ek="tm" data-x="' + xi + '" data-s="' + si + '" value="' + (+s.tm > 0 ? fmtDur(+s.tm) : '') + '" placeholder="mm:ss" aria-label="Set ' + (si + 1) + ' time">' +
          '<button class="icon-btn" data-act="editRm" data-x="' + xi + '" data-s="' + si + '" aria-label="Remove set ' + (si + 1) + '">' + ico('x') + '</button>';
      }).join('') + '</div><button class="btn small ghost" data-act="editAdd" data-x="' + xi + '">+ Add set</button></div>';
    return '<div class="card section" style="gap:8px"><div class="xname">' + esc(e.n) + '</div><div class="esets">' +
      '<div class="hd">SET</div><div class="hd">' + uLabel().toUpperCase() + '</div><div class="hd">REPS</div><div class="hd"></div>' +
      e.sets.map(function (s, si) {
        return '<div class="sn">' + (si + 1) + '</div><input class="input" inputmode="decimal" data-ek="w" data-x="' + xi + '" data-s="' + si + '" value="' + (s.w ? toDisp(s.w, unit()) : (bwOf(e.n) ? '' : '0')) + '" placeholder="0" aria-label="Set ' + (si + 1) + ' weight">' +
          '<input class="input" inputmode="numeric" data-ek="r" data-x="' + xi + '" data-s="' + si + '" value="' + (s.r || '') + '" placeholder="0" aria-label="Set ' + (si + 1) + ' reps">' +
          '<button class="icon-btn" data-act="editRm" data-x="' + xi + '" data-s="' + si + '" aria-label="Remove set ' + (si + 1) + '">' + ico('x') + '</button>';
      }).join('') + '</div><button class="btn small ghost" data-act="editAdd" data-x="' + xi + '">+ Add set</button></div>';
  }).join('');
  openSheet('Edit ' + fmtDateLong(w.t), (body || '<div class="note">No sets left. Save will delete this workout.</div>') +
    '<div class="row"><button class="btn grow" data-act="editCancel">Cancel</button><button class="btn primary grow" data-act="editSave">Save changes</button></div>');
}
function saveEdit() {
  var w = U.edit; if (!w) return;
  w.ex.forEach(function (e) { e.sets = e.sets.filter(function (s) { return (+s.r || 0) > 0; }); });
  w.ex = w.ex.filter(function (e) { return e.sets.length; });
  var i = -1; S.workouts.forEach(function (x, k) { if (x.id === w.id) i = k; });
  if (i < 0) { U.edit = null; closeSheet(); return; }
  if (!w.ex.length) { S.workouts.splice(i, 1); S.settings.deleted = (S.settings.deleted || []).concat([w.id]).slice(-200); S.settings.undel = (S.settings.undel || []).filter(function (x) { return x !== w.id; }); persist({ settings: true, month: w.t }); U.edit = null; closeSheet(); render(); toast('Workout deleted'); return; }
  w.ed = Date.now(); S.workouts[i] = w; persist({ month: w.t }); U.edit = null; render(); histSheet(w.id); toast('Saved');
}

/* ===== calendar ===== */
function calendarHTML(W) {
  var now = new Date(), m = new Date(now.getFullYear(), now.getMonth() + (U.calM || 0), 1), y = m.getFullYear(), mo = m.getMonth();
  var first = new Date(y, mo, 1).getTime(), last = new Date(y, mo + 1, 1).getTime(), byDay = {}, n = 0, sets = 0, vol = 0;
  W.forEach(function (w) { if (w.t >= first && w.t < last) { var dd = new Date(w.t).getDate(); if (!byDay[dd]) { byDay[dd] = []; } byDay[dd].push(w); n++; sets += workoutSets(w); vol += workoutVolume(w); } });
  var lead = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), cells = '';
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (l) { cells += '<div class="cal-h">' + l + '</div>'; });
  for (var i = 0; i < lead; i++) cells += '<div></div>';
  for (var dd = 1; dd <= days; dd++) {
    var ws = byDay[dd], isToday = (U.calM || 0) === 0 && dd === now.getDate();
    if (ws) { var g = groupsHit(ws[0]).slice(0, 2).join(', '); cells += '<button class="cal-d on' + (isToday ? ' today' : '') + '" data-act="calDay" data-id="' + esc(ws[ws.length - 1].id) + '" aria-label="' + MON[mo] + ' ' + dd + ': ' + esc(g || 'workout') + '">' + dd + '</button>'; }
    else cells += '<div class="cal-d' + (isToday ? ' today' : '') + '">' + dd + '</div>';
  }
  var canNext = (U.calM || 0) < 0;
  return '<div class="card section cal"><div class="row"><button class="icon-btn" data-act="calMove" data-v="-1" aria-label="Previous month">‹</button><div class="grow" style="text-align:center"><div class="xname">' + MON_FULL(mo) + ' ' + y + '</div><div class="xmeta">' + n + ' workout' + (n === 1 ? '' : 's') + ' · ' + sets + ' sets · ' + volDisp(vol) + ' ' + uLabel() + '</div></div><button class="icon-btn" data-act="calMove" data-v="1" aria-label="Next month"' + (canNext ? '' : ' disabled') + '>›</button></div><div class="cal-g">' + cells + '</div></div>';
}
function MON_FULL(m) { return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m]; }

/* ===== % of 1RM ===== */
function pctTable(e1, suf) {
  if (!(e1 > 0)) return '';
  var rows = [[1, 100], [2, 0], [3, 0], [5, 0], [8, 0], [10, 0], [12, 0]].map(function (p) {
    var r = p[0], w = r === 1 ? e1 : e1 / (1 + r / 30);
    return '<div class="lrow"><span>' + r + ' rep' + (r > 1 ? 's' : '') + ' <span class="faint">· ' + Math.round(w / e1 * 100) + '%</span></span><span class="num" style="font-size:18px">' + toDisp(w, unit()) + ' ' + uLabel() + (suf || '') + '</span></div>';
  }).join('');
  return '<div class="section"><h3 style="font-size:20px">What you could lift now</h3><div class="note">From your latest estimated 1-rep max. Use it to pick weights for a rep target.</div><div>' + rows + '</div></div>';
}

/* ===== share a workout as a picture ===== */
function shareImage(w) {
  var c = document.createElement('canvas'), W = 1080, H = Math.max(1080, Math.min(1350, 760 + Math.min(8, w.ex.length) * 74 + 160)); c.width = W; c.height = H;
  var x = c.getContext('2d'), Y = '#f2c230', fd = '"Barlow Condensed", "Arial Narrow", sans-serif', fb = 'Barlow, Helvetica, Arial, sans-serif';
  x.fillStyle = '#0f1113'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#171a1e'; x.beginPath(); if (x.roundRect) x.roundRect(48, 48, W - 96, H - 96, 40); else x.rect(48, 48, W - 96, H - 96); x.fill();
  x.fillStyle = Y; x.font = '700 44px ' + fd; x.fillText('IRON LEDGER', 100, 130);
  x.fillStyle = '#99a0a9'; x.font = '500 36px ' + fb; x.fillText(fmtDateLong(w.t), 100, 186);
  x.fillStyle = '#eceae4'; x.font = '700 92px ' + fd; x.fillText((groupsHit(w).slice(0, 3).join(' · ') || 'Workout'), 100, 290, W - 200);
  var stats = [[Math.round(w.dur / 60) + '', 'min'], [workoutSets(w) + '', 'sets'], [volDisp(workoutVolume(w)), uLabel() + ' moved']];
  var prior = S.workouts.filter(function (q) { return q.t < w.t; }), prs = findPRs(prior, w).map(function (p) { return p.n; });
  if (prs.length) stats.push([prs.length + '', prs.length === 1 ? 'new best' : 'new bests']);
  var cw = (W - 200) / stats.length;
  stats.forEach(function (s, i) { x.fillStyle = i === 3 ? Y : '#eceae4'; x.font = '700 96px ' + fd; x.fillText(s[0], 100 + i * cw, 430); x.fillStyle = '#99a0a9'; x.font = '500 32px ' + fb; x.fillText(s[1], 100 + i * cw, 476); });
  x.fillStyle = '#2a2f36'; x.fillRect(100, 520, W - 200, 3);
  var yy = 600, list = w.ex.slice(0, 8);
  list.forEach(function (e) {
    var ex = BYNAME[e.n], top = e.sets.slice().sort(function (a, b) { return (b.w - a.w) || (b.r - a.r); })[0];
    var ns = e.sets.length + (e.sets.length === 1 ? ' set' : ' sets'), val = isDist(ex) ? distSummary(e.sets) : isBW(ex) && !top.w ? ns + ' · best ' + top.r + ' reps' : ns + ' · ' + toDisp(top.w, unit()) + ' × ' + top.r;
    x.fillStyle = '#eceae4'; x.font = '600 38px ' + fb; x.fillText(e.n.length > 30 ? e.n.slice(0, 29) + '…' : e.n, 100, yy, 600);
    x.fillStyle = prs.indexOf(e.n) >= 0 ? Y : '#99a0a9'; x.font = '600 36px ' + fb; x.textAlign = 'right'; x.fillText((prs.indexOf(e.n) >= 0 ? '★ ' : '') + val, W - 100, yy); x.textAlign = 'left';
    yy += 74;
  });
  if (w.ex.length > list.length) { x.fillStyle = '#6c737c'; x.font = '500 32px ' + fb; x.fillText('+ ' + (w.ex.length - list.length) + ' more', 100, yy); }
  var B = profB(), d = B ? socDoc() : null;
  if (d && d.ov != null) { x.fillStyle = '#99a0a9'; x.font = '500 34px ' + fb; x.fillText('Strength rank for my size', 100, H - 150); x.fillStyle = Y; x.font = '700 72px ' + fd; x.textAlign = 'right'; x.fillText(Math.round(d.ov) + ' / 100', W - 100, H - 140); x.textAlign = 'left'; }
  return c;
}
async function shareWorkout(id) {
  var w = statWorkouts().filter(function (x) { return x.id === id; })[0]; if (!w) return;
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
  var c = shareImage(w);
  var blob = await new Promise(function (r) { c.toBlob(r, 'image/png'); }); if (!blob) { toast('Could not make the picture.'); return; }
  var name = 'iron-ledger-' + localDate(w.t) + '.png';
  try {
    var file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'My workout' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  var url = URL.createObjectURL(blob);
  openSheet('Your workout card', '<img src="' + url + '" alt="Workout summary card" style="width:100%;border-radius:16px"><div class="note">Press and hold the picture to save or share it.</div>');
}

/* ===== how to enter the weight for each exercise ===== */
function loadInfo(ex) {
  if (!ex) return { h: uLabel().toUpperCase(), s: '', l: '' };
  if (isDist(ex)) return { h: dU().toUpperCase(), s: '', l: '' };
  var n = ex.n.toLowerCase(), q = ex.q, g = ex.gear || [], u = uLabel(), U2 = u.toUpperCase(), has = function (id) { return g.indexOf(id) >= 0; };
  var bar = u === 'kg' ? '20 kg' : '45 lb';
  if (/assist/.test(n)) return { h: 'ASSIST', s: 'Assistance weight', l: 'Enter how much the machine or band helps you. More assistance = easier, so this number should go down over time.' };
  if (isBW(ex)) {
    return { h: '+' + U2, s: 'Added weight only', l: 'Leave it at 0 for plain bodyweight. Only enter extra weight you add, like a vest, belt or dumbbell. Your reps are what get tracked.' };
  }
  if (q === 'dumbbell' || (has('dumbbell') && !has('barbell') && !has('ezbar'))) {
    var single = ex.cu ? !!ex.one : /one[- ]arm|single|goblet|good morning|waiter|dead-stop|half-kneeling|dumbbell leg curl|dumbbell wall sit|dumbbell swing|vertical swing|kneeling squat|pull-through|suitcase|plie|pullover|sumo deadlift|russian twist|woodchop|glute bridge|one dumbbell|^dumbbell (?:raise|side bend)$|two-arm.*one dumbbell|^seated triceps press$|^dumbbell snatch$/.test(n) || /tricep.*extension/.test(n) && !/lying|two-arm|pronated grip|decline|^dumbbell floor|^incline dumbbell/.test(n);
    return single
      ? { h: U2 + ' (1 DB)', s: 'Weight of the dumbbell', l: 'You use one dumbbell here. Enter its weight, e.g. 40.' }
      : { h: U2 + ' EACH', s: 'Per dumbbell', l: 'Enter the weight of ONE dumbbell. Holding two 50s? Enter 50, not 100. Strength ranks are set up this way too.' };
  }
  if (q === 'kettlebells' || has('kettlebell') && !has('barbell')) {
    return /double|two-arm kettlebell|two kettlebells|kettlebell.*s\b.*double/.test(n) ? { h: U2 + ' EACH', s: 'Per kettlebell', l: 'Enter the weight of ONE kettlebell, even when you hold two.' } : { h: U2, s: 'Weight of the bell', l: 'Enter the weight of the kettlebell or dumbbell you hold.' };
  }
  if (has('smith')) return { h: U2 + ' TOTAL', s: 'Plates + bar', l: 'Enter all the plates plus the Smith bar. Smith bars often weigh 15–25 ' + u + ' (check the label). Count it the same way every time.' };
  if (q === 'barbell' || q === 'e-z curl bar' || has('barbell') || has('ezbar') || has('trapbar')) return { h: U2 + ' TOTAL', s: 'Total on the bar', l: 'Enter the total weight, including the bar itself: an Olympic bar is ' + bar + ', an EZ bar is about ' + (u === 'kg' ? '10 kg' : '25 lb') + '. Use Plates to see what to load.' };
  if (has('leg_press') || has('hack') || has('landmine') || has('sled')) return { h: U2 + ' PLATES', s: 'Plates loaded', l: 'Enter the total of all plates you load (both sides added together). Don\'t add the sled or carriage. If it is a pin-stack machine, enter the stack number instead.' };
  if (q === 'cable' || q === 'machine' || has('cable') || has('lat_pd') || has('cable_row') || /machine|lever|pulley|cable/.test(n)) return { h: U2 + ' STACK', s: 'Weight-stack number', l: 'Enter the number on the stack where the pin goes. Every machine is a little different, so compare to yourself on the same machine.' };
  if (q === 'bands') return { h: 'BAND', s: 'Band level', l: 'Enter a number for the band (for example 1 = lightest) and use the same scale each time.' };
  if (q === 'medicine ball') return { h: U2, s: 'Ball weight', l: 'Enter the weight of the ball.' };
  return { h: U2, s: '', l: 'Enter the weight you lift. Count it the same way every time so progress is accurate.' };
}
function loadSuffix(ex) { var i = loadInfo(ex); return /EACH/.test(i.h) ? ' each' : ''; }

/* ===== injuries ===== */
function injName(a) { var r = INJ_AREAS.filter(function (x) { return x[0] === a; })[0]; return r ? r[1] : a; }
function injurySettingsHTML() {
  var st = S.settings;
  return '<div class="section"><span class="field-label">Injuries</span><div class="chips">' + INJ_AREAS.map(function (r) {
    var j = st.injuries.filter(function (x) { return x.a === r[0]; })[0], lv = j ? j.s : '';
    return '<button class="chip inj ' + lv + '" aria-pressed="' + !!j + '" data-act="injTap" data-k="' + r[0] + '">' + (lv === 'avoid' ? '⛔ ' : lv === 'careful' ? '⚠️ ' : '') + r[1] + (lv ? ' · ' + lv : '') + '</button>';
  }).join('') + '</div><div class="note">Tap once for <b>careful</b> (skips the riskiest exercises for that area), twice for <b>avoid</b> (skips anything that loads it), three times to clear. Workouts, swaps and focus plans follow this. It is a guide, not medical advice: if something hurts, stop and get it checked.</div></div>';
}
function injBadge(e) {
  var h = injuryHits(e); if (!h.length) return '';
  var block = h.some(function (x) { return x.block; });
  return '<div class="injw' + (block ? ' bad' : '') + '">' + (block ? '⛔ Not recommended for your ' : '⚠️ Go easy: may load your ') + h.map(function (x) { return injName(x.a).toLowerCase(); }).join(' and ') + '</div>';
}
function injSheetNote(e) {
  var h = injuryHits(e); if (!h.length) return '';
  var block = h.some(function (x) { return x.block; });
  return '<div class="banner' + (block ? ' bad' : '') + '"><span>' + (block ? '⛔ Because of your ' : '⚠️ With your ') + h.map(function (x) { return injName(x.a).toLowerCase(); }).join(' and ') + ' injury, ' + (block ? 'the app leaves this out of your workouts. Pick a pain-free alternative or use the shuffle button.' : 'use a lighter weight and a pain-free range of motion. Stop if it hurts.') + '</span></div>';
}

/* ===== share / save workouts ===== */
function planTitle(names) { var gs = {}; names.forEach(function (n) { var e = BYNAME[n]; if (e) gs[e.p[0]] = 1; }); var g = GROUPS.filter(function (x) { return gs[x]; }).slice(0, 3); return g.length ? g.join(' · ') : 'Workout'; }
function wkEncode(o) { return 'IW1-' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function wkDecode(txt) {
  var m = String(txt || '').match(/IW1-[A-Za-z0-9_-]+/); if (!m) return null;
  try {
    var b = m[0].slice(4).replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
    var o = JSON.parse(decodeURIComponent(escape(atob(b))));
    if (!o || !Array.isArray(o.x)) return null;
    var x = o.x.filter(function (r) { return Array.isArray(r) && typeof r[0] === 'string' && BYNAME[r[0]]; }).slice(0, 15).map(function (r) {
      return [r[0], Math.max(1, Math.min(8, +r[1] || 3)), Math.max(1, Math.min(50, +r[2] || 8)), Math.max(1, Math.min(60, +r[3] || 12)), Math.max(15, Math.min(600, +r[4] || 90))];
    });
    if (!x.length) return null;
    return { f: String(o.f || '').slice(0, 24), t: String(o.t || 'Workout').slice(0, 40), x: x };
  } catch (e) { return null; }
}
function shareBase() { return (!window.claude && /^https?:$/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname)) ? location.origin + location.pathname : 'https://jakesilverthorn-a11y.github.io/iron-ledger/'; }
function shareWorkoutLink(x, title) {
  var own = x.filter(function (r) { return BYNAME[r[0]] && BYNAME[r[0]].cu; }).length; x = x.filter(function (r) { return !(BYNAME[r[0]] && BYNAME[r[0]].cu); });
  if (!x.length) { toast('Exercises you made yourself can\'t be sent to friends yet.'); return; } if (own) toast(own + ' of your own exercises left out: friends don\'t have ' + (own > 1 ? 'them' : 'it'));
  var from = S.settings.handle || (typeof SRV !== 'undefined' && SRV.name) || '';
  var url = shareBase() + '#wk=' + wkEncode({ f: from, t: title, x: x });
  var text = (from ? from + ' sent you' : 'Here\'s') + ' a workout: ' + title + ' (' + x.length + ' exercises). Open it in Iron Ledger:';
  U.lastShare = url;
  if (navigator.share) navigator.share({ title: 'Iron Ledger workout', text: text, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copyText(text + ' ' + url, 'Link copied. Paste it to your friend.'); });
  else copyText(text + ' ' + url, 'Link copied. Paste it to your friend.');
}
function saveTemplate(x, title, from) {
  var st = S.settings; st.saved = (st.saved || []).filter(function (w) { return JSON.stringify(w.x) !== JSON.stringify(x); });
  st.saved.unshift({ id: 'sv' + Date.now().toString(36), t: title, f: from || '', x: x, at: Date.now() }); st.saved = st.saved.slice(0, 20);
  persist({ settings: true }); toast('Saved to your workouts on the Train tab'); render();
}
function savedWorkoutsHTML() {
  var sv = S.settings.saved || [];
  var rows = sv.map(function (w) { return '<div class="lrow sv"><div class="grow"><div class="xname">' + esc(w.t) + '</div><div class="xmeta">' + w.x.length + ' exercises' + (w.f ? ' · from ' + esc(w.f) : '') + '</div></div><button class="btn small primary" data-act="wkStart" data-id="' + w.id + '">Start</button><button class="icon-btn" data-act="wkSendSaved" data-id="' + w.id + '" aria-label="Send to a friend">👥</button><button class="icon-btn" data-act="wkDel" data-id="' + w.id + '" aria-label="Delete">' + ico('x') + '</button></div>'; }).join('');
  return '<details class="card section savedw"' + (sv.length ? ' open' : '') + '><summary class="xname">Saved &amp; shared workouts' + (sv.length ? ' (' + sv.length + ')' : '') + '</summary>' + (rows || '<div class="note">Save a workout from a plan or your history, or open a link a friend sent you.</div>') +
    '<div class="row" style="gap:8px;margin-top:6px"><input class="input grow" id="wkcode" placeholder="Workout link or code" autocapitalize="none" autocomplete="off"><button class="btn small" data-act="tgPasteWk">Paste</button><button class="btn small" data-act="wkPaste">Open</button></div></details>';
}
function incomingSheet() {
  var w = U.inWk; if (!w) return;
  openSheet((w.f ? w.f + ' sent you a workout' : 'Shared workout'), '<div class="xname" style="font-size:19px">' + esc(w.t) + '</div>' +
    '<div class="card" style="padding:0 14px">' + w.x.map(function (r) { var e = BYNAME[r[0]]; return '<div class="lrow"><span class="grow" style="display:flex;gap:10px;align-items:center"><span class="thumb" style="width:52px">' + demoHTML(e, false) + '</span>' + esc(r[0]) + '</span><span class="faint">' + r[1] + ' × ' + r[2] + '–' + r[3] + '</span></div>' + injBadge(e); }).join('') + '</div>' +
    '<div class="note">Same exercises and sets as your friend. The weights are suggested from your own history, so you each lift what is right for you.</div>' +
    '<button class="btn primary block" data-act="wkStart">Start this workout now</button><button class="btn block" data-act="wkKeep">Save for later</button>');
}
(function () {
  var m = (location.hash || '').match(/[#&]wk=([^&]+)/); if (!m) return;
  var o = wkDecode(decodeURIComponent(m[1])); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  if (o) { U.inWk = o; setTimeout(function () { if (tgIsSafariTab() && !tgHasHistory()) safariSheet('wk', m[1], incomingSheet); else incomingSheet(); }, 400); }
})();
