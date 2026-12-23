/* The settings file someone can export and import, to move between browsers or get set up again. It holds their choices, never their Hevy data or sign-in.
   What only matters today (picks, swaps, unsaved weights) and the levels last seen are left out. Everything read back is checked, since the file could have been edited. */
const Backup = (() => {
  const node = typeof module !== "undefined", E = node ? require("./engine.js") : Engine, P = node ? require("./split.js") : Split, T = node ? require("./trends.js") : Trends, Std = node ? require("./standards.js") : Standards;
  const KEEP = ["split", "call", "unit", "phase", "goal", "bw", "sex", "born", "marks", "hours", "sore", "tops", "style"];
  const log = l => (Array.isArray(l) ? l : []).filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.d) && Array.isArray(e.days)).map(e => ({ d: e.d, days: P.clean(e.days) })).sort((a, b) => a.d < b.d ? -1 : 1);
  const pack = (S, bg, hints, now = Date.now()) => JSON.stringify({ app: "gradatim", v: 1, made: new Date(now).toISOString(), settings: Object.fromEntries(KEEP.map(k => [k, S[k]])), bg, hints }, null, 1);
  function marks(o) {
    const out = {};
    Std.LEAGUES.flatMap(g => g.lifts.flatMap(l => l[1])).forEach(t => {
      const v = Object.hasOwn(o || {}, t) && o[t];
      if (Array.isArray(v) && v.length === 5 && v.every((x, i) => Number.isFinite(x) && x > 0 && x <= 2000 && (!i || x > v[i - 1]))) out[t] = [...v];
    });
    return Object.keys(out).length ? out : null;
  }
  /* null if it isn't one of our files */
  function unpack(text, now = Date.now()) {
    let o; try { o = JSON.parse(text); } catch (e) { return null; }
    const s = o && o.app === "gradatim" && o.settings; if (!s || typeof s !== "object") return null;
    const weight = v => Number.isFinite(v) && v >= 30 && v <= 300 ? v : null, age = new Date(now).getFullYear() - s.born;
    return {
      made: Date.parse(o.made) || null, bg: typeof o.bg === "string" ? o.bg : null, hints: (Array.isArray(o.hints) ? o.hints : []).filter(h => /^[a-z]{1,20}$/.test(h)).slice(0, 30),
      settings: { split: log(s.split), call: typeof s.call === "string" ? s.call.trim().slice(0, 30) : "", unit: s.unit === "lb" ? "lb" : "kg", phase: Object.hasOwn(T.PHASES, s.phase) ? s.phase : null, goal: weight(s.goal), bw: weight(s.bw),
        sex: s.sex === "m" || s.sex === "f" ? s.sex : null, born: Number.isInteger(s.born) && age >= 13 && age <= 100 ? s.born : null, marks: marks(s.marks), hours: E.cleanHours(s.hours), sore: E.cleanFeel(s.sore, now), tops: E.cleanTops(s.tops), style: E.cleanStyle(s.style) }
    };
  }
  return { log, pack, unpack };
})();
if (typeof module !== "undefined") module.exports = Backup;
