/* The training maths. Pure functions, no page access, so it can be tested on its own.
   Everything takes data in the shape the Hevy API returns: workouts, routines and exercise templates. */
const Engine = (() => {
  const HOUR = 36e5;
  const MUSCLES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Core", "Quads", "Hamstrings", "Glutes", "Calves"];
  /* Hevy's muscle group names, folded into the ten shown on the body map */
  const GROUP = {
    chest: "Chest", lats: "Back", upper_back: "Back", lower_back: "Back", traps: "Back", shoulders: "Shoulders",
    biceps: "Biceps", triceps: "Triceps", abdominals: "Core", quadriceps: "Quads", adductors: "Quads",
    hamstrings: "Hamstrings", glutes: "Glutes", abductors: "Glutes", calves: "Calves"
  };
  const READY = 75;
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => { d = new Date(d); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const daysAgo = (t, now) => Math.round((new Date(ymd(now) + "T12:00") - new Date(ymd(t) + "T12:00")) / 864e5);
  const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const join = a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0] || "";
  const work = e => (e.sets || []).filter(s => s.type !== "warmup" && s.reps > 0);
  const newestFirst = ws => [...ws].sort((a, b) => new Date(b.start_time) - new Date(a.start_time));

  /* muscles an exercise trains: 1 for the main one, 0.5 for helpers */
  function musclesOf(id, tpl) {
    const t = tpl[id], out = {};
    if (!t) return out;
    (t.secondary_muscle_groups || []).forEach(g => { if (GROUP[g]) out[GROUP[g]] = 0.5; });
    if (GROUP[t.primary_muscle_group]) out[GROUP[t.primary_muscle_group]] = 1;
    return out;
  }
  /* sets per muscle across a list of exercises */
  function load(exercises, tpl) {
    const o = {};
    exercises.forEach(e => {
      const m = musclesOf(e.exercise_template_id, tpl), n = work(e).length || (e.sets || []).length;
      for (const k in m) o[k] = (o[k] || 0) + m[k] * n;
    });
    return o;
  }
  /* the muscles a session is really about: at least 40% of the sets of its busiest muscle */
  function mainMuscles(vec) {
    const top = Math.max(0, ...Object.values(vec));
    return Object.keys(vec).filter(k => vec[k] >= top * 0.4).sort((a, b) => vec[b] - vec[a]);
  }

  /* Recovery, 0 to 100. More sets need longer: about 34 hours for 2 sets, 74 for 10, capped at 96.
     The least recovered recent session decides, so a light day doesn't hide a heavy one.
     feel[muscle] = {f: learned multiplier, d: date of last answer, v: answer} */
  const needed = (sets, f = 1) => Math.min(96, 24 + sets * 5) * f;
  function recovery(workouts, tpl, feel = {}, now = Date.now()) {
    const out = {}, today = ymd(now);
    MUSCLES.forEach(m => out[m] = { pct: 100, last: null, sets7: 0, sets28: 0 });
    newestFirst(workouts).forEach(w => {
      const h = (now - new Date(w.end_time)) / HOUR;
      if (h < 0) return;
      const vec = load(w.exercises, tpl);
      for (const m in vec) {
        const o = out[m];
        if (!o.last) o.last = w.start_time;
        if (h < 168) o.sets7 += vec[m];
        if (h < 672) o.sets28 += vec[m];
        o.pct = Math.min(o.pct, Math.round(h / needed(vec[m], (feel[m] || {}).f) * 100));
      }
    });
    MUSCLES.forEach(m => {
      const a = feel[m];
      out[m].estimate = out[m].pct;
      if (!a || a.d !== today) return;
      out[m].said = a.v;
      if (a.v === "sore") out[m].pct = Math.min(out[m].pct, 40);
      if (a.v === "fresh") out[m].pct = Math.max(out[m].pct, 90);
      if (a.v === "okay") out[m].pct = Math.max(60, Math.min(out[m].pct, 80));
    });
    return out;
  }
  /* One answer a day per muscle nudges its recovery time by 15%, only when it disagrees with the estimate.
     Changing or clearing today's answer starts again from the value before it. */
  function answer(prev, vote, estimate, now = Date.now()) {
    const d = ymd(now), base = prev && prev.d === d ? prev.b : prev ? prev.f : 1;
    if (!vote) return { f: base, b: base, d: null, v: null };
    let f = base;
    if (vote === "sore" && estimate >= READY) f = base * 1.15;
    if (vote === "fresh" && estimate < READY) f = base / 1.15;
    return { f: Math.max(0.6, Math.min(1.7, Math.round(f * 1000) / 1000)), b: base, d, v: vote };
  }

  /* ---------- the split ---------- */
  /* log = [{d: "2026-01-05", days: [{id, name, routines: [routine ids]}]}], oldest first: each change is dated so past weeks keep the split they had */
  function splitAt(log, date) {
    let r = log[0] ? log[0].days : [];
    log.forEach(e => { if (e.d <= date) r = e.days; });
    return r;
  }
  function changeSplit(log, days, now = Date.now()) {
    const d = ymd(now);
    return [...log.filter(e => e.d < d), { d, days }];
  }
  const cosine = (a, b) => {
    let dot = 0, x = 0, y = 0;
    MUSCLES.forEach(m => { const p = a[m] || 0, q = b[m] || 0; dot += p * q; x += p * p; y += q * q; });
    return x && y ? dot / Math.sqrt(x * y) : 0;
  };
  /* the routines linked to a split day that still exist in Hevy */
  const linked = (d, routines) => d.routines.map(id => routines.find(r => r.id === id)).filter(Boolean);
  /* which split day a workout was: by routine, then by name, then by the muscles it trained */
  function dayOf(w, days, routines, tpl) {
    const t = String(w.title || "").trim().toLowerCase(), same = s => s.trim().toLowerCase() === t;
    const hit = days.find(d => w.routine_id && d.routines.includes(w.routine_id)) ||
      days.find(d => t && linked(d, routines).some(r => same(r.title))) || days.find(d => t && same(d.name));
    if (hit) return hit;
    const vec = load(w.exercises, tpl);
    const best = days.map(d => [d, Math.max(0, ...linked(d, routines).map(r => cosine(vec, load(r.exercises, tpl))))]).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 0.85 ? best[0] : null;
  }
  /* routines done in the last 60 days, or all of them if there are none */
  function inUse(workouts, routines, tpl, now = Date.now()) {
    const all = routines.map(r => ({ id: r.id, name: r.title, routines: [r.id] })), used = new Set();
    workouts.filter(w => now - new Date(w.start_time) < 60 * 864e5).forEach(w => { const d = dayOf(w, all, routines, tpl); if (d) used.add(d.id); });
    return used.size ? routines.filter(r => used.has(r.id)) : routines;
  }

  /* What to train: the day left longest whose main muscles are all ready. */
  function suggest({ workouts, routines, tpl, days, rec, pick, now = Date.now() }) {
    const ws = newestFirst(workouts), today = ymd(now);
    const list = days.filter(d => linked(d, routines).length).map(d => {
      /* with several routines linked, it's the turn of the one left longest */
      const turn = r => { const w = ws.find(w => w.routine_id === r.id || (!w.routine_id && String(w.title).trim().toLowerCase() === r.title.trim().toLowerCase())); return w ? +new Date(w.start_time) : 0; };
      const routine = linked(d, routines).map(r => [r, turn(r)]).sort((a, b) => a[1] - b[1])[0][0];
      const main = mainMuscles(load(routine.exercises, tpl));
      const last = ws.find(w => dayOf(w, days, routines, tpl) === d);
      return {
        day: d, routine, main, last: last ? last.start_time : null, ago: last ? daysAgo(last.start_time, now) : null,
        low: main.filter(m => rec[m].pct < READY).sort((a, b) => rec[a].pct - rec[b].pct),
        score: Math.min(100, ...main.map(m => rec[m].pct))
      };
    }).sort((a, b) => (b.ago == null ? 1e6 : b.ago) - (a.ago == null ? 1e6 : a.ago));
    if (!list.length) return { kind: "none", list };
    const done = ws[0] && ymd(ws[0].start_time) === today ? ws[0] : null;
    const auto = list.find(x => !x.low.length && x.ago !== 0) || null;
    const chosen = pick && list.find(x => x.day.id === pick);
    const low = a => join(a.map(m => m.toLowerCase()));
    const since = x => x.ago == null ? "You haven't logged this one yet" : x.ago === 0 ? "You did this today" : "Last done " + (x.ago === 1 ? "yesterday" : x.ago + " days ago");
    if (chosen && (!auto || chosen !== auto)) return { kind: "pick", at: chosen, auto, list, done, why: "Your pick. " + (chosen.low.length ? "Still recovering: " + low(chosen.low) + "." : since(chosen) + ", and everything it needs is ready.") };
    if (!auto) {
      const next = [...list].sort((a, b) => b.score - a.score)[0];
      return { kind: "rest", at: next, auto: null, list, done, why: "Nothing in your split is fully ready. " + next.day.name + " is closest, held back by your " + low(next.low) + "." };
    }
    const skipped = list.slice(0, list.indexOf(auto)).find(x => x.low.length);
    return { kind: done ? "done" : "go", at: auto, auto, list, done,
      why: since(auto) + (auto.main.length ? ", and your " + low(auto.main.slice(0, 3)) + (auto.main.length > 1 || /s$/.test(auto.main[0]) ? " are" : " is") + " ready." : ".") + (skipped ? " " + skipped.day.name + " is due first, but your " + low(skipped.low) + (skipped.low.length > 1 || /s$/.test(skipped.low[0]) ? " need" : " needs") + " longer." : "") };
  }

  /* ---------- time ---------- */
  /* minutes per set, from how long past sessions really took (rest included) */
  function pace(workouts) {
    const v = newestFirst(workouts).slice(0, 20).map(w => {
      const n = w.exercises.reduce((a, e) => a + work(e).length, 0), min = (new Date(w.end_time) - new Date(w.start_time)) / 6e4;
      return n >= 4 && min >= 10 && min <= 240 ? min / n : 0;
    }).filter(Boolean);
    return v.length ? median(v) : 3;
  }
  /* Trim a routine to fit. The first two exercises are the main lifts. Order of cuts:
     extra sets on the others (down to 2), main lifts down to 3 sets, the others from the end, then main lifts down to 2. */
  function fit(routine, minutes, perSet) {
    const x = routine.exercises.map((e, i) => { const n = Math.max(1, e.sets.filter(s => s.type !== "warmup").length); return { e, sets: n, was: n, main: i < 2 }; });
    const total = () => Math.round(x.reduce((a, q) => a + q.sets, 0) * perSet);
    const full = total();
    if (minutes) {
      const cut = f => { while (total() > minutes) { const c = f(); if (!c) return; c.sets = c.main || c.sets > 2 ? c.sets - 1 : 0; } };
      const others = min => x.filter(q => !q.main && q.sets > min).sort((a, b) => b.sets - a.sets || x.indexOf(b) - x.indexOf(a))[0];
      const mains = min => x.filter(q => q.main && q.sets > min).sort((a, b) => b.sets - a.sets || x.indexOf(b) - x.indexOf(a))[0];
      cut(() => others(2));
      cut(() => mains(3));
      cut(() => x.filter(q => !q.main && q.sets > 0).pop());
      cut(() => mains(2));
    }
    return { keep: x.filter(q => q.sets), dropped: x.filter(q => !q.sets), minutes: total(), full, over: !!minutes && total() > minutes };
  }

  /* ---------- weights ---------- */
  /* the smallest believable jump this person has used on the exercise */
  function step(id, title, workouts, lb) {
    const def = lb ? 2.268 : /dumbbell/i.test(title) ? 2 : 2.5;
    const u = [...new Set(workouts.flatMap(w => w.exercises.filter(e => e.exercise_template_id === id).flatMap(e => work(e).map(s => s.weight_kg || 0))))].filter(x => x > 0).sort((a, b) => a - b);
    let d = Infinity;
    for (let i = 1; i < u.length; i++) { const g = u[i] - u[i - 1]; if (g >= 0.9 && g < d) d = g; }
    return d <= def * 2 ? Math.round(d * 100) / 100 : def;
  }
  const TIMED = ["duration", "weight_duration", "distance_duration", "short_distance_weight"];
  function target(ex, workouts, tpl, rec, lb) {
    const id = ex.exercise_template_id, type = (tpl[id] || {}).type;
    if (TIMED.includes(type)) return { go: 0, timed: true, why: "Match last time, then add a little" };
    const ws = newestFirst(workouts).filter(w => w.exercises.some(e => e.exercise_template_id === id && work(e).length));
    const setsOf = w => w.exercises.filter(e => e.exercise_template_id === id).flatMap(work);
    if (!ws.length) return { go: 0, first: true, weight: null, reps: null, why: "New to you. Start light and note how hard it felt." };
    const s = setsOf(ws[0]), help = type === "bodyweight_assisted_reps" || /assist/i.test(ex.title), kg = s.map(q => q.weight_kg || 0), top = help ? Math.min(...kg) : Math.max(...kg);
    const at = s.filter(q => (q.weight_kg || 0) === top), reps = at.map(q => q.reps), min = Math.min(...reps), avg = reps.reduce((a, b) => a + b, 0) / reps.length;
    const rp = at.map(q => q.rpe).filter(v => v != null), rpe = rp.length ? Math.max(...rp) : null;
    const pr = ws[1] ? setsOf(ws[1]).filter(q => (q.weight_kg || 0) === top).map(q => q.reps) : [], pa = pr.length ? pr.reduce((a, b) => a + b, 0) / pr.length : null;
    let go = 0, why;
    if (rpe != null && rpe >= 9.5 && min < 6) { go = -1; why = "Last time was close to your limit"; }
    else if (rpe != null && rpe <= 8 && min >= 6) { go = 1; why = "RPE " + rpe + " last time, so there's more in you"; }
    else if (rpe != null) why = rpe >= 9 ? "RPE " + rpe + " was hard, so match it first" : "RPE " + rpe + " was about right, so add a rep";
    else if (min >= 12) { go = 1; why = "Every set reached 12 reps"; }
    else if (pa != null && min >= 8 && avg >= pa) { go = 1; why = "8 or more reps on every set, two sessions running"; }
    else if (pa != null && min < 5 && avg < pa) { go = -1; why = "Reps dropped to " + min; }
    else why = "Build your reps before adding weight";
    const m = Object.entries(musclesOf(id, tpl)).find(q => q[1] === 1), p = m && rec ? rec[m[0]].pct : 100;
    if (p < 60) { go = Math.max(-1, go - 1); why = m[0] + " only " + p + "% recovered, so " + (go < 0 ? "go easier" : "hold for now"); }
    else if (p < READY && go > 0) { go = 0; why = m[0] + " " + p + "% recovered, so hold for now"; }
    const st = step(id, ex.title, workouts, lb), weight = top ? Math.max(0, Math.round((top + (help ? -go : go) * st) * 100) / 100) : 0;
    const aim = top ? (go > 0 ? Math.max(5, min - 1) : go < 0 ? min : min + 1) : Math.max(1, min + (go < 0 ? -1 : 1));
    return { go, weight, reps: aim, help, why, last: { weight: top, reps, date: ws[0].start_time } };
  }

  /* true when most logged weights are whole pounds and not whole or half kilos */
  function looksLikePounds(workouts) {
    let lb = 0, kg = 0;
    newestFirst(workouts).slice(0, 30).forEach(w => w.exercises.forEach(e => work(e).forEach(s => {
      if (!(s.weight_kg > 0)) return;
      const p = s.weight_kg * 2.20462;
      if (Math.abs(s.weight_kg * 4 - Math.round(s.weight_kg * 4)) < 0.02) kg++; else if (Math.abs(p * 2 - Math.round(p * 2)) < 0.06) lb++;
    })));
    return lb > kg;
  }

  /* ---------- progress ---------- */
  const e1rm = s => s.weight_kg * (1 + s.reps / 30);
  /* best estimated one-rep max per session for every weighted exercise */
  function lifts(workouts) {
    const o = {};
    newestFirst(workouts).reverse().forEach(w => w.exercises.forEach(e => {
      const s = work(e).filter(q => q.weight_kg > 0);
      if (!s.length || /assist/i.test(e.title)) return;
      const L = o[e.exercise_template_id] || (o[e.exercise_template_id] = { id: e.exercise_template_id, title: e.title, points: [] });
      const best = s.reduce((a, b) => e1rm(b) > e1rm(a) ? b : a);
      L.points.push({ t: w.start_time, v: Math.round(e1rm(best) * 10) / 10, weight: best.weight_kg, reps: best.reps });
    }));
    return Object.values(o).sort((a, b) => b.points.length - a.points.length);
  }
  /* sessions that beat every earlier one; a first go or a tie doesn't count */
  function bests(all) {
    const out = [];
    all.forEach(L => { let top = L.points[0].v; L.points.slice(1).forEach(p => { if (p.v > top) { out.push({ id: L.id, title: L.title, t: p.t, was: top, v: p.v, weight: p.weight, reps: p.reps }); top = p.v; } }); });
    return out.sort((a, b) => new Date(b.t) - new Date(a.t));
  }
  const monday = t => { const d = new Date(ymd(t) + "T12:00"); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  /* weeks in a row with a workout; this week only counts once it has one */
  function streak(workouts, now = Date.now()) {
    const wk = new Set(workouts.map(w => ymd(monday(w.start_time)))), c = monday(now);
    let n = 0;
    if (!wk.has(ymd(c))) c.setDate(c.getDate() - 7);
    while (wk.has(ymd(c))) { n++; c.setDate(c.getDate() - 7); }
    return n;
  }
  /* rough strength standards as multiples of bodyweight, for the start of Novice, Intermediate, Advanced and Elite */
  const LEVELS = ["Beginner", "Novice", "Intermediate", "Advanced", "Elite"];
  function level(title, v, bw) {
    if (!(bw > 0)) return null;
    const d = /dumbbell/i.test(title), R = [
      [/leg extension|leg curl/i, [.4, .7, 1, 1.4]], [/deadlift/i, [1, 1.5, 2, 2.5]], [/leg press|hack/i, [1.5, 2.5, 3.5, 4.5]],
      [/squat|lunge/i, d ? [.4, .65, .9, 1.2] : [.9, 1.4, 2, 2.5]], [/bench|chest press/i, d ? [.2, .35, .5, .7] : [.75, 1.25, 1.75, 2.25]],
      [/pulldown|pull up|chin/i, [.75, 1.1, 1.5, 2]], [/row/i, d ? [.2, .35, .5, .7] : [.6, 1, 1.4, 1.9]], [/shoulder press|overhead press/i, d ? [.2, .3, .45, .6] : [.5, .8, 1.1, 1.5]]];
    const t = (R.find(q => q[0].test(title)) || [])[1];
    if (!t) return null;
    const r = v / bw, i = t.filter(x => r >= x).length, lo = i ? t[i - 1] : 0;
    return { name: LEVELS[i], i, next: i < 4 ? Math.ceil(t[i] * bw) : null, pct: i > 3 ? 100 : Math.round((i + (r - lo) / (t[i] - lo)) * 25) };
  }
  return { MUSCLES, READY, ymd, daysAgo, join, work, newestFirst, musclesOf, load, mainMuscles, needed, recovery, answer, splitAt, changeSplit, cosine, linked, dayOf, inUse, suggest, pace, fit, step, target, looksLikePounds, lifts, bests, monday, streak, level };
})();
if (typeof module !== "undefined") module.exports = Engine;
