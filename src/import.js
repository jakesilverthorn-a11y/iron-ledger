/* ===== bring your history over from Strong or Hevy (their CSV export) ===== */
/* their exercise names -> ours. "name|equipment"; the part before | alone is the usual version of that lift */
var IMP_MAP = (function () {
  var T = 'bench press|barbell=Barbell Bench Press - Medium Grip;bench press|dumbbell=Dumbbell Bench Press;bench press|smith machine=Smith Machine Bench Press;bench press|cable=Cable Chest Press;bench press - close grip|barbell=Close-Grip Barbell Bench Press;bench press - wide grip|barbell=Wide-Grip Barbell Bench Press;' +
    'incline bench press|barbell=Barbell Incline Bench Press - Medium Grip;incline bench press|dumbbell=Incline Dumbbell Press;incline bench press|smith machine=Smith Machine Incline Bench Press;incline bench press|cable=Incline Cable Chest Press;decline bench press|barbell=Decline Barbell Bench Press;decline bench press|dumbbell=Decline Dumbbell Bench Press;decline bench press|smith machine=Decline Smith Press;' +
    'chest press|machine=Leverage Chest Press;incline chest press|machine=Leverage Incline Chest Press;iso-lateral chest press|machine=Leverage Chest Press;decline chest press|machine=Leverage Decline Chest Press;chest fly|dumbbell=Dumbbell Flyes;chest fly|machine=Butterfly;chest fly|cable=Cable Crossover;chest fly|suspension=Suspended Push-Up;pec deck|machine=Butterfly;butterfly (pec deck)=Butterfly;incline chest fly|dumbbell=Incline Dumbbell Flyes;incline chest fly|cable=Incline Cable Flye;decline chest fly|dumbbell=Decline Dumbbell Flyes;cable crossover=Cable Crossover;cable fly crossovers=Cable Crossover;low cable fly crossovers=Low-to-High Cable Fly;seated chest flys|cable=Cable Crossover;chest dip=Dips - Chest Version;chest dip|weighted=Dips - Chest Version;chest dip|assisted=Dip Machine;floor press|barbell=Floor Press;floor press|dumbbell=Dumbbell Floor Press;hex press|dumbbell=Dumbbell Squeeze Press;pullover|dumbbell=Straight-Arm Dumbbell Pullover;pullover|machine=Straight-Arm Pulldown;' +
    'squat|barbell=Barbell Squat;squat|dumbbell=Dumbbell Squat;squat|bodyweight=Bodyweight Squat;squat|smith machine=Smith Machine Squat;squat|machine=Lying Machine Squat;squat|band=Squats - With Bands;full squat=Barbell Full Squat;front squat|barbell=Front Barbell Squat;front squat|dumbbell=Dumbbell Front Squat;box squat|barbell=Box Squat;pause squat|barbell=Pause Squat;goblet squat|kettlebell=Goblet Squat;goblet squat|dumbbell=Dumbbell Goblet Squat;goblet squat=Dumbbell Goblet Squat;hack squat|machine=Hack Squat;hack squat|barbell=Barbell Hack Squat;hack squat=Hack Squat;pendulum squat|machine=Pendulum Squat;belt squat|machine=Belt Squat;sumo squat|dumbbell=Plie Dumbbell Squat;bulgarian split squat|dumbbell=Dumbbell Bulgarian Split Squat;bulgarian split squat|barbell=Barbell Side Split Squat;bulgarian split squat=Bulgarian Split Squat;split squat|dumbbell=Split Squat with Dumbbells;overhead squat|barbell=Overhead Squat;pistol squat=Pistol Squat;jump squat=Freehand Jump Squat;zercher squat|barbell=Zercher Squats;wall sit=Wall Sit;' +
    'leg press|machine=Leg Press;leg press=Leg Press;leg press horizontal|machine=Leg Press;single leg press|machine=Single-Leg Leg Press;leg extension|machine=Leg Extensions;single leg extensions=Single-Leg Leg Extension;leg curl|machine=Seated Leg Curl;seated leg curl|machine=Seated Leg Curl;lying leg curl|machine=Lying Leg Curls;standing leg curls=Standing Leg Curl;nordic hamstrings curls=Natural Glute Ham Raise;glute ham raise=Glute Ham Raise;hip abductor|machine=Thigh Abductor;hip abduction|machine=Thigh Abductor;hip adductor|machine=Thigh Adductor;hip adduction|machine=Thigh Adductor;hip thrust|barbell=Barbell Hip Thrust;hip thrust|machine=Machine Hip Thrust;hip thrust|smith machine=Smith Machine Hip Raise;hip thrust|bodyweight=Butt Lift (Bridge);hip thrust|dumbbell=Dumbbell Hip Thrust;glute bridge=Butt Lift (Bridge);single leg glute bridge=Single Leg Glute Bridge;glute kickback|machine=One-Legged Cable Kickback;standing cable glute kickbacks=One-Legged Cable Kickback;cable kickback=One-Legged Cable Kickback;cable pull through=Pull Through;' +
    'lunge|barbell=Barbell Lunge;lunge|dumbbell=Dumbbell Lunges;lunge|bodyweight=Bodyweight Walking Lunge;lunge=Bodyweight Walking Lunge;walking lunge=Bodyweight Walking Lunge;walking lunge|dumbbell=Dumbbell Walking Lunge;walking lunge|barbell=Barbell Walking Lunge;reverse lunge|dumbbell=Dumbbell Rear Lunge;reverse lunge|barbell=Elevated Back Lunge;lateral lunge|dumbbell=Dumbbell Lateral Lunge;step up=Dumbbell Step Ups;step-up=Dumbbell Step Ups;dumbbell step up=Dumbbell Step Ups;' +
    'standing calf raise|machine=Standing Calf Raises;standing calf raise|dumbbell=Standing Dumbbell Calf Raise;standing calf raise|barbell=Standing Barbell Calf Raise;standing calf raise|bodyweight=Single-Leg Calf Raise;standing calf raise|smith machine=Smith Machine Calf Raise;standing calf raise|smith=Smith Machine Calf Raise;standing calf raise=Standing Calf Raises;seated calf raise|machine=Seated Calf Raise;seated calf raise|plate loaded=Seated Calf Raise;seated calf raise=Seated Calf Raise;calf press on leg press=Calf Press On The Leg Press Machine;calf press|machine=Calf Press;calf press on seated leg press=Calf Press On The Leg Press Machine;calf extension|machine=Calf Press;single leg standing calf raise|dumbbell=Single-Leg Dumbbell Calf Raise;' +
    'deadlift|barbell=Barbell Deadlift;deadlift|dumbbell=Dumbbell Deadlift;deadlift|trap bar=Trap Bar Deadlift;trap bar deadlift=Trap Bar Deadlift;deadlift|kettlebell=Kettlebell Deadlift;deadlift|smith machine=Smith Machine Stiff-Legged Deadlift;deadlift|band=Deadlift with Bands;deficit deadlift|barbell=Deficit Deadlift;romanian deadlift|barbell=Romanian Deadlift;romanian deadlift|dumbbell=Dumbbell Romanian Deadlift;single leg romanian deadlift|dumbbell=Single-Leg Dumbbell Romanian Deadlift;stiff leg deadlift|barbell=Stiff-Legged Barbell Deadlift;straight leg deadlift=Stiff-Legged Barbell Deadlift;stiff leg deadlift|dumbbell=Stiff-Legged Dumbbell Deadlift;sumo deadlift|barbell=Sumo Deadlift;rack pull|barbell=Rack Pulls;good morning|barbell=Good Morning;back extension=Hyperextensions (Back Extensions);back extension|machine=Hyperextensions (Back Extensions);back extension|hyperextension=Hyperextensions (Back Extensions);back extension|weighted hyperextension=Hyperextensions (Back Extensions);reverse hyperextension=Reverse Hyperextension;kettlebell swing=Kettlebell Swing;' +
    'bent over row|barbell=Bent Over Barbell Row;bent over row|dumbbell=Bent Over Two-Dumbbell Row;bent over row - underhand|barbell=Reverse Grip Bent-Over Rows;bent over one arm row|dumbbell=One-Arm Dumbbell Row;dumbbell row=One-Arm Dumbbell Row;row|dumbbell=One-Arm Dumbbell Row;pendlay row|barbell=Pendlay Row;t bar row=T-Bar Row with Handle;t-bar row=T-Bar Row with Handle;seated row|cable=Seated Cable Rows;seated cable row - v grip|cable=Seated Cable Rows;seated cable row - bar grip=Seated Cable Rows;seated cable row - bar wide grip=Seated Cable Rows;seated wide-grip row|cable=Seated Cable Rows;seated row|machine=Seated Machine Row;iso-lateral row|machine=Leverage Iso Row;iso-lateral high row|machine=Leverage High Row;iso-lateral low row=Leverage Iso Row;chest supported incline row|dumbbell=Dumbbell Incline Row;incline row|dumbbell=Dumbbell Incline Row;inverted row|bodyweight=Inverted Row;inverted row=Inverted Row;seal row|barbell=Lying Cambered Barbell Row;landmine row=Landmine Row;meadows rows|barbell=Meadows Row;renegade row|dumbbell=Dumbbell Renegade Row;single arm cable row=Seated One-arm Cable Pulley Rows;' +
    'lat pulldown|cable=Wide-Grip Lat Pulldown;lat pulldown|machine=Wide-Grip Lat Pulldown;lat pulldown - wide grip|cable=Wide-Grip Lat Pulldown;lat pulldown - underhand|cable=Underhand Cable Pulldowns;reverse grip lat pulldown|cable=Underhand Cable Pulldowns;lat pulldown - close grip|cable=Close-Grip Front Lat Pulldown;lat pulldown|single arm=One Arm Lat Pulldown;lat pulldown|band=Wide-Grip Lat Pulldown;iso-lateral lat pulldown=Wide-Grip Lat Pulldown;straight arm lat pulldown|cable=Straight-Arm Pulldown;rope straight arm pulldown=Rope Straight-Arm Pulldown;pull up=Pullups;pull up|weighted=Weighted Pull Ups;pull up|assisted=Machine Assisted Pull-Up;pull up|band=Band Assisted Pull-Up;wide pull up=Pullups;neutral grip pull up=Neutral-Grip Pull-Up;chin up=Chin-Up;chin up|weighted=Chin-Up;chin up|assisted=Machine Assisted Pull-Up;muscle up=Muscle Up;scapular pull ups=Scapular Pull-Up;dead hang=Dead Hang;face pull|cable=Face Pull;face pull=Face Pull;shrug|barbell=Barbell Shrug;shrug|dumbbell=Dumbbell Shrug;shrug|machine=Leverage Shrug;shrug|smith machine=Smith Machine Behind the Back Shrug;shrug|cable=Cable Shrugs;' +
    'overhead press|barbell=Standing Military Press;overhead press|dumbbell=Standing Dumbbell Press;overhead press|smith machine=Smith Machine Overhead Shoulder Press;overhead press|cable=Cable Shoulder Press;strict military press|barbell=Standing Military Press;standing military press|barbell=Standing Military Press;seated overhead press|barbell=Seated Barbell Military Press;seated overhead press|dumbbell=Seated Dumbbell Press;seated shoulder press|machine=Machine Shoulder (Military) Press;shoulder press|machine=Machine Shoulder (Military) Press;shoulder press|machine plates=Leverage Shoulder Press;shoulder press|plate loaded=Leverage Shoulder Press;shoulder press|dumbbell=Dumbbell Shoulder Press;shoulder press|barbell=Barbell Shoulder Press;arnold press|dumbbell=Arnold Dumbbell Press;push press=Push Press;push press|barbell=Push Press;push press|dumbbell=Dumbbell Push Press;z press|barbell=Z Press;landmine press=Landmine Press;' +
    'lateral raise|dumbbell=Side Lateral Raise;seated lateral raise|dumbbell=Seated Side Lateral Raise;lateral raise|cable=Cable Lateral Raise;single arm lateral raise|cable=Cable Lateral Raise;lateral raise|machine=Machine Lateral Raise;lateral raise|band=Lateral Raise - With Bands;front raise|dumbbell=Front Dumbbell Raise;front raise|cable=Front Cable Raise;front raise|barbell=Standing Front Barbell Raise Over Head;front raise|plate=Front Plate Raise;reverse fly|dumbbell=Reverse Flyes;rear delt reverse fly|dumbbell=Seated Bent-Over Rear Delt Raise;reverse fly|machine=Reverse Machine Flyes;rear delt reverse fly|machine=Reverse Machine Flyes;reverse fly|cable=Cable Rear Delt Fly;rear delt reverse fly|cable=Cable Rear Delt Fly;upright row|barbell=Upright Barbell Row;upright row|dumbbell=Standing Dumbbell Upright Row;upright row|cable=Upright Cable Row;band pullaparts=Band Pull Apart;' +
    'bicep curl|barbell=Barbell Curl;bicep curl|dumbbell=Dumbbell Bicep Curl;bicep curl|cable=Standing Biceps Cable Curl;bicep curl|machine=Machine Bicep Curl;bicep curl|ez bar=EZ-Bar Curl;ez bar biceps curl=EZ-Bar Curl;ez bar curl=EZ-Bar Curl;hammer curl|dumbbell=Hammer Curls;hammer curl|cable=Cable Hammer Curls - Rope Attachment;rope cable curl=Cable Hammer Curls - Rope Attachment;cross body hammer curl=Cross Body Hammer Curl;incline curl|dumbbell=Incline Dumbbell Curl;seated incline curl|dumbbell=Incline Dumbbell Curl;seated bicep curl|dumbbell=Seated Dumbbell Curl;preacher curl|barbell=Preacher Curl;preacher curl|dumbbell=Two-Arm Dumbbell Preacher Curl;preacher curl|machine=Machine Preacher Curls;preacher curl|ez bar=Preacher Curl;concentration curl|dumbbell=Concentration Curls;concentration curl=Concentration Curls;spider curl|dumbbell=Dumbbell Spider Curl;spider curl|barbell=Spider Curl;zottman curl|dumbbell=Zottman Curl;drag curl=Drag Curl;reverse curl|barbell=Reverse Barbell Curl;reverse curl|dumbbell=Standing Dumbbell Reverse Curl;reverse curl|cable=Reverse Cable Curl;behind the back curl|cable=Bayesian Cable Curl;wrist roller=Wrist Roller;seated palms up wrist curl=Seated Dumbbell Palms-Up Wrist Curl;seated wrist extension|barbell=Seated Palms-Down Barbell Wrist Curl;farmers walk=Farmer\'s Walk;farmer\'s walk=Farmer\'s Walk;' +
    'triceps pushdown=Triceps Pushdown;triceps pushdown|cable - straight bar=Triceps Pushdown;tricep pushdown|cable - straight bar=Triceps Pushdown;triceps rope pushdown=Triceps Pushdown - Rope Attachment;single arm triceps pushdown|cable=Cable One Arm Tricep Extension;triceps extension=Seated Triceps Press;triceps extension|dumbbell=Seated Triceps Press;triceps extension|barbell=Standing Overhead Barbell Triceps Extension;triceps extension|cable=Triceps Overhead Extension with Rope;overhead triceps extension|cable=Triceps Overhead Extension with Rope;triceps extension|machine=Machine Triceps Extension;single arm tricep extension|dumbbell=Dumbbell One-Arm Triceps Extension;skullcrusher|barbell=EZ-Bar Skullcrusher;skullcrusher|dumbbell=Lying Dumbbell Tricep Extension;triceps kickback|dumbbell=Tricep Dumbbell Kickback;triceps kickback|cable=Cable Triceps Kickback;triceps dip=Dips - Triceps Version;triceps dip|weighted=Dips - Triceps Version;triceps dip|assisted=Dip Machine;seated dip machine=Dip Machine;bench dip=Bench Dips;jm press|barbell=JM Press;' +
    'push up=Pushups;push up|weighted=Pushups;push up|knees=Knee Push-Up;push up - close grip=Push-Ups - Close Triceps Position;diamond push up=Push-Ups - Close Triceps Position;incline push ups=Incline Push-Up;decline push up=Decline Push-Up;pike pushup=Pike Push-Up;handstand push up=Handstand Push-Ups;ring dips=Ring Dips;' +
    'crunch=Crunches;crunch|weighted=Weighted Crunches;crunch|machine=Ab Crunch Machine;cable crunch=Cable Crunch;decline crunch=Decline Crunch;decline crunch|weighted=Decline Crunch;reverse crunch=Reverse Crunch;bicycle crunch=Air Bike;sit up=Sit-Up;sit up|weighted=Dumbbell Sit-Up;plank=Plank;side plank=Side Bridge;hanging leg raise=Hanging Leg Raise;hanging knee raise=Hanging Knee Raise;knee raise|captain\'s chair=Knee/Hip Raise On Parallel Bars;leg raise parallel bars=Knee/Hip Raise On Parallel Bars;knee raise parallel bars=Knee/Hip Raise On Parallel Bars;lying leg raise=Flat Bench Lying Leg Raise;russian twist=Russian Twist;russian twist|bodyweight=Russian Twist;russian twist|weighted=Dumbbell Russian Twist;ab wheel=Ab Roller;ab wheel rollout=Ab Roller;toes to bar=Toes To Bar;v up=Jackknife Sit-Up;hollow hold=Hollow Body Hold;hollow rock=Hollow Body Hold;dead bug=Dead Bug;bird dog=Bird Dog;mountain climber=Mountain Climbers;flutter kicks=Flutter Kicks;torso rotation|machine=Cable Russian Twists;cable twist=Standing Cable Wood Chop;side bend|dumbbell=Dumbbell Side Bend;pallof press=Pallof Press;dragon flag=Dragon Flag;' +
    'burpee=Burpee;box jump=Front Box Jump;jump rope=Rope Jumping;jumping jack=Star Jump;battle ropes=Battling Ropes;clean|barbell=Clean;power clean|barbell=Power Clean;power clean=Power Clean;hang clean|barbell=Hang Clean;clean and jerk|barbell=Clean and Jerk;clean and press|barbell=Clean and Press;snatch|barbell=Snatch;power snatch|barbell=Power Snatch;hang snatch|barbell=Hang Snatch;thruster|barbell=Barbell Thruster;thruster|kettlebell=Kettlebell Thruster;thruster|dumbbell=Dumbbell Thruster;kettlebell turkish get up=Kettlebell Turkish Get-Up (Squat style);turkish get up=Kettlebell Turkish Get-Up (Squat style);sled push=Sled Push;' +
    'running=Running;running|treadmill=Running, Treadmill;treadmill=Running, Treadmill;walking=Walking;hiking=Walking;cycling=Bicycling;cycling|indoor=Bicycling, Stationary;spinning=Bicycling, Stationary;elliptical trainer=Elliptical Trainer;elliptical machine=Elliptical Trainer;rowing|machine=Rowing, Stationary;rowing machine=Rowing, Stationary;stair machine=Stairmaster;stair machine|steps=Stairmaster;climbing=Rope Climb;air bike=Fan Bike', m = {};
  T.split(';').forEach(function (r) { var i = r.lastIndexOf('='); if (i > 0) m[r.slice(0, i)] = r.slice(i + 1); }); return m;
})();
function impNorm(s) { return String(s).toLowerCase().replace(/[’`]/g, "'").replace(/\b(bicep|tricep)s?\b/g, function (x, y) { return y === 'bicep' ? 'bicep' : 'triceps'; }).replace(/\s+/g, ' ').trim(); }
var IMP_EQ = { barbell: 'barbell', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', 'smith machine': 'machine', kettlebell: 'kettlebells', band: 'bands', bodyweight: 'body only', 'ez bar': 'e-z curl bar', 'plate loaded': 'machine', weighted: '', assisted: 'machine' };
function impToks(s) { return impNorm(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(\w{3,}?)(e?s)\b/g, function (x, a, b) { return /(ss|us|ps)$/.test(x) && !/ups$/.test(x) ? x : a + (b === 'es' && !/(ch|sh|ss|x)$/.test(a) ? 'e' : ''); }).split(' ').filter(function (t) { return t && !/^(the|with|on|a|and|of|to|grip|medium)$/.test(t); }); }
/* best match for a name from another app: {n, sure} or null */
function impMatch(name) {
  var own = (S.settings.custom || []).filter(function (c) { return !c.del && impNorm(c.n) === impNorm(name); })[0]; if (own) return { n: own.n, sure: true };
  if (BYNAME[name] && !BYNAME[name].gone) return { n: name, sure: true };
  var low = impNorm(name), m = low.match(/^(.*?)\s*\(([^()]*)\)$/), base = m ? m[1] : low, eq = m ? m[2] : '';
  if (eq === 'smith') eq = 'smith machine'; if (eq === 'resistance band') eq = 'band';
  var hit = IMP_MAP[low] || (m ? IMP_MAP[base + '|' + eq] : IMP_MAP[base]); if (!hit && !IMP_MAP.done) { var k2 = {}; Object.keys(IMP_MAP).forEach(function (k) { k2[impNorm(k.split('|')[0]) + (k.indexOf('|') > 0 ? '|' + k.split('|')[1] : '')] = IMP_MAP[k]; }); Object.keys(k2).forEach(function (k) { if (!IMP_MAP[k]) IMP_MAP[k] = k2[k]; }); IMP_MAP.done = 'x'; hit = m ? IMP_MAP[base + '|' + eq] : IMP_MAP[base]; }
  if (!hit && !m && /^(front |box |overhead )?squat$|^(incline |decline )?bench press$|^(romanian |sumo )?deadlift$|^(overhead|military) press$|^hip thrust$|^bent over row$|^bicep curl$/.test(base)) hit = IMP_MAP[base.replace('military', 'overhead') + '|barbell'];
  if (hit && BYNAME[hit]) return { n: hit, sure: true };
  var A = impToks(base), want = IMP_EQ[eq], best = null, bs = 0; if (!A.length) return null;
  EX.forEach(function (e) {
    if (e.cu || e.c === 'stretching' && !/stretch/.test(low)) return;
    [e.n].concat(e.al || []).forEach(function (nm) {
      var B = impToks(nm), eqW = { barbell: 1, dumbbell: 1, cable: 1, machine: 1, smith: 1, kettlebell: 1, band: 1, ez: 1, bar: 1 };
      var A2 = A.filter(function (t) { return !eqW[t]; }), B2 = B.filter(function (t) { return !eqW[t]; }), c = 0; A2.forEach(function (t) { if (B2.indexOf(t) >= 0) c++; });
      if (!A2.length || !B2.length || !c) return; var s = 2 * c / (A2.length + B2.length);
      if (A2[A2.length - 1] !== B2[B2.length - 1] && B2.indexOf(A2[A2.length - 1]) < 0) s -= .25;   // the last word is the movement: press, row, curl
      if (want != null && want !== '') s += e.q === want && (eq !== 'smith machine' || /smith/i.test(e.n)) ? .15 : -.3;
      else A.forEach(function (t) { if (eqW[t]) s += B.indexOf(t) >= 0 || (e.q || '').indexOf(t) >= 0 ? .1 : -.2; });
      if (s > bs) { bs = s; best = e; }
    });
  });
  return best && bs >= .78 ? { n: best.n, sure: bs >= 1.09 } : null;
}
function csvParse(t) {
  t = String(t).replace(/^\uFEFF/, ''); var nl = t.indexOf('\n'), head = nl < 0 ? t : t.slice(0, nl), sep = ',', mx = 0;
  [',', ';', '\t'].forEach(function (c) { var n = head.split(c).length; if (n > mx) { mx = n; sep = c; } });
  var rows = [], r = [], f = '', q = false;
  for (var i = 0; i < t.length; i++) {
    var c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === sep) { r.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; r.push(f); f = ''; if (r.length > 1 || r[0]) rows.push(r); r = []; }
    else f += c;
  }
  r.push(f); if (r.length > 1 || r[0]) rows.push(r); return rows;
}
function impNum(v) { v = String(v == null ? '' : v).trim(); if (!v) return 0; if (/^\d+,\d+$/.test(v)) v = v.replace(',', '.'); var n = parseFloat(v.replace(/,/g, '')); return isFinite(n) && n > 0 ? n : 0; }
function impDate(v) {
  v = String(v || '').trim(); var m, M = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  var hh = function (h, ap) { h = +h || 0; if (/p/i.test(ap || '') && h < 12) h += 12; if (/a/i.test(ap || '') && h === 12) h = 0; return h; };
  if ((m = v.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m)?)?/i))) return new Date(+m[1], m[2] - 1, +m[3], m[4] ? hh(m[4], m[7]) : 12, +m[5] || 0, +m[6] || 0).getTime();
  if ((m = v.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})(?:[, ]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m)?)?/i)) && M[m[2].toLowerCase()] != null) return new Date(+m[3], M[m[2].toLowerCase()], +m[1], m[4] ? hh(m[4], m[7]) : 12, +m[5] || 0, +m[6] || 0).getTime();
  if ((m = v.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:[, ]+(?:at )?(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m)?)?/i)) && M[m[1].toLowerCase()] != null) return new Date(+m[3], M[m[1].toLowerCase()], +m[2], m[4] ? hh(m[4], m[7]) : 12, +m[5] || 0, +m[6] || 0).getTime();
  var t = Date.parse(v); return isNaN(t) ? 0 : t;
}
function impDur(v) { v = String(v || ''); var h = v.match(/(\d+)\s*h/i), m = v.match(/(\d+)\s*m/i), s = v.match(/(\d+)\s*s/i); if (h || m || s) return (h ? +h[1] * 3600 : 0) + (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0); var c = v.match(/^(\d+):(\d+)(?::(\d+))?$/); if (c) return c[3] != null ? +c[1] * 3600 + +c[2] * 60 + +c[3] : +c[1] * 60 + +c[2]; return impNum(v); }
/* read a Strong or Hevy export: {app, unit, ws: [{t, dur, sets: [{n, w, r, d, tm, wu, k, ef}]}]} */
function impRead(txt) {
  var R = csvParse(txt); if (R.length < 2) return null;
  var H = R[0].map(function (h) { return h.toLowerCase().replace(/[^a-z0-9#]+/g, ' ').trim(); }), col = function (re) { for (var i = 0; i < H.length; i++) if (re.test(H[i])) return i; return -1; };
  var hv = col(/^exercise title$/) >= 0, C = hv ? { t: col(/^start time$/), e: col(/^end time$/), wn: col(/^title$/), n: col(/^exercise title$/), ty: col(/^set type$/), w: col(/^weight/), r: col(/^reps$/), d: col(/^distance/), s: col(/^duration/), rpe: col(/^rpe$/) }
    : { t: col(/^date$/), e: col(/^duration/), wn: col(/^workout name$/), n: col(/^exercise name$/), ty: col(/^set order$/), w: col(/^weight(?! unit)/), wu: col(/^weight unit$/), r: col(/^reps$/), d: col(/^distance(?! unit)/), du: col(/^distance unit$/), s: col(/^seconds/), rpe: col(/^rpe$/) };
  if (C.n < 0 || C.t < 0 || C.r < 0) return null;
  var wh = H[C.w] || '', dh = H[C.d] || '', out = { app: hv ? 'Hevy' : 'Strong', unit: /kg/.test(wh) ? 'kg' : /lb/.test(wh) ? 'lb' : null, dist: /meter|\bm\b/.test(dh) ? 'm' : /mile|\bmi\b/.test(dh) ? 'mi' : /km|kilom/.test(dh) ? 'km' : null, ws: [] }, by = {}, bad = 0;
  if (!hv && C.wu >= 0) for (var u = 1; u < R.length && !out.unit; u++) { var uv = String(R[u][C.wu] || '').toLowerCase(); if (/kg/.test(uv)) out.unit = 'kg'; else if (/lb/.test(uv)) out.unit = 'lb'; }
  if (!hv && C.du >= 0) for (u = 1; u < R.length && !out.dist; u++) { var dv = String(R[u][C.du] || '').toLowerCase().trim(); if (/^km/.test(dv)) out.dist = 'km'; else if (/^mi/.test(dv)) out.dist = 'mi'; else if (/^m/.test(dv)) out.dist = 'm'; }
  for (var i = 1; i < R.length; i++) {
    var x = R[i], n = String(x[C.n] || '').trim(), ty = String(x[C.ty] || '').trim().toLowerCase(); if (!n || /rest timer|note/.test(ty)) continue;
    var t = impDate(x[C.t]); if (!t) { bad++; continue; }
    var key = t + '|' + (x[C.wn] || ''), W = by[key]; if (!W) { W = by[key] = { t: t, dur: hv ? Math.max(0, (impDate(x[C.e]) - t) / 1000) : impDur(x[C.e]), sets: [] }; out.ws.push(W); }
    var s = { n: n, w: impNum(x[C.w]), r: Math.round(impNum(x[C.r])), d: impNum(x[C.d]), tm: Math.round(impNum(x[C.s])) }, rp = impNum(x[C.rpe]);
    if (/^w/.test(ty)) s.wu = 1; if (/^d/.test(ty)) s.k = 'd'; if (/^f/.test(ty)) s.ef = 3; if (rp) s.ef = rp >= 9.5 ? 3 : rp >= 8 ? 2 : 1;
    if (s.r || s.d || s.tm) W.sets.push(s);
  }
  out.ws = out.ws.filter(function (w) { return w.sets.some(function (s) { return !s.wu; }); }).sort(function (a, b) { return a.t - b.t; });
  return out.ws.length ? out : null;
}
function impOpen(txt) {
  var F = impRead(txt); if (!F) { openSheet('Import workouts', '<div class="banner bad"><span>That does not look like a Strong or Hevy export. It should be the .csv file from the app\'s "Export data".</span></div><button class="btn block" data-act="close">OK</button>'); return; }
  var L = {}, order = []; F.ws.forEach(function (w) { var seen = {}; w.sets.forEach(function (s) { if (s.wu) return; var o = L[s.n]; if (!o) { o = L[s.n] = { n: s.n, c: 0, reps: 0, secs: 0, dist: 0 }; order.push(o); } if (!seen[s.n]) { o.c++; seen[s.n] = 1; } if (s.r) o.reps++; else if (s.tm) o.secs++; if (s.d) o.dist++; }); });
  order.forEach(function (o) { var m = impMatch(o.n); o.to = m ? m.n : !o.reps && (!o.secs || !cxGuess(o.n).p.length) ? null : '*';   // yoga, swimming and the like: skipped unless you say otherwise
    o.sure = !!(m && m.sure); o.g = cxGuess(o.n).p[0] || ''; });
  U.imp = { f: F, unit: F.unit || ownUnit(), list: order.sort(function (a, b) { return (a.sure - b.sure) || b.c - a.c; }), all: false }; impSheet();
}
function impDay(t) { var d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
function impRow(o) {
  var i = U.imp.list.indexOf(o), x = o.to && o.to !== '*' ? BYNAME[o.to] : null;
  return '<div class="improw"><button class="row" style="gap:10px;width:100%;text-align:left" data-act="xiPick" data-i="' + i + '"><span class="thumb" style="width:54px;flex:none">' + (x ? demoHTML(x, false) : '<span class="cxph">' + (o.to ? '＋' : '–') + '</span>') + '</span><span class="grow"><span class="note">' + esc(o.n) + ' · ' + o.c + '×</span><br><b>' + (x ? esc(o.to) : o.to ? 'Add as my own exercise' : 'Skip') + '</b></span><span class="linkbtn accent">Change</span></button>' +
    (o.to === '*' ? '<select class="input" data-imp="' + i + '" aria-label="Main muscle for ' + esc(o.n) + '"><option value="">Pick its main muscle…</option>' + GROUPS.map(function (g) { return '<option' + (o.g === g ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select>' : '') + '</div>';
}
function impSheet() {
  var I = U.imp, ws = I.f.ws, chk = I.list.filter(function (o) { return !o.sure; }), ok = I.list.filter(function (o) { return o.sure; }), nu = ws.filter(function (w) { return !impDup(w); }).length;
  openSheet('Import from ' + I.f.app, '<div class="grid2"><div class="stat"><div class="v">' + ws.length + '</div><div class="k">Workouts</div></div><div class="stat"><div class="v">' + I.list.length + '</div><div class="k">Exercises</div></div></div>' +
    '<div class="note">' + impDay(ws[0].t) + ' to ' + impDay(ws[ws.length - 1].t) + (nu < ws.length ? '. ' + (nu ? (ws.length - nu) + ' are already here and will be left alone.' : 'All of them are already here.') : '') + '</div>' +
    (I.f.unit ? '' : '<div><span class="field-label">The file does not say: which unit were you using?</span><div class="seg" role="group"><button aria-pressed="' + (I.unit === 'lb') + '" data-act="xiUnit" data-k="lb">Pounds</button><button aria-pressed="' + (I.unit === 'kg') + '" data-act="xiUnit" data-k="kg">Kilograms</button></div></div>') +
    (chk.length ? '<div class="section" style="gap:8px"><h3 style="font-size:20px">Check these ' + chk.length + '</h3>' + chk.map(impRow).join('') + '</div>' : '') +
    (ok.length ? '<details class="card"' + (I.all ? ' open' : '') + '><summary style="cursor:pointer;font-weight:600">' + ok.length + ' matched for you</summary><div class="section" style="gap:8px;margin-top:10px">' + ok.map(impRow).join('') + '</div></details>' : '') +
    '<div class="note">Dumbbell weights are read as the weight of one dumbbell. Warm-up sets are left out.</div><button class="btn primary block" data-act="xiGo"' + (nu ? '' : ' disabled') + '>Import ' + nu + ' workout' + (nu === 1 ? '' : 's') + '</button>');
}
function impPickList() { var I = U.imp, o = I.list[I.at], q = I.q || ''; return filterEx(q, [], 'all', 'all', 'all').slice(0, 25).map(function (e) { return xrow(e, 'xiSet'); }).join('') || '<div class="note">No matches.</div>'; }
function impPick(i) {
  var I = U.imp, o = I.list[i]; I.at = i; I.q = o.to && o.to !== '*' ? '' : impToks(o.n.replace(/\(.*\)/, '')).slice(-1)[0] || ''; if (I.q && !filterEx(I.q, [], 'all', 'all', 'all').length) I.q = '';
  openSheet('Match “' + o.n + '”', '<div class="row" style="gap:8px"><button class="btn small grow" data-act="xiOwn">Add as my own</button><button class="btn small grow" data-act="xiSkip">Skip it</button><button class="btn small ghost" data-act="xiBack">Back</button></div><input class="input" id="impq" type="search" placeholder="Search exercises" value="' + esc(I.q) + '" autocomplete="off"><div id="implist">' + impPickList() + '</div>');
}
function impDup(w) { var id = 'i' + w.t.toString(36); return S.workouts.some(function (x) { return x.id === id || Math.abs(x.t - w.t) < 120000; }); }
function impGo() {
  var I = U.imp, st = S.settings, miss = I.list.filter(function (o) { return o.to === '*' && !o.g; })[0]; if (miss) { toast('Pick a main muscle for ' + miss.n + ', or skip it.'); return; }
  var map = {}, cu = (st.custom || []).slice(), made = 0;
  I.list.forEach(function (o) {
    if (o.to !== '*') { map[o.n] = o.to; return; }
    var nm = o.n.replace(/\s+/g, ' ').slice(0, 60), g = cxGuess(nm), have = cu.filter(function (c) { return c.n === nm; })[0]; map[o.n] = nm;
    if (have) { delete have.del; return; }
    if (BYNAME[nm] && !BYNAME[nm].gone) return;
    cu.push({ n: nm, q: cxGuessQ(nm), p: [o.g], s: g.p[0] === o.g ? g.s : [], like: '', t: o.secs > o.reps ? 1 : 0, i: '' }); made++;
  });
  if (cu.filter(function (c) { return !c.del; }).length > 200) { toast('That is more than 200 of your own exercises. Match or skip some first.'); return; }
  st.custom = cu; cxSync();
  var kg = I.unit === 'kg', dist = I.f.dist || (kg ? 'km' : 'mi'), km = dist === 'm' ? .001 : dist === 'mi' ? KM_MI : 1, n = 0, ids = [];
  I.f.ws.forEach(function (w) {
    if (impDup(w)) return; var ex = [], at = {};
    w.sets.forEach(function (s) {
      var to = map[s.n], x = to && BYNAME[to]; if (!x || s.wu) return; var o = null;
      if (isDist(x)) { if (s.d || s.tm) { o = { w: 0, r: 1 }; if (s.d) o.d = s.d * km; if (s.tm) o.tm = s.tm; } }
      else { var r = isTimed(x) ? s.tm || s.r : s.r; if (r) { o = { w: kg ? s.w * LB : s.w, r: r }; if (s.k) o.k = s.k; if (s.ef && !isTimed(x)) o.ef = s.ef; } }
      if (!o) return; if (at[to] == null) { at[to] = ex.length; ex.push({ n: to, sets: [] }); } var E = ex[at[to]]; if (!E.sets.length) delete o.k; E.sets.push(o);
    });
    if (!ex.length) return; var id = 'i' + w.t.toString(36);
    S.workouts.push({ id: id, t: w.t, dur: Math.round(clamp(w.dur || 3600, 60, 5 * 3600)), ex: ex, ed: Date.now() }); dirtyMonths[monthKey(w.t)] = 1; ids.push(id); n++;
  });
  S.workouts.sort(function (a, b) { return a.t - b.t; });
  st.deleted = (st.deleted || []).filter(function (x) { return ids.indexOf(x) < 0; }); st.undel = (st.undel || []).concat(ids).slice(-500);
  U.imp = null; persist({ settings: true }); closeSheet(); render(); toast('Imported ' + n + ' workout' + (n === 1 ? '' : 's') + (made ? ' and ' + made + ' exercise' + (made === 1 ? '' : 's') + ' of your own' : '') + '.');
}
function importClick(a, d) {
  var I = U.imp; if (!I) return true;
  if (a === 'xiUnit') { I.unit = d.k; impSheet(); }
  if (a === 'xiPick') impPick(+d.i);
  if (a === 'xiBack') impSheet();
  if (a === 'xiOwn') { I.list[I.at].to = '*'; impSheet(); }
  if (a === 'xiSkip') { I.list[I.at].to = null; impSheet(); }
  if (a === 'xiSet') { I.list[I.at].to = d.n; impSheet(); }
  if (a === 'xiGo') impGo();
  return true;
}
document.addEventListener('input', function (ev) { if (ev.target.id === 'impq' && U.imp) { U.imp.q = ev.target.value; var l = $('#implist'); if (l) l.innerHTML = impPickList(); } });
document.addEventListener('change', function (ev) {
  var t = ev.target; if (t.dataset && t.dataset.imp != null && U.imp) { U.imp.list[+t.dataset.imp].g = t.value; return; }
  if (t.id === 'importfile' && t.files && t.files[0]) { var fr = new FileReader(); fr.onload = function () { t.value = ''; impOpen(String(fr.result || '')); }; fr.readAsText(t.files[0]); }
});
function importCard() {
  return '<div class="card section" style="gap:10px"><div class="xname">Import from Strong or Hevy</div><div class="note">Bring your old workouts with you. In Strong or Hevy, open Settings and find the option to export your data. Save the .csv file, then pick it here.</div><label class="btn block" for="importfile" style="cursor:pointer">Choose the .csv file…</label><input type="file" id="importfile" accept=".csv,text/csv,text/plain,text/comma-separated-values" hidden></div>';
}

/* ===== a short coach's note after each workout ===== */
function coachNote(w, prior, ranges) {
  var L = [], up = [], down = [], same = 0, first = [], prs = findPRs(prior, w), seen = {}, rated = [], solid = prior.filter(function (x) { return !x.easy; }), txt = function (n, v) { var x = BYNAME[n]; return isTimed(x) ? Math.round(v) + ' s' : isBW(x) ? Math.round(v) + ' reps' : toDisp(v, unit()) + ' ' + uLabel(); };
  var list = w.ex.filter(function (e) { var x = BYNAME[e.n]; if (!x || isDist(x) || x.c === 'stretching' || seen[e.n]) return false; seen[e.n] = 1; return true; });
  if (!list.length) { var ds = w.ex.filter(function (e) { return BYNAME[e.n] && isDist(BYNAME[e.n]); })[0]; return ds ? ['Cardio done. It counts toward your week and leaves your lifting numbers alone.'] : w.ex.length ? ['Stretching done. Little and often is what makes this work.'] : []; }
  list.forEach(function (e, i) {
    var x = BYNAME[e.n], ls = lastSession(solid, e.n), now = sessionBest(x, e.sets, w.t); e.sets.forEach(function (s) { if (s.ef && !s.k) rated.push(+s.ef); });
    if (!ls) { first.push(e.n); return; } var was = sessionBest(x, ls.e.sets, ls.w.t); if (!(was > 0 && now > 0)) return;
    var p = now / was - 1, o = { n: e.n, p: p, i: i, ls: ls, now: now, was: was }; if (p > .005) up.push(o); else if (p < -.05) down.push(o); else same++;
  });
  up.sort(function (a, b) { return b.p - a.p; }); down.sort(function (a, b) { return a.p - b.p; });
  var and = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; }, cmp = up.length + down.length + same;
  if (w.easy) return ['Easy week session done. The lighter weights were the plan, so ignore any drop. You should come back fresher next week.'];
  /* 1: what went well */
  if (prs.length) { prs.sort(function (a, b) { return b.best / b.prev - a.best / a.prev; }); L.push(prs.length === 1 ? 'New best on ' + prs[0].n + ': ' + txt(prs[0].n, prs[0].best) + (isBW(BYNAME[prs[0].n]) ? '' : ' estimated max') + ', up from ' + txt(prs[0].n, prs[0].prev) + '.' : 'New bests on ' + and(prs.slice(0, 3).map(function (q) { return q.n; })) + (prs.length > 3 ? ' and ' + (prs.length - 3) + ' more' : '') + '.'); }
  else if (up.length) L.push((cmp > 1 ? up.length + ' of ' + cmp + ' lifts beat last time, led by ' : 'You beat last time on ') + up[0].n + ' (+' + Math.max(1, Math.round(up[0].p * 100)) + '%).');
  else if (cmp && same >= down.length) L.push('You held steady against last time. That is a normal session, not a wasted one.');
  else if (!cmp) L.push(first.length > 1 ? 'First time logging these ' + first.length + ' exercises. Today sets your starting point.' : 'First time logging ' + first[0] + '. Today sets your starting point.');
  /* 2: the one thing to know */
  var H = allHistories(prior.concat([w])), st = null, recent = Date.now() - w.t < 3 * DAY; if (recent) list.forEach(function (e) { if (!st && !prs.some(function (q) { return q.n === e.n; }) && plateauOf(H[e.n])) st = e.n; });
  var easy = rated.length >= 3 && rated.filter(function (v) { return v === 1; }).length > rated.length / 2, hard = rated.length >= 3 && rated.filter(function (v) { return v === 3; }).length > rated.length / 2;
  if (down.length) {
    var q = down[0], g = BYNAME[q.n].p[0], dd = (w.t - q.ls.w.t) / DAY, near = null, oi = 0; q.ls.w.ex.some(function (e, i) { oi = i; return e.n === q.n; });
    prior.forEach(function (o) { if (w.t - o.t < 2.2 * DAY && w.t > o.t && o.ex.some(function (e) { var x = BYNAME[e.n]; return x && x.c !== 'stretching' && x.p.indexOf(g) >= 0; })) near = o; });
    var why = near && g ? 'You trained ' + g.toLowerCase() + ' ' + (w.t - near.t < 1.2 * DAY ? 'the day before' : 'two days before') + ', so it was likely still tired.' : dd > 21 ? 'It had been ' + Math.round(dd / 7) + ' weeks, so that is expected. It comes back fast.' : q.i >= oi + 2 ? 'You did it later in the workout than last time, when you were more tired.' : 'One lower day is normal. Aim to match last time next session.';
    L.push(q.n + ': down ' + Math.round(-q.p * 100) + '%. ' + why);
  } else if (st) L.push('No progress on ' + st + ' in your last few sessions. ' + (plateauTips(st).tips || plateauTips(st) || [''])[0]);
  else if (easy) L.push('Most sets felt easy, so your weights will go up sooner.');
  else if (hard) L.push('Most sets were all out. Stopping with 1 or 2 reps left builds just as much and recovers faster.');
  /* 3: what to change next time */
  if (!w.pg) {
    var all = prior.concat([w]), nx = null; list.forEach(function (e) {
      if (S.workouts.some(function (o) { return o.t > w.t && o.ex.some(function (z) { return z.n === e.n; }); })) return; var x = BYNAME[e.n], R = (ranges && ranges[e.n]) || defaultItem(e.n, S.settings.goal), top = 0; if (isTimed(x) || isBW(x)) return;
      e.sets.forEach(function (s) { if (!s.k) top = Math.max(top, +s.w || 0); }); var g = suggest(all, e.n, R.lo, R.hi, unit()); if (g.w == null || !top) return;
      var sc = (Math.abs(g.w - top) > WEPS ? 2 : 0) + (isComp(x) ? 1 : 0); if (!nx || sc > nx.sc) nx = { sc: sc, n: e.n, g: g, top: top };
    });
    if (nx) L.push('Next time on ' + nx.n + ': ' + toDisp(nx.g.w, unit()) + ' ' + uLabel() + loadSuffix(BYNAME[nx.n]) + '\u00a0×\u00a0' + nx.g.r + (nx.g.w > nx.top + WEPS ? ', a step up.' : nx.g.w < nx.top - WEPS ? ', a step back so the reps are there.' : '.'));
  }
  return L.slice(0, 3);
}
function coachHTML(w, prior, ranges) {
  var L = []; try { L = coachNote(w, prior, ranges); } catch (e) { } if (!L.length) return '';
  return '<div class="card section coach"><div class="xname">Coach\'s note</div>' + L.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') + '</div>';
}
