/* The numbers behind a recap, worked out from what's already been read from Hevy. No page access, so it can be tested. Weights are in kg, dates are YYYY-MM-DD.
   gather(r, x, now): r is an entry from Recaps.list(). x = { workouts, tpl, body, lifts, bests, bw, kind(w), splitAt(date), phases, goal, lb, name }.
   A week is compared with the average of the 4 weeks before, a month with the month before, and a year with itself: its first 3 months against its last 3.
   More than 5% better is "up", more than 5% worse is "dn", anything between is "ok". null means it can't be compared.
   Weight and lifting are judged by the phase (cut, maintain, bulk) that was on at the time. */
const RecapData = (() => {
  const node = typeof module !== "undefined", E = node ? require("./engine.js") : Engine, T = node ? require("./trends.js") : Trends;
  const sd = s => new Date(s + "T12:00:00"), ymd = E.ymd, add = (s, n) => { const d = sd(s); d.setDate(d.getDate() + n); return ymd(d); }, gap = (a, b) => Math.round((sd(b) - sd(a)) / 864e5), monday = s => add(s, -((sd(s).getDay() + 6) % 7)), weekday = s => (sd(s).getDay() + 6) % 7, month = s => +s.slice(5, 7) - 1;
  const sum = a => a.reduce((p, q) => p + q, 0), avg = a => a.length ? sum(a) / a.length : null, days = (a, b) => Array.from({ length: Math.max(0, gap(a, b) + 1) }, (_, i) => add(a, i)), M12 = f => Array.from({ length: 12 }, (_, i) => f(i));
  const cmp = (c, b) => { if (c == null || b == null) return null; if (!b) return c ? "up" : "ok"; const p = (c - b) / b; return p > 0.05 ? "up" : p < -0.05 ? "dn" : "ok"; };
  /* weight lifted: a bulk should climb; otherwise holding within 10% is on track */
  const lift = (c, b, p) => { const k = cmp(c, b); return k === "dn" && p !== "bulk" && c >= b * 0.9 ? "ok" : k; };
  /* workouts oldest first, with the few things every recap asks for */
  const prep = x => E.newestFirst(x.workouts).reverse().map(w => ({ d: ymd(w.start_time), k: x.kind(w), vol: E.volume(w), min: Math.max(0, Math.round((new Date(w.end_time) - new Date(w.start_time)) / 6e4)), sets: E.load(w.exercises, x.tpl) }));
  const within = (l, a, b, k = "d") => l.filter(q => q[k] >= a && q[k] <= b);

  /* phases = [{d: first day it applied, p: phase or null, g: goal}], oldest first. The first entry covers everything before it.
     The phase on for most of a period, the last switch inside it, and the goal at the end. */
  function phaseOver(log, a, b) {
    const at = d => log.filter(q => q.d <= d).pop() || log[0] || { p: null, g: null }, n = {}; let sw = null, was = null;
    days(a, b).forEach((d, i) => { const p = at(d).p; n[p] = (n[p] || 0) + 1; if (i && p !== was && p) sw = { d, p }; was = p; });
    const top = Object.keys(n).sort((q, z) => n[z] - n[q])[0];
    return { p: top && top !== "null" ? top : null, sw, g: at(b).g || null };
  }
  /* every record set, oldest first: the estimated one-rep max, or reps for plain pull-ups, chin-ups and bodyweight exercises */
  function allRecords(x) {
    const out = x.bests.map(b => ({ ...b, d: ymd(b.t), reps1: !!b.reps1 }));
    Object.values(E.history(x.workouts)).filter(L => L.bw && !L.count && L.points.length).forEach(L => { let top = L.points[0].v; L.points.slice(1).forEach(p => { if (p.v > top) { out.push({ id: L.id, title: L.title, d: ymd(p.t), was: top, v: p.v, weight: 0, reps: p.v, reps1: true }); top = p.v; } }); });
    return out.sort((a, b) => a.d < b.d ? -1 : 1);
  }
  /* records in a period, once per lift, biggest jump first. With none, the set that came closest to its own record. */
  function records(all, x, a, b) {
    const by = {};
    within(all, a, b).forEach(p => { const o = by[p.id + p.reps1]; if (!o) by[p.id + p.reps1] = { title: p.title, reps1: p.reps1, old: p.was, now: p.v, weight: p.weight, reps: p.reps }; else if (p.v > o.now) Object.assign(o, { now: p.v, weight: p.weight, reps: p.reps }); });
    const list = Object.values(by).sort((p, q) => q.now / q.old - p.now / p.old);
    let best = null;
    if (!list.length) x.lifts.forEach(L => {
      const was = L.points.filter(p => ymd(p.t) < a), here = L.points.filter(p => { const d = ymd(p.t); return d >= a && d <= b; }); if (was.length < 2 || !here.length) return;
      const p = here.reduce((m, q) => q.v > m.v ? q : m), q = E.power(L.title, p.v, x.bw) / E.power(L.title, Math.max(...was.map(z => z.v)), x.bw); if (!best || q > best.q) best = { title: L.title, weight: p.weight, reps: p.reps, q };
    });
    return { list, best };
  }
  /* the weeks (by their Monday) that count for each streak */
  function weekSets(P, x, recs) {
    const did = new Map();
    P.forEach(w => { const m = monday(w.d); if (!did.has(m)) did.set(m, new Set()); did.get(m).add(w.k.id); });
    const full = [...did].filter(([m, ids]) => { const L = x.splitAt(add(m, 6)); return L.length > 1 && L.every(d => ids.has(d.id)); }).map(q => q[0]);
    return [["Training", "gym", new Set(did.keys())], ["Full split", "ok", new Set(full)], ["New bests", "trophy", new Set(recs.map(p => monday(p.d)))], ["Weigh-ins", "scale", new Set((x.body || []).filter(b => b.weight_kg > 0).map(b => monday(b.date)))]];
  }
  /* streaks running at the end of a period, or that ended in its last week. A week still going can be empty. */
  function running(sets, end, today) {
    return sets.map(([name, icon, set]) => {
      const len = m => { let n = 0; while (set.has(m)) { n++; m = add(m, -7); } return n; };
      let m = monday(end); if (!set.has(m) && add(m, 6) >= today) m = add(m, -7);
      const c = len(m); return { name, icon, c, was: c ? 0 : len(add(m, -7)) };
    }).filter(q => q.c || q.was > 1);
  }
  const setsOf = l => { const o = {}; l.forEach(w => { for (const m in w.sets) o[m] = (o[m] || 0) + w.sets[m]; }); return o; };
  const favourite = l => { const n = Array(7).fill(0); l.forEach(w => n[weekday(w.d)]++); return n.indexOf(Math.max(...n)); };
  /* one or two things to aim for, the most important for the phase first */
  function focus(p, o) {
    const f = ({ cut: ["split", "weight", "lift"], bulk: ["lift", "weight", "split"] }[p] || ["split", "lift", "weight"]).map(k => o[k]).filter(Boolean).slice(0, 2).join(", then ");
    return f ? f[0].toUpperCase() + f.slice(1) + "." : "Keep doing what you're doing. Nothing is slipping.";
  }
  const AIM = { cut: "get your weight moving down again", maintain: "keep your weight steadier", bulk: "get your weight climbing at a steady pace" }, HEAVIER = "add a little weight to your main lifts";
  /* how a change in weight over a month or more sits with the phase */
  const weightTone = (p, dx, pace) => !p || dx == null ? null : p === "cut" ? dx <= -0.2 ? "ok" : "dn" : p === "maintain" ? Math.abs(dx) <= 1 ? "ok" : "dn" : pace >= 0.1 && pace <= 0.5 ? "ok" : "dn";
  /* the same for fat and lean mass: [fat, lean] */
  function madeOf(p, dx, f, l) {
    if (!p) return [null, null];
    const fat = p === "cut" ? f <= -0.1 : p === "maintain" ? Math.abs(f) <= 0.8 : f <= 0 || (dx > 0 && f / dx <= 0.5), lean = p === "bulk" ? l > 0.05 : l >= -(p === "cut" ? Math.max(0.4, Math.abs(dx) * 0.3) : 0.6);
    return [fat ? "ok" : "dn", lean ? "ok" : "dn"];
  }
  const base = (r, x, now) => {
    const today = ymd(now), end = r.to < today ? r.to : today, P = prep(x).filter(w => w.d <= end), ph = phaseOver(x.phases || [], r.from, end), recs = allRecords(x).filter(p => p.d <= end);
    return { P, recs, today, end, since: P.length ? P[0].d : end, G: { type: r.type, r, lb: !!x.lb, name: x.name || "", phase: ph.p, sw: ph.sw, goal: ph.g || x.goal || null, miss: [] } };
  };
  const weighIns = (x, end) => T.series(x.body, "weight_kg").filter(p => p.d <= end);

  function week(r, x, now) {
    const { P, recs, today, end, since, G } = base(r, x, now), W = [5, 4, 3, 2, 1, 0].map(k => [add(r.from, -7 * k), add(r.to, -7 * k)]), by = W.map(([a, b]) => b < since ? null : within(P, a, b)), cur = by[5] || [];
    const usual = v => { const q = v.slice(1, 5).filter(n => n != null); return q.length > 1 ? avg(q) : null; }, vol = by.map(l => l && sum(l.map(w => w.vol))), min = by.map(l => l && sum(l.map(w => w.min)));
    const split = x.splitAt(end), last = id => { const w = P.filter(q => q.k.id === id).pop(); return w ? w.d : null; }, missed = split.filter(d => !cur.some(w => w.k.id === d.id)).map(d => ({ k: d, last: last(d.id) })).sort((a, b) => (a.last || "").localeCompare(b.last || ""));
    const mus = setsOf(cur), vb = usual(vol), rec = records(recs, x, r.from, r.to);
    G.tr = { n: cur.length, vol, vb, k: lift(vol[5], vb, G.phase), mins: min[5], mk: cmp(min[5], usual(min)), days: days(r.from, r.to).map(d => (cur.filter(w => w.d === d).pop() || {}).k || null), split, missed, mus: Object.keys(mus).sort((a, b) => mus[b] - mus[a])[0] || null, ...rec };
    const wi = weighIns(x, end), w = W.map(([a, b]) => avg(within(wi, a, b).map(p => p.v)));
    if (w[5] != null) {
      const was = w.slice(0, 5).filter(v => v != null).pop(), dx = was == null ? null : w[5] - was, bad = G.phase === "bulk" ? dx < -0.2 || dx > 0.8 : G.phase === "maintain" ? Math.abs(dx) > 0.5 : dx > 0.2;
      G.wt = { w, cur: w[5], dx, k: dx == null || !G.phase ? null : bad ? "dn" : "ok" };
    } else G.miss.push("weight");
    G.sk = running(weekSets(P, x, recs), end, today);
    G.focus = focus(G.phase, { split: missed.length && "start with " + missed[0].k.name, lift: cur.length && G.tr.k !== "up" && HEAVIER, weight: G.wt && G.wt.k === "dn" && AIM[G.phase] });
    return G;
  }

  function monthly(r, x, now) {
    const { P, recs, today, end, since, G } = base(r, x, now), y = +r.from.slice(0, 4), m = month(r.from), D = k => ymd(new Date(y, m - k + 1, 0, 12)), F = k => ymd(new Date(y, m - k, 1, 12)), M = [5, 4, 3, 2, 1, 0].map(k => [F(k), D(k)]);
    const by = M.map(([a, b]) => b < since ? null : within(P, a, b)), cur = by[5] || [], old = by[4], vol = by.map(l => l && l.length ? sum(l.map(w => w.vol)) : null), s1 = setsOf(cur), s0 = setsOf(old || []);
    G.days = days(r.from, r.to); G.prevFrom = M[4][0]; G.firstFrom = M[0][0];
    /* strength: the average change in best estimated one-rep max, over lifts done in both months */
    const best = (L, [a, b]) => { const v = L.points.filter(p => { const d = ymd(p.t); return d >= a && d <= b; }).map(p => p.v); return v.length ? E.power(L.title, Math.max(...v), x.bw) : null; }, both = x.lifts.map(L => [best(L, M[5]), best(L, M[4])]).filter(q => q[0] && q[1]), str = both.length > 1 ? avg(both.map(q => q[0] / q[1] - 1)) * 100 : null;
    /* the split that month, then anything else trained */
    const split = x.splitAt(end), n = id => cur.filter(w => w.k.id === id).length, seen = new Set(split.map(d => d.id)), extra = cur.map(w => w.k).filter(k => !seen.has(k.id) && seen.add(k.id)).sort((a, b) => n(b.id) - n(a.id)).slice(0, Math.max(0, 8 - split.length));
    const on = {}; cur.forEach(w => on[w.d] = w.k);
    G.tr = { n: cur.length, n0: old ? old.length : null, vol, k: lift(vol[5], vol[4], G.phase), str, sk: str == null ? null : str >= 1 ? "up" : str < (G.phase === "bulk" ? -1 : -3) ? "dn" : "ok", mins: avg(cur.map(w => w.min).filter(Boolean)), on, split: [...split.map(k => ({ k, n: n(k.id), own: true })), ...extra.map(k => ({ k, n: n(k.id), own: false }))],
      fav: cur.length > 3 ? favourite(cur) : null, mu: E.MUSCLES.map(k => [k, Math.round(s1[k] || 0), old && old.length ? Math.round(s0[k] || 0) : null]).filter(q => q[1] || q[2]), ...records(recs, x, r.from, r.to) };
    /* a month's weight is the average of its last 10 days, or its last 3 readings when those are empty */
    const val = (rows, k) => M.map(([a, b]) => { const l = within(rows, a, b), z = l.filter(q => q.d > add(b, -10)); return avg((z.length ? z : l.slice(-3)).map(q => q[k])); }), wi = weighIns(x, end), w = val(wi, "v");
    if (w[5] != null) {
      const parts = T.parts(x.body).filter(p => p.d <= end), fat = val(parts, "fat"), lean = val(parts, "lean"), dx = w[4] == null ? null : w[5] - w[4], pace = dx == null ? 0 : dx / 4.35, both = dx != null && fat[5] != null && fat[4] != null, f = both ? fat[5] - fat[4] : null, l = both ? lean[5] - lean[4] : null, here = within(parts, r.from, r.to), at = p => gap(r.from, p.d);
      const pc = i => fat[i] / (fat[i] + lean[i]) * 100, t = both ? madeOf(G.phase, dx, f, l) : [null, null];
      G.wt = { days: G.days.map(d => avg(wi.filter(p => p.d === d).map(p => p.v))), w, cur: w[5], dx, pace, k: weightTone(G.phase, dx, pace), fat: f, lean: l, fk: t[0], lk: t[1], f0: both ? pc(4) : null, f1: both ? pc(5) : null, fd: here.map(p => [at(p), p.fat]), ld: here.map(p => [at(p), p.lean]), left: G.goal ? G.goal - w[5] : null };
    } else G.miss.push("weight");
    G.sk = running(weekSets(P, x, recs), end, today);
    const low = G.tr.split.filter(q => q.own).sort((a, b) => a.n - b.n)[0];
    G.focus = focus(G.phase, { split: low && low.n < 4 && `do ${low.k.name} every week`, lift: cur.length && G.tr.sk !== "up" && HEAVIER, weight: G.wt && G.wt.k === "dn" && AIM[G.phase] });
    return G;
  }

  function yearly(r, x, now) {
    const { P, recs, end, since, G } = base(r, x, now), y = +r.from.slice(0, 4), A = within(P, r.from, end), start = since > r.from ? since : r.from, cover = Array(12).fill(0); G.y = y;
    days(start, end).forEach(d => cover[month(d)]++);
    const by = M12(i => cover[i] ? [] : null), n = Array(12).fill(0), vol = Array(12).fill(0), min = Array(12).fill(0), on = {}, types = new Map(); let big = null;
    A.forEach(w => { const m = month(w.d); by[m].push(w.k); n[m]++; vol[m] += w.vol; min[m] += w.min; on[w.d] = w.k; const t = types.get(w.k.id) || { n: 0 }; types.set(w.k.id, { k: w.k, n: t.n + 1 }); if (!big || w.vol > big.vol) big = w; });
    /* the first three usable months against the last three */
    const trend = v => { const u = v.filter((q, i) => q != null && cover[i] >= 5); return u.length < 4 ? null : cmp(avg(u.slice(-3)), avg(u.slice(0, 3))); }, rate = v => v.map((c, i) => cover[i] ? c / cover[i] * 7 : null), hi = v => v.indexOf(Math.max(...v));
    G.tr = { n: A.length, on, by, types: [...types.values()].sort((a, b) => b.n - a.n), hours: Math.round(sum(min) / 60), week: A.length / Math.max(1, (gap(start, end) + 1) / 7), k: trend(rate(n)), fav: favourite(A), busy: hi(n), since: since > r.from ? since : null };
    if (sum(vol) > 0) G.vo = { all: sum(vol), k: trend(rate(vol)), best: Math.max(...vol), bi: hi(vol), one: big.vol, od: big.d };
    const sets = setsOf(A); G.mu = E.MUSCLES.map(k => [k, Math.round(sets[k] || 0)]).filter(q => q[1]).sort((a, b) => b[1] - a[1]);
    const mine = within(recs, r.from, end), pbs = Array(12).fill(0); mine.forEach(p => pbs[month(p.d)]++);
    if (mine.length) G.pb = { n: mine.length, by: pbs.map((c, i) => cover[i] ? c : null), top: records(recs, x, r.from, end).list.sort((a, b) => (b.now - b.old) - (a.now - a.old)).slice(0, 3) };
    G.str = strength(x, r.from, end); if (!G.str) G.miss.push("strength");
    weightYear(G, x, r, end);
    const WS = weekSets(P, x, recs), weeks = []; for (let m = monday(start); m <= end; m = add(m, 7)) weeks.push(m);
    G.sk = WS.map(([name, icon, set]) => { let c = 0, top = 0; weeks.forEach(m => { c = set.has(m) ? c + 1 : 0; top = Math.max(top, c); }); return { name, icon, c: top, was: 0 }; }).filter(q => q.c > 1);
    /* month by month: each cell against that row's own average for the year */
    const ok = (v, f = 1) => v.map((c, i) => cover[i] >= 5 ? c / cover[i] * f : null), weigh = Array(12).fill(0); weighIns(x, end).filter(p => p.d >= r.from).forEach(p => weigh[month(p.d)]++);
    const rows = [["Training", ok(n), i => ["n", n[i]]], ["Lifted", ok(vol), i => ["vol", vol[i]]], ["Time", ok(min), i => ["min", min[i]]], ["PBs", ok(pbs), i => ["pb", pbs[i]]], ["Weigh-ins", ok(weigh), null]].map(([name, v, say]) => ({ name, v, say, a: avg(v.filter(q => q != null)) })).filter(q => q.a > 0 && q.v.filter(z => z != null).length > 1).map(q => ({ ...q, r: q.v.map(z => z == null ? null : cmp(z, q.a)) }));
    if (rows.length > 1) {
      const good = i => rows.filter(q => q.say && q.r[i] === "up").length, bi = M12(i => i).filter(i => cover[i] >= 5).sort((a, b) => good(b) - good(a) || vol[b] - vol[a])[0];
      G.mo = { best: bi, rows: rows.map(q => [q.name, q.r]), why: rows.filter(q => q.say && q.r[bi] === "up").sort((a, b) => b.v[bi] / b.a - a.v[bi] / a.a).slice(0, 3).map(q => q.say(bi)) };
    }
    const up = G.str ? avg(G.str.list.map(q => q.p)) : 0, run = (G.sk.find(q => q.name === "Training") || { c: 0 }).c;
    G.who = mine.length >= 30 ? ["breaker", mine.length, Math.max(1, Math.round((gap(start, end) + 1) / mine.length))] : up >= 10 ? ["power", Math.round(up)] : run >= 20 ? ["unbreakable", run] : A.length >= 150 ? ["regular", A.length] : ["round", A.length];
    const low = G.mu.length > 3 ? G.mu[G.mu.length - 1][0] : null;
    G.focus = focus(G.phase, { split: low && `train ${low.toLowerCase()} every week`, lift: G.str && G.str.k !== "up" && HEAVIER, weight: G.wt && G.wt.k === "dn" && AIM[G.phase] });
    return G;
  }
  /* Strength by muscle. A lift is only ever compared with itself: the most regular one that ran through the year, or, when none did,
     each lift's change from one month to the next (up to 3 apart), joined up. */
  function strength(x, a, b) {
    const by = {};
    x.lifts.forEach(L => {
      const m = Object.entries(E.musclesOf(L.id, x.tpl)).find(q => q[1] === 1), pts = L.points.map(p => ({ ...p, v: E.power(L.title, p.v, x.bw), d: ymd(p.t) })).filter(p => p.d >= a && p.d <= b); if (!m || !pts.length) return;
      const o = { title: L.title, n: pts.length, M: {} };
      pts.forEach(p => { const q = o.M[month(p.d)] || (o.M[month(p.d)] = { best: 0, first: 0, n: 0 }); q.n++; q.best = Math.max(q.best, p.v); if (p.d <= add(pts[0].d, 20)) q.first = Math.max(q.first, p.v); });
      o.ms = Object.keys(o.M).map(Number); (by[m[0]] || (by[m[0]] = [])).push(o);
    });
    const list = [], none = [], val = (o, m) => m === o.ms[0] ? o.M[m].first : o.M[m].best;
    E.MUSCLES.filter(k => by[k]).forEach(k => {
      const l = by[k].sort((p, q) => q.ms.length - p.ms.length || q.n - p.n), all = [...new Set(l.flatMap(o => o.ms))].sort((p, q) => p - q), o = l[0], end = o.ms[o.ms.length - 1];
      if (o.ms.length < 2) return void none.push(k);
      if (o.ms.length / all.length >= 0.6 && all.indexOf(o.ms[0]) < 2 && all.indexOf(end) >= all.length - 2) return void list.push({ m: k, p: (val(o, end) / val(o, o.ms[0]) - 1) * 100, title: o.title, a: val(o, o.ms[0]), b: val(o, end) });
      let f = 1; const used = new Set();
      all.forEach(m => { let n = 0, s = 0; l.forEach(q => { const was = q.M[m] && q.ms.filter(z => z < m && m - z <= 3).pop(); if (was == null || !q.M[m]) return; n += q.M[m].n; s += q.M[m].n * (val(q, m) / val(q, was) - 1); used.add(q.title); }); if (n) f *= 1 + s / n; });
      if (used.size) list.push({ m: k, p: (f - 1) * 100, c: used.size }); else none.push(k);
    });
    if (!list.length) return null;
    const p = avg(list.map(q => q.p)); return { k: p >= 1 ? "up" : p < -3 ? "dn" : "ok", list: list.sort((q, z) => z.p - q.p), none };
  }
  function weightYear(G, x, r, end) {
    const mean = (l, k) => M12(m => avg(within(l, r.from, end).filter(p => month(p.d) === m).map(p => p[k]))), w = mean(weighIns(x, end), "v"), i = w.map((v, m) => v == null ? -1 : m).filter(m => m >= 0);
    if (i.length < 2) return void G.miss.push("weight");
    const a = w[i[0]], b = w[i[i.length - 1]], dx = b - a, pace = dx / ((i[i.length - 1] - i[0]) * 4.35), P = T.parts(x.body), fm = mean(P, "fat"), lm = mean(P, "lean"), by = v => { const u = v.filter(q => q != null); return u.length > 1 ? u[u.length - 1] - u[0] : null; }, f = by(fm), l = by(lm), t = f == null ? [null, null] : madeOf(G.phase, dx, f, l), bands = [], log = x.phases || [];
    days(r.from, end).forEach(d => { const p = (log.filter(q => q.d <= d).pop() || log[0] || { p: null }).p; if (!bands.length || bands[bands.length - 1].p !== p) bands.push({ p, from: d }); });
    G.wt = { w, a, b, dx, k: weightTone(G.phase, dx, pace), fm: f == null ? null : fm, lm: f == null ? null : lm, fat: f, lean: l, fk: t[0], lk: t[1], bands };
  }
  /* free: they don't have Hevy Pro, so a month or year ends with what it would have added. A week has nothing that needs it. */
  const gather = (r, x, now = Date.now()) => { const G = { week, month: monthly, year: yearly }[r.type](r, x, now); if (x.pro === false && r.type !== "week") G.free = true; return G; };
  return { gather, phaseOver, cmp };
})();
if (typeof module !== "undefined") module.exports = RecapData;
