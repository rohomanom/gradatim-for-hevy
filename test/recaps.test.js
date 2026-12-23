/* node --test */
const test = require("node:test"), assert = require("node:assert"), R = require("../public/js/recaps.js"), G = require("../public/js/recap-data.js"), E = require("../public/js/engine.js"), Sample = require("./sample.js");
const every = (a, b, step = 2) => { const o = []; for (const d = new Date(a + "T12:00"); E.ymd(d) <= b; d.setDate(d.getDate() + step)) o.push(E.ymd(d)); return o; }, at = s => new Date(s), ids = (l, n = 9) => l.slice(0, n).map(r => r.id);
const all = every("2025-01-02", "2027-02-28");

test("recaps come out at 8pm, by the calendar", () => {
  assert.equal(R.list(all, at("2026-12-13T19:59"))[0].id, "w-2026-12-06"); assert.equal(R.list(all, at("2026-12-13T20:00"))[0].id, "w-2026-12-13");
  /* the annual takes the place of that week's weekly and December's monthly; November's monthly takes the weekly's a day before it */
  assert.deepEqual(ids(R.list(all, at("2027-01-12T09:00")), 6), ["w-2027-01-10", "w-2027-01-03", "w-2026-12-27", "y-2026", "w-2026-12-13", "w-2026-12-06"]);
  assert.deepEqual(ids(R.list(all, at("2026-12-06T21:00")), 3), ["w-2026-12-06", "m-2026-11", "w-2026-11-22"]);
  const w = R.list(all, at("2026-12-13T20:00"))[0]; assert.deepEqual([w.from, w.to, w.name], ["2026-12-07", "2026-12-13", "7 to 13 December"]);
});
test("periods without a workout have no recap", () => {
  assert.deepEqual(R.list([], at("2026-12-23T12:00")), []);
  assert.deepEqual(ids(R.list(["2026-11-10"], at("2026-12-23T12:00"))), ["y-2026", "m-2026-11", "w-2026-11-15"]);
});
test("Home offers one at a time", () => {
  const p = (g, t) => (R.pick(all, g, at(t)) || {}).id;
  assert.equal(p([], "2026-12-23T12:00"), "y-2026"); assert.equal(p(["y-2026"], "2026-12-23T12:00"), undefined);
  assert.equal(p([], "2026-12-27T20:30"), "y-2026"); assert.equal(p(["y-2026"], "2026-12-27T20:30"), "w-2026-12-27"); assert.equal(p([], "2027-01-01T09:00"), "w-2026-12-27");
  assert.equal(p([], "2026-12-07T09:00"), "m-2026-11"); assert.equal(p(["m-2026-11"], "2026-12-07T09:00"), "w-2026-12-06");
  assert.equal(R.pick(["2026-03-10"], [], at("2026-10-20T12:00")), null);
});

const now = +at("2026-12-23T12:00"), D = Sample(now), tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t])), lifts = E.lifts(D.workouts), days = D.routines.map(r => ({ id: r.id, name: r.title, icon: "db", color: "#7cc4ff", routines: [r.id] }));
const x = { workouts: D.workouts, tpl, body: D.body_measurements, lifts, bests: E.bests(lifts), kind: w => E.dayOf(w, days, D.routines, tpl) || { id: "other", name: "Other", icon: "db", color: "#b9c4dd" }, splitAt: () => days, phases: [{ d: "0000-00-00", p: "cut", g: 78 }], goal: 78, lb: false, name: "Jo" };
const list = R.list(D.workouts.map(w => E.ymd(w.start_time)), new Date(now)), get = t => list.find(r => r.type === t), inside = r => D.workouts.filter(w => { const d = E.ymd(w.start_time); return d >= r.from && d <= r.to; });

test("each recap counts its own workouts, and the numbers are plain data", () => {
  for (const t of ["week", "month", "year"]) {
    const r = get(t), g = G.gather(r, x, now); assert.equal(g.tr.n, inside(r).length, t); assert.equal(g.phase, "cut"); assert.ok(g.focus.length);
    assert.doesNotMatch(JSON.stringify(g), /NaN|undefined/); assert.deepEqual(JSON.parse(JSON.stringify(g)), g, t);
  }
  const y = G.gather(get("year"), x, now); assert.equal(Math.round(y.vo.all), Math.round(inside(get("year")).reduce((a, w) => a + E.volume(w), 0))); assert.equal(y.tr.types.reduce((a, q) => a + q.n, 0), y.tr.n);
  assert.equal(y.pb.by.reduce((a, b) => a + (b || 0), 0), y.pb.n);
});
test("a missed workout is spotted, and a first week has nothing to compare with", () => {
  const r = get("week"), one = inside(r)[0], g = G.gather(r, { ...x, workouts: [one], lifts: E.lifts([one]), bests: [], body: [] }, now);
  assert.equal(g.tr.n, 1); assert.equal(g.tr.missed.length, days.length - 1); assert.equal(g.tr.k, null); assert.deepEqual(g.miss, ["weight"]); assert.equal(g.wt, undefined); assert.equal(g.tr.best, null);
});
test("a recap is judged by the phase that was on for most of it", () => {
  const log = [{ d: "0000-00-00", p: "bulk", g: 85 }, { d: "2026-11-20", p: "cut", g: 80 }];
  assert.deepEqual(G.phaseOver(log, "2026-11-01", "2026-11-30"), { p: "bulk", sw: { d: "2026-11-20", p: "cut" }, g: 80 }); assert.deepEqual(G.phaseOver(log, "2026-12-07", "2026-12-13"), { p: "cut", sw: null, g: 80 }); assert.deepEqual(G.phaseOver([], "2026-12-07", "2026-12-13"), { p: null, sw: null, g: null });
});
test("without Hevy Pro, a month and a year say so, and a week doesn't", () => {
  const y = { ...x, pro: false, body: x.body.map(({ date, weight_kg }) => ({ date, weight_kg })) }, f = t => G.gather(get(t), y, now);
  assert.deepEqual(["week", "month", "year"].map(t => f(t).free), [undefined, true, true]); assert.ok(f("month").wt.fat == null && f("year").wt.fat == null); assert.equal(G.gather(get("year"), { ...x, pro: true }, now).free, undefined);
});
