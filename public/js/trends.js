/* The maths behind Progress: body trends, training phase and strength. No DOM, so it can be tested. Weights are in kg, dates are YYYY-MM-DD. */
const Trends = (() => {
  const DAY = 864e5, at = d => +new Date(d + "T12:00"), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  /* one measurement over time, oldest first */
  const series = (body, k) => (body || []).filter(b => b[k] > 0).map(b => ({ d: b.date, v: b[k] })).sort((a, b) => a.d < b.d ? -1 : 1);
  const within = (pts, days, now = Date.now()) => pts.filter(p => at(p.d) > now - days * DAY - DAY / 2);
  const span = pts => pts.length ? Math.round((at(pts[pts.length - 1].d) - at(pts[0].d)) / DAY) : 0;
  /* change per day, from a straight line through every reading, so one odd weigh-in doesn't decide it */
  function slope(pts) {
    if (pts.length < 2) return null;
    const x = pts.map(p => at(p.d) / DAY), y = pts.map(p => p.v), mx = mean(x), my = mean(y), xx = x.reduce((a, q) => a + (q - mx) ** 2, 0);
    return xx ? x.reduce((a, q, i) => a + (q - mx) * (y[i] - my), 0) / xx : null;
  }

  /* Weight change a week over the last four weeks. Needs three weigh-ins across ten days, or it's mostly water. */
  function weekly(weight, now = Date.now()) {
    const p = within(weight, 28, now);
    if (p.length < 3 || span(p) < 10) return null;
    const kg = slope(p) * 7;
    return { kg, pct: kg / mean(p.map(q => q.v)) * 100, n: p.length };
  }
  const PHASES = {
    cut: ["Cut", "Losing 0.5 to 1% of your bodyweight a week is the usual guide for keeping muscle."],
    maintain: ["Maintain", "Staying within about 0.25% of your bodyweight a week counts as steady."],
    bulk: ["Bulk", "Gaining 0.25 to 0.5% of your bodyweight a week is the usual guide for limiting fat."]
  };
  /* how the weekly change compares with the phase: [tone, label] */
  function verdict(phase, pct) {
    if (phase === "cut") return pct < -1.05 ? ["mid", "Faster than the guide"] : pct <= -0.45 ? ["", "On track"] : pct <= -0.1 ? ["mid", "Slower than the guide"] : pct < 0.1 ? ["mid", "Holding steady"] : ["low", "Going up"];
    if (phase === "bulk") return pct > 0.55 ? ["mid", "Faster than the guide"] : pct >= 0.2 ? ["", "On track"] : pct >= 0.1 ? ["mid", "Slower than the guide"] : pct > -0.1 ? ["mid", "Holding steady"] : ["low", "Going down"];
    return Math.abs(pct) <= 0.25 ? ["", "On track"] : ["mid", pct > 0 ? "Drifting up" : "Drifting down"];
  }
  /* weeks to the goal at this pace, or null when it's heading the other way or too far off to guess */
  function weeksTo(goal, weight, kg) {
    const left = goal - weight, n = left / kg;
    return Math.abs(left) >= 0.1 && Math.abs(kg) >= 0.05 && n > 0 && n <= 52 ? Math.ceil(n) : null;
  }

  /* Fat and lean weight at each body fat reading, using the weigh-in nearest to it, up to three days away */
  function parts(body) {
    const w = series(body, "weight_kg");
    return series(body, "fat_percent").map(f => {
      const n = w.reduce((a, q) => { const g = Math.abs(at(q.d) - at(f.d)); return g < a.g ? { g, v: q.v } : a; }, { g: 3.5 * DAY, v: 0 });
      return n.v ? { d: f.d, fat: n.v * f.v / 100, lean: n.v * (1 - f.v / 100) } : null;
    }).filter(Boolean);
  }
  /* What a change in weight was made of. Needs three readings covering half the period. */
  function split(body, days, now = Date.now()) {
    const p = within(parts(body), days, now), s = span(p);
    if (p.length < 3 || s < days / 2) return { n: p.length, span: s };
    const run = k => slope(p.map(q => ({ d: q.d, v: q[k] }))) * s, fat = run("fat"), lean = run("lean"), total = fat + lean;
    return { n: p.length, span: s, fat, lean, total, share: Math.abs(total) >= 0.5 && fat * lean >= 0 ? Math.round(fat / total * 100) : null };
  }

  /* Strength: the five lifts with a standard that were done most in the last 90 days, scored out of 100 against bodyweight */
  function strength(lifts, level, now = Date.now()) {
    const ago = (p, a, b) => { const n = (now - new Date(p.t)) / DAY; return n >= a && n < b; }, best = a => a.length ? Math.max(...a.map(p => p.v)) : null;
    const all = lifts.map(L => ({ L, n: L.points.filter(p => ago(p, 0, 90)).length, now: best(L.points.filter(p => ago(p, 0, 30))), was: best(L.points.filter(p => ago(p, 30, 60))) })).filter(x => x.n);
    const main = all.map(x => ({ ...x, v: x.now != null ? x.now : x.L.points[x.L.points.length - 1].v })).filter(x => (level(x.L.title, x.v) || {}).main).sort((a, b) => b.n - a.n).slice(0, 5);
    const pct = v => x => level(x.L.title, v(x)).pct, both = main.filter(x => x.now != null && x.was != null);
    return {
      main, score: main.length ? Math.round(mean(main.map(pct(x => x.v)))) : null,
      /* compared only over lifts done in both months, so swapping an exercise doesn't look like a gain or loss */
      change: both.length ? mean(both.map(pct(x => x.now))) - mean(both.map(pct(x => x.was))) : null,
      movers: all.filter(x => x.now != null && x.was != null).map(x => ({ title: x.L.title, reps1: x.L.reps1, by: x.now - x.was })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, 3)
    };
  }

  /* change along the trend over the last eight weeks: needs three readings across three weeks */
  function drift(pts, now = Date.now()) {
    const p = within(pts, 56, now), s = span(p);
    return p.length < 3 || s < 21 ? null : { by: slope(p) * s, from: p[0].v, span: s };
  }
  /* What each metric says about the phase. tone is "" for good, "mid" for worth watching, "low" for the wrong way.
     Small moves count as steady, because body fat readings and single sessions are noisy. */
  function overview({ phase, weight, fat, lean, strength, workouts }, now = Date.now()) {
    const rows = [], missing = [], add = (key, name, by, tone, word) => rows.push({ key, name, by, tone, word });
    const w = weekly(weight, now), f = drift(fat, now), l = drift(lean, now), cut = phase === "cut", bulk = phase === "bulk";
    if (w) add("weight", "Weight", w.kg, ...verdict(phase, w.pct)); else missing.push("weight");
    if (f) {
      const d = f.by > 0.4 ? 1 : f.by < -0.4 ? -1 : 0;
      add("fat", "Body fat", f.by, ...(d < 0 ? ["", "Coming down"] : cut ? (d ? ["low", "Going up"] : ["mid", "Holding steady"]) : bulk ? (f.by > 1.5 ? ["mid", "Rising quickly"] : ["", d ? "Up a little" : "Holding steady"]) : d ? ["mid", "Creeping up"] : ["", "Holding steady"]));
    } else missing.push("body fat");
    if (l) {
      const d = l.by > l.from * 0.007 ? 1 : l.by < -l.from * 0.007 ? -1 : 0;
      add("lean", "Lean mass", l.by, ...(d > 0 ? ["", "Going up"] : d < 0 ? [bulk ? "low" : "mid", "Dropping"] : bulk ? ["mid", "Not up yet"] : ["", "Holding on to it"]));
    } else missing.push("lean mass");
    if (strength != null) add("strength", "Strength", strength, ...(strength > 1 ? ["", "Going up"] : strength < -4 ? ["low", "Dropping"] : strength < -1 ? ["mid", "Dipping"] : bulk ? ["mid", "Holding steady"] : ["", "Holding steady"])); else missing.push("strength");
    /* sessions a week: the last four weeks against the eight before */
    const t = workouts.map(x => (now - new Date(x.start_time)) / DAY), a = t.filter(x => x >= 0 && x < 28).length / 4, b = t.filter(x => x >= 28 && x < 84).length / 8;
    if (a || b) add("training", "Training", a, ...(!a ? ["low", "Stopped"] : a < b * 0.75 ? ["mid", "Less than usual"] : a > b * 1.25 ? ["", "More than usual"] : ["", "Consistent"]));
    rows.forEach(r => { const q = { fat: f, lean: l }[r.key]; if (q) r.weeks = Math.round(q.span / 7); });
    const off = rows.filter(r => r.tone), body = rows.filter(r => r.key !== "training"), lead = rows.find(r => r.key === "weight");
    const sum = !body.length ? ["none", "Not enough data yet"] : lead && lead.tone === "low" ? ["low", "Off track"] : !off.length ? ["", "On track"] : off.some(r => r.tone === "low") || off.length * 2 > rows.length ? ["mid", "Mixed"] : ["", "Mostly on track"];
    return { rows, missing, sum, good: rows.filter(r => !r.tone), off, w };
  }

  /* A line chart with the hub's look. pts are {t: ms, v}, oldest first. say(v) words a value, day(t) words a date. */
  let id = 0;
  function chart(pts, { color = "#7cc4ff", say, day, ref = null, refText = "", label = "" }) {
    const g = "g" + ++id, v = pts.map(p => p.v), all = ref == null ? v : [...v, ref], lo0 = Math.min(...all), hi0 = Math.max(...all), pad = (hi0 - lo0) * 0.18 || 1, lo = lo0 - pad, hi = hi0 + pad;
    const t0 = pts[0].t, t1 = pts[pts.length - 1].t, X = t => 14 + (t - t0) / ((t1 - t0) || 1) * 292, Y = q => 104 - (q - lo) / (hi - lo) * 84;
    const xy = pts.map(p => [+X(p.t).toFixed(1), +Y(p.v).toFixed(1)]), line = "M" + xy.map(q => q.join(" ")).join("L"), end = xy[xy.length - 1], esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const ry = ref == null ? 0 : +Y(ref).toFixed(1);
    return `<svg class="line" viewBox="0 0 320 132" role="img" aria-label="${esc(label)}, from ${esc(say(v[0]))} on ${esc(day(t0))} to ${esc(say(v[v.length - 1]))} on ${esc(day(t1))}" data-pts="${esc(JSON.stringify(xy.map((q, i) => [...q, day(pts[i].t) + ": " + say(v[i])])))}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".4"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${ref == null ? "" : `<path d="M12 ${ry}H308" stroke="rgba(255,255,255,.5)" stroke-dasharray="4 4"/><text x="14" y="${ry < 24 ? ry + 14 : ry - 6}">${esc(refText)}</text>`}<path d="${line}L${end[0]} 104L14 104Z" fill="url(#${g})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${end[0]}" cy="${end[1]}" r="4.5" fill="#fff" stroke="${color}" stroke-width="2"/>
      <text x="14" y="126">${esc(day(t0))}</text><text x="306" y="126" text-anchor="end">${esc(day(t1))}</text></svg>`;
  }
  /* Hevy's free plan logs only weight and waist, so everything else needs Hevy Pro */
  const free = body => (body || []).map(({ date, weight_kg, waist }) => ({ date, ...(weight_kg ? { weight_kg } : {}), ...(waist ? { waist } : {}) })), usesPro = body => (body || []).some(b => Object.keys(b).some(k => !["date", "weight_kg", "waist"].includes(k)));
  return { free, usesPro, DAY, at, series, within, span, slope, weekly, PHASES, verdict, drift, overview, weeksTo, parts, split, strength, chart };
})();
if (typeof module !== "undefined") module.exports = Trends;
