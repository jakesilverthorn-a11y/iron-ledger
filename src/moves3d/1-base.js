/* Moves written straight in 3D (the pose words are explained in figure3d.js, "moves written straight in 3D").
   Floor is y = 0, a standing hip is at 81, shoulders at 131, one unit is about 6 mm. x is forward, z is the figure's right.
   The files in this folder are joined in order into one function. */
var MV3 = {}, PALM3 = {};   // PALM3: which way the palms turn, for moves that only need that
(function () {
  function P(a, b, c) { var r = {}; [a, b, c].forEach(function (o) { for (var k in o || {}) r[k] = o[k]; }); return r; }
  function M(names, K, cap, o) { names.split('|').forEach(function (n) { MV3[n] = P({ K: K, cap: cap }, o); }); }
  var C = { pad: [.16, .17, .19], steel: [.66, .69, .73], dark: [.12, .125, .135], post: [.36, .39, .43], cable: [.32, .34, .37], band: [.93, .62, .12], box: [.62, .50, .36], ball: [.27, .45, .66], wall: [.80, .82, .85], mat: [.36, .42, .50], roll: [.20, .42, .58], cone: [.95, .45, .12], stone: [.52, .52, .50], tire: [.10, .10, .11], bag: [.45, .16, .14], sand: [.56, .47, .33] };
  /* ---- equipment ---- */
  function mid(Q) { return [0, 1, 2].map(function (i) { return (Q.gripR[i] + Q.gripL[i]) / 2; }); }
  function pt(Q, p) { return p === 'mid' ? mid(Q) : typeof p === 'string' ? Q[p] : p; }
  function v(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function un(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function many() { var a = arguments, f = function (L, Q, G) { for (var i = 0; i < a.length; i++) a[i](L, Q, G); }, i; for (i = 0; i < a.length; i++) if (a[i].toss) f.toss = 1; return f; }
  function mat(x, w) { return function (L, Q, G) { G.box(L, [x || 0, .5, 0], [w || 82, .5, 34], C.mat); }; }
  function bx(c, h, col) { return function (L, Q, G) { G.box(L, c, h, C[col] || C.box); }; }
  function cy(a, b, r, col) { return function (L, Q, G) { G.cyl(L, pt(Q, a), pt(Q, b), r, C[col] || C.steel); }; }
  function sp(c, r, col) { return function (L, Q, G) { G.ball(L, pt(Q, c), r, C[col] || C.ball); }; }
  function bench(x0, x1, top) { return function (L, Q, G) { var t = top || 17; G.box(L, [(x0 + x1) / 2, t - 3, 0], [(x1 - x0) / 2, 3, 13], C.pad); [x0 + 10, x1 - 10].forEach(function (x) { G.cyl(L, [x, t - 5, 0], [x, 1, 0], 2, C.post); G.box(L, [x, 1.2, 0], [2.4, 1.2, 14], C.post); }); }; }
  function incl(a, b, seat) { return function (L, Q, G) { var d = un([b[0] - a[0], b[1] - a[1], 0]), n = [-d[1], d[0], 0], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], l = Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)) / 2; G.box(L, c, [l, 2.8, 13], C.pad, [d, n, [0, 0, 1]]); [a, b].forEach(function (p) { var q = v([p[0], p[1], 0], [c[0] - p[0], c[1] - p[1], 0], .2); if (q[1] > 6) { G.cyl(L, [q[0], q[1] - 2, 0], [q[0], 1, 0], 2, C.post); G.box(L, [q[0], 1.2, 0], [2.4, 1.2, 14], C.post); } }); if (seat) G.box(L, [seat[0], seat[1], 0], [14, 2.8, 13], C.pad); }; }
  function wall(x) { return function (L, Q, G) { G.box(L, [x, 88, 0], [2, 88, 62], C.wall); }; }
  function chair(x) { return function (L, Q, G) { var t = 33; G.box(L, [x, t - 2, 0], [17, 2, 17], C.box); [[-15, -15], [15, -15], [-15, 15], [15, 15]].forEach(function (q) { G.cyl(L, [x + q[0], t - 3, q[1]], [x + q[0], 0, q[1]], 1.4, C.box); }); [-14, 14].forEach(function (z) { G.cyl(L, [x - 16, t, z], [x - 18, t + 44, z], 1.4, C.box); }); G.box(L, [x - 17.6, t + 34, 0], [1.4, 9, 15], C.box); }; }
  function roll(x, y, z, along) { return function (L, Q, G) { var w = 26, zz = z || 0, yy = y || 7.5; if (along) G.cyl(L, [x - w, yy, zz], [x + w, yy, zz], 7.5, C.roll); else G.cyl(L, [x, yy, zz - w], [x, yy, zz + w], 7.5, C.roll); }; }
  function strap(a, b) { return function (L, Q, G) { G.cyl(L, pt(Q, a), pt(Q, b), .9, C.band); }; }
  function pole(p, h) { return function (L, Q, G) { G.cyl(L, [p[0], 0, p[1]], [p[0], h || 150, p[1]], 2, C.post); G.box(L, [p[0], 1.2, p[1]], [9, 1.2, 9], C.post); }; }
  function cable(to, from) { return function (L, Q, G) { G.cyl(L, from ? pt(Q, from) : mid(Q), to, .55, C.cable); G.ball(L, to, 2.6, C.steel); var far = Math.abs(to[2]) > 30, tx = to[0] + (far ? 0 : to[0] > 0 ? 9 : -9), tz = to[2] + (far ? (to[2] > 0 ? 9 : -9) : 0); G.box(L, [tx, 86, tz], [6, 86, 6], C.post); if (!from) G.cyl(L, Q.gripR, Q.gripL, 1.3, C.dark); }; }
  function stick(ext, r, col) { return function (L, Q, G) { var a = Q.gripR, b = Q.gripL, d = un([a[0] - b[0], a[1] - b[1], a[2] - b[2]]); G.cyl(L, v(a, d, ext), v(b, d, -ext), r || 1.1, C[col] || C.box); }; }
  function throwAt(ks, to, from) { var f = function (L, Q, G) { var c = from ? Q[from] : mid(Q), t = (Q.k - ks) / (1 - ks); if (t > 0) c = [c[0] + (to[0] - c[0]) * t, c[1] + (to[1] - c[1]) * t + Math.sin(t * Math.PI) * 6, c[2] + (to[2] - c[2]) * t]; G.ball(L, c, 9, C.ball); }; f.toss = 1; return f; }
  function cone(x, z, h) { return function (L, Q, G) { var H = h || 14; G.box(L, [x, .6, z || 0], [6, .6, 6], C.cone); G.cyl(L, [x, 0, z || 0], [x, H * .4, z || 0], 4.4, C.cone); G.cyl(L, [x, H * .4, z || 0], [x, H * .75, z || 0], 3, C.cone); G.cyl(L, [x, H * .75, z || 0], [x, H, z || 0], 1.7, C.cone); }; }
  function hurdle(x, h) { return function (L, Q, G) { [-24, 24].forEach(function (z) { G.cyl(L, [x, 0, z], [x, h, z], 1.3, C.post); G.box(L, [x, 1, z], [8, 1, 1.6], C.post); }); G.box(L, [x, h, 0], [1, 2.4, 25], C.cone); }; }
  function kb(w) { return function (L, Q, G) { var g = w === 'R' ? Q.gripR : w === 'L' ? Q.gripL : mid(Q), h = w === 'R' ? Q.hdR : w === 'L' ? Q.hdL : un([Q.hdR[0] + Q.hdL[0], Q.hdR[1] + Q.hdL[1], Q.hdR[2] + Q.hdL[2]]); var pq = Q['palm' + (w === 'L' ? 'L' : 'R')]; G.kbell(L, g, h[1] > .5 ? pq ? un([-pq[0] * .65, -.4, -pq[2] * .65]) : [-.62, -.35, w === 'L' ? -.35 : .35] : [h[0], h[1] - .5, h[2]]); }; }
  function sled(x) { return function (L, Q, G) { G.box(L, [x, 3, 0], [24, 2, 17], C.dark); G.cyl(L, [x, 5, 0], [x, 26, 0], 1.6, C.steel); G.cyl(L, [x, 6, 0], [x, 17, 0], 14, C.pad); }; }
  function drag(x) { return function (L, Q, G) { ['R', 'L'].forEach(function (s) { G.cyl(L, Q['grip' + s], [x, 8, 0], .8, C.cable); }); }; }
  function hold(fn) { return function (L, Q, G) { fn(L, mid(Q), G, Q); }; }
  function posts(x, h, z) { return function (L, Q, G) { [z || 46, -(z || 46)].forEach(function (q) { G.cyl(L, [x, 0, q], [x, h || 172, q], 1.8, C.post); }); }; }
  var BB = [{ k: 'plate', at: 'hand', r: 9.6 }], BACK = [{ k: 'plate', at: 'trap', r: 10 }], DBS = [{ k: 'db', at: 'hand' }];

  /* ---- base positions ---- */
  var ST = { h: [0, 81, 0], f: ['t', 0, 6, 11], a: ['a', 2, 6, 10] };                              // standing
  var QS = P(ST, { h: [-8, 70, 0], t: 20, hd: -14 });                                              // quarter squat
  var SQ = { h: [-14, 44, 0], t: 34, hd: -26, f: ['t', 0, 6, 15], a: ['a', 90, 0, 0] };             // squat
  var SUP = { h: [0, 13, 0], t: -90, f: ['a', 0, 5, 3], a: ['a', -6, 16, 6], hd: 6 };              // on the back
  var KNU = P(SUP, { f: ['t', 38, 6, 12] });                                                       // on the back, knees up
  var PRO = { h: [0, 12, 0], t: 90, f: ['a', 0, 5, 2, 0, 62], a: ['a', 0, 14, 8], hd: -12 };       // face down
  var SIT = { h: [0, 13, 0], t: 0, f: ['a', 86, 5, 0], a: ['t', -12, 6, 27] };                     // sitting on the floor
  var HK = { h: [-24, 43, 0], t: 75, hd: -8, f: ['a', 75, 0, 90, 0, 60], a: ['t', 26, 4, 19] };    // hands and knees
  var PU = { h: [-24, 40, 0], t: 66, hd: -8, f: ['t', -92, 9, 9], tt: 1, a: ['t', 26, 4, 25] };    // push-up, top
  var PD = P(PU, { h: [-22, 22, 0], t: 82, a: ['t', 26, 4, 27, -1, .5, .9] });                     // push-up, bottom
  var EP = { h: [-24, 23, 0], t: 82, hd: -4, f: ['t', -98, 9, 8], tt: 1, a: ['a', 84, 4, 92] };    // forearm plank
  var CH = { h: [0, 46, 0], t: 0, f: ['t', 38, 6, 12], a: ['s', 14, -46, 16] };                    // sitting on a chair
  var BL = { h: [0, 30, 0], t: -90, f: ['t', 34, 6, 17], a: ['t', -50, 81, 24], hd: 4 };           // lying on a bench
  var KN = { h: [0, 43, 0], t: 0, f: ['a', 0, 2, 92, 0, 70], a: ['a', 2, 7, 10] };                 // tall kneeling
  var LU = { h: [0, 50, 0], R: ['t', 26, 6, 10], L: ['t', -36, 13, -10, 1, -.7, 0], ttL: 1, a: ['a', 2, 7, 12] };   // lunge, right foot forward
  var LT = { h: [-4, 72, 0], R: ['t', 26, 6, 10], L: ['t', -34, 13, -10], ttL: 1, a: ['a', 2, 7, 12] };             // the top of a lunge
  var SL = { h: [0, 19, 0], t: -82, rl: -90, hl: -8, f: ['a', 8, 0, 6], r: ['a', 160, 10, 60], l: ['t', -34, 6, 34, 0, 1, .3] };   // on the right side, facing you
  var LUL = P(LU, { L: ['t', 26, 6, -10], R: ['t', -36, 13, 10, 1, -.7, 0], ttL: 0, ttR: 1 });     // lunge, left foot forward
  var RK = ['s', 15, 0, 21, 1, -.25, .15], HIPS = ['s', 1, -44, 17, -.5, 0, 1], HEAD = ['s', 1, 27, 12, .1, .2, 1], X_ = ['s', 16, -16, -6, .4, -.8, .6], bkA = ['s', -9, 1, 32, -.5, -1, 0];
  var LY = [38, 20];
  var W1 = { R: ['t', 20, 6, 11], L: ['t', -26, 10, -11], ttL: 1 }, W2 = { L: ['t', 20, 6, -11], R: ['t', -26, 10, 11], ttR: 1 };   // walking
