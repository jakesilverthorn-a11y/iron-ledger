/* ===== 3D figure =====
   A skinned body (MakeHuman base mesh, CC0) posed from the same key poses the flat drawings use, then drawn with WebGL.
   World: x = the way the figure faces, y = up, z = the figure's right. Units are the drawing's units (about 6 mm each). */
var FIG3 = (function () {
  'use strict';
  var BD = __BODY3D__, M = BD.m, FY = FIG.FY, SC = 9.6;
  /* ---------- small vector helpers ---------- */
  function V(x, y, z) { return [x, y, z]; }
  function add(a, b, k) { k = k === undefined ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function nrm(a) { var l = len(a) || 1e-6; return [a[0] / l, a[1] / l, a[2] / l]; }
  function lerp(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function clamp1(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sst(a, b, v) { v = clamp1((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function perp(v, d) { return add(v, d, -dot(v, d)); }   // the part of v at right angles to d
  // rotations are three column vectors
  function rmul(A, v) { return [A[0][0] * v[0] + A[1][0] * v[1] + A[2][0] * v[2], A[0][1] * v[0] + A[1][1] * v[1] + A[2][1] * v[2], A[0][2] * v[0] + A[1][2] * v[1] + A[2][2] * v[2]]; }
  function rmm(A, B) { return [rmul(A, B[0]), rmul(A, B[1]), rmul(A, B[2])]; }
  function rt(A) { return [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]]; }
  function axang(a, t) { a = nrm(a); var c = Math.cos(t), s = Math.sin(t), k = 1 - c, x = a[0], y = a[1], z = a[2]; return [[c + x * x * k, y * x * k + z * s, z * x * k - y * s], [x * y * k - z * s, c + y * y * k, z * y * k + x * s], [x * z * k + y * s, y * z * k - x * s, c + z * z * k]]; }
  function rmin(a, b) { var c = cross(a, b), s = len(c), d = dot(a, b); if (s < 1e-5) return d > 0 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : axang(Math.abs(a[2]) < .9 ? cross(a, [0, 0, 1]) : cross(a, [1, 0, 0]), Math.PI); return axang(c, Math.atan2(s, d)); }
  function frame(d, n) { d = nrm(d); n = nrm(perp(n, d)); return [d, n, cross(d, n)]; }
  function rpow(A, k) { var tr = A[0][0] + A[1][1] + A[2][2], an = Math.acos(clamp1((tr - 1) / 2, -1, 1)); if (an < 1e-4) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; var ax = [A[1][2] - A[2][1], A[2][0] - A[0][2], A[0][1] - A[1][0]]; if (len(ax) < 1e-4) ax = [0, 0, 1]; return axang(ax, an * k); }
  function rslerp(A, B, k) { return rmm(rpow(rmm(B, rt(A)), k), A); }

  /* ---------- the body at rest ---------- */
  function cv(p, s) { return [p[2] * SC, p[1] * SC, -p[0] * SC * s]; }   // mesh axes to world axes; s = 1 left, -1 right
  var RJ = {}, SD = ['R', 'L'];
  ['root', 'sp2', 'ch', 'nk', 'hd', 'top'].forEach(function (k) { RJ[k] = cv(M.j[k], 1); });
  SD.forEach(function (s) { var g = s === 'L' ? 1 : -1; ['cl', 'sh', 'ua', 'um', 'el', 'fm', 'wr', 'hp', 'tm', 'kn', 'an', 'toe', 'eye'].forEach(function (k) { RJ[k + s] = cv(M.j[k], g); }); RJ['gc' + s] = cv(M.grip.c, g); RJ['ga' + s] = nrm(cv(M.grip.ax, g)); RJ['gn' + s] = nrm(cv(M.grip.pn, g)); });
  var HIPZ = Math.abs(RJ.hpR[2]), SHOZ = Math.abs(RJ.uaR[2]);
  var REST = {};
  SD.forEach(function (s) {
    var ud = nrm(sub(RJ['el' + s], RJ['ua' + s])), fd = nrm(sub(RJ['wr' + s], RJ['el' + s])), hg = nrm(cross(ud, fd));
    REST[s] = { ud: ud, fd: fd, hg: hg, ul: len(sub(RJ['el' + s], RJ['ua' + s])), fl: len(sub(RJ['wr' + s], RJ['el' + s])),
      td: nrm(sub(RJ['kn' + s], RJ['hp' + s])), sd: nrm(sub(RJ['an' + s], RJ['kn' + s])), tl: len(sub(RJ['kn' + s], RJ['hp' + s])), sl: len(sub(RJ['an' + s], RJ['kn' + s])),
      ft: nrm(sub(RJ['toe' + s], RJ['an' + s])), hd: nrm(sub(RJ['gc' + s], RJ['wr' + s])) };
    REST[s].hd = nrm(add(REST[s].hd, RJ['gn' + s], -dot(REST[s].hd, RJ['gn' + s])));   // the hand points along the palm
  });
  var LEN = { th: 38, sh: 38, to: 50, ua: 27, fa: 25 };

  /* ---------- what each exercise needs beyond its key poses ---------- */
  function lower(ex) { return ex.n.toLowerCase(); }
  function hasEq(T, k) { return (T.eq || []).some(function (q) { return k.test(q.k); }); }
  function info(ex, T) {   // hands, elbows and viewing angle, worked out from the name and the equipment
    var n = lower(ex), o = {}, X = T.x3 || {};
    var db = hasEq(T, /^db/), one = /one[- ]arm|single[- ]arm|suitcase|half-kneeling|dead-stop/.test(n) || T.uni === 'one';
    var both = db && !one && (/goblet|waiter|good morning|pullover|plie|sumo|russian twist|woodchop|kneeling squat|wall sit|vertical swing|dumbbell swing|seated box jump|dumbbell raise$|dumbbell sit-up$|pull-through|^seated triceps press|^dumbbell squat to|standing dumbbell triceps/.test(n) && !/step/.test(n) || hasEq(T, /^dbMid/));
    if (/dumbbell squat to a bench/.test(n)) both = false;
    o.one = one; o.both = both;
    var side = /lunge|split squat|step ?up|carry|walk|farmer|calf raise|jump squat|kickback|hammer|neutral|palms?[- ](facing[- ])?in\b|shrug|rope|drag/.test(n) || (/squat/.test(n) && db && !both) || (/\brow/.test(n) && !hasEq(T, /plate|bar/) && !/upright|rear delt/.test(n)) || /squeeze|tate|floor triceps|incline dumbbell triceps|lying dumbbell tricep|pull-?apart|facing in/.test(n);
    var sup = (/curl|chin-?up|underhand|supinat|reverse grip|reverse-grip/.test(n) && !/reverse (barbell|cable|ez|plate|dumbbell)? ?curl|dumbbell reverse curl|leg curl|wrist curl|hammer|cross body/.test(n)) || /palms-up/.test(n);
    o.grip = X.grip || (side ? 'n' : sup ? 's' : 'p');
    var press = /bench press|floor press|chest press|push-?up|pushup|dip|board press|pin press|neck press|squeeze press/.test(n) && !/close|triceps version|tate|neutral|palms facing in|hammer grip/.test(n);
    o.flare = X.flare !== undefined ? X.flare : press ? .85 : /shoulder press|military|overhead press|push press|arnold|jerk|push-?press|z press|seated dumbbell press|standing.*press/.test(n) && !/palm|neutral/.test(n) ? 1.05 : /rear delt row|face pull|high row/.test(n) ? 1.1 : /close/.test(n) ? .25 : .16;
    return o;
  }
  function gearHandZ(o, T, ex, held) {   // how far each hand is from the middle
    var n = lower(ex), X = T.x3 || {};
    if (X.hz !== undefined) return X.hz;
    if (o.both) return 5;
    if ((T.A.hh || T.B.hh) && held !== 'bar') return held ? 8 : 10;
    if (/diamond|close triceps position|close-grip push|v-bar|close-grip front lat|rope|narrow grip|hands together|plate raise|front plate|ab roller|medicine|swing|pallof|landmine|close-grip concentration/.test(n)) return 7;
    if (held === 'kb' && !/double|two|alternating|gorilla|lunge/.test(n) && !o.one) return 5;
    if (/squeeze/.test(n)) return 9;
    if (held === 'bar') return /close|narrow/.test(n) ? 13 : /wide|snatch|overhead squat/.test(n) ? 36 : /curl|triceps|skull/.test(n) ? 17 : /bench press|press/.test(n) ? 30 : /deadlift|row|clean|rdl|romanian/.test(n) ? 23 : 26;
    if (held === 'cable') return /curl|pushdown|tricep/.test(n) ? 10 : /row/.test(n) ? 8 : 15;
    if (/wide/.test(n) && /push/.test(n)) return 36;
    if (/push-?up|pushup|plank|burpee|mountain/.test(n)) return /close|triceps/.test(n) ? 13 : 25;
    if (held === 'db' && /press/.test(n) && !/bench|floor|incline|decline|neutral|palm|close/.test(n)) return 27;
    if (/romanian|stiff|deadlift|good morning/.test(n) && held === 'db') return 17;
    if (/squat|lunge|step|carry|walk|shrug|farmer|split/.test(n) && held === 'db') return 26;
    return 21;
  }
  function heldKind(T) { var r = null; (T.eq || []).forEach(function (q) { if (r) return; if (T.fv ? /F$|^dbL$|^dbMid$|^plateMid$/.test(q.k) : (q.at === 'hand' || q.at === 'wr')) r = /^db/.test(q.k) ? 'db' : /^kb/.test(q.k) ? 'kb' : /^(plate$|barF|barTo)/.test(q.k) ? 'bar' : /^cable/.test(q.k) ? 'cable' : /^band/.test(q.k) ? 'band' : 'ball'; }); return r; }

  /* ---------- key pose -> 3D joints ---------- */
  function ik3(a, t, l1, l2, pole) {   // elbow position for a two-part limb reaching from a to t, bending toward pole
    var d = sub(t, a), D = len(d), mx = l1 + l2 - .05, u = nrm(d); if (D > mx) { t = add(a, u, mx); D = mx; } D = Math.max(D, Math.abs(l1 - l2) + .1);
    var x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = nrm(perp(pole, u));
    return { m: add(add(a, u, x), p, h), e: add(a, u, D) };
  }
  function w2(p, z) { return [p[0] - 150, FY - p[1], z]; }
  function dep(a, b, L) { var x = b[0] - a[0], y = b[1] - a[1]; return Math.sqrt(Math.max(0, L * L - x * x - y * y)); }
  function joints(G, k) {
    var T = G.T, o = G.o, P = FIG.keyPose(T, k), J, Q = { P: P, legsUp: /reverse crunch/.test(G.n) };
    if (T.fv) {
      if (T.uni) { P = Object.assign({}, P); ['uar', 'far', 'hdr', 'ebr'].forEach(function (q) { P[q] = T.A[q]; }); }
      J = FIG.solveF(P); Q.J = J; Q.fv = 1;
      var fx = T.prone ? 0 : 0;
      var hc = [0, FY - J.hip[1], -(J.hip[0] - 150)], sc0 = [0, FY - J.s[1], -(J.s[0] - 150)], tl = len(sub(sc0, hc)), lean = Math.sqrt(Math.max(0, 2500 - tl * tl));
      if (lean > 4) { sc0[0] = lean; hc[0] = -lean * .32; sc0[0] += hc[0]; }
      Q.hip = hc; Q.sho = sc0; Q.u = nrm(sub(sc0, hc));
      var rs = nrm(perp([0, 0, 1], Q.u)); Q.rh = rs; Q.rs = rs; Q.head = null;
      SD.forEach(function (s, i) {
        var l = i === 0 ? 'l' : 'r', sg = i === 0 ? 1 : -1, h2 = J['h' + l], k2 = J['k' + l], a2 = J['a' + l];
        var hp = add(hc, rs, sg * HIPZ), kn = [hp[0] + dep(h2, k2, LEN.th), hp[1] - (k2[1] - h2[1]), hp[2] - (k2[0] - h2[0])];
        var an = [kn[0] + (T.x3 && T.x3.shin || 0), kn[1] - (a2[1] - k2[1]), kn[2] - (a2[0] - k2[0])];
        if (Q.legFix) return; Q['hp' + s] = hp; Q['kn' + s] = kn; Q['an' + s] = an; Q['toe' + s] = add(an, nrm([11.4, -6, sg * (Math.abs(P.thl || 3) > 20 ? 6 : 2.5)]), 13);
        var so = add(sc0, rs, sg * SHOZ), s2 = J['s' + l], e2 = i ? J.er : J.el, wr2 = i ? J.wrr : J.wl, hd = P['hd' + l];
        var d1 = dep(s2, e2, LEN.ua), d2 = dep(e2, wr2, LEN.fa), af = P.af === undefined ? 1 : P.af; if (af > .985) { d1 = 0; d2 = 0; }
        var zz = hd ? -(wr2[0] - 150) : so[2] - (wr2[0] - s2[0]) - (0), yy = FY - wr2[1], fwd = so[0] + d1 + d2;
        if (!hd) { zz = so[2] + ((-(wr2[0] - s2[0]))); }
        // hands in front of the chest or hips, not through them
        var inT = yy < FY - J.s[1] + 6 && yy > FY - J.hip[1] - 16, near = 1 - sst(14, 27, Math.abs(zz + (J.s[0] - 150)));
        if (inT && !T.top) fwd = Math.max(fwd, so[0] + 17 * near);
        if (T.x3 && T.x3.fwd) fwd = so[0] + T.x3.fwd;
        var pole = [d1 - (d1 + d2) * .5 - 4, -(e2[1] - (s2[1] + wr2[1]) / 2), -(e2[0] - (s2[0] + wr2[0]) / 2)];
        if (Math.abs(pole[1]) + Math.abs(pole[2]) < 1.2) pole = [-6, -2, sg * 2];
        var r = ik3(so, [fwd, yy, zz], LEN.ua, LEN.fa, pole); Q['so' + s] = so; Q['el' + s] = r.m; Q['wr' + s] = r.e;
      });
    } else {
      J = FIG.solve(P); Q.J = J;
      if (T.uni && !P.hand2) { var JA = T._JA3 || (T._JA3 = FIG.solve(T.A)), ox = J.sho[0] - JA.sho[0], oy = J.sho[1] - JA.sho[1]; J.el2 = [JA.el[0] + ox, JA.el[1] + oy]; J.wr2 = [JA.wr[0] + ox, JA.wr[1] + oy]; }
      else if (!P.hand2) { J.el2 = J.el; J.wr2 = J.wr; }
      if (!P.ank2 && P.th2 === undefined) { J.kn2 = J.kn; J.an2 = J.an; J.toe2 = J.toe; }
      Q.hip = w2(J.hip, 0); Q.sho = w2(J.sho, 0); Q.u = nrm(sub(Q.sho, Q.hip)); Q.rh = Q.rs = [0, 0, 1]; if (P.tw) Q.rs = rmul(axang(Q.u, P.tw * Math.PI / 180), Q.rs);
      Q.head = nrm([Math.sin(J.hdAng * Math.PI / 180), Math.cos(J.hdAng * Math.PI / 180), 0]);
      var flex = Math.abs(P.t || 0), st = T.x3 && T.x3.stance !== undefined ? T.x3.stance : G.stance;
      SD.forEach(function (s, i) {
        var sg = i ? -1 : 1, S2 = i ? '2' : '', spread = P.ank2 || P.th2 !== undefined ? 0 : st;
        Q['hp' + s] = add(Q.hip, [0, 0, sg * HIPZ]);
        // same leg lengths, knees and feet a little apart
        var kn = w2(J['kn' + S2], sg * (HIPZ + spread * .7)), an = w2(J['an' + S2], sg * (HIPZ + spread)); Q['kn' + s] = kn; Q['an' + s] = an;
        var td = nrm(sub(w2(J['toe' + S2], 0), w2(J['an' + S2], 0))); Q['toe' + s] = add(an, nrm([td[0], td[1], sg * spread * .035]), 13);
        var so = add(Q.sho, Q.rs, sg * SHOZ), e2 = w2(J['el' + S2], 0), wr = w2(J['wr' + S2], 0), hz = G.hz;
        if (P['hz' + (i ? 'L' : 'R')] !== undefined) hz = P['hz' + (i ? 'L' : 'R')] * sg;
        if (o.one && i && !P.hand2) hz = 23;
        var mid = lerp([so[0], so[1], 0], wr, .5), pd = sub(e2, mid); if (len(pd) < 1.5) pd = [-3, 0, 0]; pd = nrm(pd);
        var f = P.flare !== undefined ? P.flare : G.o.flare, pole = add(mul(pd, Math.cos(f)), [0, 0, sg * Math.sin(f)]);
        var hx = wr[0] - Q.sho[0], hyy = wr[1] - Q.sho[1]; if ((G.held === 'db' || G.held === 'kb') && !G.hug && !Q.flat0 && hx > 5 && hx < 21 && Math.abs(hyy) < 11 && Math.abs(P.t || 0) < 60 && hz > 9) pole = [.45, -1, sg * .35];   // weights racked at the shoulders: elbows under the hands
        var tz = sg * hz, r = ik3(so, [wr[0], wr[1], tz], LEN.ua, LEN.fa, pole);
        Q['so' + s] = so; Q['el' + s] = r.m; Q['wr' + s] = r.e;
      });
    }
    if (!T.fv && P.ank2 && P.toe2 && P.stand) { Q.cross = /curtsy/.test(G.n); splitStance(Q); }
    if (T.top) lieDown(Q, T, G);
    if (G.drop) dropBody(Q, G.drop);
    if (G.tilt) tiltBody(Q, G.tilt);
    if (G.kneel) kneelBody(Q);
    if (G.oneLeg) oneLeg(Q, G, k);
    holdOn(Q, G); restHands(Q, G);
    if (T.x3 && T.x3.fix) T.x3.fix(Q, P, G, k);
    return Q;
  }
  function splitStance(Q) {
    var a = Q.anL, d, dz; if (Q.cross) a[2] = 20; dz = a[2] - Q.hpL[2]; a[1] = Math.max(a[1], 12.5); Q.toeL = add(a, nrm([7.4, -9.5, 0]), 13);
    d = Math.sqrt(Math.pow(a[0] - Q.hip[0], 2) + dz * dz); var hmax = a[1] + Math.sqrt(Math.max(0, 74.5 * 74.5 - d * d)), dn = Math.max(0, Q.hip[1] - hmax);
    if (dn > 0) ['hip', 'sho', 'hpR', 'hpL', 'soR', 'soL', 'elR', 'elL', 'wrR', 'wrL'].forEach(function (k) { Q[k] = add(Q[k], [0, -dn, 0]); });
    var r = ik3(Q.hpL, a, LEN.th, LEN.sh, [1, 0, 0]); Q.knL = r.m; if (Q.knL[1] < 6) Q.knL[1] = 6; r = ik3(Q.hpR, Q.anR, LEN.th, LEN.sh, [1, 0, 0]); Q.knR = r.m;
  }
  /* hands on a bar across the back or front of the shoulders, or a dumbbell hugged to the chest */
  function tor(Q, f, up_, z) { var u = Q.u, fr = nrm(cross(u, Q.rs)); return add(add(add(Q.sho, fr, f), u, up_), Q.rs, z); }
  function holdOn(Q, G) {
    var eq = G.T.eq || [], at_ = function (k) { return eq.some(function (q) { return (q.k === 'plate' || (q.k === 'db' && k === 'hip') || (q.k === 'band' && k === 'trap')) && q.at === k; }); };
    if (at_('trap')) SD.forEach(function (s, i) { var g = i ? -1 : 1, r = ik3(Q['so' + s], tor(Q, -9.5, .5, g * 33), LEN.ua, LEN.fa, add(mul(Q.u, -1), nrm(cross(Q.u, Q.rh)), -.55)); Q['el' + s] = r.m; Q['wr' + s] = r.e; Q.grab = 1; Q.barBack = 1; });
    if (at_('hip')) SD.forEach(function (s, i) { var g = i ? -1 : 1, db = eq.some(function (q) { return q.k === 'db' && q.at === 'hip'; }), h = add(Q.hip, nrm(cross(Q.u, Q.rh)), 13), r = ik3(Q['so' + s], [h[0] - (db ? 0 : 0), h[1] + (db ? 2 : 0), g * (db ? 5 : 27)], LEN.ua, LEN.fa, add([-.2, -.3, 0], Q.rh, g)); Q['el' + s] = r.m; Q['wr' + s] = r.e; Q.grab = 1; });
    if (eq.some(function (q) { return q.k === 'kb' && q.at === 'sho'; }) && !G.hug) SD.forEach(function (s, i) { var g = i ? -1 : 1, r = ik3(Q['so' + s], tor(Q, 14, -3, g * 14), LEN.ua, LEN.fa, add(mul(Q.u, -1), nrm(cross(Q.u, Q.rh)), .5)); Q['el' + s] = r.m; Q['wr' + s] = r.e; Q.grab = 1; });
    if (at_('sho')) SD.forEach(function (s, i) { var g = i ? -1 : 1, r = ik3(Q['so' + s], tor(Q, 14, 1.5, g * 21), LEN.ua, LEN.fa, add(nrm(cross(Q.u, Q.rh)), Q.u, -.3)); Q['el' + s] = r.m; Q['wr' + s] = r.e; Q.grab = 1; });
    if (G.hug) SD.forEach(function (s, i) { var g = i ? -1 : 1, r = ik3(Q['so' + s], tor(Q, 18, -15, g * 5.5), LEN.ua, LEN.fa, add(add(mul(Q.u, -1), Q.rh, g * .55), nrm(cross(Q.u, Q.rh)), -.2)); Q['el' + s] = r.m; Q['wr' + s] = r.e; });
  }
  function restHands(Q, G) {   // nothing to hold: hands on the seat handles, by the sides, or resting on the thighs
    if (!G.restH) return; var fr = nrm(cross(Q.u, Q.rh));
    SD.forEach(function (s, i) { var g = i ? -1 : 1, t = G.restH === 'seat' ? add(add(add(Q.hip, fr, 6), Q.u, 1), Q.rh, g * 21) : G.restH === 'thigh' ? add(lerp(Q['hp' + s], Q['kn' + s], .72), [0, 9, 0]) : add(add(Q['so' + s], Q.u, -51), Q.rh, g * 5);
      var r = ik3(Q['so' + s], t, LEN.ua, LEN.fa, add(mul(fr, -1), Q.rh, g * .5)); Q['el' + s] = r.m; Q['wr' + s] = r.e; if (G.restH === 'seat') Q.grab = 1; });
  }
  function tiltBody(Q, deg) {   // incline (head up) or decline (head down) versions of a flat-bench move
    var t = deg * Math.PI / 180, R = axang([0, 0, 1], -t), H = Q.hip, up_ = deg < 0 ? 9 : 0, mv = function (p) { return add(add(H, rmul(R, sub(p, H))), [0, up_, 0]); };
    ['sho', 'soR', 'soL', 'elR', 'elL', 'wrR', 'wrL'].forEach(function (k) { Q[k] = mv(Q[k]); }); Q.u = rmul(R, Q.u); if (Q.head) Q.head = rmul(R, Q.head);
    if (deg > 0) SD.forEach(function (s) { var R2 = axang([0, 0, 1], t * .8), S_ = Q['so' + s]; ['el', 'wr'].forEach(function (j) { Q[j + s] = add(S_, rmul(R2, sub(Q[j + s], S_))); }); });   // on an incline you still press straight up
    if (up_) { Q.hip = add(H, [0, up_, 0]); SD.forEach(function (s, i) { var g = i ? -1 : 1, h = Q['hp' + s] = add(Q['hp' + s], [0, up_, 0]); if (Q.legsUp) { ['kn', 'an', 'toe'].forEach(function (j) { Q[j + s] = mv(Q[j + s]); }); return; } Q['kn' + s] = add(h, nrm([.80, .60, g * .05]), LEN.th); Q['an' + s] = add(Q['kn' + s], nrm([.62, -.78, 0]), LEN.sh); Q['toe' + s] = add(Q['an' + s], nrm([.9, .35, 0]), 13); }); }
  }
  function kneelBody(Q) {
    var dn = Q.hip[1] - 42; ['hip', 'sho', 'hpR', 'hpL', 'soR', 'soL', 'elR', 'elL', 'wrR', 'wrL'].forEach(function (k) { Q[k] = add(Q[k], [0, -dn, 0]); });
    SD.forEach(function (s) { var h = Q['hp' + s]; Q['kn' + s] = [h[0] + 3, 5, h[2]]; Q['an' + s] = [h[0] - 34, 5, h[2]]; Q['toe' + s] = [h[0] - 47, 3, h[2]]; });
  }
  function oneLeg(Q, G, k) {   // the other leg out of the way
    var h = Q.hpL, m = G.oneLeg;
    if (m === 'back') { Q.knL = add(h, [6, -37.5, 0]); Q.anL = add(Q.knL, [-33, -18, 0]); Q.toeL = add(Q.anL, [-6, -11, 0]); }
    else if (m === 'still') { var J = FIG.solve(G.T.A); Q.knL = w2(J.kn, h[2]); Q.anL = w2(J.an, h[2]); Q.toeL = w2(J.toe, h[2]); if (/leg press/.test(G.n)) { var r_ = ik3(h, [h[0] + 34, 7, h[2] - 28], LEN.th, LEN.sh, [0, 1, -.6]); Q.knL = r_.m; Q.anL = r_.e; Q.toeL = add(r_.e, nrm([1, -.45, -.2]), 13); } }
    else if (m === 'line') { var d = nrm([.92, .40 + .0 * k, 0]); Q.knL = add(h, d, LEN.th); Q.anL = add(Q.knL, d, LEN.sh); Q.toeL = add(Q.anL, nrm([.3, .95, 0]), 13); }
  }
  function dropBody(Q, d) {   // same move, but on the floor instead of a bench
    ['hip', 'sho', 'hpR', 'hpL', 'soR', 'soL', 'elR', 'elL', 'wrR', 'wrL'].forEach(function (k) { Q[k] = add(Q[k], [0, -d, 0]); });
    SD.forEach(function (s) { var an = add(Q['an' + s], [8, 0, 0]), r = ik3(Q['hp' + s], an, LEN.th, LEN.sh, [0, 1, 0]); Q['kn' + s] = r.m; Q['an' + s] = an; Q['toe' + s] = add(Q['toe' + s], [8, 0, 0]); });
  }
  function lieDown(Q, T, G) {   // front-view poses of someone lying down: turn the standing body onto its back (or front)
    var fl = T.prone ? -1 : 1, base = G.lieY, keys = ['hip', 'sho'];
    var hy = Q.hip[1], turn = function (p) { return fl > 0 ? [-(p[1] - hy) + 40, p[0] + base, p[2]] : [(p[1] - hy) - 40, -p[0] + base, p[2]]; }, td = function (d) { return fl > 0 ? [-d[1], d[0], d[2]] : [d[1], -d[0], d[2]]; };
    SD.forEach(function (s) { keys.push('hp' + s, 'kn' + s, 'an' + s, 'toe' + s, 'so' + s, 'el' + s, 'wr' + s); });
    keys.forEach(function (k) { Q[k] = turn(Q[k]); });
    Q.u = td(Q.u); Q.lie = 1; Q.rh = Q.rs = [0, 0, 1]; if (fl > 0) Q.rh = Q.rs = [0, 0, 1];
    SD.forEach(function (s, i) {   // feet on the floor
      var sg = i ? -1 : 1, h = Q['hp' + s]; if (fl < 0) return;
      var an = [h[0] + (base < 20 ? 38 : 33), 6, sg * (HIPZ + 5)], r = ik3(h, an, LEN.th, LEN.sh, [0, 1, 0]); Q['kn' + s] = r.m; Q['an' + s] = r.e; Q['toe' + s] = add(r.e, nrm([11.4, -6, sg * 2]), 13);
    });
  }

  /* ---------- moves written straight in 3D (moves3d.js) ----------
     h hip centre, t lean forward (-90 on the back, 90 face down), tl lean to the right, rl roll, tw turn right, cv curl, hd chin down
     legs R L or f (both): ['a', forward, out, knee, turn, point] angles, or ['t', x, y, z, knee direction] ankle position
     pm which way the palm faces, wd which way the hand points when the wrist bends (right side given, left mirrors it)
     arms r l or a (both): ['a', forward, out, elbow, turn], ['t', x, y, z, elbow direction] in the room, ['s', forward, up, out, elbow direction] from the shoulders */
  var RAD = Math.PI / 180;
  function mvPose(p) {
    if (p._q) return p._q; var q = { p: p }, t = (p.t || 0) * RAD, tl = (p.tl || 0) * RAD, u = [Math.sin(t) * Math.cos(tl), Math.cos(t) * Math.cos(tl), Math.sin(tl)], rh = nrm(perp([0, 0, 1], u)); if (p.yw) { var Y = axang([0, 1, 0], -p.yw * RAD); u = rmul(Y, u); rh = rmul(Y, rh); }
    if (p.rl) rh = rmul(axang(u, p.rl * RAD), rh); var fw = cross(u, rh), rs = p.tw ? rmul(axang(u, -p.tw * RAD), rh) : rh; if (p.sl) rs = nrm(add(rs, u, Math.sin(p.sl * RAD))); var fs = nrm(cross(u, rs));
    q.u = u; q.rh = rh; q.rs = rs; var hd = (p.hd || 0) * RAD, hl = (p.hl || 0) * RAD; q.head = nrm(add(add(mul(u, Math.cos(hd) * Math.cos(hl)), fs, Math.sin(hd)), rs, Math.sin(hl)));
    var hip = p.h ? p.h.slice() : [0, 0, 0], leg = {}, low = 1e9;
    SD.forEach(function (s, i) {
      var g = i ? -1 : 1, L = p[s] || p.f, o = mul(rh, g), hp = add(hip, rh, g * HIPZ), kn, an, toe, pt; if (L[0] === 'a') {
        var f = L[1] * RAD, a = (L[2] || 0) * RAD, e = (L[3] || 0) * RAD, hr = (L[4] || 0) * RAD; pt = (L[5] === undefined ? 22 : L[5]) * RAD;
        var d = add(add(mul(u, -Math.cos(f) * Math.cos(a)), fw, Math.sin(f) * Math.cos(a)), o, Math.sin(a)), b = nrm(perp(add(mul(u, -Math.sin(f)), fw, -Math.cos(f)), d)), n2 = mul(cross(d, b), g); b = nrm(add(mul(b, Math.cos(hr)), n2, Math.sin(hr)));
        var sd = add(mul(d, Math.cos(e)), b, Math.sin(e)), up_ = nrm(add(mul(b, -Math.cos(e)), d, Math.sin(e))); kn = add(hp, d, LEN.th); an = add(kn, sd, LEN.sh); toe = nrm(add(mul(up_, Math.cos(pt)), sd, Math.sin(pt)));
      } else {
        var T_ = [L[1], L[2], p[s] ? L[3] : L[3] * g], pol = L.length > 4 ? [L[4], L[5], p[s] ? L[6] : L[6] * g] : add(t > .09 && T_[0] > hp[0] - 6 ? [1, .6, 0] : fw, o, .18), r = ik3(hp, T_, LEN.th, LEN.sh, pol); kn = r.m; an = r.e;
        var fl = nrm([fw[0], 0, fw[2]]); if (Math.abs(fw[1]) > .8) fl = nrm([u[0], 0, u[2]].map(function (v) { return v * (fw[1] > 0 ? -1 : 1); })); toe = nrm(add(add(fl, [0, -.52, 0]), o, .18));
      }
      if (p.tt || p['tt' + s]) { var fh = nrm([fw[0], 0, fw[2]]); toe = nrm(Math.abs(fw[1]) > .55 ? [u[0] * .55, -.83, u[2] * .55] : [fh[0] * .6, -.8, fh[2] * .6]); }
      if (p['toe' + s] || p.toe) toe = nrm(p['toe' + s] || [p.toe[0], p.toe[1], p.toe[2] * g]);
      leg[s] = { hp: hp, kn: kn, an: an, toe: toe }; low = Math.min(low, an[1] - (p.tt || p['tt' + s] ? 5 : 0));
    });
    if (!p.h || p.h[1] === null) { var dy = 6 + (p.j || 0) - low; hip = add(hip, [0, dy, 0]); SD.forEach(function (s) { ['hp', 'kn', 'an'].forEach(function (k) { leg[s][k] = add(leg[s][k], [0, dy, 0]); }); }); }
    q.hip = hip; q.sho = add(hip, u, 50); SD.forEach(function (s, i) {
      var g = i ? -1 : 1, l = leg[s], A = p[s === 'R' ? 'r' : 'l'], both = !A, o = mul(rs, g), so = add(q.sho, o, SHOZ), el, wr, r; A = A || p.a || ['a', 2, 7, 10]; q['hp' + s] = l.hp; q['kn' + s] = l.kn; q['an' + s] = l.an; q['toe' + s] = l.toe;
      if (A[0] === 'a') { var f = A[1] * RAD, a = (A[2] || 0) * RAD, e = (A[3] || 0) * RAD, ro = (A[4] || 0) * RAD, d = add(add(mul(u, -Math.cos(f) * Math.cos(a)), fs, Math.sin(f) * Math.cos(a)), o, Math.sin(a)), b = nrm(perp(add(mul(u, Math.sin(f)), fs, Math.cos(f)), d)), n2 = mul(cross(d, b), g); b = nrm(add(mul(b, Math.cos(ro)), n2, Math.sin(ro))); el = add(so, d, LEN.ua); wr = add(el, add(mul(d, Math.cos(e)), b, Math.sin(e)), LEN.fa); }
      else { var T_, pol, m = both ? g : 1; if (A[0] === 's') { T_ = add(add(add(q.sho, fs, A[1]), u, A[2]), rs, A[3] * m); pol = A.length > 4 ? add(add(mul(fs, A[4]), u, A[5]), rs, A[6] * m) : add(add(mul(u, -1), fs, -.35), o, .4); } else { T_ = [A[1], A[2], A[3] * m]; pol = A.length > 4 ? [A[4], A[5], A[6] * m] : add(add(mul(u, -.8), fs, -.5), o, .5); } r = ik3(so, T_, LEN.ua, LEN.fa, pol); el = r.m; wr = r.e; }
      q['so' + s] = so; q['el' + s] = el; q['wr' + s] = wr;
    });
    return (p._q = q);
  }
  function mvJoints(G, k) {
    var K = G.T.mv, n = K.length - 1, x = clamp1(k, 0, 1) * n, i = Math.min(Math.floor(x), Math.max(0, n - 1)), w = n ? x - i : 0, a = mvPose(K[i]), b = mvPose(K[Math.min(n, i + 1)]), Q = {}, pa = a.p, pb = b.p, near = w < .5 ? pa : pb, num = function (f) { return (pa[f] || 0) + ((pb[f] || 0) - (pa[f] || 0)) * w; };
    w = w * w * (3 - 2 * w) * .5 + w * .5;
    Q.P = { cv: num('cv'), shr2: num('sh'), pro: num('pro'), fist: near.fi === undefined ? .4 : near.fi }; Q.k = k; Q.i = x;
    var dl = function (u, v) { return nrm(lerp(u, v, w)); }; Q.u = dl(a.u, b.u); Q.rh = nrm(perp(dl(a.rh, b.rh), Q.u)); Q.rs = nrm(dl(a.rs, b.rs)); Q.head = dl(a.head, b.head); Q.hip = lerp(a.hip, b.hip, w); Q.sho = add(Q.hip, Q.u, 50);
    SD.forEach(function (s, i_) {
      var g = i_ ? -1 : 1, limb = function (o, m, e, O, l1, l2, tol) { var d1 = dl(sub(a[m], a[o]), sub(b[m], b[o])), d2 = dl(sub(a[e], a[m]), sub(b[e], b[m])), M_ = add(O, d1, l1), E_ = add(M_, d2, l2), T_ = lerp(a[e], b[e], w); if (len(sub(a[e], b[e])) < tol || (a[e][1] < 9 && b[e][1] < 9 && !pb.lift)) { var r = ik3(O, T_, l1, l2, sub(M_, lerp(O, E_, .5))); M_ = r.m; E_ = r.e; } return [M_, E_]; };
      Q['hp' + s] = add(Q.hip, Q.rh, g * HIPZ); var lg = limb('hp' + s, 'kn' + s, 'an' + s, Q['hp' + s], LEN.th, LEN.sh, 14); Q['kn' + s] = lg[0]; Q['an' + s] = lg[1]; Q['toe' + s] = add(lg[1], dl(a['toe' + s], b['toe' + s]), 13);
      Q['so' + s] = add(Q.sho, Q.rs, g * SHOZ); var ar = limb('so' + s, 'el' + s, 'wr' + s, Q['so' + s], LEN.ua, LEN.fa, G.T.armIK || 10); Q['el' + s] = ar[0]; Q['wr' + s] = ar[1];
      Q['open' + s] = near.o || near['o' + s]; Q['flat' + s] = near.fl || near['fl' + s] || (ar[1][1] < 8 && !(G.held && !Q['open' + s]) ? 1 : 0); if (near.wall || near['wall' + s]) Q['wall' + s] = 1; if (G.T.palmBack) Q['back' + s] = 1;
    });
    SD.forEach(function (s) {
      var a = Q['an' + s], h = Q['hp' + s], w_ = Q['wr' + s], so = Q['so' + s], r;
      if (a[1] < 5.5) { r = ik3(h, [a[0], 5.5, a[2]], LEN.th, LEN.sh, sub(Q['kn' + s], lerp(h, a, .5))); Q['kn' + s] = r.m; Q['an' + s] = r.e; var tv = sub(Q['toe' + s], a); Q['toe' + s] = add(r.e, tv); }
      if (w_[1] < 3.5) { r = ik3(so, [w_[0], 3.5, w_[2]], LEN.ua, LEN.fa, sub(Q['el' + s], lerp(so, w_, .5))); Q['el' + s] = r.m; Q['wr' + s] = r.e; }
    });
    SD.forEach(function (s, i) { var m = function (q) { return q['pm' + s] || (q.pm ? [q.pm[0], q.pm[1], i ? -q.pm[2] : q.pm[2]] : null); }, x = m(pa), y = m(pb); if (x && y) { var v = lerp(x, y, w); if (len(v) > .05) Q['pm' + s] = nrm(v); } });
    SD.forEach(function (s, i) { var m = function (q) { return q['wd' + s] || (q.wd ? [q.wd[0], q.wd[1], i ? -q.wd[2] : q.wd[2]] : null); }, x = m(pa), y = m(pb); if (x && y) Q['wd' + s] = nrm(lerp(x, y, w)); });
    if (near.gb) Q.grab = 1; holdOn(Q, G); return Q;
  }

  /* ---------- elbows bend only the way a real one can ----------
     The hand stays where it is. If the forearm folds in a direction the shoulder can't turn to (forward with the arm overhead, say),
     the elbow swings round the shoulder-to-hand line by the smallest angle that fixes it. An elbow also stops folding at about 154 degrees. */
  function sst(x, a, b) { x = clamp1((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function swing(a, b, p) { var ax = cross(a, b), sn = len(ax), c = dot(a, b); if (sn < 1e-5) return p; ax = mul(ax, 1 / sn); return add(add(mul(p, c), cross(ax, p), sn), ax, dot(ax, p) * (1 - c)); }
  function foldOff(so, el, wr, u, f, o) {   // degrees between the way the forearm folds and the middle of what the shoulder allows
    var h = nrm(sub(el, so)), fa = nrm(sub(wr, el)), up = dot(h, u), c = perp(fa, h); if (len(c) < .03) return 0;
    var r1 = nrm(perp(swing(mul(u, -1), h, f), h)), tv = add(add(add(mul(u, 24), f, 22 - 40 * sst(up, 0, .85)), o, -16), h, -27), r2 = perp(tv, h); r2 = len(r2) < .05 ? r1 : nrm(r2);
    var w = sst(up, -.7, -.1) * (1 - sst(-dot(h, f), .25, .75) * (1 - sst(up, .2, .6))), ref = nrm(perp(add(mul(r1, 1 - w), r2, w), h));
    return Math.acos(clamp1(dot(nrm(c), ref), -1, 1)) * 180 / Math.PI;
  }
  function elbows(Q, G, k) {
    var rs = nrm(perp(Q.rs || Q.rh, nrm(Q.u))), cv = (Q.P.cv === undefined ? G.cv * k : Q.P.cv) * Math.PI / 180, fr0 = nrm(cross(nrm(Q.u), rs)), u = nrm(add(mul(nrm(Q.u), Math.cos(cv)), fr0, Math.sin(cv))), f = nrm(cross(u, rs)), free = G.x3 && G.x3.elbow === 'free';
    SD.forEach(function (s, i) {
      var g = i ? -1 : 1, so = Q['so' + s], el = Q['el' + s], wr = Q['wr' + s], h = nrm(sub(el, so)), fv = sub(wr, el), fl = len(fv), fa = nrm(fv), c = dot(h, fa), MX = -.9;
      if (c < MX) { var pp = perp(fa, h); if (len(pp) > .01) { fa = nrm(add(mul(h, MX), nrm(pp), Math.sqrt(1 - MX * MX))); wr = add(el, fa, fl); Q['wr' + s] = wr; } }
      if (free || Q.barBack || G.T.elbow === 'free') return;
      var o = mul(rs, g), LIM = 112, d0 = foldOff(so, el, wr, u, f, o); if (d0 <= LIM) return;
      var ax = nrm(sub(wr, so)), v = sub(el, so), best = 0, t;
      for (t = 4; t <= 180 && !best; t += 4) for (var q = -1; q <= 1; q += 2) { var e2 = add(so, rmul(axang(ax, q * t * Math.PI / 180), v)); if (foldOff(so, e2, wr, u, f, o) <= LIM) { best = q * t; break; } }
      if (G.dbg) G.dbg(s, best);
      if (best) Q['el' + s] = add(so, rmul(axang(ax, best * Math.PI / 180), v));
    });
    if (G.glide) SD.forEach(function (s) {
      var g = G.glide[s]; if (!g) return; var so = Q['so' + s], v = sub(Q['el' + s], so), ax = nrm(sub(Q['wr' + s], so)), x = dot(v, ax), h = len(sub(v, mul(ax, x))), i = clamp1(k, 0, 1) * (g.length - 1), j = Math.min(Math.floor(i), g.length - 2), p = perp(lerp(g[j], g[j + 1], i - j), ax);
      if (len(p) > .15) { p = Q['pl' + s] = nrm(p); Q['el' + s] = add(add(so, ax, x), p, h); }
    });
    return Q;
  }
  function glide(G) {   // where an elbow would snap from one side to another part way through, ease it across instead
    var N = 40, T = { R: [], L: [] }, i, out = null; G.glide = null;
    for (i = 0; i <= N; i++) { var Q = elbows(G.T.mv ? mvJoints(G, i / N) : joints(G, i / N), G, i / N); SD.forEach(function (s) { var so = Q['so' + s], v = sub(Q['el' + s], so), ax = nrm(sub(Q['wr' + s], so)); T[s].push({ p: sub(v, mul(ax, dot(v, ax))), el: Q['el' + s], so: so, wr: Q['wr' + s] }); }); }
    SD.forEach(function (s) {
      var a = T[s], snap = 0; for (i = 1; i <= N; i++) snap = Math.max(snap, len(sub(a[i].el, a[i - 1].el)) - len(sub(a[i].so, a[i - 1].so)) - len(sub(a[i].wr, a[i - 1].wr)));
      var hs = a.map(function (q) { return len(q.p); }), hi = Math.max.apply(null, hs), lo = Math.min.apply(null, hs); if (snap < 4 && !(lo < 3 && hi > 5)) return; out = out || {}; var W = snap < 4 ? 2 : 7;   // a nearly straight arm keeps the direction it bent in
      var d = a.map(function (q, i) { if (hs[i] >= 2.5 || hi < 5) return nrm(q.p); for (var j = 1; j <= N; j++) for (var g = -1; g <= 1; g += 2) if (hs[i + g * j] >= 2.5) return nrm(a[i + g * j].p); return nrm(q.p); });
      out[s] = d.map(function (_, i) { var m = [0, 0, 0]; for (var j = -W; j <= W; j++) { var q = clamp1(i + j, 0, N); m = add(m, d[q], 1 - Math.abs(j) / (W + 1)); } return nrm(m); });
    });
    G.glide = out;
  }

  /* ---------- joints -> bone matrices ---------- */
  function bone(R, anchorRest, anchorNow, ax, s) {   // rotate (and stretch along ax by s) about a rest point, then move it into place
    var A = R; if (s && Math.abs(s - 1) > 1e-3) { var k = s - 1, S = [0, 1, 2].map(function (j) { return [ax[0] * ax[j] * k + (j === 0 ? 1 : 0), ax[1] * ax[j] * k + (j === 1 ? 1 : 0), ax[2] * ax[j] * k + (j === 2 ? 1 : 0)]; }); A = rmm(R, S); }
    return { R: A, t: sub(anchorNow, rmul(A, anchorRest)), q: R };
  }
  function at(B, p) { return add(rmul(B.R, p), B.t); }
  function neutralAxis(d, fv) { return fv ? [-1, 0, 0] : [d[1], -d[0], 0]; }   // little-finger side when the thumb points up or forward
  function gripAxis(mode, d, s, Q, fv) {
    var z = s === 'R' ? 1 : -1;
    if (mode === 'n') return fv ? [-1, 0, 0] : neutralAxis(d);
    return [0, 0, mode === 's' ? -z : z];
  }
  /* ---------- wrists that turn during the rep ----------
     A move can say which way the palm faces ('pm' in a pose, or a PALM3 line); 'press' turns it from facing in at the shoulder to facing forward at lockout. */
  function palmAt(G, Q, s, sg, so, wr, k) {
    var t = G.palm, i, w; if (Q['pm' + s]) return Q['pm' + s]; if (!t) return null;
    if (t === 'press') { w = sst(.55, .97, len(sub(wr, so)) / (LEN.ua + LEN.fa)); var f = nrm(cross(nrm(Q.u), nrm(Q.rs || Q.rh))); if (Math.abs(Q.u[1]) < .4) f = nrm(Q.u[0] < 0 ? mul(Q.u, -1) : Q.u); return nrm(add(mul(f, w), [0, 0, -sg], 1 - w)); }
    for (i = 0; i < t.length - 2 && k > t[i + 1][0]; i++); w = sst(t[i][0], t[i + 1][0], k); var v = lerp(t[i][1], t[i + 1][1], w); return nrm([v[0], v[1], v[2] * sg]);
  }
  function bellDir(Q, s) { var p = Q['palm' + s]; return p ? nrm([-p[0] * .65, -.4, -p[2] * .65]) : null; }   // the bell sits on the back of the forearm
  function palmAxis(G, Q, s, sg, so, wr, d, k) { var p = palmAt(G, Q, s, sg, so, wr, k); if (!p) return null; Q['palm' + s] = p; var c = mul(cross(p, d), sg); return len(c) < .12 ? null : nrm(c); }
  function pose(G, k) {
    var Q = elbows(G.T.mv ? mvJoints(G, k) : joints(G, k), G, k), T = G.T, B = {}, ID = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    var pelF = function (u, r) { r = nrm(perp(r, u)); return [cross(u, r), u, r]; };   // columns: forward, up, right
    var tl = len(sub(RJ.uaR, [0, 0, RJ.uaR[2]])), restTor = (RJ.uaR[1] - RJ.root[1]), sT = len(sub(Q.sho, Q.hip)) / restTor;
    var cur = (Q.P.cv === undefined ? G.cv * k : Q.P.cv) * Math.PI / 180, Rp = pelF(Q.u, Q.rh), Rc = pelF(Q.u, Q.rs); if (cur) { Rp = rmm(axang([0, 0, 1], cur), Rp); Rc = rmm(axang([0, 0, 1], -cur), Rc); }
    B.pel = bone(Rp, RJ.root, Q.hip, [0, 1, 0], sT); B.sp1 = B.pel;
    var R2 = rslerp(Rp, Rc, .5), p2 = at(B.pel, RJ.sp2); B.sp2 = bone(R2, RJ.sp2, p2, [0, 1, 0], sT);
    B.ch = bone(Rc, RJ.ch, at(B.sp2, RJ.ch), [0, 1, 0], sT);
    // neck and head
    var hu = Q.head || Q.u; if (Q.lie) hu = nrm(add(Q.u, [0, T.prone ? 0 : .12, 0]));
    var restHd = nrm(sub(RJ.top, RJ.hd)), Rh = pelF(hu, Q.rs), Rn = rslerp(Rc, Rh, .5);
    B.nk = bone(Rn, RJ.nk, at(B.ch, RJ.nk)); B.hd = bone(Rh, RJ.hd, at(B.nk, RJ.hd));
    SD.forEach(function (s, i) {
      var sg = i ? -1 : 1, E = REST[s], hp = at(B.pel, RJ['hp' + s]), kn = Q['kn' + s], an = Q['an' + s];
      // ---- leg
      var td = sub(kn, hp), tL = len(td); td = nrm(td); var sd = sub(an, kn), sL = len(sd); sd = nrm(sd);
      var rp = nrm(perp(Rp[2], td)), c = mul(cross(td, sd), -1), cl = len(c), hz = rp; if (cl > .05 && dot(c, rp) > -.2) hz = nrm(add(mul(rp, .22), c, 1));
      var Rt = rmm(frame(td, hz), rt(frame(E.td, [0, 0, 1]))), Rs = rmm(frame(sd, hz), rt(frame(E.sd, [0, 0, 1])));
      B['th1' + s] = bone(rslerp(Rp, Rt, .62), RJ['hp' + s], hp, E.td, 1); B['th2' + s] = bone(Rt, RJ['hp' + s], hp, E.td, tL / E.tl);
      B['sk' + s] = bone(Rs, RJ['kn' + s], kn, E.sd, sL / E.sl);
      var fd = nrm(sub(Q['toe' + s], an)), fr = Math.abs(dot(fd, hz)) > .9 ? rp : hz, Rft = rmm(frame(fd, fr), rt(frame(E.ft, [0, 0, 1]))); B['ft' + s] = bone(Rft, RJ['an' + s], an);
      var ball_ = at(B['ft' + s], RJ['toe' + s]), pitch = rmul(Rft, [1, 0, 0]), Rto = Rft;   // toes stay flat on the floor when the heel comes up
      if (ball_[1] - (G.floor || 0) < 7 && pitch[1] < -.12 && !T.noFloor) Rto = rmm(rmin(pitch, nrm([pitch[0], 0, pitch[2]])), Rft);
      B['to' + s] = bone(Rto, RJ['toe' + s], ball_);
      // ---- collar bone lifts as the arm goes up
      var so0 = at(B.ch, RJ['ua' + s]), wr = Q['wr' + s], el = Q['el' + s];
      var off = sub(so0, Q['so' + s]), aim = nrm(sub(el, Q['so' + s])), el0 = dot(aim, Rc[1]), lift = sst(-.35, 1, el0) * 5.2 + (Q.P.shr2 || 0) * 1.0, fwd = clamp1(dot(aim, Rc[0]), -1, 1) * 1.6 + (Q.P.pro || 0);
      var so = add(add(so0, Rc[1], lift), Rc[0], fwd); so = add(so, Rc[2], -sg * lift * .45);
      var cl0 = at(B.ch, RJ['cl' + s]), Rcl = rmm(rmin(nrm(sub(so0, cl0)), nrm(sub(so, cl0))), Rc); B['cl' + s] = bone(Rcl, RJ['cl' + s], cl0);
      // ---- arm: keep the wrist where the pose wants it
      var pole = sub(el, lerp(Q['so' + s], wr, .5)); if (Q['pl' + s]) pole = add(pole, Q['pl' + s], 2); else if (len(pole) < .6) pole = add(mul(Rc[0], -1), Rc[1], -.3);
      var r = ik3(so, wr, LEN.ua, LEN.fa, pole); el = r.m; wr = r.e;
      var ud = nrm(sub(el, so)), fdr = nrm(sub(wr, el)), cx = cross(ud, fdr), bend = Math.asin(clamp1(len(cx), 0, 1)) * 180 / Math.PI; if (dot(ud, fdr) < 0) bend = 180 - bend;
      var fb, bs = G.best && G.best[s]; if (bs) fb = rmul(rmin(bs.ud, ud), bs.hg); else fb = rmul(rmin(mul(Rc[1], -1), ud), Rc[2]);
      var kb = sst(6, 26, bend), hg = bend > 4 ? nrm(add(mul(fb, 1 - kb), nrm(cx), kb)) : fb; hg = nrm(perp(hg, ud));
      if (G.scan) { G.scan[s].push({ ud: ud, hg: nrm(cx), bend: bend }); }
      var Ru = rmm(frame(ud, hg), rt(frame(E.ud, E.hg))), Rmin = rmm(rmin(rmul(Rc, E.ud), ud), Rc), Rf = rmm(frame(fdr, hg), rt(frame(E.fd, E.hg)));
      B['sh' + s] = bone(rslerp(Rcl, Rmin, .5), RJ['ua' + s], so); B['ua1' + s] = bone(rslerp(Rmin, Ru, .4), RJ['ua' + s], so); B['ua2' + s] = bone(Ru, RJ['ua' + s], so, E.ud, len(sub(el, so)) / E.ul);
      B['fa1' + s] = bone(Rf, RJ['el' + s], el, E.fd, len(sub(wr, el)) / E.fl);
      // ---- hand: palm flat on the floor, or closed around whatever it holds
      var hd, ga, flat = Q['flat' + s] !== undefined ? Q['flat' + s] : (!G.held || (G.o.one && i)) && wr[1] < 14 && !Q.lie && !G.restH && Q.u[1] < .75, fist = 0, Rhd;
      if (Q['wall' + s]) { fist = 0; hd = nrm(perp(add(fdr, [0, 1.6, 0]), [Q.wallN || 1, 0, 0])); ga = [0, 0, sg]; }
      else if (flat) { hd = nrm(perp(Math.abs(fdr[1]) < .4 ? fdr : Q.u, [0, 1, 0])); if (Math.abs(Q.u[1]) > .92) hd = [1, 0, 0]; hd = nrm(add(hd, [0, -.12, 0])); ga = [0, 0, sg]; if (Q['back' + s]) { hd = mul(hd, -1); hd[1] = -.1; ga = [0, 0, -sg]; } }
      else if (G.held && !(G.o.one && i) && !Q['open' + s] || Q.grab || G.bars) { fist = 1; hd = fdr; ga = palmAxis(G, Q, s, sg, so, wr, fdr, k) || G.ax ? palmAxis(G, Q, s, sg, so, wr, fdr, k) || G.ax(s, fdr, Q, B) : gripAxis(G.o.grip, fdr, s, Q, Q.fv); if (G.wristUp) hd = nrm(add(fdr, G.wristUp, .5)); if (Q['wd' + s]) hd = Q['wd' + s]; }
      else { hd = fdr; ga = null; fist = Q.P.fist === undefined ? .4 : Q.P.fist; }
      if (Q['ga' + s]) { fist = 1; ga = Q['ga' + s]; }
      if (ga) { if (len(perp(ga, hd)) < .25) ga = rmul(Rf, RJ['ga' + s]); Rhd = rmm(frame(hd, ga), rt(frame(E.hd, RJ['ga' + s]))); } else Rhd = rmm(rmin(rmul(Rf, E.hd), nrm(add(hd, rmul(Rf, E.hd), .5))), Rf);
      B['ha' + s] = bone(Rhd, RJ['wr' + s], wr); B['fa2' + s] = bone(rslerp(Rf, rmm(rmin(rmul(Rhd, E.fd), fdr), Rhd), .55), RJ['el' + s], el, E.fd, len(sub(wr, el)) / E.fl);
      Q['fist' + s] = fist; Q['so' + s] = so; Q['el' + s] = el; Q['wr' + s] = wr; Q['grip' + s] = at(B['ha' + s], RJ['gc' + s]); Q['gax' + s] = nrm(rmul(Rhd, RJ['ga' + s])); Q['hd' + s] = nrm(rmul(Rhd, E.hd)); Q['hp' + s] = hp;
    });
    Q.B = B; return Q;
  }

  /* ---------- equipment ---------- */
  var C = { pad: [.16, .17, .19], steel: [.66, .69, .73], dark: [.12, .125, .135], plate: [.15, .16, .18], hub: [.62, .65, .69], post: [.36, .39, .43], cable: [.32, .34, .37], band: [.93, .62, .12], box: [.62, .50, .36], kb: [.17, .18, .2], ball: [.27, .45, .66], wall: [.80, .82, .85], mat: [.36, .42, .50] };
  function box(L, c, h, col, R) { L.push({ g: 'box', c: c, h: h, col: col, R: R }); }
  function cyl(L, a, b, r, col, r2) { L.push({ g: 'cyl', a: a, b: b, r: r, col: col }); }
  function ball(L, c, r, col) { L.push({ g: 'sph', c: c, r: r, col: col }); }
  function dumb(L, c, ax, k) { k = k || 1; ax = nrm(ax); cyl(L, add(c, ax, -7 * k), add(c, ax, 7 * k), 1.35, C.steel);
    [-1, 1].forEach(function (g) { cyl(L, add(c, ax, g * 5.6 * k), add(c, ax, g * 8.2 * k), 5.6 * k, C.dark); cyl(L, add(c, ax, g * 8.2 * k), add(c, ax, g * 11.6 * k), 5.0 * k, C.plate); cyl(L, add(c, ax, g * 11.6 * k), add(c, ax, g * 12 * k), 2.1 * k, C.hub); }); }
  function kbell(L, c, d) { d = nrm(d); var b = add(c, d, 10.5), s = nrm(Math.abs(d[2]) > .9 ? [1, 0, 0] : cross(d, cross([0, 0, 1], d))); ball(L, b, 7.4, C.kb); cyl(L, add(c, s, -4.6), add(c, s, 4.6), 1.3, C.steel); cyl(L, add(c, s, -4.6), add(add(b, s, -5.4), d, -3.6), 1.3, C.steel); cyl(L, add(c, s, 4.6), add(add(b, s, 5.4), d, -3.6), 1.3, C.steel); }
  function barbell(L, c, ax, r, half) { half = half || 66; ax = nrm(ax); cyl(L, add(c, ax, -half), add(c, ax, half), 1.15, C.steel); [-1, 1].forEach(function (g) { cyl(L, add(c, ax, g * (half - 17)), add(c, ax, g * (half - 12.5)), r, C.dark); cyl(L, add(c, ax, g * (half - 12.4)), add(c, ax, g * (half - 8.5)), r * .84, C.plate); cyl(L, add(c, ax, g * (half - 8.5)), add(c, ax, g * (half - 7.6)), 2.6, C.hub); }); }
  function gear(G, Q) {
    var X0 = G.T.x3 || {}; if (X0.only) { var L0 = []; X0.only(L0, Q, G); return L0; }
    var T = G.T, L = [], o = G.o, n = G.n, J = Q.J, gR = Q.gripR, gL = Q.gripL, mid = lerp(gR, gL, .5), hR = !(T.fv && T.uni === 'one' && 0), X = T.x3 || {};
    var hands = o.one || (T.uni === 'alt' && Q.P.hand2) ? ['R'] : ['R', 'L'];
    (T.eq || []).forEach(function (q) {
      var P0 = q.at && J ? FIG.anchor(J, q.at) : null, h, a, b; if (P0 && !T.fv) P0 = w2(P0, 0);
      switch (q.k) {
        case 'db': case 'dbF': case 'dbL':
          if (q.at === 'hand2') { if (T.uni === 'alt' && !(Q.P.hand2)) return; dumb(L, gL, Q.gaxL); return; }
          if (q.at && q.at !== 'hand' && q.at !== 'wr') {
            if (typeof q.at !== 'string') { (T.uni ? [-1] : [1, -1]).forEach(function (g) { if (/close-grip push/.test(n)) { if (g > 0) dumb(L, [P0[0], 6, 0], [0, 0, 1], 1.1); } else dumb(L, [P0[0], P0[1] < 12 ? 6 : P0[1], P0[1] < 12 ? g * Math.abs(gR[2]) : 0], P0[1] < 12 ? [0, 0, 1] : [0, 0, 1]); }); return; }
            if (q.at === 'hip') { dumb(L, add(Q.hip, add([0, 0, 0], perp(FRONT(Q), Q.u)), 13), [0, 0, 1], 1.1); return; }
            if (q.at === 'toe' || q.at === 'ank') { a = lerp(Q.toeR, Q.toeL, .5); b = lerp(Q.anR, Q.anL, .5); h = nrm(sub(b, lerp(Q.knR, Q.knL, .5))); dumb(L, add(lerp(a, b, .45), h, 6), h, 1); return; }
          }
          if (o.both) { var mh = lerp(Q.hdR, Q.hdL, .5); if (G.hug) dumb(L, add(mid, Q.u, 1), Q.u, 1.12); else if (G.dbUp) dumb(L, add(mid, G.dbUp[0]), G.dbUp[1], 1.12); else { h = Math.abs(mh[1]) > .75 || /swing/.test(n) ? nrm(mh) : [0, 1, 0]; dumb(L, add(mid, h, h === mh ? 7 : /swing/.test(n) ? 7 : 0), h, 1.12); } return; }
          hands.forEach(function (s) { if (q.side && ((q.side === 'l') !== (s === 'R'))) return; if (/plate/.test(n)) cyl(L, add(Q['grip' + s], [0, 0, -1.6]), add(Q['grip' + s], [0, 0, 1.6]), 9, C.plate); else if (G.mach) cyl(L, add(Q['grip' + s], [0, 0, -6]), add(Q['grip' + s], [0, 0, 6]), 1.7, C.dark); else dumb(L, Q['grip' + s], Q['gax' + s]); }); return;
        case 'dbMid': if (G.hug) { dumb(L, add(mid, Q.u, 1), Q.u, 1.12); return; } dumb(L, G.dbUp ? add(mid, G.dbUp[0]) : mid, G.dbUp ? G.dbUp[1] : /woodchop/.test(n) ? sub(gR, gL) : [0, 1, 0], 1.12); return;
        case 'kb': if (G.hug) { kbell(L, add(mid, Q.u, 6), mul(Q.u, -1)); return; } if (q.at === 'sho') { [gR, gL].forEach(function (g) { kbell(L, g, [-.35, -.8, 0]); }); return; }
          if (o.one || G.hz > 9) { hands.forEach(function (s) { if (o.one && s === 'L') return; kbell(L, Q['grip' + s], /press|clean|jerk|snatch|squat|thruster/.test(n) && Q['hd' + s][1] > .2 ? bellDir(Q, s) || [-.6, -.4, 0] : nrm(add(Q['hd' + s], [0, -.6, 0]))); }); } else kbell(L, mid, nrm(add(lerp(Q.hdR, Q.hdL, .5), [0, -.35, 0]))); return;
        case 'plate':
          if (T.fv) { if (/plate/.test(n)) { cyl(L, add(mid, [-1.5, 0, 0]), add(mid, [1.5, 0, 0]), 10, C.plate); return; } hands.forEach(function (s) { kbell(L, Q['grip' + s], nrm(add(Q['hd' + s], [0, -.5, 0]))); }); return; }
          if (q.at === 'hand') { if (/plate/.test(n) && !/smith/.test(n)) { cyl(L, add(mid, [0, 0, -1.7]), add(mid, [0, 0, 1.7]), 11, C.plate); return; }
            if (/landmine|t-bar|long bar|meadows/.test(n)) { cyl(L, mid, [mid[0] + 95, 3, 0], 1.3, C.steel); cyl(L, add(mid, [7, -4, 0]), add(mid, [10, -4.2, 0]), 12, C.dark); return; }
            if (G.mach) { [1, -1].forEach(function (g) { cyl(L, [mid[0], mid[1], g * (G.hz - 7)], [mid[0], mid[1], g * (G.hz + 7)], 1.7, C.dark); }); return; }
            if (o.one) { barbell(L, gR, [0, 0, 1], 9, 40); return; }
            if (/trap bar/.test(n)) { [gR, gL].forEach(function (g) { cyl(L, add(g, [-20, 0, 0]), add(g, [20, 0, 0]), 1.3, C.steel); }); [-20, 20].forEach(function (x) { cyl(L, add(gR, [x, 0, 0]), add(gL, [x, 0, 0]), 1.3, C.steel); }); [1, -1].forEach(function (g) { cyl(L, [mid[0], mid[1], g * Math.abs(gR[2])], [mid[0], mid[1], g * 62], 1.3, C.steel); cyl(L, [mid[0], mid[1], g * 46], [mid[0], mid[1], g * 51], 13, C.dark); }); return; }
            barbell(L, [mid[0], mid[1], 0], [0, 0, 1], Math.max(9.5, (q.r || 10) * 1.32), /curl|ez|skull|tricep|cambered/.test(n) ? 50 : 66); return; }
          h = add(P0 || [0, 0, 0], [q.dx || 0, -(q.dy || 0), 0]);
          if (q.at === 'trap') { h = Q.barBack ? lerp(gR, gL, .5) : at(Q.B.ch, add(RJ.nk, [-9.5, -5.5, 0])); }
          if (q.at === 'sho') h = mid;
          if (q.at === 'hip') h = add(Q.hip, FRONT(Q), 13);
          barbell(L, h, q.at === 'hip' ? [0, 0, 1] : nrm(sub(gR, gL)), (q.r || 10) * 1.35); return;
        case 'plateMid': if (/ball|medicine/.test(n)) ball(L, mid, 9, C.ball); else if (/dumbbell/.test(n)) dumb(L, mid, [0, 0, 1], 1.05); else if (/kettlebell/.test(n)) kbell(L, add(mid, [0, 3, 0]), [0, -1, 0]); else cyl(L, add(mid, [-1.6, 0, 0]), add(mid, [1.6, 0, 0]), 11, C.plate); return;
        case 'ball': if (/roll/.test(n)) { if (/barbell/.test(n)) barbell(L, [mid[0], 12, 0], [0, 0, 1], 11.5, 52); else { cyl(L, [mid[0], 9, -3], [mid[0], 9, 3], 9, C.dark); cyl(L, [mid[0], 9, -3.4], [mid[0], 9, 3.4], 5, C.band); cyl(L, [mid[0], 9, -15], [mid[0], 9, 15], 1.5, C.steel); } return; } ball(L, mid, 10, C.ball); return;
        case 'barF': if (o.one || T.uni === 'one') barbell(L, [gR[0], gR[1], 0], [0, 0, 1], 12, 64); else barbell(L, mid, sub(gR, gL), 12, 64); return;
        case 'grip': cyl(L, add(mid, nrm(sub(gR, gL)), -26), add(mid, nrm(sub(gR, gL)), 26), 1.4, C.steel); return;
        case 'cable': case 'cable2': h = [q.to[0] - 150, FY - q.to[1], 0]; if (/pallof/.test(n)) h = [G.px || (G.px = mid[0]), 74, -82]; if (q.k === 'cable2') { cyl(L, gL, [h[0], h[1], -9], .55, C.cable); return; }
          if (o.one || T.uni) { cyl(L, gR, [h[0], h[1], T.uni === 'alt' ? 9 : 6], .55, C.cable); cyl(L, add(gR, Q.gaxR, -5), add(gR, Q.gaxR, 5), 1.4, C.dark); }
          else { if (/rope/.test(n)) { var tip = add(mid, nrm(sub(h, mid)), 9); cyl(L, gR, tip, 1.2, C.pad); cyl(L, gL, tip, 1.2, C.pad); cyl(L, tip, h, .55, C.cable); } else { var r2 = nrm(sub(gR, gL)); cyl(L, add(gR, r2, 5), add(gL, r2, -5), 1.35, C.steel); cyl(L, mid, h, .55, C.cable); } }
          ball(L, h, 2.6, C.steel); if (q.post || !(T.eq || []).some(function (e) { return e.k === 'rect' && e.h > 26 && Math.abs(e.x + e.w / 2 - q.to[0]) < 26; })) tower(L, h); return;
        case 'cableF': var tp = T.top ? function (g) { return [Q.sho[0], 16, g * 92]; } : null; if (q.side !== 'r') { a = tp ? tp(1) : [6, FY - q.l[1], -(q.l[0] - 150) * .9]; cyl(L, gR, a, .55, C.cable); tower(L, a, 1); } if (q.side !== 'l' && !o.one) { a = tp ? tp(-1) : [6, FY - q.r[1], -(q.r[0] - 150) * .9]; cyl(L, gL, a, .55, C.cable); tower(L, a, -1); } return;
        case 'band': case 'bandF': case 'bandH':
          if (q.k === 'bandH') { cyl(L, gR, gL, .9, C.band); return; }
          a = q.at === 'trap' ? add(Q.sho, [0, 6, 0]) : null;
          ['R', 'L'].forEach(function (s, i) { if (T.fv && ((s === 'R' && q.side === 'r') || (s === 'L' && q.side === 'l'))) return; var to = T.fv ? (i ? q.r : q.l) : q.to, e = to === 'feet' ? lerp(Q['an' + s], Q['toe' + s], .6) : T.fv ? [4, FY - to[1], -(to[0] - 150)] : [to[0] - 150, FY - to[1], i ? -3 : 3], st = a ? add(a, [0, 0, i ? -13 : 13]) : q.at && q.at !== 'hand' && !T.fv ? (q.at === 'ank' ? Q['an' + s] : q.at === 'kn' ? Q['kn' + s] : Q['grip' + s]) : Q['grip' + s]; if (o.one && i) return; cyl(L, st, e, .95, C.band); }); return;
        case 'barTo': cyl(L, add(mid, nrm([q.to[0] - 150 - mid[0], FY - q.to[1] - mid[1], 0]), -5), [q.to[0] - 150, Math.max(2, FY - q.to[1]), 0], 1.4, C.steel); h = nrm([q.to[0] - 150 - mid[0], FY - q.to[1] - mid[1], 0]); cyl(L, add(mid, h, 11), add(mid, h, 15), 13, C.dark); return;
        case 'roller': ['R', 'L'].forEach(function (s, i) { h = q.at === 'ank' ? Q['an' + s] : q.at === 'kn' ? Q['kn' + s] : Q['an' + s]; var off = (q.dy || 0) > 0 && Q.J ? -(q.dy || 0) * 1.7 : -(q.dy || 0); h = add(h, [(q.dx || 0) * 1.3, off, 0]); cyl(L, add(h, [0, 0, -8]), add(h, [0, 0, 8]), (q.r || 6) * .95, C.pad); }); a = q; return;
        case 'plat': h = lerp(lerp(Q.anR, Q.anL, .5), lerp(Q.toeR, Q.toeL, .5), .5); a = nrm(sub(lerp(Q.toeR, Q.toeL, .5), lerp(Q.anR, Q.anL, .5))); b = (q.ang || 0) * Math.PI / 180; a = [Math.cos(b), -Math.sin(b), 0]; var nr = [-a[1], a[0], 0], sd = sub(lerp(Q.knR, Q.knL, .5), h); if (dot(nr, sd) > 0) nr = mul(nr, -1); var fp = 6.5; SD.forEach(function (s, i) { if (i && G.oneLeg) return; fp = Math.max(fp, dot(sub(Q['toe' + s], h), nr) + 6, dot(sub(Q['an' + s], h), nr) + 8.5); }); box(L, add(h, nr, fp), [q.len || 24, 2.2, 30], C.post, [a, nrm(cross([0, 0, 1], a)), [0, 0, 1]]); return;
        case 'padline': var u = Q.u, bk = mul(FRONT(Q), (q.off || 15) > 0 ? -1 : 1), of = Math.abs(q.off || 15) < 13 ? 13.5 : Math.abs(q.off || 15), s0 = q.s0 === undefined ? -6 : q.s0, s1 = q.s1 === undefined ? 62 : q.s1; of = Math.max(of, 14.5);
          h = add(add(Q.hip, bk, of), u, (s0 + s1) / 2); box(L, h, [(s1 - s0) / 2, 2.6, 13], C.pad, [u, bk, cross(u, bk)]);
          if (q.post) [s0 + 6, s1 - 8].forEach(function (v) { a = add(add(Q.hip, bk, of + 3), u, v); if (a[1] > 4) cyl(L, a, [a[0], 0, 0], 1.7, C.post); }); return;
        case 'swiss': ball(L, [q.x - 150, FY - q.y, 0], q.r, C.ball); return;
        case 'line': lineEq(L, q, T, G, Q); return;
        case 'rect': rectEq(L, q, T, G); return;
      }
    });
    if (G.tilt) slant(L, Q, G); else if (T.top) { if (!/floor/.test(n) && !/plank/.test(n)) bench(L, G, Q); else if (/floor/.test(n)) box(L, [0, .6, 0], [70, .6, 34], C.mat); }
    if (T.mv) { if (X.gear) X.gear(L, Q, G); return L; }
    var tie = G.held !== 'bar' && !(T.eq || []).some(function (q) { return q.k === 'plate' && q.at === 'trap'; }) ? '' : /reverse band/.test(n) ? 'up' : /with bands?$|^speed box squat/.test(n) ? 'down' : /with chains/.test(n) ? 'chain' : '';   // bands or chains on the ends of a bar
    if (tie) [47, -47].forEach(function (z) { var y; if (tie === 'up') cyl(L, [mid[0], mid[1], z], [mid[0], 186, z], 1.1, C.band); else if (tie === 'down') cyl(L, [mid[0], mid[1], z], [mid[0], 1, z], 1.1, C.band); else { for (y = mid[1] - 3; y > 1; y -= 8.4) { cyl(L, [mid[0], y, z], [mid[0], Math.max(.8, y - 3.4), z], 2, C.steel); cyl(L, [mid[0], y - 4.2, z], [mid[0], Math.max(.8, y - 7.6), z], 1.3, C.steel); } cyl(L, [mid[0] - 12, 1.2, z], [mid[0] + 12, 1.2, z], 1.9, C.steel); } });
    if (/from blocks|^rack pull/.test(n)) { if (G.blk === undefined) { G.blk = 0; var q0 = pose(G, 0); G.blk = [(q0.gripR[0] + q0.gripL[0]) / 2, (q0.gripR[1] + q0.gripL[1]) / 2 - 13.5]; } if (G.blk && G.blk[1] > 3) [59, -59].forEach(function (z) { box(L, [G.blk[0], G.blk[1] / 2, z], [18, G.blk[1] / 2, 9], C.box || C.dark); }); }
    if (/treadmill/.test(n)) { box(L, [4, .5, 0], [66, .5, 21], C.dark); [21, -21].forEach(function (z) { cyl(L, [62, 0, z], [54, 98, z], 2, C.post); cyl(L, [54, 88, z], [18, 84, z], 1.5, C.post); }); box(L, [53, 104, 0], [2, 9, 21], C.dark); }
    if (G.drop) box(L, [0, .6, 0], [92, .6, 34], C.mat);
    if (/\bdips?\b/.test(n) && !/bench/.test(n)) [['R', 1], ['L', -1]].forEach(function (q) { var g = Q['grip' + q[0]]; if (/ring/.test(n)) { cyl(L, add(g, [0, 1, 0]), [g[0], g[1] + 90, g[2]], .6, C.band); cyl(L, add(g, [-6, 0, 0]), add(g, [6, 0, 0]), 1.6, C.box); return; } cyl(L, [g[0] - 26, g[1], g[2]], [g[0] + 26, g[1], g[2]], 1.7, C.steel); [-26, 26].forEach(function (x) { cyl(L, [g[0] + x, g[1], g[2]], [g[0] + x, G.floor || 0, g[2]], 2, C.post); }); });
    if (/hanging|dead hang/.test(n) && !T.fv) { cyl(L, [mid[0], mid[1], -46], [mid[0], mid[1], 46], 1.5, C.steel); [46, -46].forEach(function (z) { cyl(L, [mid[0], mid[1], z], [mid[0], mid[1] + 26, z], 1.6, C.post); }); }
    if (/smith/.test(n)) { var bz = L.filter(function (e) { return e.g === 'cyl' && e.r === 1.15; })[0]; if (bz) { G.sx = G.sx === undefined ? bz.a[0] : G.sx; [46, -46].forEach(function (z) { cyl(L, [G.sx, 0, z], [G.sx, 172, z], 1.8, C.post); }); } }
    if (G.box_ && G.low) box(L, [G.low[0] - 8, (G.low[1] - 13) / 2, 0], [17, (G.low[1] - 13) / 2, 22], /bench|chair/.test(n) ? C.pad : C.box);
    if (G.kneel) box(L, [Q.hip[0], .6, 0], [58, .6, 30], C.mat);
    if (X.gear) X.gear(L, Q, G);
    return L;
  }
  function FRONT(Q) { var r = Q.rh; return nrm(cross(Q.u, r)); }
  function tower(L, h, sg) { var z = h[2] + (sg || 0) * 5, x = h[0] + (sg ? 0 : (h[0] > 0 ? 5 : -5)); box(L, [x, 62, z], [2.4, 62, 2.4], C.post); box(L, [x, 1.2, z], [9, 1.2, 12], C.post); }
  function slant(L, Q, G) {   // incline or decline bench under the back
    var u = Q.u, bk = mul(nrm(cross(u, Q.rh)), -1), c = add(add(Q.hip, bk, 15), u, 30), up_ = G.tilt > 0;
    box(L, c, [up_ ? 34 : 44, 2.8, 13], C.pad, [u, bk, cross(u, bk)]); var e = add(add(Q.hip, bk, 18), u, up_ ? 50 : 52), f = add(add(Q.hip, bk, 18), u, up_ ? 0 : -6);
    [e, f].forEach(function (p) { if (p[1] > 4) { cyl(L, p, [p[0], 1, 0], 2, C.post); box(L, [p[0], 1.2, 0], [2.4, 1.2, 14], C.post); } });
    if (up_) box(L, [Q.hip[0] + 6, Q.hip[1] - 14, 0], [15, 2.8, 13], C.pad);
    else if (!Q.legsUp) { var a = lerp(Q.anR, Q.anL, .5); cyl(L, add(a, [5, 6, -20]), add(a, [5, 6, 20]), 4.6, C.pad); cyl(L, add(a, [5, 6, 0]), add(f, [4, -4, 0]), 1.8, C.post); }
  }
  function bench(L, G, Q) { var top = Q.hip[1] - 12.5 * 1, pr = G.T.prone, x0 = pr ? -46 : -22, x1 = pr ? 28 : 54; if (pr) { x0 = Q.hip[0] - 14; x1 = Q.sho[0] + 8; } else { x0 = Q.sho[0] - 26; x1 = Q.hip[0] + 12; } box(L, [(x0 + x1) / 2, top - 3, 0], [(x1 - x0) / 2, 3, 13], C.pad); [x0 + 12, x1 - 12].forEach(function (x) { cyl(L, [x, top - 5, 0], [x, 1.5, 0], 2, C.post); box(L, [x, 1.2, 0], [2.4, 1.2, 14], C.post); }); }
  function rectEq(L, q, T, G) {
    if (G.drop) { if (q.x > 20) return; }
    if (G.tilt && (q.y > 150 || q.w > 100)) return;
    if (G.kneel && !(q.h > 60)) return;
    var cx = q.x + q.w / 2 - 150, cy = FY - q.y - q.h / 2, hw = q.w / 2, hh = q.h / 2, n = G.n;
    if (T.fv) { if (T.top) return; if (q.c === 'bar' && q.w < 20) { cyl(L, [-3, cy + hh, -cx], [-3, 1, -cx], 2, C.post); box(L, [-3, 1.2, -cx], [12, 1.2, 3], C.post); return; }
      if (q.h > 60) { box(L, [-14, cy, -cx], [4, hh, hw], C.pad); return; } box(L, [q.y > 150 && q.w > 90 ? 0 : 4, cy, -cx], [q.h > 24 ? 14 : 16, hh, hw * (q.w > 60 ? .62 : 1)], q.h > 24 ? C.box : C.pad); return; }
    if (q.y >= FY - 8 && q.w > 100) { box(L, [cx, .7, 0], [hw, .7, 34], C.mat); return; }
    if (q.y < 14 && q.h > 120 && q.c === 'pad' && /smith/.test(n)) return;
    if (q.y < 14 && q.h > 120 && q.c === 'pad' && /wall|tibialis/.test(n)) { box(L, [cx, 66, 0], [hw * .6, 66, 66], C.wall); return; }
    if (/hip thrust/.test(n) && q.h > 26) { var ty = cy + hh; box(L, [cx + hw - 13, ty - 3, 0], [13, 3, 46], C.pad); [30, -30].forEach(function (z) { cyl(L, [cx + hw - 13, ty - 5, z], [cx + hw - 13, 1, z], 2, C.post); box(L, [cx + hw - 13, 1.2, z], [11, 1.2, 2.4], C.post); }); return; }
    if (/push-?up/.test(n) && q.h < 12 && q.c === 'pad') { box(L, [cx, cy, 0], [hw * .62, hh, 40], C.pad); return; }
    if (q.c === 'bar' || q.c === 'cab') { if (q.w <= 9) { cyl(L, [cx, cy + hh, 0], [cx, Math.max(1, cy - hh), 0], 2, C.post); if (cy - hh < 5) box(L, [cx, 1.2, 0], [2.6, 1.2, 15], C.post); } else box(L, [cx, cy, 0], [hw, hh, 9], C.post); return; }
    if (q.c === 'post') { box(L, [cx, cy, 0], [hw, hh, 18], C.box); return; }
    if (q.h > 26 && q.w > 26) { box(L, [cx, cy, 0], [hw, hh, 24], C.box); return; }
    if (q.h > 26 && q.w >= 18) { box(L, [cx, cy, 0], [hw, hh, 11], C.post); return; }   // weight stack
    if (q.y + q.h >= FY - 1 && q.w > 26) { box(L, [cx, cy, 0], [hw, hh, 26], C.box); return; }   // step or block
    box(L, [cx, cy, 0], [hw, hh, q.w < 16 && q.h > 30 ? 14 : 14], C.pad);
  }
  function lineEq(L, q, T, G, Q) {
    var a = q.a, b = q.b, n = G.n;
    if (T.fv) { cyl(L, [0, FY - a[1], -(a[0] - 150)], [0, FY - b[1], -(b[0] - 150)], Math.max(1.3, q.w * .34), q.c === 'bar' ? C.steel : C.post); return; }
    if (Math.abs(a[1] - b[1]) < 3 && Q.J && Math.abs((a[1] + b[1]) / 2 - Q.J.wr[1]) < 14 && !/smith/.test(n)) { var x = Q.gripR[0], y = Q.gripR[1]; cyl(L, [x, y, -44], [x, y, 44], 1.4, C.steel); [44, -44].forEach(function (z) { cyl(L, [x, y, z], [x, 0, z], 2, C.post); }); return; }
    var vert = Math.abs(a[0] - b[0]) < 6; if (/smith/.test(n) && vert) return; if (/inverted row|mid row/.test(n) && vert) return;
    if (/dip|l-sit|hanging|parallel/.test(n) || /preacher/.test(n) && q.c === 'bar' && vert) return;
    if (q.c === 'pad' && q.w >= 5) { var pa = [a[0] - 150, FY - a[1], 0], pb = [b[0] - 150, FY - b[1], 0], dv = nrm(sub(pb, pa)); box(L, lerp(pa, pb, .5), [len(sub(pb, pa)) / 2, q.w * .4, 15], C.pad, [dv, nrm(cross([0, 0, 1], dv)), [0, 0, 1]]); return; }
    [1, -1].forEach(function (g) { cyl(L, [a[0] - 150, FY - a[1], g * (vert ? 38 : 17)], [b[0] - 150, FY - b[1], g * (vert ? 38 : 17)], Math.max(1.3, q.w * .4), q.c === 'bar' ? C.steel : C.post); });
  }

  /* ---------- setting an exercise up ---------- */
  var ready = {};
  function setup(ex) {
    if (ready[ex.n] !== undefined) return ready[ex.n];
    var real = ex, mv = typeof MV3 !== 'undefined' && MV3[ex.n], T;
    if (mv && mv.like) { var ox = BYNAME[mv.like]; ex = {}; for (var kk in ox) ex[kk] = ox[kk]; ex.pm = real.pm; ex.s = real.s; ex.p = real.p; mv = mv.also || null; }
    if (mv && mv.K) { T = { mv: mv.K, K: mv.K.length > 2 ? mv.K : null, eq: mv.eq || [], A: {}, B: {}, cap: mv.cap, x3: { gear: mv.g, view: mv.v || [40, 12], grip: mv.grip, hz: mv.hz === undefined ? 20 : mv.hz, bars: false, rest: null, cv: 0 }, uni: null, armIK: mv.armIK, palmBack: mv.palmBack, still: mv.still, capk: mv.capk, loop: mv.loop, elbow: mv.elbow, once: mv.once !== undefined ? mv.once : !!(mv.g && mv.g.toss) || (mv.K.some(function (p) { return p.lift; }) && Math.abs(mv.K[mv.K.length - 1].h[0] - mv.K[0].h[0]) > 40) }; }
    else T = FIG.forEx(ex); if (!T) return (ready[real.n] = null);
    if (typeof X3 !== 'undefined' && !T.mv) { var x = X3(ex, T); if (x) { var T2 = {}; for (var k in T) if (k !== '_JA' && k !== '_JA3') T2[k] = T[k]; for (var j in x) T2[j] = x[j]; T = T2; } }
    var n = lower(ex), o = info(ex, T), G = { T: T, o: o, n: n, ex: ex, held: heldKind(T), dumb: dumb, box: box, cyl: cyl, ball: ball, C: C, at: at, barbell: barbell, kbell: kbell, tower: tower, plank: null }, X = T.x3 || {};
    G.mach = ex.q === 'machine' && !/smith|t-bar/.test(n); G.hz = gearHandZ(o, T, ex, G.held);
    G.stance = /sumo|plie|wide stance/.test(n) ? 17 : /squat|deadlift|swing|clean|snatch|thruster|leg press/.test(n) ? 7 : /narrow/.test(n) ? -3 : 1.5;
    G.lieY = /floor/.test(n) ? 13 : 30; if (T.prone) G.lieY = /plank/.test(n) ? 30 : 44;
    G.bars = X.bars !== undefined ? X.bars : (T.noFloor || /pull-?up|chin-?up|inverted row|mid row|dead hang|hanging|wipers|parallel bars|\bdips?\b/.test(n)) && !/bench dip/.test(n);
    if (o.both) { G.dbUp = X.dbUp || (/goblet|good morning|box jump|kneeling squat|sit-up|waiter/.test(n) ? [/waiter/.test(n) ? [5, -7, 0] : [1.5, 1, 0], [0, 1, 0]] : /wall sit/.test(n) ? [[4, 0, 0], [0, 0, 1]] : /pullover/.test(n) ? null : /triceps/.test(n) ? null : null); o.grip = 'n'; }
    G.cv = X.cv !== undefined ? X.cv : /crunch/.test(n) && !/reverse|machine/.test(n) ? 26 : /sit-?up/.test(n) ? 14 : 0;
    G.restH = X.rest !== undefined ? X.rest : G.held || T.fv && !/thigh/.test(n) ? null : /leg extension|seated.*(hamstring|leg) curl|leg press|calf press|thigh (ab|ad)ductor|pendulum|hack squat/.test(n) && !/barbell/.test(n) ? 'seat' : /wall sit/.test(n) && !o.both ? 'side' : /seated.*calf|seated one-leg/.test(n) ? 'thigh' : null;
    G.drop = !T.mv && /floor press|floor.*(press|skull)/.test(n) && !T.top && T.A.hip && T.A.hip[1] < 156 ? 15 : 0;
    G.hug = o.both && /goblet|good morning|box jump|kneeling squat|sit-up$/.test(n) && !/press/.test(n);
    if (T.fv && hasEq(T, /^plateMid|^dbMid/) && /goblet|lateral lunge/.test(n)) G.hug = true;
    if (n === 'goblet squat' && !T.mv) G.hug = true;
    var flat = T.top && !T.prone || !T.fv && T.A.hip && Math.abs((T.A.t || 0) + 90) < 9 && Math.abs((T.B.t || 0) + 90) < 40;
    G.tilt = T.mv ? 0 : /decline/.test(n) && (flat || /crunch|sit-?up/.test(n)) && !/push/.test(n) ? -17 : /incline/.test(n) && flat && !/push/.test(n) ? 32 : 0;
    if (T.mv) { o.one = !!mv.one; o.both = false; G.held = mv.held || heldKind(T); G.hug = false; G.mach = false; }
    G.kneel = !T.mv && /kneeling/.test(n) && !/half|kneeling squat|jump/.test(n) && (T.A.stand || T.fv);
    G.oneLeg = !T.mv && /(single|one)[- ]leg/.test(n) && !P2leg(T) ? /calf raise/.test(n) && !/seated/.test(n) ? 'back' : /extension|leg press|seated/.test(n) ? 'still' : /bridge|hip thrust/.test(n) ? 'line' : null : null;
    G.box_ = !T.mv && /box squat|squat to a bench|chair squat/.test(n);
    
    if (X.ax) G.ax = X.ax; else if (T.fv && /pull|chin|press|upright|shrug/.test(n) && o.grip !== 'n') G.ax = null;
    // the most bent moment of each arm tells us which way a straight arm's elbow points
    G.palm = typeof PALM3 !== 'undefined' && PALM3[ex.n] || null;
    glide(G);
    G.scan = { R: [], L: [] }; for (var i = 0; i <= 8; i++) pose(G, i / 8); var sc = G.scan; G.scan = null; G.best = {};
    SD.forEach(function (s) { var b = sc[s].reduce(function (m, q) { return q.bend > m.bend ? q : m; }, { bend: 0 }); G.best[s] = b.bend > 22 && b.bend < 172 ? b : null; });
    if (G.box_) { G.low = [0, 999, 0]; for (i = 0; i <= 4; i++) { var Ql = pose(G, i / 4); if (Ql.hip[1] < G.low[1]) G.low = Ql.hip; } }
    G.pts = []; for (i = 0; i <= 4; i++) { var Q = pose(G, i / 4); outline(Q, gear(G, Q)).forEach(function (p) { G.pts.push(p); }); }
    G.floor = 0; if (T.noFloor) { var lo = 1e9; G.pts.forEach(function (p) { lo = Math.min(lo, p[1]); }); G.floor = Math.min(0, lo - 12); }
    G.view = X.view || (G.hug || /kettlebell deadlift|sumo|swing|wall|tibialis|reverse calf/.test(n) ? [T.fv ? 62 : 36, 10] : view(G)); G.mus = muscles(ex);
    if (mv && !mv.K) { if (mv.v) G.view = mv.v; if (mv.cap) T.cap = mv.cap; }
    return (ready[real.n] = G);
  }
  function P2leg(T) { return T.fv || T.A.ank2 || T.A.th2 !== undefined; }
  function outline(Q, L) {
    var p = [], hd = at(Q.B.hd, RJ.top), nk = at(Q.B.hd, RJ.hd); p.push(add(hd, sub(hd, nk), .18), add(Q.hip, [0, 0, 16]), add(Q.hip, [0, 0, -16]));
    SD.forEach(function (s) { ['kn', 'an', 'toe', 'so', 'el', 'grip'].forEach(function (k) { p.push(Q[k + s]); }); });
    L.forEach(function (e) { if (e.col === C.wall || e.col === C.mat) return; if (e.g === 'cyl') { if (e.r > 4) { p.push(add(e.a, [0, e.r, 0]), add(e.a, [0, -e.r, 0])); } else if (e.col !== C.cable && e.col !== C.post && e.r < 4 && Math.abs(e.a[1]) < 220) p.push(e.a, e.b); } else if (e.g === 'sph') p.push(add(e.c, [0, e.r, 0]), add(e.c, [e.r, 0, 0]), add(e.c, [-e.r, 0, 0])); else if (e.col === C.pad || e.col === C.box) { if (!e.R) p.push([e.c[0] - e.h[0], e.c[1], e.c[2]], [e.c[0] + e.h[0], e.c[1], e.c[2]]); } });
    return p;
  }
  var BACK = { lats: 1, 'middle back': 1, traps: 1, 'lower back': 1, glutes: 1, hamstrings: 1, calves: 1, triceps: 1 };
  function view(G) {   // [turn, tilt] in degrees. 0 = side on, 90 = from the front, negative = from behind
    var T = G.T, n = G.n, pm = (G.ex.pm || [])[0], bk = BACK[pm], J = FIG.solve && !T.fv ? FIG.solve(T.A) : null, lying = !T.fv && Math.abs(T.A.t || 0) > 60 && Math.abs(T.B.t || 0) > 25;
    if (T.top) return [T.prone ? 40 : 42, 24];
    if (T.fv) { if (/pull-?up|chin|pulldown/.test(n)) return [-128, 8]; if (/revfly|reverse fly|rear delt|bent over/.test(n) || (T.A.bend > .3)) return [48, 22]; return [bk && !/shrug|upright/.test(n) ? -125 : 64, 9]; }
    if (T.noFloor) return [35, 6];
    if (lying) return [38, 20];
    if (Math.max(Math.abs(T.A.t || 0), Math.abs(T.B.t || 0)) > 38) return [bk ? -28 : 34, bk ? 16 : 14];
    if (bk && /calves|glutes|hamstrings|triceps/.test(pm)) return [pm === 'triceps' ? -30 : -38, 10];
    return [bk ? -36 : 40, 10];
  }

  /* ---------- which muscles light up ---------- */
  var SEC = { Chest: ['chest'], Back: ['lats', 'middle back', 'traps', 'lower back'], Shoulders: ['shoulders'], Biceps: ['biceps'], Triceps: ['triceps'], Forearms: ['forearms'], Core: ['abdominals', 'obliques'], Quads: ['quadriceps'], Hamstrings: ['hamstrings'], Glutes: ['glutes', 'abductors'], Calves: ['calves'] };
  function muscles(ex) {
    var h = {}; (ex.s || []).forEach(function (g) { (SEC[g] || []).forEach(function (m) { h[m] = .38; }); });
    (ex.pm || []).forEach(function (m) { h[m] = 1; if (m === 'abductors') h.glutes = Math.max(h.glutes || 0, .38); if (m === 'abdominals') h.obliques = Math.max(h.obliques || 0, .7); if (/oblique|side bend|twist|woodchop|suitcase|side plank/.test(lower(ex))) h.obliques = 1; });
    var key = Object.keys(h).sort().map(function (k) { return k + h[k]; }).join(); return { h: h, key: key };
  }

  /* ---------- drawing ---------- */
  var gl = null, cv0 = null, P1 = null, P2 = null, P3 = null, BUF = {}, SH = null, dead = false, curMus = '';
  var BONES = M.bn.length;
  function shader(vs, fs) { var p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (q) { var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); var U = {}, A = {}, i, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS), o; for (i = 0; i < n; i++) { o = gl.getActiveUniform(p, i).name.replace('[0]', ''); U[o] = gl.getUniformLocation(p, o); } n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (i = 0; i < n; i++) { o = gl.getActiveAttrib(p, i).name; A[o] = gl.getAttribLocation(p, o); } return { p: p, U: U, A: A }; }
  var LIGHT = 'vec3 lit(vec3 c,vec3 n,vec3 v,float gloss){vec3 l=normalize(KEY),f=normalize(FILL);float d=max(0.,dot(n,l)),w=.5+.5*dot(n,f),up=.5+.5*n.y;float r=pow(1.-max(0.,dot(n,v)),3.);vec3 h=normalize(l+v);float s=pow(max(0.,dot(n,h)),38.)*gloss;return c*(.34+.62*d+.20*w+.12*up)*mix(1.,.62,r*.85)+s;}';
  function init() {
    if (gl) return true; if (dead) return false;
    try {
      cv0 = document.createElement('canvas'); cv0.width = 600; cv0.height = 400;
      gl = cv0.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) { dead = true; return false; }
      cv0.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; curMus = ''; BUF = {}; });
      var bin = atob(BD.b), n = bin.length, u8 = new Uint8Array(n), i; for (i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
      M.u8 = u8;
      var body = 'attribute vec3 p;attribute vec3 n;attribute vec3 f;attribute vec4 bi;attribute vec4 bw;attribute vec4 c;attribute vec2 hl;uniform vec4 B[' + BONES * 3 + '];uniform vec4 Q;uniform vec2 fist;uniform mat4 VP;varying vec3 N,W;varying vec4 K;varying vec2 H;' +
        'void main(){vec3 q=p*Q.w+Q.xyz;q+=f*(p.x*Q.w+Q.x<0.?fist.x:fist.y);vec4 P=vec4(q.z*9.6,q.y*9.6,-q.x*9.6,1.);vec3 m=vec3(n.z,n.y,-n.x);vec4 a=vec4(0.),b=vec4(0.),d=vec4(0.);' +
        [0, 1, 2, 3].map(function (j) { var s = 'xyzw'[j]; return '{int k=int(bi.' + s + '*3.+.1);a+=B[k]*bw.' + s + ';b+=B[k+1]*bw.' + s + ';d+=B[k+2]*bw.' + s + ';}'; }).join('') +
        'vec3 w=vec3(dot(a,P),dot(b,P),dot(d,P));N=vec3(dot(a.xyz,m),dot(b.xyz,m),dot(d.xyz,m));W=w;K=c;H=hl;gl_Position=VP*vec4(w,1.);}';
      var fsb = 'precision highp float;varying vec3 N,W;varying vec4 K;varying vec2 H;uniform vec3 EYE,KEY,FILL;' + LIGHT +
        'void main(){vec3 n=normalize(N),v=normalize(EYE-W);if(dot(n,v)<-.15)n=-n;float cav=mix(.60,1.06,smoothstep(.12,.72,K.x));vec3 c=vec3(.845,.83,.815);float h=smoothstep(.10,.75,H.x),h2=smoothstep(.12,.80,H.y);' +
        'float fib=0.;c=mix(c,vec3(.93,.66,.52),h2*.75);c=mix(c,vec3(.87,.20,.13),h);c*=mix(1.,.86,K.y*.8);' +
        'float shn=.07;float s=smoothstep(.492,.508,K.z);c=mix(c,mix(mix(vec3(.125,.135,.16),vec3(.52,.30,.22),h2*.6),vec3(.66,.15,.10),h*.9),s);cav=mix(cav,mix(1.,cav,.35),s);float r=smoothstep(.47,.53,K.w);c=mix(c,vec3(.17,.135,.115),r);shn=mix(shn,.03,max(s,r));' +
        'gl_FragColor=vec4(lit(c*cav,n,v,shn),1.);}';
      P1 = shader(body, fsb);
      P2 = shader('attribute vec3 p;attribute vec3 n;uniform mat4 VP;uniform mat4 MM;varying vec3 N,W;void main(){vec4 w=MM*vec4(p,1.);W=w.xyz;N=mat3(MM)*n;gl_Position=VP*w;}',
        'precision highp float;varying vec3 N,W;uniform vec3 EYE,KEY,FILL,COL;' + LIGHT + 'void main(){vec3 n=normalize(N),v=normalize(EYE-W);gl_FragColor=vec4(lit(COL,n,v,.16),1.);}');
      P3 = shader('attribute vec2 p;uniform mat4 VP;uniform vec3 G;varying vec2 U;void main(){U=p;gl_Position=VP*vec4(p.x*G.x,G.y,p.y*G.x,1.);}',
        'precision highp float;varying vec2 U;uniform sampler2D S;void main(){vec2 q=U*.5+.5;float a=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){a+=texture2D(S,q+(vec2(float(i),float(j))-1.5)*.0075).a+texture2D(S,q+(vec2(float(i),float(j))-1.5)*.021).a;}a/=32.;float e=length(U);gl_FragColor=vec4(0.,0.,0.,a*.34*(1.-smoothstep(.75,1.,e)));}');
      BUF.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, BUF.b); gl.bufferData(gl.ARRAY_BUFFER, u8.subarray(0, M.off.i), gl.STATIC_DRAW);
      BUF.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, BUF.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, u8.subarray(M.off.i, M.off.i + M.t * 6), gl.STATIC_DRAW);
      BUF.h = gl.createBuffer(); BUF.box = mesh(boxMesh()); BUF.cyl = mesh(cylMesh(26)); BUF.sph = mesh(sphMesh(22, 14)); BUF.q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, BUF.q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      SH = { t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, SH.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, SH.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, SH.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return true;
    } catch (e) { dead = true; gl = null; if (typeof console !== 'undefined') console.log('3D figure off: ' + e.message); return false; }
  }
  function mesh(m) { var o = { n: m.i.length, v: gl.createBuffer(), i: gl.createBuffer() }; gl.bindBuffer(gl.ARRAY_BUFFER, o.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW); return o; }
  function boxMesh() { var v = [], i = []; [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(function (a) { [1, -1].forEach(function (s) { var b = v.length / 6; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { var p = [0, 0, 0], n = [0, 0, 0]; p[a[0]] = s; n[a[0]] = s; p[a[1]] = q[0]; p[a[2]] = q[1]; v.push(p[0], p[1], p[2], n[0], n[1], n[2]); }); i.push(b, b + 1, b + 2, b, b + 2, b + 3); }); }); return { v: v, i: i }; }
  function cylMesh(N) { var v = [], i = [], k; for (k = 0; k <= N; k++) { var a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); v.push(c, 0, s, c, 0, s, c, 1, s, c, 0, s); if (k < N) { var b = k * 2; i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } [0, 1].forEach(function (y) { var b = v.length / 6; v.push(0, y, 0, 0, y ? 1 : -1, 0); for (k = 0; k <= N; k++) { var a = k / N * Math.PI * 2; v.push(Math.cos(a), y, Math.sin(a), 0, y ? 1 : -1, 0); if (k < N) i.push(b, b + 1 + k, b + 2 + k); } }); return { v: v, i: i }; }
  function sphMesh(N, K) { var v = [], i = [], a, b; for (a = 0; a <= K; a++) for (b = 0; b <= N; b++) { var t = a / K * Math.PI, p = b / N * Math.PI * 2, x = Math.sin(t) * Math.cos(p), y = Math.cos(t), z = Math.sin(t) * Math.sin(p); v.push(x, y, z, x, y, z); if (a < K && b < N) { var q = a * (N + 1) + b; i.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } } return { v: v, i: i }; }
  function m4(R, t) { return [R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, t[0], t[1], t[2], 1]; }
  function mm4(A, B) { var o = [], c, r; for (c = 0; c < 4; c++) for (r = 0; r < 4; r++) o.push(A[r] * B[c * 4] + A[4 + r] * B[c * 4 + 1] + A[8 + r] * B[c * 4 + 2] + A[12 + r] * B[c * 4 + 3]); return o; }
  function camera(G, vw, asp) {   // stand back far enough to fit the whole move
    var a = vw[0] * Math.PI / 180, e = vw[1] * Math.PI / 180, bk = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], rt_ = [Math.cos(a), 0, -Math.sin(a)], up = cross(bk, rt_);
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, c = [0, 0, 0]; G.pts.forEach(function (p) { c = add(c, p, 1 / G.pts.length); }); var D = 620, f = D;
    G.pts.forEach(function (p) { var q = sub(p, c), z = D - dot(q, bk), x = dot(q, rt_) * D / z, y = dot(q, up) * D / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    var pad = 13, w = (x1 - x0) / 2 + pad, h = (y1 - y0) / 2 + pad, S = Math.max(w, h * asp, 34 * asp), ox = (x0 + x1) / 2, oy = (y0 + y1) / 2 - 1, eye = add(c, bk, D);
    var Vw = m4(rt([rt_, up, bk]), [-dot(rt_, eye), -dot(up, eye), -dot(bk, eye)]);
    var n = 60, fr = 1400, kx = D / S, ky = D / (S / asp), Pm = [kx, 0, 0, 0, 0, ky, 0, 0, ox / S, oy / (S / asp), -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0];
    return { VP: mm4(Pm, Vw), eye: eye, key: add(add(mul(rt_, -.55), up, .75), bk, .62), fill: add(add(mul(rt_, .8), up, .1), bk, .55) };
  }
  function setMuscles(mu) {
    if (mu.key === curMus) return; curMus = mu.key; var n = M.n, a = new Uint8Array(n * 4), u = M.u8, mi = M.off.mi, mw = M.off.mw, i, j, v; var on = M.mu.map(function (m) { return mu.h[m] === 1 ? 1 : 0; }), hf = M.mu.map(function (m) { return mu.h[m] && mu.h[m] < 1 ? 1 : 0; });
    for (i = 0; i < n; i++) { v = 0; var v2 = 0; for (j = 0; j < 2; j++) { v += u[mw + i * 2 + j] * on[u[mi + i * 2 + j]]; v2 += u[mw + i * 2 + j] * hf[u[mi + i * 2 + j]]; } a[i * 4] = Math.min(255, v); a[i * 4 + 1] = Math.min(255, v2); }
    gl.bindBuffer(gl.ARRAY_BUFFER, BUF.h); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
  }
  function attr(P, nm, n, t, norm, st, off) { var l = P.A[nm]; if (l === undefined || l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, st, off); }
  function offAll() { for (var i = 0; i < 8; i++) gl.disableVertexAttribArray(i); }
  function drawBody(Q, cam) {
    var P = P1, m = new Float32Array(BONES * 12); gl.useProgram(P.p);
    M.bn.forEach(function (b, i) { var B = Q.B[b], o = i * 12, r; for (r = 0; r < 3; r++) { m[o + r * 4] = B.R[0][r]; m[o + r * 4 + 1] = B.R[1][r]; m[o + r * 4 + 2] = B.R[2][r]; m[o + r * 4 + 3] = B.t[r]; } });
    gl.uniform4fv(P.U.B, m); gl.uniform4f(P.U.Q, M.pmin[0], M.pmin[1], M.pmin[2], M.ps); gl.uniform2f(P.U.fist, Q.fistR * 1.27, Q.fistL * 1.27); gl.uniformMatrix4fv(P.U.VP, false, cam.VP);
    if (P.U.EYE) { gl.uniform3fv(P.U.EYE, cam.eye); gl.uniform3fv(P.U.KEY, cam.key); gl.uniform3fv(P.U.FILL, cam.fill); }
    offAll(); gl.bindBuffer(gl.ARRAY_BUFFER, BUF.b); var o = M.off; attr(P, 'p', 3, gl.UNSIGNED_SHORT, true, 6, o.p); attr(P, 'n', 3, gl.BYTE, true, 3, o.n); attr(P, 'f', 3, gl.BYTE, true, 3, o.f); attr(P, 'bi', 4, gl.UNSIGNED_BYTE, false, 4, o.bi); attr(P, 'bw', 4, gl.UNSIGNED_BYTE, true, 4, o.bw); attr(P, 'c', 4, gl.UNSIGNED_BYTE, true, 4, o.c);
    gl.bindBuffer(gl.ARRAY_BUFFER, BUF.h); attr(P, 'hl', 2, gl.UNSIGNED_BYTE, true, 4, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, BUF.i); gl.drawElements(gl.TRIANGLES, M.t * 3, gl.UNSIGNED_SHORT, 0);
  }
  function drawGear(L, cam) {
    var P = P2; gl.useProgram(P.p); gl.uniformMatrix4fv(P.U.VP, false, cam.VP); if (P.U.EYE) { gl.uniform3fv(P.U.EYE, cam.eye); gl.uniform3fv(P.U.KEY, cam.key); gl.uniform3fv(P.U.FILL, cam.fill); } offAll();
    L.forEach(function (e) {
      var g = BUF[e.g], X;
      if (e.g === 'box') { var R = e.R || [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; X = m4([mul(R[0], e.h[0]), mul(R[1], e.h[1]), mul(R[2], e.h[2])], e.c); }
      else if (e.g === 'sph') X = m4([[e.r, 0, 0], [0, e.r, 0], [0, 0, e.r]], e.c);
      else { var d = sub(e.b, e.a), u = nrm(d), s = nrm(cross(u, Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); X = m4([mul(s, e.r), d, mul(cross(s, u), e.r)], e.a); }
      gl.uniformMatrix4fv(P.U.MM, false, X); if (P.U.COL) gl.uniform3fv(P.U.COL, e.col);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.v); attr(P, 'p', 3, gl.FLOAT, false, 24, 0); attr(P, 'n', 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
    });
  }
  function render(G, k, vw, w, h, extra) {   // draws into the shared canvas and returns it
    if (!init()) return null;
    if (cv0.width < w || cv0.height < h) { cv0.width = Math.max(cv0.width, w); cv0.height = Math.max(cv0.height, h); }
    var Q = pose(G, k), L = gear(G, Q), cam = camera(G, vw, w / h); setMuscles(G.mus);
    SD.forEach(function (s) { L.push({ g: 'sph', c: at(Q.B.hd, add(RJ['eye' + s], [-.35, 0, 0])), r: 1.32, col: [.93, .93, .93] }, { g: 'sph', c: at(Q.B.hd, add(RJ['eye' + s], [.62, 0, 0])), r: .72, col: [.1, .08, .07] }); });
    var R0 = 150, sv = { VP: [1 / R0, 0, 0, 0, 0, 0, -.002, 0, 0, 1 / R0, 0, 0, 0, 0, 0, 1], eye: [0, 500, 0], key: [0, 1, 0], fill: [0, 1, 0] };
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, SH.f); gl.viewport(0, 0, 256, 256); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); drawGear(L.filter(function (e) { return e.col !== C.mat && e.col !== C.wall; }), sv); drawBody(Q, sv);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawGear(L, cam); drawBody(Q, cam);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P3.p); offAll(); gl.uniformMatrix4fv(P3.U.VP, false, cam.VP); gl.uniform3f(P3.U.G, R0, (G.floor || 0) + .05, 0); gl.bindTexture(gl.TEXTURE_2D, SH.t); gl.bindBuffer(gl.ARRAY_BUFFER, BUF.q); attr(P3, 'p', 2, gl.FLOAT, false, 8, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    return { cv: cv0, Q: Q, cam: cam };
  }
  function blit(c2, G, k, vw, bg) {   // copy the picture onto a visible canvas
    var w = c2.width, h = c2.height, r = render(G, k, vw, w, h); if (!r) return null; var x = c2.getContext('2d'); x.clearRect(0, 0, w, h);
    if (bg !== false) { var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fbfcfd'); g.addColorStop(1, '#e6e9ee'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    x.drawImage(cv0, 0, cv0.height - h, w, h, 0, 0, w, h); return r;
  }
  function project(cam, p, w, h) { var m = cam.VP, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(x / q * .5 + .5) * w, (.5 - y / q * .5) * h]; }
  /* ---------- on the page ---------- */
  var cache = {}, order = [], queue = [], busy = false, watch = null;
  function thumb(ex) { return '<canvas class="fig3" width="252" height="168" data-f3="' + ex.n.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '" aria-hidden="true"></canvas>'; }
  function flush() {
    var t0 = Date.now(); while (queue.length && Date.now() - t0 < 14) {
      var c = queue.shift(), n = c.getAttribute('data-f3'), ex = BYNAME[n]; if (!c.isConnected || c._f3 === n || !ex) continue; c._f3 = n;
      var hit = cache[n]; if (!hit) { var G = setup(ex); if (!G) continue; hit = document.createElement('canvas'); hit.width = 252; hit.height = 168; if (!blit(hit, G, still(G), G.view)) { c._f3 = null; break; } cache[n] = hit; order.push(n); if (order.length > 160) delete cache[order.shift()]; }
      c.getContext('2d').drawImage(hit, 0, 0);
    }
    busy = queue.length > 0; if (busy) (window.requestAnimationFrame || setTimeout)(flush);
  }
  function still(G) { return G.T.still !== undefined ? G.T.still : G.T.K ? (G.T.K.length > 3 ? 1 / (G.T.K.length - 1) : .5) : .85; }
  function scan(root) {   // draw the small pictures as they come into view
    if (dead) return; var l = root.querySelectorAll ? root.querySelectorAll('canvas[data-f3]') : []; if (root.matches && root.matches('canvas[data-f3]')) l = [root];
    if (watch === null) watch = window.IntersectionObserver ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { watch.unobserve(e.target); queue.push(e.target); } }); if (queue.length && !busy) { busy = true; requestAnimationFrame(flush); } }, { rootMargin: '300px' }) : false;
    Array.prototype.forEach.call(l, function (c) { if (c._f3 || c._w3) return; c._w3 = 1; if (watch) watch.observe(c); else { queue.push(c); if (!busy) { busy = true; setTimeout(flush, 0); } } });
  }
  function start() { if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) scan(n); }); }); }).observe(document.body, { childList: true, subtree: true }); scan(document.body); }
  if (typeof document !== 'undefined' && document.body) start(); else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', start);

  /* the key positions, in the order you do them, with a few words for each */
  function steps(ex) {
    var G = setup(ex); if (!G) return []; if (G.steps) return G.steps; var T = G.T, n = G.n, out;
    var cap = T.cap || (typeof CAP3 !== 'undefined' && CAP3[n]) || null, K = T.K && cap ? T.K.length : 0;
    if (cap && (T.mv || cap.length === 1)) out = cap.length === 1 ? [{ k: 1, c: cap[0] }] : cap.map(function (c, i) { return { k: T.capk ? T.capk[i] : i / (cap.length - 1), c: c }; });
    else if (cap && T.capk) out = cap.map(function (c, i) { return { k: T.capk[i], c: c }; });
    else if (cap && K === cap.length) out = cap.map(function (c, i) { return { k: i / (K - 1), c: c }; });
    else {
      if (T.mv && !cap) cap = null; var a = pose(G, 0), b = pose(G, 1), hg = function (Q) { return (Q.gripR[1] + (G.o.one ? Q.gripR[1] : Q.gripL[1])) / 2; }, dh = b.hip[1] - a.hip[1], dg = hg(b) - hg(a), hold = isTimed(ex);
      if (hold && Math.abs(dh) < 6 && Math.abs(dg) < 6) out = [{ k: .5, c: 'Hold this position' }];
      else {
        var hips = Math.abs(dh) > 7 && !/pull-?up|chin/.test(n), d = hips ? dh : Math.abs(dg) > 9 ? dg : 0, la = d ? (d > 0 ? 'Down' : 'Up') : 'Start', lb = d ? (d > 0 ? 'Up' : 'Down') : 'Finish', wr = !cap && typeof cap3For === 'function' ? cap3For(n, G.held, G.o.one || T.uni, a.hip[1] < 64 && a.hip[1] > 10 && a.u[1] > .7 && Math.abs(a.knR[1] - a.hip[1]) < 15) : null;
        if (wr) { la = la === 'Up' ? wr[1] : wr[0]; lb = lb === 'Down' ? wr[0] : wr[1]; }
        out = [{ k: 0, c: cap ? cap[0] : la }, { k: 1, c: cap ? cap[1] : lb }];
        if (!cap && d > 0 && (/romanian|stiff|good morning/.test(n) || hips && /squat|lunge|jump|press|thruster/.test(n)) && !/clean|snatch/.test(n)) out.reverse();
        if (!cap && /walk|\brun|jog|carry|bear crawl|flutter/.test(n)) out = [];
      }
    }
    return (G.steps = out);
  }
  /* arrows showing where the hands (or feet) go next */
  function arrow(c2, G, k0, k1, r) {
    var w = c2.width, h = c2.height, x = c2.getContext('2d'), best = null, N = 14, i;
    ['gripR', 'gripL', 'knR', 'anR', 'anL', 'hip'].forEach(function (j) { if (j === 'gripL' && G.o.one) return; var P_ = [], L_ = 0; for (i = 0; i <= N; i++) { var q = pose(G, k0 + (k1 - k0) * i / N)[j]; P_.push(project(r.cam, q, w, h)); if (i) L_ += Math.hypot(P_[i][0] - P_[i - 1][0], P_[i][1] - P_[i - 1][1]); } if (!best || L_ > best.L * 1.15) best = { L: L_, P: P_, j: j }; });
    if (!best || best.L < h * .10) return; var P0 = best.P, off = 0, last = P0[N], pr = P0[N - 1], a = Math.atan2(last[1] - pr[1], last[0] - pr[0]), z = h * .052;
    x.lineCap = 'round'; x.lineJoin = 'round'; [['rgba(255,255,255,.95)', h * .034], ['#e8a400', h * .019]].forEach(function (st) { x.strokeStyle = x.fillStyle = st[0]; x.lineWidth = st[1]; x.beginPath(); P0.forEach(function (p, i) { if (i === 0) x.moveTo(p[0], p[1]); else if (i < N) x.lineTo(p[0], p[1]); }); x.stroke(); x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(last[0] - z * Math.cos(a - .55), last[1] - z * Math.sin(a - .55)); x.lineTo(last[0] - z * Math.cos(a + .55), last[1] - z * Math.sin(a + .55)); x.closePath(); x.stroke(); x.fill(); });
  }
  function drawSteps(ex, els) { var G = setup(ex), S_ = steps(ex); Array.prototype.forEach.call(els, function (c, i) { var r = blit(c, G, S_[i].k, G.view); if (r && i < S_.length - 1) arrow(c, G, S_[i].k, S_[i + 1].k, r); }); }
  /* the big moving figure: plays on its own, turns with a finger */
  function live(c, ex) {
    var G = setup(ex); if (!G) return; var vw = G.view.slice(), t0 = Date.now(), last = 0, hold = null, drag = null, dirty = true, calm = false;
    try { calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
    c.style.touchAction = 'pan-y';
    c.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, a: vw[0], b: vw[1] }; try { c.setPointerCapture(e.pointerId); } catch (x) { } });
    c.addEventListener('pointermove', function (e) { if (!drag) return; var w = c.clientWidth || 300; vw[0] = drag.a - (e.clientX - drag.x) / w * 260; vw[1] = clamp1(drag.b + (e.clientY - drag.y) / w * 90, 2, 60); dirty = true; });
    ['pointerup', 'pointercancel'].forEach(function (q) { c.addEventListener(q, function () { drag = null; }); });
    var slow = G.T.K ? Math.min(1, 2 / (G.T.K.length - 1)) : 1;
    function loop() {
      if (!c.isConnected) return; var now = Date.now();
      if (now - last > 30) { last = now; var k; if (hold !== null) k = hold; else if (calm) k = Math.floor((now - t0) / 1500) % 2; else if (G.T.loop) k = (now - t0) % G.T.loop / G.T.loop; else if (G.T.once) { var ms = 750 * (G.T.mv.length - 1); k = Math.max(0, Math.min(1, ((now - t0) % (ms + 1600) - 500) / ms)); } else k = FIG.cycle((now - t0) * slow); if (hold === null || dirty || drag) { blit(c, G, k, vw); dirty = false; } }
      requestAnimationFrame(loop);
    }
    loop(); return { hold: function (k) { hold = hold === k ? null : k; dirty = true; t0 = Date.now(); return hold !== null; } };
  }
  function has(ex) { return !!(FIG.forEx(ex) || (typeof MV3 !== 'undefined' && MV3[ex.n])); }
  return { has: has, thumb: thumb, live: live, steps: steps, drawSteps: drawSteps, scan: scan, ok: init, setup: setup, pose: pose, render: render, blit: blit, project: project, dead: function () { return dead; } };
})();
