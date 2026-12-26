/* The settings file someone can export and import, to move between browsers or get set up again. It holds their choices, never their Hevy data or sign-in.
   What only matters today (picks, swaps, unsaved weights) and the levels last seen are left out. Everything read back is checked, since the file could have been edited. */
const Backup = (() => {
  const node = typeof module !== "undefined", E = node ? require("./engine.js") : Engine, P = node ? require("./split.js") : Split, T = node ? require("./trends.js") : Trends, Std = node ? require("./standards.js") : Standards, Test = node ? require("./strength.js") : Strength;
  const KEEP = ["split", "call", "unit", "phase", "goal", "bw", "sex", "born", "marks", "hours", "sore", "tops", "aims", "style", "phases", "recaps", "reused", "test", "pics"];
  const log = l => (Array.isArray(l) ? l : []).filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.d) && Array.isArray(e.days)).map(e => ({ d: e.d, days: P.clean(e.days) })).sort((a, b) => a.d < b.d ? -1 : 1);
  const pack = (S, bg, hints, now = Date.now()) => JSON.stringify({ app: "gradatim", v: 1, made: new Date(now).toISOString(), settings: Object.fromEntries(KEEP.map(k => [k, S[k]])), bg, hints }, null, 1);
  function marks(o) {
    const out = {};
    Std.LEAGUES.flatMap(Std.titles).forEach(t => {
      const n = Std.counts(t), low = Std.adds(t) ? 0 : Number.MIN_VALUE; t = Std.key(t);
      const v = Object.hasOwn(o || {}, t) && o[t];
      if (Array.isArray(v) && v.length === 5 && v.every((x, i) => (n ? Number.isInteger(x) : Number.isFinite(x)) && x >= low && x <= (n ? 200 : 2000) && (!i || x > v[i - 1]))) out[t] = [...v];
    });
    return Object.keys(out).length ? out : null;
  }
  /* when the phase and goal changed, oldest first, and the recaps removed from Home, newest last */
  const heavy = v => Number.isFinite(v) && v >= 30 && v <= 300 ? v : null;
  const phases = l => (Array.isArray(l) ? l : []).filter(q => q && /^\d{4}-\d\d-\d\d$/.test(q.d) && (q.p === null || Object.hasOwn(T.PHASES, q.p))).map(q => ({ d: q.d, p: q.p, g: heavy(q.g) })).sort((a, b) => a.d < b.d ? -1 : 1).slice(-200);
  const recaps = l => [...new Set((Array.isArray(l) ? l : []).filter(q => /^(w-\d{4}-\d\d-\d\d|m-\d{4}-\d\d|y-\d{4})$/.test(q)))].slice(-60);
  /* {routine id: when it was replaced by another}, so workouts from before that don't count as the new one */
  const reused = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, t]) => /^[\w-]{1,64}$/.test(k) && Number.isFinite(t) && t > 0).slice(-60));
  /* Just someone's own level values, to share with other people. Nothing about the person goes in. A full settings file works too, but only its level values are read.
     levels: null if it isn't one of our files, and { marks: null } if there are none in it. */
  const packLevels = (own, now = Date.now()) => JSON.stringify({ app: "gradatim", kind: "levels", v: 1, made: new Date(now).toISOString(), marks: marks(own) }, null, 1);
  function levels(text) {
    let o; try { o = JSON.parse(text); } catch (e) { return null; }
    if (!o || o.app !== "gradatim") return null;
    const from = o.kind === "levels" ? o : o.settings; return from && typeof from === "object" ? { only: o.kind === "levels", marks: marks(from.marks) } : null;
  }
  /* null if it isn't one of our files */
  function unpack(text, now = Date.now()) {
    let o; try { o = JSON.parse(text); } catch (e) { return null; }
    const s = o && o.app === "gradatim" && o.settings; if (!s || typeof s !== "object") return null;
    const age = new Date(now).getFullYear() - s.born;
    return {
      made: Date.parse(o.made) || null, bg: typeof o.bg === "string" ? o.bg : null, hints: (Array.isArray(o.hints) ? o.hints : []).filter(h => /^[a-z]{1,20}$/.test(h)).slice(0, 30),
      settings: { split: log(s.split), call: typeof s.call === "string" ? s.call.trim().slice(0, 30) : "", unit: s.unit === "lb" ? "lb" : "kg", phase: Object.hasOwn(T.PHASES, s.phase) ? s.phase : null, goal: heavy(s.goal), bw: heavy(s.bw),
        sex: s.sex === "m" || s.sex === "f" ? s.sex : null, born: Number.isInteger(s.born) && age >= 13 && age <= 100 ? s.born : null, marks: marks(s.marks), hours: E.cleanHours(s.hours), sore: E.cleanFeel(s.sore, now), tops: E.cleanTops(s.tops), aims: E.cleanAims(s.aims), style: E.cleanStyle(s.style), phases: phases(s.phases), recaps: recaps(s.recaps), reused: reused(s.reused), test: Test.clean(s.test), pics: [...new Set((Array.isArray(s.pics) ? s.pics : []).filter(q => typeof q === "string" && /^[\w-]{1,64}$/.test(q)))].slice(-200) }
    };
  }
  return { log, marks, phases, recaps, reused, pack, unpack, packLevels, levels };
})();
if (typeof module !== "undefined") module.exports = Backup;
