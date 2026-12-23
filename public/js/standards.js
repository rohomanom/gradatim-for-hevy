/* What each level takes, by sex, bodyweight and age. Squat, bench press and deadlift are fitted to OpenPowerlifting contest results
   (public domain, https://www.openpowerlifting.org). Every other lift is an estimated share of one of those three, not a measurement.
   Don't tune these to Strength Level's tables: its terms don't allow that without a licence. README.md says how the cut-offs were picked. */
const Standards = (() => {
  /* one-rep max at the start of Intermediate, Advanced and Elite, as [kg at 80 kg bodyweight, b, c]: kg * exp(b x + c x²), x = ln(bodyweight / 80) */
  const FIT = {
    m: { squat: [[132.25, 0.876, -0.955], [186.68, 0.744, -0.363], [231.49, 0.727, -0.264]], bench: [[88.6, 0.768, -0.72], [124.3, 0.781, -0.432], [154.24, 0.755, -0.236]], deadlift: [[164.14, 0.711, -0.786], [221.56, 0.589, -0.439], [267.2, 0.556, -0.335]] },
    f: { squat: [[78.68, 0.252, -0.533], [122.45, 0.37, -0.447], [160.08, 0.424, -0.35]], bench: [[44.69, 0.295, -0.404], [65.23, 0.305, -0.388], [89.32, 0.303, -0.6]], deadlift: [[104.58, 0.292, -0.554], [145.18, 0.241, -0.469], [182.17, 0.226, -0.456]] }
  };
  /* the bodyweights with enough lifters to fit; anyone outside uses the nearest */
  const SPAN = { m: [55, 140], f: [45, 105] };
  const NOVICE = 0.72;
  /* strength at each age against ages 24 to 34, the middle of the three lifts */
  const AGE = [[14, 0.74], [17, 0.85], [19, 0.93], [22, 0.98], [24, 1], [34, 1], [37, 0.97], [42, 0.94], [47, 0.91], [52, 0.87], [57, 0.84], [62, 0.78], [67, 0.73], [75, 0.63]];
  /* no level: help or resistance that isn't a plain weight, and moves judged by reps, time or distance */
  const NONE = /assist|\bband\b|suspension|sandbag|\bballs?\b|\bsled\b|carry|farmer|\bneck\b|halo|burpee|jump(?!.*shrug)|landmine 180|wrist roller|push ?ups?\b|(leg|knee) raise|hyperextension|nordic|glute ham|pistol/;
  /* [title, lift it's a share of, men, women, "plus" when bodyweight is lifted too]. First match wins, so narrower names come first. Dumbbells and kettlebells are per hand. */
  const S = "squat", B = "bench", D = "deadlift";
  const SHARE = [
    [/clean and jerk/, S, .66, .64], [/split jerk/, S, .68, .66], [/clean and press/, S, .44, .42], [/clean pull/, D, .72, .72], [/kettlebell clean/, S, .17, .17], [/power clean|hang clean/, S, .61, .6], [/\bclean\b/, S, .68, .66],
    [/dumbbell snatch|kettlebell snatch/, S, .22, .22], [/power snatch|hang snatch/, S, .47, .45], [/snatch/, S, .52, .5], [/kettlebell high pull/, D, .2, .2], [/high pull/, D, .5, .5], [/jump shrug/, D, .6, .6],
    [/thruster.*kettlebell/, S, .16, .16], [/thruster/, S, .5, .48], [/landmine squat and press/, S, .4, .4], [/kettlebell swing/, D, .25, .25], [/turkish/, B, .3, .35],
    [/single leg.*(romanian|deadlift).*dumbbell/, D, .15, .15], [/single leg.*(romanian|deadlift)/, D, .42, .42], [/romanian.*dumbbell/, D, .26, .26], [/romanian/, D, .75, .75], [/(straight|stiff).*deadlift/, D, .72, .72], [/rack pull/, D, 1.15, 1.15],
    [/deadlift.*trap/, D, 1.06, 1.06], [/deadlift.*dumbbell/, D, .32, .32], [/deadlift/, D, 1, 1], [/good morning/, S, .5, .5], [/pull through/, D, .42, .45],
    [/single leg (hip thrust|glute bridge)/, D, .16, .18], [/hip thrust.*dumbbell/, D, .35, .4], [/hip thrust/, D, 1, 1.1], [/frog pump/, D, .3, .33], [/glute bridge/, D, 1.05, 1.15], [/back extension/, D, .55, .55],
    [/cable.*glute kickback|glute kickback.*cable/, S, .13, .17], [/glute kickback|rear kick/, S, .45, .5], [/hip (ab|ad)duction.*cable/, S, .15, .18], [/hip (ab|ad)duction/, S, .6, .75],
    [/single leg press/, S, .95, .92], [/leg press.*horizontal|seated leg press/, S, 1.35, 1.3], [/leg press/, S, 1.75, 1.7], [/single leg extension/, S, .32, .32], [/leg extension/, S, .6, .6],
    [/standing leg curl|single leg curl/, S, .24, .25], [/seated leg curl/, S, .52, .53], [/leg curl/, S, .46, .47],
    [/single leg.*calf.*dumbbell/, S, .25, .25], [/single leg.*calf/, S, .5, .5], [/calf.*dumbbell/, S, .3, .3], [/seated calf/, S, .65, .65], [/calf (press|extension)/, S, 1.3, 1.3], [/calf.*(barbell|smith)/, S, 1.05, 1.05], [/calf/, S, 1.15, 1.15],
    [/bulgarian.*dumbbell/, S, .19, .19], [/bulgarian|split squat.*barbell/, S, .5, .5], [/split squat/, S, .21, .21], [/overhead dumbbell lunge/, S, .1, .1], [/curtsy/, S, .16, .16], [/lunge.*barbell/, S, .56, .56], [/lunge|step up/, S, .19, .19],
    [/goblet|sumo squat.*(dumbbell|kettlebell)/, S, .34, .37], [/sissy/, S, .25, .25], [/squat.*dumbbell/, S, .3, .3], [/front squat/, S, .8, .8], [/overhead squat/, S, .55, .52], [/zercher/, S, .75, .75], [/pause squat|pendulum/, S, .9, .9],
    [/hack squat.*machine|belt squat|squat.*\(machine/, S, 1.12, 1.12], [/hack squat/, S, .8, .8], [/squat row/, S, .4, .42], [/(box|sumo|full) squat/, S, .96, .96], [/squat/, S, 1, 1],
    [/close grip.*bench|bench.*close grip/, B, .9, .9], [/incline.*(bench|chest) press.*dumbbell/, B, .35, .35], [/incline.*(bench|chest) press/, B, .8, .78], [/decline.*press.*dumbbell/, B, .42, .42], [/decline.*press/, B, 1.05, 1.05],
    [/floor press.*dumbbell/, B, .37, .37], [/floor press|feet up|larsen/, B, .91, .91], [/hex press|dumbbell squeeze/, B, .32, .32], [/plate squeeze|svend|plate press/, B, .22, .24], [/bench press.*cable/, B, .35, .35], [/bench press.*dumbbell|chest press.*dumbbell/, B, .4, .4], [/bench press.*wide/, B, .97, .97],
    [/bench press/, B, 1, 1], [/chest press/, B, .97, .97], [/jm press/, B, .6, .6], [/around the world/, B, .12, .12],
    [/(reverse fly|rear delt).*machine/, B, .55, .5], [/(reverse fly|rear delt).*cable/, B, .11, .12], [/reverse fly|rear delt/, B, .13, .14], [/face pull/, B, .42, .48],
    [/pec deck|fly.*machine/, B, .75, .7], [/fly.*dumbbell/, B, .2, .2], [/fly|crossover/, B, .25, .25],
    [/push press/, B, .8, .82], [/landmine press/, B, .4, .42], [/arnold/, B, .25, .26], [/kettlebell shoulder press/, B, .27, .28], [/(shoulder|overhead) press.*dumbbell/, B, .29, .3], [/(shoulder|overhead) press.*(machine|smith)/, B, .67, .66], [/(shoulder|overhead|military) press/, B, .62, .64],
    [/overhead plate raise|plate front raise/, B, .2, .22], [/front raise.*barbell/, B, .33, .34], [/front raise.*cable/, B, .2, .22], [/front raise/, B, .15, .16], [/y raise/, B, .085, .095], [/lateral raise.*machine/, B, .42, .42], [/lateral raise.*cable/, B, .1, .11], [/lateral raise/, B, .135, .15],
    [/upright row.*dumbbell/, B, .2, .22], [/upright row/, B, .48, .52], [/shrug.*dumbbell/, D, .24, .24], [/shrug.*cable/, D, .5, .5], [/shrug/, D, .95, .95],
    [/renegade|gorilla/, B, .27, .28], [/chest supported.*row.*dumbbell|seal row.*dumbbell/, B, .33, .35], [/seal row|chest supported.*row/, B, .72, .78], [/meadows/, B, .4, .43], [/single arm.*row/, B, .4, .45], [/row.*dumbbell|dumbbell row/, B, .4, .42], [/landmine row|pendlay/, B, .78, .84], [/row.*(cable|grip|machine)|cable row|iso-lateral/, B, .87, .98], [/\brows?\b/, B, .85, .95],
    [/straight arm/, B, .42, .5], [/single arm.*pulldown/, B, .42, .48], [/pulldown|vertical traction/, B, .85, 1], [/pullover.*machine/, B, .8, .85], [/pullover/, B, .38, .4], [/pull ?up/, B, 1.1, 1.45, "plus"], [/chin ?up/, B, 1.13, 1.5, "plus"],
    [/(reverse wrist|wrist extension).*dumbbell/, B, .1, .11], [/reverse wrist|wrist extension/, B, .22, .25], [/palms up|wrist curl.*dumbbell/, B, .16, .17], [/wrist curl/, B, .42, .43],
    [/reverse curl.*dumbbell/, B, .14, .14], [/reverse curl/, B, .33, .34], [/reverse grip concentration/, B, .12, .12], [/preacher.*dumbbell/, B, .17, .17], [/preacher/, B, .4, .4], [/spider.*dumbbell/, B, .15, .15], [/spider/, B, .36, .36], [/hammer.*cable|rope.*curl/, B, .4, .42], [/incline hammer/, B, .19, .19], [/hammer|pinwheel/, B, .215, .215],
    [/concentration|incline curl/, B, .17, .17], [/zottman/, B, .15, .15], [/waiter|plate curl/, B, .25, .27], [/drag curl/, B, .4, .4], [/21s/, B, .3, .3], [/(single arm|behind the back|overhead) curl/, B, .17, .18], [/curl.*(dumbbell|kettlebell)|kettlebell curl/, B, .2, .2], [/curl.*(cable|machine)/, B, .43, .45], [/curl/, B, .46, .46],
    [/dip machine|machine.*dip/, B, 1.1, 1.1], [/\bdips?\b/, B, 1.2, 1.5, "plus"], [/kickback.*dumbbell/, B, .11, .12], [/kickback/, B, .15, .17], [/skull.*dumbbell|single arm tricep.*dumbbell/, B, .14, .15], [/skull/, B, .42, .42], [/single arm.*tricep/, B, .2, .23], [/reverse grip tricep/, B, .34, .4], [/triceps? rope|rope push/, B, .36, .42],
    [/push ?down|pressdown/, B, .42, .5], [/triceps? press.*dumbbell/, B, .2, .2], [/triceps? press/, B, .6, .6], [/triceps? extension.*dumbbell/, B, .25, .27], [/triceps? extension.*machine/, B, .5, .52], [/triceps? extension/, B, .38, .42],
    [/crunch.*weighted|sit up.*weighted/, B, .3, .35], [/crunch.*machine|cable crunch/, B, .7, .82], [/pallof/, B, .25, .3], [/cable twist|wood ?chop/, B, .3, .35], [/russian twist/, B, .2, .22], [/torso rotation/, B, .6, .7], [/side bend/, B, .4, .45]
  ];
  const ageFactor = a => {
    if (!(a > 0)) return 1;
    if (a <= AGE[0][0]) return AGE[0][1];
    const i = AGE.findIndex(p => p[0] >= a); if (i < 0) return AGE[AGE.length - 1][1];
    const [x0, y0] = AGE[i - 1], [x1, y1] = AGE[i]; return y0 + (y1 - y0) * (a - x0) / (x1 - x0);
  };
  const curve = (s, lift, bw) => { const x = Math.log(Math.min(SPAN[s][1], Math.max(SPAN[s][0], bw)) / 80), t = FIT[s][lift].map(([k, b, c]) => k * Math.exp(b * x + c * x * x)); return [t[0] * NOVICE, ...t]; };
  /* One-rep max in kg at the start of Novice, Intermediate, Advanced and Elite, or null for an exercise with no fair estimate.
     plus: the amounts include bodyweight. measured: straight from contest results. With no sex given it's halfway between the two. */
  function levels(title, bw, { sex, age } = {}) {
    const n = title.toLowerCase(), q = !(bw > 0) || NONE.test(n) ? null : SHARE.find(x => x[0].test(n)); if (!q) return null;
    const [, lift, m, f, plus] = q, k = ageFactor(age), of = s => curve(s, lift, bw).map(v => v * (s === "m" ? m : f) * k), a = of("m"), b = of("f");
    return { at: sex === "m" ? a : sex === "f" ? b : a.map((v, i) => Math.sqrt(v * b[i])), plus: !!plus, measured: /^(squat|bench press|deadlift) \(barbell\)$/.test(n) };
  }
  return { levels, ageFactor };
})();
if (typeof module !== "undefined") module.exports = Standards;
