/* What each level takes, by sex, bodyweight and age. Ben's rule: Novice is stronger than 20% of students in weight training classes, Intermediate 50%, Advanced 80%, Elite 95%.
   The students are from two studies of 10-rep maxes, 1,095 men (https://journal.iusca.org/index.php/Journal/article/view/40) and 371 women
   (https://doaj.org/article/56ef004b5f844864afbd4531896a62ba), both CC BY 4.0. Squat and deadlift weren't in them, so they use OpenPowerlifting contest results
   (public domain, https://www.openpowerlifting.org) at the points where the same students' bench press falls. Every other lift is an estimated share of one of those three.
   Don't tune these to Strength Level's tables: its terms don't allow that without a licence. README.md has the detail. */
const Standards = (() => {
  /* one-rep max at the start of Novice, Intermediate, Advanced and Elite, as [kg at 80 kg bodyweight, b, c]: kg * exp(b x + c x²), x = ln(bodyweight / 80) */
  const FIT = {
    m: { squat: [[115.61, 0.964, -1.195], [144.64, 0.845, -0.757], [168.19, 0.78, -0.52], [203.52, 0.728, -0.312]], bench: [[81.92, 0.596, -0.858], [96.85, 0.734, -0.873], [112.44, 0.717, -0.725], [131.64, 0.734, -0.863]], deadlift: [[147.3, 0.772, -0.938], [178.01, 0.666, -0.704], [201.9, 0.597, -0.506], [238.33, 0.564, -0.36]] },
    f: { squat: [[68.2, 0.119, -0.773], [78.98, 0.207, -0.703], [92.92, 0.27, -0.692], [115.36, 0.318, -0.548]], bench: [[40.21, 0.29, -0.67], [44.31, 0.308, -0.439], [50.4, 0.248, -0.576], [61.85, 0.25, -0.644]], deadlift: [[95.18, 0.278, -0.686], [104.64, 0.271, -0.592], [116.6, 0.252, -0.521], [138.71, 0.234, -0.49]] }
  };
  /* the bodyweights the curves hold for; anyone outside uses the nearest */
  const SPAN = { m: [55, 110], f: [45, 85] };
  /* strength at each age against ages 24 to 34, the middle of the three lifts */
  const AGE = [[14, 0.74], [17, 0.85], [19, 0.93], [22, 0.98], [24, 1], [34, 1], [37, 0.97], [42, 0.94], [47, 0.91], [52, 0.87], [57, 0.84], [62, 0.78], [67, 0.73], [75, 0.63]];
  /* no level: help or resistance that isn't a plain weight, and moves judged by reps, time or distance */
  const NONE = /assist|\bband\b|suspension|sandbag|\bballs?\b|\bsled\b|carry|farmer|\bneck\b|halo|burpee|jump(?!.*shrug)|landmine 180|wrist roller|push ?ups?\b|(leg|knee) raise|hyperextension|nordic|glute ham|pistol|(negative|kipping|scapular).*pull/;
  /* Two kinds of lift aren't judged on the weight lifted. counts(): plain pull-ups, chin-ups and triceps dips, in reps. adds(): weighted pull-ups, chin-ups and dips, in kg added,
     with bodyweight put in here so it's always today's. key(): the name someone's own values are kept under. Added weights get their own, because older ones included bodyweight. */
  const counts = t => /\b(pull|chin)[ -]?ups?\b|^triceps dip$/i.test(t) && !/assist|weighted|\bband\b/i.test(t), adds = t => /\b((pull|chin)[ -]?ups?|dips?)\b.*\(weighted\)/i.test(t), key = t => adds(t) ? t + " added" : t;
  /* what a set is worth: its reps, or the estimated one-rep max in kg (just the added part for adds(), though bodyweight is in the sum). null if the set can't say. */
  const worth = (title, { weight_kg: kg, reps }, bw) => counts(title) ? reps : adds(title) && bw > 0 ? (bw + (kg || 0)) * (1 + reps / 30) - bw : kg > 0 ? kg * (1 + reps / 30) : null;
  /* [title, lift it's a share of, men, women, "plus" when bodyweight is lifted too, or "reps" when it's turned into reps at bodyweight]. First match wins, so narrower names come first. Dumbbells and kettlebells are per hand. */
  const S = "squat", B = "bench", D = "deadlift";
  const SHARE = [
    [/clean and jerk/, S, .66, .64], [/split jerk/, S, .68, .66], [/clean and press/, S, .44, .42], [/clean pull/, D, .72, .72], [/kettlebell clean/, S, .17, .17], [/power clean|hang clean/, S, .61, .6], [/\bclean\b/, S, .68, .66],
    [/dumbbell snatch|kettlebell snatch/, S, .22, .22], [/power snatch|hang snatch/, S, .47, .45], [/snatch/, S, .52, .5], [/kettlebell high pull/, D, .2, .2], [/high pull/, D, .5, .5], [/jump shrug/, D, .6, .6],
    [/thruster.*kettlebell/, S, .16, .16], [/thruster/, S, .5, .48], [/landmine squat and press/, S, .4, .4], [/kettlebell swing/, D, .25, .25], [/turkish/, B, .3, .35],
    [/single leg.*(romanian|deadlift).*dumbbell/, D, .15, .15], [/single leg.*(romanian|deadlift)/, D, .42, .42], [/romanian.*dumbbell/, D, .26, .26], [/romanian/, D, .75, .75], [/(straight|stiff).*deadlift/, D, .72, .72], [/rack pull/, D, 1.15, 1.15],
    [/deadlift.*trap/, D, 1.06, 1.06], [/deadlift.*dumbbell/, D, .32, .32], [/deadlift/, D, 1, 1], [/good morning/, S, .5, .5], [/pull through/, D, .42, .45],
    [/single leg (hip thrust|glute bridge)/, D, .16, .18], [/hip thrust.*dumbbell/, D, .35, .4], [/hip thrust/, D, 1, 1.1], [/frog pump/, D, .3, .33], [/glute bridge/, D, 1.05, 1.15], [/back extension/, D, .55, .55],
    [/cable.*glute kickback|glute kickback.*cable/, S, .13, .17], [/glute kickback|rear kick/, S, .45, .5], [/hip (ab|ad)duction.*cable/, S, .15, .18], [/hip (ab|ad)duction/, S, .6, .75],
    [/single leg press/, B, 1.45, 2.4], [/leg press.*horizontal|seated leg press/, B, 2.1, 3.5], [/leg press/, B, 2.7, 4.5], [/single leg extension/, S, .32, .32], [/leg extension/, S, .6, .6],
    [/standing leg curl|single leg curl/, S, .24, .25], [/seated leg curl/, S, .52, .53], [/leg curl/, S, .46, .47],
    [/single leg.*calf.*dumbbell/, S, .25, .25], [/single leg.*calf/, S, .5, .5], [/calf.*dumbbell/, S, .3, .3], [/seated calf/, S, .65, .65], [/calf (press|extension)/, S, 1.3, 1.3], [/calf.*(barbell|smith)/, S, 1.05, 1.05], [/calf/, S, 1.15, 1.15],
    [/bulgarian.*dumbbell/, S, .19, .19], [/bulgarian|split squat.*barbell/, S, .5, .5], [/split squat/, S, .21, .21], [/overhead dumbbell lunge/, S, .1, .1], [/curtsy/, S, .16, .16], [/lunge.*barbell/, S, .56, .56], [/lunge|step up/, S, .19, .19],
    [/goblet|sumo squat.*(dumbbell|kettlebell)/, S, .34, .37], [/sissy/, S, .25, .25], [/squat.*dumbbell/, S, .3, .3], [/front squat/, S, .8, .8], [/overhead squat/, S, .55, .52], [/zercher/, S, .75, .75], [/pause squat|pendulum/, S, .9, .9],
    [/hack squat.*machine|belt squat|squat.*\(machine/, S, 1.12, 1.12], [/hack squat/, S, .8, .8], [/squat row/, S, .4, .42], [/(box|sumo|full) squat/, S, .96, .96], [/squat/, S, 1, 1],
    [/close grip.*bench|bench.*close grip/, B, .9, .9], [/incline.*(bench|chest) press.*dumbbell/, B, .34, .34], [/incline.*(bench|chest) press/, B, .77, .77], [/decline.*press.*dumbbell/, B, .42, .42], [/decline.*press/, B, 1.05, 1.05],
    [/floor press.*dumbbell/, B, .37, .37], [/floor press|feet up|larsen/, B, .91, .91], [/hex press|dumbbell squeeze/, B, .32, .32], [/plate squeeze|svend|plate press/, B, .22, .24], [/bench press.*cable/, B, .35, .35], [/bench press.*dumbbell|chest press.*dumbbell/, B, .4, .4], [/bench press.*wide/, B, .97, .97],
    [/bench press/, B, 1, 1], [/chest press/, B, .97, .97], [/jm press/, B, .6, .6], [/around the world/, B, .12, .12],
    [/(reverse fly|rear delt).*machine/, B, .55, .5], [/(reverse fly|rear delt).*cable/, B, .11, .12], [/reverse fly|rear delt/, B, .13, .14], [/face pull/, B, .42, .48],
    [/pec deck|fly.*machine/, B, .75, .7], [/fly.*dumbbell/, B, .2, .2], [/fly|crossover/, B, .25, .25],
    [/push press/, B, .8, .82], [/landmine press/, B, .4, .42], [/arnold/, B, .25, .26], [/kettlebell shoulder press/, B, .27, .28], [/(shoulder|overhead) press.*dumbbell/, B, .31, .34], [/(shoulder|overhead) press.*(machine|smith)/, B, .72, .77], [/seated (shoulder|overhead) press/, B, .72, .77], [/(shoulder|overhead|military) press/, B, .62, .64],
    [/overhead plate raise|plate front raise/, B, .2, .22], [/front raise.*barbell/, B, .33, .34], [/front raise.*cable/, B, .2, .22], [/front raise/, B, .15, .16], [/y raise/, B, .085, .095], [/lateral raise.*machine/, B, .42, .42], [/lateral raise.*cable/, B, .1, .11], [/lateral raise/, B, .135, .15],
    [/upright row.*dumbbell/, B, .2, .22], [/upright row/, B, .48, .52], [/shrug.*dumbbell/, D, .24, .24], [/shrug.*cable/, D, .5, .5], [/shrug/, D, .95, .95],
    [/renegade|gorilla/, B, .27, .28], [/chest supported.*row.*dumbbell|seal row.*dumbbell/, B, .33, .35], [/seal row|chest supported.*row/, B, .72, .78], [/meadows/, B, .4, .43], [/single arm.*row/, B, .4, .45], [/row.*dumbbell|dumbbell row/, B, .4, .42], [/landmine row|pendlay/, B, .78, .84], [/row.*(cable|grip|machine)|cable row|iso-lateral/, B, .9, 1.15], [/\brows?\b/, B, .85, .95],
    [/straight arm/, B, .42, .5], [/single arm.*pulldown/, B, .42, .48], [/pulldown|vertical traction/, B, .92, 1.23], [/pullover.*machine/, B, .8, .85], [/pullover/, B, .38, .4], [/pull ?up.*weighted/, B, 1.1, 1.45, "plus"], [/chin ?up.*weighted/, B, 1.13, 1.5, "plus"], [/pull ?up/, B, 1.1, 1.45, "reps"], [/chin ?up/, B, 1.13, 1.5, "reps"],
    [/(reverse wrist|wrist extension).*dumbbell/, B, .1, .11], [/reverse wrist|wrist extension/, B, .22, .25], [/palms up|wrist curl.*dumbbell/, B, .16, .17], [/wrist curl/, B, .42, .43],
    [/reverse curl.*dumbbell/, B, .14, .14], [/reverse curl/, B, .33, .34], [/reverse grip concentration/, B, .12, .12], [/preacher.*dumbbell/, B, .2, .25], [/preacher/, B, .48, .61], [/spider.*dumbbell/, B, .18, .22], [/spider/, B, .43, .52], [/hammer.*cable|rope.*curl/, B, .48, .6], [/incline hammer/, B, .22, .27], [/hammer|pinwheel/, B, .25, .31],
    [/concentration|incline curl/, B, .2, .25], [/zottman/, B, .18, .22], [/waiter|plate curl/, B, .25, .27], [/drag curl/, B, .46, .57], [/21s/, B, .3, .3], [/(single arm|behind the back|overhead) curl/, B, .2, .25], [/curl.*(dumbbell|kettlebell)|kettlebell curl/, B, .23, .29], [/curl.*(cable|machine)/, B, .5, .63], [/curl/, B, .53, .66],
    [/dip machine|machine.*dip/, B, 1.1, 1.1], [/^triceps dip$/, B, 1.2, 1.5, "reps"], [/\bdips?\b/, B, 1.2, 1.5, "plus"], [/kickback.*dumbbell/, B, .11, .12], [/kickback/, B, .15, .17], [/skull.*dumbbell|single arm tricep.*dumbbell/, B, .14, .15], [/skull/, B, .42, .42], [/single arm.*tricep/, B, .2, .23], [/reverse grip tricep/, B, .34, .4], [/triceps? rope|rope push/, B, .36, .42],
    [/push ?down|pressdown/, B, .42, .5], [/triceps? press.*dumbbell/, B, .2, .2], [/triceps? press/, B, .6, .6], [/triceps? extension.*dumbbell/, B, .25, .27], [/triceps? extension.*machine/, B, .5, .52], [/triceps? extension/, B, .38, .42],
    [/crunch.*weighted|sit up.*weighted/, B, .3, .35], [/crunch.*machine|cable crunch/, B, .7, .82], [/pallof/, B, .25, .3], [/cable twist|wood ?chop/, B, .3, .35], [/russian twist/, B, .2, .22], [/torso rotation/, B, .6, .7], [/side bend/, B, .4, .45]
  ];
  const REAL = /^(squat|bench press|deadlift|seated overhead press|preacher curl) \(barbell\)$|^lat pulldown \((cable|machine)\)$|^leg press \(machine\)$/;
  /* The muscle leagues: a few common lifts each, as [what to call it, its titles in Hevy]. muscles: where a league's other lifts are listed. Core and calves have no fair standards. */
  const LEAGUES = [
    { name: "Chest", muscles: ["Chest"], lifts: [["bench press", ["Bench Press (Barbell)"]], ["incline bench press", ["Incline Bench Press (Barbell)", "Incline Bench Press (Dumbbell)"]], ["dumbbell bench press", ["Bench Press (Dumbbell)"]], ["chest press machine", ["Chest Press (Machine)"]]] },
    { name: "Back", muscles: ["Back"], lifts: [["lat pulldown", ["Lat Pulldown (Cable)", "Lat Pulldown (Machine)", "Lat Pulldown - Close Grip (Cable)"]], ["deadlift", ["Deadlift (Barbell)"]], ["barbell row", ["Bent Over Row (Barbell)", "Pendlay Row (Barbell)"]], ["seated row", ["Seated Cable Row - V Grip (Cable)", "Seated Cable Row - Bar Grip", "Seated Cable Row - Bar Wide Grip", "Seated Row (Machine)"]], ["pull-up or chin-up", ["Pull Up", "Pull Up (Weighted)", "Chin Up", "Chin Up (Weighted)"]]] },
    { name: "Shoulders", muscles: ["Shoulders"], lifts: [["seated barbell press", ["Seated Overhead Press (Barbell)"]], ["standing barbell press", ["Overhead Press (Barbell)", "Standing Military Press (Barbell)"]], ["dumbbell press", ["Shoulder Press (Dumbbell)", "Seated Overhead Press (Dumbbell)", "Overhead Press (Dumbbell)"]], ["shoulder press machine", ["Seated Shoulder Press (Machine)", "Shoulder Press (Machine Plates)"]], ["lateral raise", ["Lateral Raise (Dumbbell)", "Seated Lateral Raise (Dumbbell)"]]] },
    { name: "Biceps", muscles: ["Biceps"], lifts: [["preacher curl", ["Preacher Curl (Barbell)", "Preacher Curl (Machine)"]], ["barbell curl", ["Bicep Curl (Barbell)", "EZ Bar Biceps Curl"]], ["dumbbell curl", ["Bicep Curl (Dumbbell)"]], ["hammer curl", ["Hammer Curl (Dumbbell)"]]] },
    { name: "Triceps", muscles: ["Triceps"], lifts: [["triceps pushdown", ["Triceps Pushdown", "Triceps Rope Pushdown", "Triceps Pressdown"]], ["close grip bench press", ["Bench Press - Close Grip (Barbell)"]], ["skullcrusher", ["Skullcrusher (Barbell)", "Skullcrusher (Dumbbell)"]], ["triceps dip", ["Triceps Dip", "Triceps Dip (Weighted)"]]] },
    { name: "Quads", muscles: ["Quads"], lifts: [["squat", ["Squat (Barbell)"]], ["leg press", ["Leg Press (Machine)"]], ["front squat", ["Front Squat"]], ["hack squat", ["Hack Squat (Machine)", "Hack Squat"]], ["leg extension", ["Leg Extension (Machine)"]]] },
    { name: "Hamstrings and glutes", muscles: ["Hamstrings", "Glutes"], lifts: [["deadlift", ["Deadlift (Barbell)"]], ["Romanian deadlift", ["Romanian Deadlift (Barbell)", "Romanian Deadlift (Dumbbell)"]], ["hip thrust", ["Hip Thrust (Barbell)", "Hip Thrust (Machine)", "Hip Thrust"]], ["leg curl", ["Lying Leg Curl (Machine)", "Seated Leg Curl (Machine)"]]] },
    { name: "Calves", muscles: ["Calves"], lifts: [] }, { name: "Core", muscles: ["Core"], lifts: [] }
  ];
  const ageFactor = a => {
    if (!(a > 0)) return 1;
    if (a <= AGE[0][0]) return AGE[0][1];
    const i = AGE.findIndex(p => p[0] >= a); if (i < 0) return AGE[AGE.length - 1][1];
    const [x0, y0] = AGE[i - 1], [x1, y1] = AGE[i]; return y0 + (y1 - y0) * (a - x0) / (x1 - x0);
  };
  const curve = (s, lift, bw) => { const x = Math.log(Math.min(SPAN[s][1], Math.max(SPAN[s][0], bw)) / 80); return FIT[s][lift].map(([k, b, c]) => k * Math.exp(b * x + c * x * x)); };
  /* Beginner starts at the students' 5th percentile, as a share of Novice */
  const FIRST = { m: 0.85, f: 0.91 };
  /* One-rep max in kg at the start of Novice, Intermediate, Advanced and Elite, or null for an exercise with no fair estimate.
     count: the amounts are reps at bodyweight, not kg, from 1 up, with each level at least one more than the last.
     plus: the amounts include bodyweight, and are at least that, going up by 2.5 kg or more. measured: set from published results rather than estimated. With no sex given it's halfway between the two.
     from: where Beginner starts. own: someone's own values, { title: [five amounts in kg] }, used in place of ours, with only the added weight for adds(). */
  function levels(title, bw, { sex, age, own } = {}) {
    const n = title.toLowerCase(), mine = own && own[key(title)], q = !(bw > 0) || NONE.test(n) ? null : SHARE.find(x => x[0].test(n)); if (!q) return null;
    const [, lift, m, f, how] = q, plus = how === "plus", count = how === "reps", k = ageFactor(age), of = s => curve(s, lift, bw).map(v => v * (s === "m" ? m : f) * k), a = of("m"), b = of("f");
    if (mine) return { at: mine.slice(1).map(v => plus ? v + bw : v), from: mine[0] + (plus ? bw : 0), plus, count, measured: REAL.test(n), own: true };
    const at = sex === "m" ? a : sex === "f" ? b : a.map((v, i) => Math.sqrt(v * b[i]));
    const from = at[0] * (sex ? FIRST[sex] : Math.sqrt(FIRST.m * FIRST.f));
    let all = [from, ...at], last = 0; if (count) all = all.map(v => last = Math.max(last + 1, Math.round(30 * (v / bw - 1)))); else if (plus) { last = bw - 2.5; all = all.map(v => last = Math.max(last + 2.5, v)); }
    return { at: all.slice(1), from: all[0], plus, count, measured: REAL.test(n), own: false };
  }
  /* whether its levels come from published results */
  const real = t => REAL.test(t.toLowerCase());
  /* the titles someone can set their own values for */
  const titles = g => g.lifts.flatMap(l => l[1]);
  return { levels, ageFactor, counts, adds, key, worth, titles, real, LEAGUES };
})();
if (typeof module !== "undefined") module.exports = Standards;
