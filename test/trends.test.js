const test = require("node:test"), assert = require("node:assert");
const T = require("../public/js/trends.js"), E = require("../public/js/engine.js"), Sample = require("./sample.js");
const now = new Date(2026, 11, 22, 17, 0).getTime(), D = Sample(now), near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, a + " is not near " + b);
const days = (n, step, f) => Array.from({ length: n }, (_, i) => ({ date: new Date(now - i * step * T.DAY).toLocaleDateString("en-CA"), ...f(i) }));

test("weekly change follows the trend, and needs enough weigh-ins", () => {
  const w = T.series(days(5, 7, i => ({ weight_kg: 80 + i * 0.5 })), "weight_kg"), r = T.weekly(w, now);
  assert.equal(w[0].v, 82); near(r.kg, -0.5); near(r.pct, -0.62);
  assert.equal(T.weekly(w.slice(-2), now), null); assert.equal(T.weekly(T.series(days(5, 1, () => ({ weight_kg: 80 })), "weight_kg"), now), null); assert.equal(T.weekly([], now), null);
});
test("the verdict depends on the phase", () => {
  const v = (p, x) => T.verdict(p, x)[1];
  assert.equal(v("cut", -0.7), "On track"); assert.equal(v("cut", -1.5), "Faster than the guide"); assert.equal(v("cut", -0.2), "Slower than the guide"); assert.equal(v("cut", 0), "Holding steady"); assert.equal(v("cut", 0.4), "Going up");
  assert.equal(v("bulk", 0.3), "On track"); assert.equal(v("bulk", 0.9), "Faster than the guide"); assert.equal(v("bulk", -0.4), "Going down");
  assert.equal(v("maintain", 0.1), "On track"); assert.equal(v("maintain", -0.6), "Drifting down");
});
test("time to goal only when heading there", () => { assert.equal(T.weeksTo(80, 82, -0.5), 4); assert.equal(T.weeksTo(80, 82, 0.5), null); assert.equal(T.weeksTo(80, 80, -0.5), null); assert.equal(T.weeksTo(60, 82, -0.1), null); });
test("a cut is split into fat and lean", () => {
  /* loses 2 kg over 28 days, 1.6 of it fat */
  const b = days(5, 7, i => { const w = 80 + i * 0.5, fat = 16 + i * 0.4; return { weight_kg: w, fat_percent: fat / w * 100 }; }), s = T.split(b, 30, now);
  near(s.fat, -1.6); near(s.lean, -0.4); assert.equal(s.share, 80);
  assert.equal(T.split(b, 365, now).fat, undefined); assert.equal(T.split([], 30, now).n, 0);
});
test("losing fat while gaining lean has no share", () => { const s = T.split(days(5, 7, i => { const w = 80 + i * 0.3, fat = 16 + i * 0.5; return { weight_kg: w, fat_percent: fat / w * 100 }; }), 30, now); assert.ok(s.fat < 0 && s.lean > 0); assert.equal(s.share, null); });
test("body fat with no weigh-in nearby is left out", () => assert.equal(T.parts([{ date: "2026-12-20", fat_percent: 18 }, { date: "2026-12-10", weight_kg: 80 }]).length, 0));
test("strength score, and no score without a bodyweight", () => {
  const L = E.lifts(D.workouts), s = T.strength(L, (t, v) => E.level(t, v, 82), now), n = T.strength(L, (t, v) => E.level(t, v, null), now);
  assert.equal(s.main.length, 5); assert.ok(s.score > 0 && s.score <= 100); assert.ok(s.change > 0); assert.equal(s.movers.length, 3); assert.equal(n.score, null); assert.equal(n.movers.length, 3); assert.equal(T.strength([], () => null, now).score, null);
});
test("chart survives one flat value and escapes text", () => { const c = T.chart([{ t: 1, v: 5 }, { t: 2, v: 5 }], { say: v => v + "<b>", day: t => "d" + t, label: "x" }); assert.ok(!/NaN|<b>/.test(c)); });

const look = (phase, kg, fat, strength = 0) => { const b = days(9, 7, i => ({ weight_kg: 80 - i * kg, fat_percent: 18 - i * fat })), P = T.parts(b); return T.overview({ phase, weight: T.series(b, "weight_kg"), fat: T.series(b, "fat_percent"), lean: P.map(p => ({ d: p.d, v: p.lean })), strength, workouts: D.workouts }, now); };
const row = (o, k) => o.rows.find(r => r.key === k);
test("a good cut reads as on track", () => { const o = look("cut", -0.5, -0.5); assert.equal(o.sum[1], "On track"); assert.equal(o.rows.length, 5); assert.equal(o.missing.length, 0); });
test("the same numbers read differently in a bulk", () => { const o = look("bulk", -0.5, -0.5); assert.equal(o.sum[1], "Off track"); assert.equal(row(o, "weight").word, "Going down"); assert.equal(row(o, "strength").tone, "mid"); });
test("a bulk gaining mostly fat is flagged", () => { const o = look("bulk", 0.25, 0.4, 3); assert.equal(row(o, "weight").word, "On track"); assert.equal(row(o, "fat").word, "Rising quickly"); assert.equal(row(o, "lean").tone, "low"); assert.equal(o.sum[1], "Mixed"); });
test("no readings says so rather than guessing", () => { const o = T.overview({ phase: "cut", weight: [], fat: [], lean: [], strength: null, workouts: D.workouts }, now); assert.equal(o.sum[1], "Not enough data yet"); assert.deepEqual(o.missing, ["weight", "body fat", "lean mass", "strength"]); assert.equal(T.overview({ phase: "cut", weight: [], fat: [], lean: [], strength: null, workouts: [] }, now).rows.length, 0); });
test("the free plan keeps only weight and waist", () => { const b = [{ date: "2026-12-20", weight_kg: 80, waist: 84, fat_percent: 18, chest_cm: 101 }]; assert.deepEqual(T.free(b), [{ date: "2026-12-20", weight_kg: 80, waist: 84 }]); assert.ok(T.usesPro(b)); assert.ok(!T.usesPro(T.free(b))); assert.deepEqual(T.free(undefined), []); });
