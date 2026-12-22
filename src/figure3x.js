/* 3D touches for single exercises: a clearer pose, the right equipment, a better viewing angle, or written steps */
function X3(ex, T) {
  var n = ex.n.toLowerCase(), FY = FIG.FY;
  var ben = function (x, w) { return { k: 'rect', x: x, y: 132, w: w || 66, h: 9, r: 3, c: 'pad', back: 1 }; }, leg = function (x) { return { k: 'rect', x: x, y: 141, w: 5, h: FY - 141, r: 1, c: 'bar', back: 1 }; };
  function P(p, o) { var r = {}, k; for (k in p) r[k] = p[k]; for (k in o) r[k] = o[k]; return r; }
  function M(o) { var x = {}, k; for (k in (T.x3 || {})) x[k] = T.x3[k]; for (k in o) x[k] = o[k]; return { x3: x }; }
  var DB = { k: 'db', at: 'hand', rot: 90 }, SEAT = [{ k: 'rect', x: 92, y: 156, w: 56, h: 9, r: 3, c: 'pad', back: 1 }, { k: 'rect', x: 116, y: 165, w: 6, h: 13, r: 1, c: 'bar', back: 1 }];
  var seat = { hip: [120, 146], ank: [160, FY - 6], kb: 1, ft: 70, t: 0 }, SB = [{ k: 'rect', x: 94, y: 156, w: 52, h: 9, r: 3, c: 'pad', back: 1 }, { k: 'rect', x: 117, y: 165, w: 6, h: 13, r: 1, c: 'bar', back: 1 }], BACKP = { k: 'rect', x: 94, y: 82, w: 9, h: 72, r: 4, c: 'pad', back: 1 };
  if (n === 'one-arm dumbbell row') {   // free hand braced on a bench
    var b = { stand: 1, ax: 126, th: 24, sh: -18, t: 72, hd: -40, hand2: [182, 126], eb2: -1, ank2: [100, FY - 8], kb2: 1, toe2: 1 };
    return { A: P(b, { ua: 0, fa: 0 }), B: P(b, { ua: -78, fa: 4 }), eq: [DB, ben(160, 70), leg(170), leg(218)], x3: { view: [30, 16], fix: function (Q) { Q.flatL = 1; } } };
  }
  if (n === 'dead-stop dumbbell row') return M({ view: [28, 14] });
  if (n === 'dumbbell plank pull-through') {
    var pl = { hip: [128, 134], ank: [58, FY - 9], kb: -1, toe: 1, ft: 40, t: 66, hd: 12, eb: -1, hand2: [178, FY - 4], eb2: -1, hzL: 22, flare: .5 };
    var a = P(pl, { hand: [178, FY - 4], hzR: 22 }), g = P(pl, { hand: [160, FY - 15], hzR: -31 }), m = P(pl, { hand: [160, FY - 15], hzR: 2 }), e = P(pl, { hand: [160, FY - 15], hzR: 33 });
    return { fv: 0, top: 0, prone: 0, K: [a, g, m, e], A: a, B: e, eq: [], cap: ['High plank. Dumbbell on the floor just outside your left hand.', 'Reach under your body with your right hand and grab it.', 'Drag it across the floor. Keep your hips level.', 'Let go on the right side, then do it with the other hand.'],
      x3: { view: [58, 22], fix: function (Q, p, G, k) { Q.flatL = 1; Q.flatR = k < .16; if (k >= .16) Q.gaR = [-1, 0, 0]; },
        gear: function (L, Q, G) { G.dumb(L, Q.gaR && Q.gripR[2] > -26 ? [Q.gripR[0], 6, Q.gripR[2]] : [11, 6, -33], [1, 0, 0]); } } };
  }
  if (/russian twist|plate twist/.test(n)) {   // sitting on the floor, leaning back, turning side to side
    var rt = { hip: [140, 164], ank: [196, 160], kb: 1, ft: 100, t: -30, hd: 14, hand: [166, 142], eb: 1, hand2: [166, 142], eb2: 1 };
    var L_ = P(rt, { tw: -38, hzR: 22, hzL: 12 }), R_ = P(rt, { tw: 38, hzR: -12, hzL: -22 }), C_ = P(rt, { hand: [178, 136], hand2: [178, 136], tw: 0, hzR: 5, hzL: -5 }), w = /dumbbell/.test(n) ? 'db' : /plate/.test(n) ? 'pl' : ex.q === 'medicine ball' || /ball/.test(n) ? 'ball' : null;
    return { fv: 0, K: [L_, C_, R_], A: L_, B: R_, eq: [], uni: null, cap: ['Lean back and turn to one side.', 'Come through the middle, chest up.', 'Turn to the other side. Your chest turns, not just your arms.'],
      x3: { view: [56, 14], fix: function (Q) { Q.grab = 1; }, gear: function (L, Q, G) { var c = [0, 1, 2].map(function (i) { return (Q.gripR[i] + Q.gripL[i]) / 2; }), ax = [Q.gripR[0] - Q.gripL[0], Q.gripR[1] - Q.gripL[1], Q.gripR[2] - Q.gripL[2]]; G.box(L, [6, .6, 0], [64, .6, 32], G.C.mat); if (w === 'db') G.dumb(L, c, ax, 1.05); else if (w === 'pl') G.cyl(L, [c[0] - 1.6, c[1], c[2]], [c[0] + 1.6, c[1], c[2]], 11, G.C.plate); else if (w) G.ball(L, c, 9, G.C.ball); } } };
  }
  if (n === 'concentration curls') {
    var cc = { hip: [120, 146], ank: [156, FY - 6], kb: 1, ft: 70, t: 42, hd: -18, hand2: [150, 128], eb2: -1, hzL: 16, hzR: 6 };
    return { A: P(cc, { ua: 10, fa: 6, hzR: 4 }), B: P(cc, { ua: 10, fa: 152, hzR: 10 }), eq: SB.concat([{ k: 'db', at: 'hand' }]), uni: 'one', x3: { grip: 's', view: [52, 10], fix: function (Q) { Q.openL = 1; ['kn', 'an', 'toe'].forEach(function (j) { Q[j + 'R'][2] += 9; Q[j + 'L'][2] -= 9; }); } } };
  }
  if (n === 'ab crunch machine') {
    var ac = P(seat, { hand: [138, 74], eb: 1 });
    return { A: P(ac, { t: -4, ank: [156, 168] }), B: P(ac, { t: 40, hd: 10, ank: [160, 158], hand: [168, 92] }), eq: SB.concat([BACKP]), x3: { cv: 26, view: [38, 10], hz: 15, fix: function (Q) { Q.grab = 1; }, gear: function (L, Q, G) { var C = G.C; G.box(L, [-62, 60, 0], [8, 60, 13], C.post); G.cyl(L, [-54, 112, 0], [Q.gripR[0], Q.gripR[1] + 3, 0], 1.6, C.post); G.cyl(L, [Q.gripR[0], Q.gripR[1], -21], [Q.gripR[0], Q.gripR[1], 21], 1.5, C.dark); G.cyl(L, [Q.anR[0] + 5, Q.anR[1] + 6, -20], [Q.anR[0] + 5, Q.anR[1] + 6, 20], 5, C.pad); } } };
  }
  if (/^butterfly$|reverse machine fly/.test(n)) {   // the pec deck: seated, arms on the handles
    var rev = /reverse/.test(n), fw = rev ? 1 : 1, si = { hy: 120, fl: .5, thl: -10, thr: 10, shl: -2, shr: 2 };
    return { fv: 1, A: P(si, rev ? { ual: -8, fal: -8, uar: 8, far: 8, af: .2 } : { ual: -88, fal: -92, uar: 88, far: 92, af: .97 }), B: P(si, rev ? { ual: -88, fal: -92, uar: 88, far: 92, af: .97 } : { ual: -8, fal: -8, uar: 8, far: 8, af: .2 }), eq: [],
      x3: { view: rev ? [-120, 12] : [62, 10], fix: function (Q, p, G) { Q.grab = 1; ['R', 'L'].forEach(function (s, i) { Q['wr' + s][1] = Q['el' + s][1] = Q['so' + s][1] - 4; }); },
        only: function (L, Q, G) { var C = G.C; G.box(L, [4, 47, 0], [18, 3.5, 15], C.pad); G.box(L, [rev ? 19 : -15, 86, 0], [3, 32, 13], C.pad); G.cyl(L, [0, 44, 0], [0, 2, 0], 2.4, C.post); G.box(L, [0, 1.2, 0], [22, 1.2, 20], C.post); G.box(L, [-34 + (rev ? 72 : 0), 72, 0], [8, 72, 14], C.post); ['R', 'L'].forEach(function (s) { var g = Q['grip' + s]; G.cyl(L, [g[0], g[1] - 9, g[2]], [g[0], g[1] + 9, g[2]], 1.8, C.dark); G.cyl(L, [g[0], g[1] - 9, g[2]], [Q.sho[0] + (rev ? 30 : -26), g[1] - 9 + 60 * 0, s === 'R' ? 22 : -22], 1.5, C.post); }); } } };
  }
  if (/thigh (ab|ad)ductor/.test(n)) return M({ view: [66, 14], rest: 'seat', gear: function (L, Q, G) { ['R', 'L'].forEach(function (s, i) { var g = (i ? -1 : 1) * (/abd/.test(n) ? 1 : -1), k = Q['kn' + s]; G.box(L, [k[0] - 4, k[1] - 2, k[2] + g * 9], [8, 8, 2.2], G.C.pad); }); } });
  if (/hip adduction|hip abduction/.test(n) && T.fv) {   // the band or cable goes around the ankle
    var bnd = ex.q === 'bands';
    return { eq: (T.eq || []).filter(function (q) { return !/bandF|cableF/.test(q.k); }), x3: { view: [72, 8], fix: function (Q) { Q.openR = 1; }, gear: function (L, Q, G) { var a = Q.anL, t = [a[0], 8, 92]; if (/abduction/.test(n)) t = [a[0], 8, 92]; else t = [a[0], 8, 92 * -1]; G.cyl(L, a, t, bnd ? 1 : .6, bnd ? G.C.band : G.C.cable); G.tower(L, t, t[2] > 0 ? 1 : -1); G.cyl(L, [a[0], a[1] - 2, a[2]], [a[0], a[1] + 4, a[2]], 5.4, G.C.pad); } } };
  }
  if (n === 'barbell hack squat') {
    var hs = { stand: 1, ax: 146, hs: [-16, 49], eb: 1 };
    return { A: P(hs, { th: 2, sh: 0, t: 0 }), B: P(hs, { th: 74, sh: -30, t: 26, hs: [-26, 44] }), eq: [{ k: 'plate', at: 'hand', r: 10 }], x3: { view: [-38, 10] } };
  }
  if (n === 'landmine press') {
    var lm = { stand: 1, ax: 132, t: 8, hd: -4, ank2: [104, FY - 8], kb2: 1, toe2: 1 };
    return { A: P(lm, { hs: [14, 2], eb: 1 }), B: P(lm, { hs: [40, -32], eb: 1, t: 12 }), eq: [], uni: 'one', x3: { grip: 'n', view: [42, 10], fix: function (Q, p) { Q.grab = 1; Q.openL = 1; }, gear: function (L, Q, G) { var g = Q.gripR, e = [118, 2, 0], C = G.C; G.cyl(L, g, e, 1.4, C.steel); var d = [e[0] - g[0], e[1] - g[1], e[2] - g[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); d = [d[0] / l, d[1] / l, d[2] / l]; G.cyl(L, [g[0] + d[0] * 9, g[1] + d[1] * 9, g[2] + d[2] * 9], [g[0] + d[0] * 13, g[1] + d[1] * 13, g[2] + d[2] * 13], 11, C.dark); G.box(L, [e[0], 2, 0], [7, 2, 7], C.post); } } };
  }
  if (n === 'l-sit') {
    var ls = { hip: [146, 146], t: 0, hd: -2, hand: [156, 148], eb: 1, th: 90, sh: 92, ft: 110 };
    return { noFloor: 0, A: ls, B: P(ls, { th: 92, sh: 94 }), eq: [], x3: { view: [42, 12], hz: 24, bars: true, fix: function (Q) { Q.grab = 1; }, gear: function (L, Q, G) { ['R', 'L'].forEach(function (s) { var g = Q['grip' + s]; G.cyl(L, [g[0] - 13, g[1], g[2]], [g[0] + 13, g[1], g[2]], 1.7, G.C.steel); [-12, 12].forEach(function (x) { G.cyl(L, [g[0] + x, g[1], g[2]], [g[0] + x, 0, g[2]], 1.7, G.C.post); }); }); } } };
  }
  if (n === 'lying one-arm lateral raise') {   // chest down on a bench, one arm out to the side
    var up1 = { ual: -10, fal: -8, uar: 10, far: 8, af: .3 };
    return { prone: 1, A: P(up1, {}), B: P(up1, { ual: -88, fal: -92, af: .97 }), uni: 'one', eq: [{ k: 'dbF', side: 'l' }], x3: { view: [36, 20] } };
  }
  if (/pallof/.test(n)) return { eq: (T.eq || []).filter(function (q) { return q.k !== 'rect'; }), x3: { view: [62, 10] } };
  if (/ring dip/.test(n)) return { eq: [] };
  if (/oblique|cross-body|elbow to knee/.test(n) && !T.fv) return { B: P(T.B, { tw: 30 }), A: P(T.A, { tw: 0 }) };
  if (n === 'exercise ball crunch') return { eq: [], x3: { fix: function (Q) { var d = 26; ['hip', 'sho', 'hpR', 'hpL', 'soR', 'soL', 'elR', 'elL', 'wrR', 'wrL'].forEach(function (k) { Q[k] = [Q[k][0], Q[k][1] + d, Q[k][2]]; }); ['R', 'L'].forEach(function (s) { var h = Q['hp' + s]; Q['kn' + s] = [h[0] + 37, h[1] + 5, h[2] + (s === 'R' ? 3 : -3)]; Q['an' + s] = [h[0] + 38, 6, h[2] + (s === 'R' ? 4 : -4)]; Q['toe' + s] = [h[0] + 50, 0, h[2] + (s === 'R' ? 5 : -5)]; }); }, gear: function (L, Q, G) { G.ball(L, [Q.hip[0] - 12, 18, 0], 20, G.C.ball); } } };
  if (n === 'crunch - legs on exercise ball') { var lb = function (p) { return P(p, { ank: [214, 128], kb: 1, ft: 120 }); }; return { A: lb(T.A), B: lb(T.B), x3: { gear: function (L, Q, G) { G.ball(L, [Q.anR[0] - 8, 20, 0], 20, G.C.ball); } } }; }
  if (/z press/.test(n)) { var zp = { hip: [130, 164], ank: [205, 170], kb: 1, ft: 160, t: 0, hd: 0, ank2: null }; return { A: P(zp, { ua: 40, fa: 172 }), B: P(zp, { ua: 174, fa: 179 }), eq: (T.eq || []).filter(function (q) { return q.k !== 'rect'; }), x3: { stance: 12, gear: function (L, Q, G) { G.box(L, [10, .6, 0], [62, .6, 34], G.C.mat); } } }; }
  if (n === 'front incline dumbbell raise') { var fi = P(seat, { hip: [150, 146], ank: [190, FY - 6], t: -40 }); return { A: P(fi, { ua: -4, fa: -4 }), B: P(fi, { ua: 98, fa: 100 }), eq: [{ k: 'rect', x: 124, y: 156, w: 52, h: 9, r: 3, c: 'pad', back: 1 }, { k: 'rect', x: 147, y: 165, w: 6, h: 13, r: 1, c: 'bar', back: 1 }, { k: 'padline', off: 14, s0: -2, s1: 62, w: 9, post: 1, back: 1 }, { k: 'db', at: 'hand' }] }; }
  if (n === 'cable seated crunch') { var sc = P(seat, { hh: [4, 4], eb: 1 }); return { A: P(sc, { t: 0 }), B: P(sc, { t: 48, hd: 24 }), eq: SB.concat([{ k: 'rect', x: 40, y: 10, w: 22, h: 168, r: 3, c: 'pad', back: 1 }, { k: 'cable', at: 'hand', to: [64, 24] }]), x3: { cv: 26, hz: 8, view: [38, 10] } }; }
  if (n === 'toes to bar') { var tb = { hip: [150, 128], t: 2, hand: [150, 26], eb: 1 }; return { A: P(tb, { th: 2, sh: 2 }), B: P(tb, { th: 158, sh: 160, t: -24, hip: [166, 124], ft: 150 }), eq: [], noFloor: 1, uni: null, x3: { view: [50, 6], bars: true, gear: function (L, Q, G) { var m = Q.gripR; G.cyl(L, [m[0], m[1], -46], [m[0], m[1], 46], 1.5, G.C.steel); [46, -46].forEach(function (z) { G.cyl(L, [m[0], m[1], z], [m[0], m[1] + 26, z], 1.6, G.C.post); }); } } }; }
  if (n === 'suspended fallout') return { eq: [], x3: { fix: function (Q) { Q.grab = 1; }, gear: function (L, Q, G) { ['R', 'L'].forEach(function (s, i) { var g = Q['grip' + s]; G.cyl(L, [g[0], g[1], g[2] - 5], [g[0], g[1], g[2] + 5], 1.5, G.C.dark); G.cyl(L, g, [34, 170, i ? -8 : 8], .7, G.C.band); }); } } };
  if (/zercher/.test(n)) return { eq: [], x3: { view: [44, 10], fix: function (Q, p, G) { ['R', 'L'].forEach(function (s, i) { var g = i ? -1 : 1, u = Q.u, f = [u[1], -u[0], 0], S_ = Q.sho; Q['el' + s] = [S_[0] + f[0] * 11 - u[0] * 24, S_[1] + f[1] * 11 - u[1] * 24, g * 15]; Q['wr' + s] = [S_[0] + f[0] * 22 - u[0] * 3, S_[1] + f[1] * 22 - u[1] * 3, g * 8]; }); Q.grab = 1; }, gear: function (L, Q, G) { var u = Q.u, f = [u[1], -u[0], 0], e = Q.elR; G.barbell(L, [e[0] + f[0] * 6 + u[0] * 4, e[1] + f[1] * 6 + u[1] * 4, 0], [0, 0, 1], 13); } } };
  if (n === 'seated barbell twist') return { fv: 0, A: P(seat, { tw: -38 }), B: P(seat, { tw: 38 }), uni: null, eq: SB.concat([{ k: 'plate', at: 'trap', r: 9 }]), x3: { view: [48, 16] } };
  if (n === 'standing concentration curl') { var sco = { stand: 1, ax: 130, th: 36, sh: -14, t: 56, hd: -24, hand2: [150, 128], eb2: -1, hzL: 14 }; return { A: P(sco, { ua: 4, fa: 4, hzR: 14 }), B: P(sco, { ua: 6, fa: 150, hzR: 8 }), uni: 'one', eq: [{ k: 'db', at: 'hand' }], x3: { grip: 's', view: [46, 12] } }; }
  if (n === 'side laterals to front raise') { var dn_ = { ual: -6, fal: -4, uar: 6, far: 4, af: 1 }, sd = { ual: -84, fal: -92, uar: 84, far: 92, af: .98 }, fr = { ual: -30, fal: -30, uar: 30, far: 30, af: .12 }; return { K: [dn_, sd, dn_, fr], A: dn_, B: fr, cap: ['Start with the dumbbells at your sides.', 'Raise them out to the sides to shoulder height.', 'Lower them.', 'Raise them straight in front. That is one rep.'] }; }
  if (n === 'fire hydrant') return { x3: { view: [-52, 16], fix: function (Q, p, G, k) { var a = (4 + 68 * k) * Math.PI / 180, h = Q.hpR; Q.knR = [h[0], h[1] - 38 * Math.cos(a), h[2] + 38 * Math.sin(a)]; Q.anR = [Q.knR[0] - 37, Q.knR[1] + 3, Q.knR[2] + 2 * k]; Q.toeR = [Q.anR[0] - 12, Q.anR[1] - 3, Q.anR[2]]; Q.flatR = Q.flatL = 1; }, gear: function (L, Q, G) { G.box(L, [-8, .6, 0], [58, .6, 32], G.C.mat); } }, cap: ['Hands and knees, back flat.', 'Lift one bent knee out to the side. Keep your hips level.'] };
  if (n === 'clamshell') return { eq: [], x3: { view: [28, 20], fix: function (Q, p, G, k) {   // lying on one side, facing you
      var y = 17; Q.hip = [6, y, 0]; Q.sho = [-44, y + 6, 0]; Q.u = [-.993, .119, 0]; Q.rh = Q.rs = [0, -1, 0]; Q.head = [-.98, .2, 0];
      ['R', 'L'].forEach(function (s, i) { var g = i ? 1 : -1, o = i ? k : 0, a = o * 50 * Math.PI / 180, h = Q['hp' + s] = [6, y + g * 10.5, 0], d = [.62, .785 * Math.sin(a) + (i ? 0 : 0), .785 * Math.cos(a)]; Q['kn' + s] = [h[0] + d[0] * 38, h[1] + d[1] * 38, h[2] + d[2] * 38]; var an = [h[0] + 45, y + g * 6, 2]; var q = Q['kn' + s], v = [an[0] - q[0], an[1] - q[1], an[2] - q[2]], l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); Q['an' + s] = [q[0] + v[0] / l * 38, Math.max(6, q[1] + v[1] / l * 38), q[2] + v[2] / l * 38]; var t = Q['an' + s]; Q['toe' + s] = [t[0] + 9, t[1] - 1, t[2] + 9]; Q['so' + s] = [-44, y + 6 + g * 15, 0]; });
      Q.elR = [-66, 6, 14]; Q.wrR = [-84, 7, 0]; Q.elL = [-30, 24, 20]; Q.wrL = [-26, 6, 30]; Q.flatL = 1; },
    gear: function (L, Q, G) { G.box(L, [-10, .6, 8], [84, .6, 34], G.C.mat); var a = Q.knR, b = Q.knL, m = [(a[0] + b[0]) / 2 - 6, 0, (a[2] + b[2]) / 2 - 8]; G.cyl(L, [a[0] - 7, a[1] - 5, a[2] + 3], [b[0] - 7, b[1] + 6, b[2] + 3], 1.1, G.C.band); G.cyl(L, [a[0] - 12, a[1] - 5, a[2] - 13], [b[0] - 12, b[1] + 6, b[2] - 13], 1.1, G.C.band); } }, cap: ['Lie on your side, knees bent, feet together.', 'Open your top knee. Keep your feet touching and hips still.'] };
  if (/(single|one)-arm push-?up/.test(n)) return { x3: { fix: function (Q) { var u = Q.u, b = [-u[1], u[0], 0], S_ = Q.sho; Q.elL = [S_[0] - u[0] * 22 + b[0] * 8, S_[1] - u[1] * 22 + b[1] * 8, -30]; Q.wrL = [S_[0] - u[0] * 36 + b[0] * 15, S_[1] - u[1] * 36 + b[1] * 15, -8]; Q.flatL = 0; ['R', 'L'].forEach(function (s, i) { var g = i ? -8 : 8; Q['an' + s][2] += g; Q['toe' + s][2] += g; Q['kn' + s][2] += g * .5; }); } } };
  if (n === 'plate pinch') return M({ gear: function (L, Q, G) { ['R', 'L'].forEach(function (s) { var g = Q['grip' + s]; [-1.7, 1.7].forEach(function (z) { G.cyl(L, [g[0], g[1] - 11, g[2] + z - 1.4], [g[0], g[1] - 11, g[2] + z + 1.4], 11, z > 0 ? G.C.dark : G.C.hub); }); }); }, view: [40, 8] });
  if (n === 'belt squat') return { eq: [], x3: { view: [40, 10], gear: function (L, Q, G) { var h = Q.hip, z; G.cyl(L, [h[0] + 9, h[1] + 4, 0], [h[0] + 14, 26, 0], .8, G.C.steel); for (z = -1; z <= 1; z++) G.cyl(L, [h[0] + 14, 20, z * 3 - 1.3], [h[0] + 14, 20, z * 3 + 1.3], 11, G.C.dark); } } };
  if (/barbell seated calf raise|^seated calf raise|dumbbell seated one-leg calf/.test(n)) {
    return { eq: (T.eq || []).filter(function (q) { return q.k !== 'plate' && !(q.k === 'rect' && q.c === 'pad' && q.y < 130 && q.h < 12) && !(q.k === 'db'); }), x3: { rest: 'thigh', view: [44, 8], fix: function (Q) { Q.grab = 1; }, gear: function (L, Q, G) { var k = Q.knR, C = G.C, y = k[1] + 13; if (/dumbbell/.test(n)) G.dumb(L, [k[0] - 7, y - 1, k[2]], [0, 0, 1], 1.1); else if (/barbell/.test(n)) G.barbell(L, [k[0] - 8, y, 0], [0, 0, 1], 12, 60); else { G.box(L, [k[0] - 6, y - 1, 0], [6, 4, 24], C.pad); G.cyl(L, [k[0] + 6, y, 0], [k[0] + 40, 30, 0], 2, C.post); G.box(L, [k[0] + 40, 20, 0], [4, 20, 8], C.post); } G.box(L, [Q.toeR[0] + 1, 2, 0], [9, 2, 24], C.box); } } };
  }
  if (/^smith machine reverse calf/.test(n)) return M({ view: [48, 10] });
  if (/kettlebell deadlift/.test(n)) return M({ view: [46, 10] });
  if (n === 'chair squat') return M({ view: [38, 10] });
  return null;
}

