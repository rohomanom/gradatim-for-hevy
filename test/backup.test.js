/* node --test */
const test = require("node:test"), assert = require("node:assert"), B = require("../public/js/backup.js"), Strength = require("../public/js/strength.js"), E = require("../public/js/engine.js");
const now = Date.UTC(2026, 11, 23, 12), day = { id: "push", name: "Push", icon: "db", color: "#7cc4ff", routines: ["r1"] };
const S = { split: [{ d: "2000-01-01", days: [day] }, { d: "2026-12-01", days: [{ ...day, routines: ["r1", "r2"] }] }], call: "Jo", unit: "lb", phase: "cut", goal: 80, bw: 85.5, sex: "f", born: 1990, marks: { "Bench Press (Barbell)": [20, 40, 60, 80, 100] }, hours: { all: 48, by: { Chest: 72 }, learn: false }, sore: { Chest: [{ d: "2026-12-22", v: 3, t: now - 864e5 }] }, tops: { r1: { bench: 0 } }, aims: { r1: { bench: [12, null] } }, style: "steady", pics: ["bench"], phases: [{ d: "0000-00-00", p: "bulk", g: null }, { d: "2026-11-02", p: "cut", g: 80 }], recaps: ["w-2026-12-13", "m-2026-11", "y-2026"], reused: { r2: now - 864e5 }, test: { picks: { "Biceps 2": "abc" }, off: ["Back"], add: ["Chest"], at: 5 } };

test("a backup brings back every setting", () => {
  const o = B.unpack(B.pack({ ...S, pick: { id: "push" }, pend: { m: 1 }, set: true }, "ocean", ["home"], now), now);
  assert.deepEqual(o.settings, S); assert.deepEqual([o.bg, o.hints, o.made], ["ocean", ["home"], now]);
});
test("other files are refused", () => { for (const t of ["", "junk", "null", "[]", "{}", '"x"', '{"app":"other","settings":{}}', '{"app":"gradatim"}']) assert.equal(B.unpack(t), null); });
test("unusable or hostile values are dropped", () => {
  const bad = '"><img src=x>', o = B.unpack(JSON.stringify({ app: "gradatim", settings: { split: [{ d: bad, days: [] }, { d: "2026-01-01", days: [{ id: "a", name: "A", color: bad, icon: bad }] }], call: { a: 1 }, unit: bad, style: "toString", phase: "toString", goal: bad, bw: 9999, sex: bad, born: 3, marks: { [bad]: [1, 2, 3, 4, 5], "Bench Press (Barbell)": [5, 4, 3, 2, 1] }, hours: { all: bad, by: { Chest: bad } }, sore: { Chest: [{ d: bad, v: 3, t: now }] }, phases: [{ d: bad, p: "cut" }, { d: "2026-01-01", p: bad }], recaps: [bad, 7], reused: { [bad]: 5, r1: bad } }, hints: [bad, "home"], bg: 7 }), now);
  assert.deepEqual(o.settings, { split: [{ d: "2026-01-01", days: [{ id: "a", name: "A", icon: "db", color: "#7cc4ff", routines: [] }] }], call: "", unit: "kg", phase: null, goal: null, bw: null, sex: null, born: null, marks: null, hours: E.cleanHours(null), sore: {}, tops: {}, aims: {}, style: "balanced", phases: [], recaps: [], reused: {}, test: Strength.clean(null), pics: [] });
  assert.deepEqual([o.hints, o.bg], [["home"], null]);
});
test("level values can be shared without anything else", () => {
  const text = B.packLevels(S.marks, now);
  assert.deepEqual(B.levels(text), { only: true, marks: S.marks }); assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ["app", "kind", "made", "marks", "v"]);
  assert.equal(B.unpack(text), null, "a settings import must not take it as settings");
  assert.deepEqual(B.levels(B.pack(S, "ocean", [], now)), { only: false, marks: S.marks }, "a settings file gives only its level values");
  assert.deepEqual(B.levels(B.packLevels(null)), { only: true, marks: null });
  assert.deepEqual(B.levels('{"app":"gradatim","kind":"levels","marks":{"Nope":[1,2,3,4,5],"Bench Press (Barbell)":[5,4,3,2,1]}}'), { only: true, marks: null });
  for (const t of ["", "null", "[]", '{"app":"other","kind":"levels","marks":{}}', '{"app":"gradatim"}']) assert.equal(B.levels(t), null);
});
test("pull-up values are whole reps, and added weights can start at 0", () => {
  assert.deepEqual(B.marks({ "Pull Up": [1, 2, 5, 9, 14], "Chin Up": [1.5, 2, 3, 4, 5], "Pull Up (Weighted)": [70, 90, 100, 120, 140], "Triceps Dip (Weighted) added": [0, 10, 20, 30, 40], "Triceps Dip": [2, 6, 12, 20, 30], "Chest Dip (Weighted) added": [0, 10, 20, 30, 40], "Squat (Barbell)": [0, 10, 20, 30, 40] }), { "Pull Up": [1, 2, 5, 9, 14], "Triceps Dip (Weighted) added": [0, 10, 20, 30, 40], "Triceps Dip": [2, 6, 12, 20, 30] });
});
