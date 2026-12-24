/* The strength test fills the gaps in someone's muscle levels: lifts for the muscle groups without enough recent ones, each with a hard top set and two
   lighter sets. It's saved to Hevy as one routine, E.TEST, which is found by its name and edited each time, because Hevy won't let an app delete a routine.
   Its results are worked out from the workouts with that name, so nothing about them is stored.
   S.test = { picks: {slot: exercise id}, off: [slots left out], add: [muscle groups added], at: when they last chose something }. A slot is "Biceps", or "Biceps 2" for a second lift. */
const Strength = (() => {
  const node = typeof module !== "undefined", E = node ? require("./engine.js") : Engine, Std = node ? require("./standards.js") : Standards;
  const DAY = 864e5, GROUPS = Std.LEAGUES.filter(g => g.lifts.length);
  /* the order in the gym: big lifts first, with a rest for each muscle in between */
  const ORDER = ["Quads", "Chest", "Back", "Hamstrings and glutes", "Shoulders", "Triceps", "Biceps"];
  /* Fewer reps say more about a one-rep max, but aren't kind to elbows and knees on lifts that bend one joint. back: the lighter sets, as a share of the top one. */
  const SMALL = /curl|raise|extension|push ?down|pressdown|skull/i, scheme = t => SMALL.test(t) ? { reps: 8, back: [0.8, 12] } : { reps: 5, back: [0.85, 8] };
  const LB = 0.45359237, stepOf = (t, lb) => lb ? 5 * LB : /dumbbell/i.test(t) ? 2 : 2.5;
  const near = (kg, st) => Math.max(st, Math.round(Math.round(kg / st) * st * 100) / 100);
  /* ENOUGH: a muscle group is covered by this many lifts in the last RECENT days, the ones its level counts. Published ones count double, as they do there. MAX: the most lifts in one test. */
  const ENOUGH = 2, RECENT = 90, MAX = 7, names = GROUPS.map(g => g.name), slots = [...ORDER, ...ORDER.map(g => g + " 2")];
  const clean = o => {
    const own = o && typeof o === "object" ? o : {}, p = own.picks && typeof own.picks === "object" ? own.picks : {}, list = (l, from) => from.filter(x => Array.isArray(l) && l.includes(x));
    return { picks: Object.fromEntries(Object.entries(p).filter(([k, id]) => slots.includes(k) && typeof id === "string" && /^[\w-]{1,64}$/.test(id))), off: list(own.off, slots), add: list(own.add, names), at: Number.isFinite(own.at) && own.at > 0 ? own.at : 0 };
  };
  const latestTest = workouts => E.newestFirst(workouts).find(x => E.isTest(x) && x.exercises.some(e => E.work(e).length)) || null;
  /* once a test has been done, the choices for it are spent */
  const choices = (test, workouts) => { const c = clean(test), w = latestTest(workouts); return w && +new Date(w.start_time) > c.at ? clean(null) : c; };

  /* What someone should manage on a lift: v as in E.history(). From their own log, a little less if it's been a while. For a lift that's new to them, from how
     strong they are on that muscle's other lifts, or on everything else, a little less again. v is null when there's nothing to go on. */
  function guess(title, L, score, bw, me, now) {
    if (L && L.points.length && (L.count || !L.bw)) return { v: E.form(L, now).cur * (now - new Date(L.points[L.points.length - 1].t) > 90 * DAY ? 0.9 : 1), own: true };
    const l = score == null ? null : Std.levels(title, bw, me); if (!l) return { v: null, own: false };
    const at = [l.from, ...l.at], i = Math.min(3, Math.floor(score)), v = (at[i] + (at[i + 1] - at[i]) * Math.min(1, score - i)) * 0.9;
    return { v: l.count ? Math.max(1, Math.floor(v)) : l.plus ? Math.max(0, v - bw) : v, own: false };
  }
  /* the sets for Hevy. With no estimate the weights are left empty, to fill in at the gym. */
  function setsFor(title, v, bw, lb) {
    const { reps, back } = scheme(title), set = (type, kg, n) => ({ type, weight_kg: kg || null, reps: n }), two = (kg, n) => [set("normal", kg, n), set("normal", kg, n)];
    if (Std.counts(title)) { const n = v == null ? null : Math.max(1, Math.round(v)); return [set("normal", null, n), ...two(null, n && Math.max(1, Math.round(n * 0.6)))]; }
    const st = stepOf(title, lb), plus = Std.adds(title) && bw > 0 ? bw : 0;
    if (v == null) return [set("warmup", null, 8), set("normal", null, reps), ...two(null, back[1])];
    const raw = (v + plus) / (1 + reps / 30) - plus, top = plus && raw < st ? 0 : near(raw, st);
    if (plus) { const b = (top + plus) * 0.9 - plus; return [set("warmup", null, 5), set("normal", top, reps), ...two(b < st ? 0 : near(b, st), back[1])]; }
    const low = top > st ? Math.min(near(top * back[0], st), near(top - st, st)) : top, bar = /\(barbell\)|^front squat$/i.test(title) ? (lb ? 45 * LB : 20) : st;
    const warm = (reps > 5 ? [[0.6, 8]] : [[0.5, 8], [0.75, 3]]).map(([s, n]) => [Math.max(bar, near(top * s, st)), n]).filter(([kg], i, a) => kg < top - 0.01 && (!i || kg > a[i - 1][0]));
    return [...warm.map(([kg, n]) => set("warmup", kg, n)), set("normal", top, reps), ...two(low, back[1])];
  }

  const lately = (L, now) => !!L && L.points.length > 0 && (L.count || !L.bw) && !L.help && now - new Date(L.points[L.points.length - 1].t) < RECENT * DAY;
  /* how many more lifts each muscle group could do with, 0 to 2 */
  function gaps(H, now) {
    const on = Object.values(H).filter(L => lately(L, now));
    return Object.fromEntries(GROUPS.map(g => { const l = on.filter(L => Std.titles(g).includes(L.title)); return [g.name, Math.max(0, ENOUGH - l.reduce((a, L) => a + (Std.real(L.title) ? 2 : 1), 0))]; }));
  }
  /* The test as it stands. gaps: the muscle groups it's for. covered: the others. rows: [{ slot, g: muscle group, id, title, own: whether the weights are from their own log, last,
     sets, off, options: [the same for each lift they could do instead] }]. Someone's own pick comes first. Otherwise it's a lift that hasn't been done lately, best of all one they know,
     and one with published standards where there's a choice. */
  function plan({ workouts, tpl, bw, me = {}, lb = false, test, now = Date.now() }) {
    const { picks, off, add } = choices(test, workouts), H = E.history(workouts, bw), rate = (t, v) => E.level(t, v, bw, me), need = gaps(H, now), lv = Object.fromEntries(E.leagues(H, tpl, rate, now).map(g => [g.name, g.i == null ? null : g.i + (g.i > 3 ? 0 : g.part)]));
    const known = Object.values(lv).filter(v => v != null), all = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
    /* two exercises can share a name, so the one they've done wins */
    const by = {}; Object.values(tpl).forEach(t => { if (!by[t.title] || (H[t.id] && !H[by[t.title].id])) by[t.title] = t; });
    const lifts = Object.fromEntries(GROUPS.map(g => [g.name, g.lifts.flatMap(([kind, titles]) => titles.filter(t => by[t]).map(t => {
      const { id } = by[t], L = H[id], last = L && L.points.length ? L.points[L.points.length - 1].t : null, e = guess(t, L, lv[g.name] ?? all, bw, me, now), recent = lately(L, now);
      return { id, title: t, kind, last, recent, own: e.own, est: e.v, sets: setsFor(t, e.v, bw, lb), measured: Std.real(t),
        score: (recent ? -10 : last ? 4 : 0) + (Std.real(t) ? 2 : 0) - (/^deadlift/i.test(t) ? 3 : 0) - (Std.counts(t) ? 1 : Std.adds(t) && !last ? 4 : 0) };
    }))]));
    /* one for each gap first, then a second where there was nothing at all, while there's room */
    const want = [...ORDER.filter(g => need[g] || add.includes(g)), ...ORDER.filter(g => need[g] > 1).map(g => g + " 2")].filter(k => lifts[k.replace(/ 2$/, "")].length);
    const used = new Set(), got = {}, take = (k, x) => { got[k] = x; used.add(x.id); }, of = k => lifts[k.replace(/ 2$/, "")], list = want.slice(0, Math.max(MAX, want.filter(k => !/ 2$/.test(k)).length));
    list.forEach(k => { const x = of(k).find(q => q.id === picks[k]); if (x && !used.has(x.id)) take(k, x); });
    list.forEach(k => {
      if (got[k]) return;
      /* a second lift should be a different movement from the first, and from what they already do */
      const other = got[k.replace(/ 2$/, "")], near = q => (other && other.kind === q.kind) || of(k).some(y => y.recent && y.kind === q.kind) ? 5 : 0, x = of(k).filter(q => !used.has(q.id)).sort((a, b) => b.score - near(b) - a.score + near(a))[0];
      if (x) take(k, x);
    });
    return { gaps: ORDER.filter(g => need[g] && lifts[g].length), covered: ORDER.filter(g => !need[g] && lifts[g].length), add,
      rows: list.filter(k => got[k]).map(k => ({ slot: k, g: k.replace(/ 2$/, ""), off: off.includes(k), ...got[k], options: of(k).filter(x => x.id === got[k].id || !used.has(x.id)) })) };
  }
  /* whether the routine in Hevy is already this test */
  const same = (rows, r) => !!r && r.exercises.length === rows.length && rows.every((x, i) => {
    const e = r.exercises[i]; return e.exercise_template_id === x.id && e.sets.length === x.sets.length && x.sets.every((s, j) => s.type === (e.sets[j].type || "normal") && Math.abs((s.weight_kg || 0) - (e.sets[j].weight_kg || 0)) < 0.05 && (s.reps || 0) === (e.sets[j].reps || 0));
  });
  /* The latest test that's been done, and each muscle group it covered: its level with everything before the test, and with the test. Null if there hasn't been one. */
  function result({ workouts, tpl, bw, me = {} }) {
    const list = E.newestFirst(workouts), w = latestTest(workouts); if (!w) return null;
    const at = +new Date(w.start_time), rate = (t, v) => E.level(t, v, bw, me), old = list.filter(x => x !== w && +new Date(x.start_time) < at), of = l => E.leagues(E.history(l, bw), tpl, rate, at + 1);
    const was = of(old), now = of([w, ...old]), mine = E.history([w], bw);
    const rows = GROUPS.map(G => {
      const find = l => l.find(g => g.name === G.name), lifts = Object.values(mine).filter(L => L.points.length && Std.titles(G).includes(L.title)).map(L => ({ id: L.id, title: L.title, v: L.points[0].v, count: L.bw, added: L.added }));
      return { g: G.name, lifts, was: find(was), now: find(now) };
    }).filter(r => r.lifts.length);
    return { w, rows };
  }
  return { plan, same, result, clean, choices, setsFor };
})();
if (typeof module !== "undefined") module.exports = Strength;