/* short steps for moves with more than two positions */
var CAP3 = {
  'dumbbell romanian deadlift to row': ['Stand tall, dumbbells at your thighs.', 'Push your hips back, back flat.', 'Stay low and row both to your sides.'],
  'dumbbell clean and press': ['Hips back, dumbbells near your knees.', 'Drive up and catch them at your shoulders.', 'Press overhead.'],
  'dumbbell curl to press': ['Arms straight, palms forward.', 'Curl to your shoulders.', 'Turn your palms and press overhead.'],
  'dumbbell sit-up to press': ['Lie back, dumbbells at your chest.', 'Sit all the way up.', 'Press overhead at the top.'],
  'dumbbell man maker': ['Push-up position on the dumbbells.', 'Row one side.', 'Row the other side.', 'Jump or step your feet in.', 'Stand and bring them to your shoulders.', 'Press overhead.'],
  'dumbbell reverse lunge to press': ['Step back into a lunge.', 'Push through the front foot to stand.', 'Press overhead.'],
  'cuban press': ['Elbows high, hands hanging down.', 'Turn your forearms up, elbows still.', 'Press overhead.'],
  'dumbbell devil press': ['Chest to the floor, hands on the dumbbells.', 'Push up.', 'Bring your feet in, hips back.', 'Swing them overhead in one move.'],
  'dumbbell seated box jump': ['Sit with a dumbbell at your chest.', 'Drive up and forward.', 'Land softly with bent knees.'],
  'dumbbell renegade row': ['Push-up position, feet wide, a hand on each dumbbell.', 'Row one to your hip without twisting. Then the other side.'],
  'dumbbell gorilla row': ['Feet wide, hips back, both dumbbells on the floor.', 'Row one while you push the other into the floor. Swap sides.'],
  'dead-stop dumbbell row': ['Dumbbell resting on the floor, back flat.', 'Row it hard to your hip, then set it back down.'],
  'one-arm dumbbell row': ['Free hand on the bench, back flat, arm hanging.', 'Pull your elbow up past your side.'],
  'waiter curl': ['Both palms under the top end, arms straight.', 'Curl to chest height, keeping the top level.'],
  'dumbbell upward fly': ['Palms forward, dumbbells by your thighs.', 'Sweep them up and together at chest height.'],
  'dumbbell leg curl': ['Grip the handle between your feet, legs straight.', 'Curl your heels toward your glutes.'],
  'dumbbell woodchop': ['Dumbbell high on one side.', 'Pull it down across your body, turning your hips.'],
  'dumbbell dead bug': ['Dumbbells over your shoulders, knees over hips.', 'Straighten one leg, back flat on the floor. Swap legs.'],
  'goblet cossack squat': ['Feet very wide, dumbbell at your chest.', 'Sit over one foot, other leg straight. Then the other side.'],
  'half-kneeling dumbbell press': ['One knee down, dumbbell at your shoulder.', 'Press straight up, glute tight.'],
  'b-stance dumbbell romanian deadlift': ['Most of your weight on the front leg.', 'Push your hips back, dumbbells down your front leg.'],
  'dumbbell seal row': ['Chest on a raised bench, arms hanging.', 'Row your elbows past your body.'],
  'ab crunch machine': ['Sit tall, hands on the handles.', 'Curl your ribs down toward your hips, then return slowly.'],
  'cable seated crunch': ['Sit facing away from a high pulley, rope by your head.', 'Curl your ribs down toward your hips.'],
  'cable crunch': ['Kneel below a high pulley, rope by your ears.', 'Curl your elbows toward your thighs. Hips stay still.'],
  'rope crunch': ['Kneel below a high pulley, rope by your ears.', 'Curl your elbows toward your thighs. Hips stay still.'],
  'standing rope crunch': ['Stand at a high pulley, rope by your ears.', 'Curl your ribs down toward your hips.'],
  'barbell walking lunge': ['Stand tall and step one foot forward.', 'Lower your back knee toward the floor, then push up into the next step.'],
  'bodyweight walking lunge': ['Stand tall and step one foot forward.', 'Lower your back knee toward the floor, then push up into the next step.'],
  'dumbbell walking lunge': ['Stand tall and step one foot forward.', 'Lower your back knee toward the floor, then push up into the next step.'],
  'bear crawl': ['Hands and feet on the floor, knees just off it.', 'Move the opposite hand and foot together. Keep your hips low.'],
  'flutter kicks': ['On your back, legs straight and just off the floor.', 'Kick up and down in small, quick beats.'],
  'jogging, treadmill': ['Easy pace, short light steps, eyes ahead.'],
  'running': ['Lean slightly forward, land under your hips, arms relaxed.'],
  'running, treadmill': ['Lean slightly forward, land under your hips. Do not hold the rails.'],
  'trail running/walking': ['Short steps, eyes a few feet ahead, arms out a little for balance.'],
  'walking': ['Stand tall, swing your arms, roll from heel to toe.'],
  'walking, treadmill': ['Stand tall, swing your arms, roll from heel to toe.'],
  'dumbbell farmer\'s carry': ['A dumbbell in each hand, shoulders back. Walk tall with short steps.'],
  'suitcase carry': ['One dumbbell at your side. Walk tall without leaning toward it, then swap hands.'],
  'goblet carry': ['Hold one dumbbell at your chest, elbows in. Walk tall with short steps.'],
  'overhead dumbbell carry': ['Dumbbells locked out overhead, ribs down. Walk slowly.'],
  'dead hang': ['Hang with straight arms, shoulders pulled slightly down. Breathe.'],
  'wall sit': ['Back flat on the wall, thighs level with the floor. Hold.'],
  'dumbbell wall sit': ['Back flat on the wall, thighs level, dumbbells at your sides. Hold.'],
  'hollow body hold': ['Lower back pressed down, arms and legs long and just off the floor. Hold.'],
  'l-sit': ['Arms locked, legs straight out in front. Hold.'],
  'plank': ['Elbows under your shoulders, body in a straight line, stomach tight. Hold.'],
  'cross-body crunch': ['On your back, knees bent, hands by your head.', 'Curl up and bring one elbow toward the opposite knee. Switch sides.'],
  'oblique crunches': ['Lie with your hands by your head.', 'Curl up toward one side. Do all reps, then switch.'],
  'oblique crunches - on the floor': ['Lie with your hands by your head.', 'Curl up toward one side. Do all reps, then switch.'],
  'decline oblique crunch': ['Feet hooked on a decline bench, hands by your head.', 'Curl up, one elbow toward the opposite knee. Switch sides.'],
  'crunch - hands overhead': ['On your back, knees bent, arms straight past your head.', 'Curl your shoulders up, arms staying in line with your head.'],
  'crunch - legs on exercise ball': ['On your back, lower legs resting on a ball.', 'Curl your shoulders off the floor.'],
  'crunches': ['On your back, knees bent, hands by your head.', 'Curl your shoulders off the floor. Lower back stays down.'],
  'decline crunch': ['Feet hooked on a decline bench, hands by your head.', 'Curl your shoulders off the bench.'],
  'exercise ball crunch': ['Lower back on a ball, feet flat.', 'Curl your ribs toward your hips. Keep the ball still.'],
  'tuck crunch': ['On your back, knees bent and lifted.', 'Curl your shoulders up toward your knees.'],
  'weighted crunches': ['On your back, knees bent, weight at your chest.', 'Curl your shoulders off the floor.'],
  'reverse crunch': ['On your back, knees over your hips.', 'Curl your hips off the floor, knees toward your chest.'],
  'decline reverse crunch': ['On a decline bench, hold on behind your head.', 'Curl your hips off the bench, knees toward your chest.'],
  'cable reverse crunch': ['On your back, cable cuff on your ankles, knees over your hips.', 'Curl your hips off the floor, knees toward your chest.'],
  'suspended reverse crunch': ['Push-up position, feet in the straps.', 'Pull your knees toward your chest, then straighten.']
};
