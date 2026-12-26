/* The training maths. Pure functions, no page access, so it can be tested on its own.
   Everything takes data in the shape the Hevy API returns: workouts, routines and exercise templates. */
const Engine = (() => {
  const Std = typeof module !== "undefined" ? require("./standards.js") : Standards;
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
  /* Sorting years of workouts and adding up their sets is most of the work here, and every screen asks for the same few answers. So each is worked out once per
     list and kept for as long as that list is. A new read from Hevy makes new lists, so nothing goes stale; a list that grew is done again. */
  const sorted = new WeakMap(), loads = new WeakMap(), logs = new WeakMap();
  function newestFirst(ws) {
    let l = sorted.get(ws);
    if (!l || l.length !== ws.length) sorted.set(ws, l = ws.map(w => [+new Date(w.start_time), w]).sort((a, b) => b[0] - a[0]).map(x => x[1]));
    return [...l];
  }
  /* every time an exercise was done, newest first: [{w: workout, sets: working sets}] */
  function logOf(ws, id) {
    let o = logs.get(ws);
    if (!o || o.n !== ws.length) {
      logs.set(ws, o = { n: ws.length, by: new Map() });
      newestFirst(ws).forEach(w => w.exercises.forEach(e => {
        const s = work(e), k = e.exercise_template_id; if (!s.length) return;
        if (!o.by.has(k)) o.by.set(k, []);
        const l = o.by.get(k), last = l[l.length - 1];
        if (last && last.w === w) last.sets.push(...s); else l.push({ w, sets: [...s] });
      }));
    }
    return o.by.get(id) || [];
  }
  const lastDone = (ws, id) => { const l = logOf(ws, id)[0]; return l ? l.w.start_time : null; };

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
    const had = loads.get(exercises); if (had && had.tpl === tpl) return had.o;
    const o = {};
    exercises.forEach(e => {
      const m = musclesOf(e.exercise_template_id, tpl), n = work(e).length || (e.sets || []).length;
      for (const k in m) o[k] = (o[k] || 0) + m[k] * n;
    });
    loads.set(exercises, { tpl, o });
    return o;
  }
  /* the muscles a session is really about: at least 40% of the sets of its busiest muscle */
  function mainMuscles(vec) {
    const top = Math.max(0, ...Object.values(vec));
    return Object.keys(vec).filter(k => vec[k] >= top * 0.4).sort((a, b) => vec[b] - vec[a]);
  }

  /* Recovery, 0 to 100. More sets need longer: about 34 hours for 2 sets, 74 for 10, capped at 96.
     The least recovered recent session decides, so a light day doesn't hide a heavy one.
     feel[muscle] = [{d: date, v: 1 to 5, t: time}], the soreness check-ins, oldest first, one a day.
     hours = {all, by: {muscle: hours}}: the person's own default, as hours until a muscle counts as ready after about 10 sets.
     It scales the estimate, so bigger and smaller sessions still differ. Check-ins then move the time from there.
     hours.learn = true lets past check-ins adjust that default for later sessions: see learnAt(). */
  const HOURS = { usual: 56, min: 24, max: 120, step: 4 };
  const hoursFor = (m, hours) => ((hours || {}).by || {})[m] || (hours || {}).all || HOURS.usual;
  /* saved hours, with anything unusable dropped */
  function cleanHours(o) {
    const ok = v => Number.isFinite(v) && v >= HOURS.min && v <= HOURS.max, by = {};
    MUSCLES.forEach(m => { const v = ((o || {}).by || {})[m]; if (ok(v)) by[m] = v; });
    return { all: ok((o || {}).all) ? o.all : HOURS.usual, by, learn: (o || {}).learn !== false };
  }
  const needed = (sets, f = 1) => Math.min(96, 24 + sets * 5) * f;
  /* What a check-in does to the time left: 1 halves it, 2 leaves it, 3 to 5 add hours. A push never leaves more than PUSH_MAX hours. */
  const PUSH = { 3: 12, 4: 24, 5: 48 }, PUSH_MAX = 120, ASK_DAYS = 10;
  function moved(ready, v, t) {
    const left = Math.max(0, ready - t) / HOUR;
    if (v === 1) return left ? t + left / 2 * HOUR : ready;
    return PUSH[v] ? t + Math.max(left, Math.min(left + PUSH[v], PUSH_MAX)) * HOUR : ready;
  }
  /* saved check-ins, with anything unusable or too old to learn from dropped */
  function cleanFeel(o, now = Date.now()) {
    const out = {};
    MUSCLES.forEach(m => {
      const a = (Array.isArray((o || {})[m]) ? o[m] : []).filter(x => x && [1, 2, 3, 4, 5].includes(x.v) && Number.isFinite(x.t) && /^\d{4}-\d\d-\d\d$/.test(x.d) && now - x.t < KEEP_DAYS * 864e5).map(({ d, v, t }) => ({ d, v, t })).sort((x, y) => x.t - y.t);
      if (a.length) out[m] = a;
    });
    return out;
  }
  /* today's answer replaces an earlier one from today; no answer takes it away */
  function answer(feel, m, v, now = Date.now()) {
    const d = ymd(now), rest = (feel[m] || []).filter(a => a.d !== d), out = { ...feel, [m]: v ? [...rest, { d, v, t: now }] : rest };
    if (!out[m].length) delete out[m];
    return out;
  }
  /* ---------- learning from check-ins ---------- */
  /* A muscle needs LEARN.need answers in LEARN.days days. After LEARN.idle days without training, a shorter time fades back up to the default, by LEARN.gone.
     A longer one stays, since a break doesn't make a muscle recover faster.
     lo and hi limit how far it can move from the default. KEEP_DAYS covers the oldest answer a session still on the recovery scale can use. */
  const LEARN = { need: 4, days: 30, idle: 14, gone: 28, lo: 0.6, hi: 1.6 }, KEEP_DAYS = 75, DAY = 864e5;
  const fade = gap => Math.max(0, Math.min(1, (LEARN.gone - gap / DAY) / (LEARN.gone - LEARN.idle)));
  /* each muscle's sessions, oldest first. main: one the check-in would ask about */
  function sessionsOf(workouts, tpl) {
    const out = {};
    MUSCLES.forEach(m => out[m] = []);
    workouts.forEach(w => { const vec = load(w.exercises, tpl), main = mainMuscles(vec); for (const m in vec) out[m].push({ t: +new Date(w.end_time), sets: vec[m], main: main.includes(m), w }); });
    MUSCLES.forEach(m => out[m].sort((a, b) => a.t - b.t));
    return out;
  }
  /* What one muscle's time is for a session at time t, going only by what came before it. A session's own answers move that session, then teach the next.
     Each answered session is replayed from the default: how much longer or shorter its check-ins made it is what it teaches, and the average is used.
     Measuring from the default, not from the learned time, stops the learning feeding on itself. */
  function learnAt(list, feel, base, t) {
    const past = list.filter(s => s.t < t), last = past[past.length - 1], none = { base, hours: base, n: 0, idle: null, rows: [] };
    if (!last) return none;
    const at = Math.min(t, last.t + LEARN.idle * DAY), said = feel.filter(a => a.t <= t), n = said.filter(a => a.t <= at && a.t > at - LEARN.days * DAY).length, idle = Math.floor((t - last.t) / DAY);
    if (n < LEARN.need) return { ...none, n, idle };
    const moves = [], rows = [];
    let keep = 1, next = t, until = t;
    for (let i = past.length - 1; i >= 0 && past[i].t > at - (LEARN.days + ASK_DAYS) * DAY; i--) {
      const s = past[i];
      keep = Math.min(keep, fade(next - s.t)); next = s.t;
      if (!s.main) continue;
      const own = said.filter(a => a.t > s.t && a.t <= until); until = s.t;
      if (!own.some(a => a.t > at - LEARN.days * DAY)) continue;
      const plan = needed(s.sets, base / HOURS.usual) * READY / 100 * HOUR, to = own.reduce((r, a) => moved(r, a.v, a.t), s.t + plan);
      const move = Math.max(LEARN.lo, Math.min(LEARN.hi, (to - s.t) / plan)) - 1;
      moves.push(move < 0 ? move * keep : move);
      if (to <= t) rows.unshift({ w: s.w, sets: s.sets, hours: Math.round((to - s.t) / HOUR), from: (to - s.t - plan) / HOUR });
    }
    const by = moves.length ? moves.reduce((a, b) => a + b, 0) / moves.length : 0;
    return { base, hours: Math.max(HOURS.min, Math.min(HOURS.max, Math.round(base * (1 + by)))), n, idle, rows };
  }
  /* One muscle from learned(), as a trend for Progress: the hours its answered sessions really took, the later half against the earlier half.
     way: null until there's enough to go on, else -1 quicker, 0 the same, 1 slower. A muscle left for LEARN.idle days always counts as slower.
     off: hours from the default for that many sets, over the later half; after a break, what the next session gets instead. lateSets: the sets it's for. */
  function recoveryTrend(x) {
    const r = x.rows, mean = (a, k) => a.reduce((s, q) => s + q[k], 0) / a.length, rest = x.idle != null && x.idle >= LEARN.idle;
    if (x.n < LEARN.need || r.length < 2) return { way: null, rest };
    const cut = Math.ceil(r.length / 2), was = r.slice(0, cut), late = r.slice(cut), before = mean(was, "hours"), by = mean(late, "hours") - before, sets = mean(late, "sets") / mean(was, "sets");
    return { way: rest ? 1 : Math.abs(by) < 4 ? 0 : Math.sign(by), rest, avg: Math.round(mean(r, "hours")), before: Math.round(before), sets: sets > 1.25 ? 1 : sets < 0.8 ? -1 : 0, late: late.slice(-2),
      off: Math.round(rest ? x.hours - x.base : mean(late, "from")), lateSets: Math.round(mean(late, "sets")) };
  }
  /* for the Recovery time page: {muscle: {base, hours, n, idle}}, where hours is what the next session gets, n the answers counted and idle the days since training */
  function learned(workouts, tpl, feel = {}, now = Date.now(), hours = null) {
    const list = sessionsOf(workouts, tpl);
    return Object.fromEntries(MUSCLES.map(m => [m, learnAt(list[m], feel[m] || [], hoursFor(m, hours), now)]));
  }
  function recovery(workouts, tpl, feel = {}, now = Date.now(), hours = null) {
    const out = {}, steps = {}, list = hours && hours.learn ? sessionsOf(workouts, tpl) : null;
    const time = (m, t) => list && (feel[m] || []).length >= LEARN.need ? learnAt(list[m], feel[m], hoursFor(m, hours), t).hours : hoursFor(m, hours);
    MUSCLES.forEach(m => { out[m] = { pct: 100, last: null, sets7: 0, sets28: 0, ready: null }; steps[m] = []; });
    let unseen = MUSCLES.length;
    for (const w of newestFirst(workouts)) {
      const end = +new Date(w.end_time), h = (now - end) / HOUR;
      if (h < 0) continue;
      /* anything older than four weeks only says when a muscle was last trained */
      if (!unseen && h >= 672) break;
      const vec = load(w.exercises, tpl);
      for (const m in vec) {
        const o = out[m], need = needed(vec[m], (h < 672 ? time(m, end) : hoursFor(m, hours)) / HOURS.usual);
        if (!o.last) { o.last = w.start_time; unseen--; }
        if (h < 168) o.sets7 += vec[m];
        if (h < 672) o.sets28 += vec[m];
        o.pct = Math.min(o.pct, Math.round(h / need * 100));
        if (h < 672) steps[m].push({ t: end, ready: end + need * READY / 100 * HOUR });
      }
    }
    MUSCLES.forEach(m => {
      const o = out[m], said = (feel[m] || []).filter(a => a.t <= now);
      let ready = null, end = null, changed = false;
      [...steps[m], ...said].sort((a, b) => a.t - b.t).forEach(x => {
        if (x.ready) { if (ready == null || x.ready > ready) { ready = x.ready; end = x.t; } }
        else if (ready != null) { const to = moved(ready, x.v, x.t); changed = changed || to !== ready; ready = to; }
      });
      o.ready = ready;
      /* ready is where the scale reads READY, so a moved time gives a moved percentage */
      if (changed) o.pct = ready <= now ? Math.max(READY, Math.min(100, Math.round(READY * (now - end) / (ready - end)))) : Math.min(READY - 1, Math.round(READY * (now - end) / (ready - end)));
    });
    return out;
  }
  /* The muscles to ask about today: the main ones from each one's latest session, from the day after. Asking goes on daily while the muscle is
     still recovering, or was sore at the last check-in, and stops at a 1. Skipped ones are left to the clock. */
  function checks(workouts, tpl, feel = {}, now = Date.now(), hours = null) {
    const today = ymd(now), seen = new Set(), out = [], before = {};
    MUSCLES.forEach(m => before[m] = (feel[m] || []).filter(a => a.d !== today));
    const rec = recovery(workouts, tpl, before, now, hours);
    newestFirst(workouts).forEach(w => {
      const end = +new Date(w.end_time);
      if (end > now || now - end > ASK_DAYS * 864e5) return;
      const vec = load(w.exercises, tpl);
      mainMuscles(vec).forEach(m => {
        if (seen.has(m)) return;
        seen.add(m);
        const ago = daysAgo(w.start_time, now), prev = before[m].filter(a => a.t > end).pop(), said = (feel[m] || []).find(a => a.d === today && a.t > end);
        if (ago < 1 || (prev ? prev.v === 1 : rec[m].pct >= 100)) return;
        const by = w.exercises.map(e => [e, (musclesOf(e.exercise_template_id, tpl)[m] || 0) * (work(e).length || 1)]).sort((a, b) => b[1] - a[1])[0][0];
        out.push({ m, exercise: by.title, ago, prev: prev ? prev.v : null, prevAgo: prev ? daysAgo(prev.t, now) : null, said: said ? said.v : null });
      });
    });
    return out.sort((a, b) => MUSCLES.indexOf(a.m) - MUSCLES.indexOf(b.m));
  }

  /* The strength test's routine in Hevy, and whether a routine or workout is one. It's never part of a split, and doesn't say what to lift on a normal day. */
  const TEST = "Gradatim Strength Test", isTest = x => /^gradatim\+? strength test$/i.test(String(x.title || "").trim());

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
    if (isTest(w)) return null;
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
      /* today's workout can't be what's next, unless it's the whole split */
      const next = list.filter(x => x.low.length && x.ago !== 0).sort((a, b) => b.score - a.score)[0];
      if (!next) return { kind: done ? "done" : "go", at: list[0], auto: null, list, done, why: "That's everything in your split for today." };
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
    const u = [...new Set(logOf(workouts, id).flatMap(x => x.sets.map(s => s.weight_kg || 0)))].filter(x => x > 0).sort((a, b) => a - b);
    let d = Infinity;
    for (let i = 1; i < u.length; i++) { const g = u[i] - u[i - 1]; if (g >= 0.9 && g < d) d = g; }
    return d <= def * 2 ? Math.round(d * 100) / 100 : def;
  }
  const TIMED = ["duration", "weight_duration", "distance_duration", "short_distance_weight"];
  const assisted = (ex, tpl) => (tpl[ex.exercise_template_id] || {}).type === "bodyweight_assisted_reps" || /assist/i.test(ex.title);

  /* ---------- top and back-off sets ---------- */
  /* tops = {routine id: {exercise: which working set is the top one, from 0}}. A routine that's in there has been gone through, even with none picked.
     The sets after the top one are its back-off sets. An exercise that's in a routine twice gets "~1" on its second key. */
  const topKey = (list, i) => { const id = list[i].exercise_template_id, n = list.slice(0, i).filter(e => e.exercise_template_id === id).length; return n ? id + "~" + n : id; };
  const lifting = ex => (ex.sets || []).map((s, i) => [s, i]).filter(q => q[0].type !== "warmup");
  /* the first of the heaviest sets, or of the lightest when the weight is help */
  const heaviest = (sets, help) => { const kg = sets.map(s => s.weight_kg || 0); return kg.indexOf(Math[help ? "min" : "max"](...kg)); };
  /* where to start: the first set, if it's heavier than the second */
  function guessTops(r, tpl) {
    const out = {};
    r.exercises.forEach((e, i) => { const [a, b] = lifting(e).map(q => q[0].weight_kg || 0); if (a > 0 && b > 0 && (assisted(e, tpl) ? a < b : a > b)) out[topKey(r.exercises, i)] = 0; });
    return out;
  }
  /* The exercise split in two: [{part, ex: with only those sets, at: their positions in the routine, role: for target()}]. Null if no set is picked, or it's gone. */
  function parts(r, i, picked, tpl) {
    const ex = r.exercises[i], n = (picked || {})[topKey(r.exercises, i)], w = lifting(ex);
    if (n == null || !w[n]) return null;
    const heavy = heaviest(w.map(q => q[0]), assisted(ex, tpl)) === n;
    return [["top", [w[n]]], ["back", w.slice(n + 1)]].filter(q => q[1].length).map(([part, l]) => ({ part, ex: { ...ex, sets: l.map(q => q[0]) }, at: l.map(q => q[1]), role: { part, n, heavy, routine: r.id } }));
  }
  /* The same split for logged sets. If the routine's top set is its heaviest, so is the logged one, which allows for extra warm-up sets. */
  function partOf(sets, role, help) {
    const n = role.heavy ? heaviest(sets, help) : role.n;
    return role.part === "top" ? sets.slice(n, n + 1) : sets.slice(n + 1);
  }
  function cleanTops(o) {
    const text = k => k.length > 0 && k.length <= 160, obj = v => v && typeof v === "object" && !Array.isArray(v);
    return Object.fromEntries(Object.entries(obj(o) ? o : {}).filter(([k, v]) => text(k) && obj(v)).slice(0, 200).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([q, n]) => text(q) && Number.isInteger(n) && n >= 0 && n < 60).slice(0, 100))]));
  }
  /* ---------- the routine's own reps ---------- */
  /* Hevy can overwrite a routine's reps with what was just lifted, so the reps to aim for are remembered: {routine id: {topKey: [reps for each working set]}}.
     remember() gives one routine's, from had, its last ones. The routine's reps now win, unless they're only what was lifted in its last session. null: no reps, or a rep range. */
  const goalsIn = e => lifting(e).map(([s]) => s.range || !(s.reps > 0) ? null : s.reps);
  function remember(r, workouts, had) {
    const w = newestFirst(workouts).find(x => x.routine_id === r.id), done = {};
    if (w) w.exercises.forEach((e, i) => done[topKey(w.exercises, i)] = lifting(e).map(q => q[0].reps || null));
    return Object.fromEntries(r.exercises.map((e, i) => {
      const k = topKey(r.exercises, i), now = goalsIn(e), old = (had || {})[k], l = done[k];
      const lifted = old && old.length && l && l.length === now.length && now.every((v, j) => v === l[j]);
      return [k, lifted ? now.map((v, j) => old[Math.min(j, old.length - 1)] || v) : now];
    }));
  }
  /* the routine with those reps in place of the ones it has now */
  const withAims = (r, aims) => ({ ...r, exercises: r.exercises.map((e, i) => { const a = aims[topKey(r.exercises, i)] || []; let n = 0; return { ...e, sets: (e.sets || []).map(s => { if (s.type === "warmup") return s; const v = a[n++]; return v && !s.range ? { ...s, reps: v } : s; }) }; }) });
  const cleanAims = o => {
    const obj = v => v && typeof v === "object" && !Array.isArray(v), text = k => k.length > 0 && k.length <= 160;
    return Object.fromEntries(Object.entries(obj(o) ? o : {}).filter(([k, v]) => text(k) && obj(v)).slice(0, 200).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([q, l]) => text(q) && Array.isArray(l) && l.length <= 60 && l.every(n => n === null || Number.isInteger(n) && n > 0 && n <= 1000)).slice(0, 100))]));
  };
  /* Fewer reps than this on a top set means it's too heavy. */
  const TOP_MIN = 4;
  /* ---------- progression style ---------- */
  /* How soon the weight changes. up: the hardest RPE that still adds weight. down: the RPE where too few reps means drop it.
     upTwice, downTwice: it has to happen two sessions running. Balanced is the default. */
  const STYLES = { steady: { up: 8, upTwice: true, down: 9 }, balanced: { up: 8, down: 9.5 }, bold: { up: 8.5, down: 9.5, downTwice: true } };
  const cleanStyle = v => typeof v === "string" && Object.hasOwn(STYLES, v) ? v : "balanced";
  /* role, from parts(), looks at only the top set or only the back-off sets. style is a key of STYLES */
  function target(ex, workouts, tpl, rec, lb, role, style) {
    const Q = STYLES[cleanStyle(style)];
    const id = ex.exercise_template_id, type = (tpl[id] || {}).type;
    if (TIMED.includes(type)) return { go: 0, timed: true, why: "Match last time, then add a little" };
    const help = assisted(ex, tpl);
    let ws = logOf(workouts, id); { const l = ws.filter(x => !isTest(x.w)); if (l.length) ws = l; }
    if (role) {
      /* another routine may do the same lift differently, so this one's own sessions come first */
      const own = ws.filter(x => x.w.routine_id === role.routine), l = (own.length ? own : ws).map(x => ({ w: x.w, sets: partOf(x.sets, role, help) })).filter(x => x.sets.length);
      if (ws.length && !l.length) return { go: 0, first: true, help, weight: null, reps: null, why: "None logged yet, so start with what's in your routine" };
      ws = l;
    }
    if (!ws.length) return { go: 0, first: true, weight: null, reps: null, why: "New to you. Start light and note how hard it felt." };
    const s = ws[0].sets, kg = s.map(q => q.weight_kg || 0), top = help ? Math.min(...kg) : Math.max(...kg);
    const at = s.filter(q => (q.weight_kg || 0) === top), reps = at.map(q => q.reps), min = Math.min(...reps), avg = reps.reduce((a, b) => a + b, 0) / reps.length;
    const rp = at.map(q => q.rpe).filter(v => v != null), rpe = rp.length ? Math.max(...rp) : null;
    const before = ws[1] ? ws[1].sets.filter(q => (q.weight_kg || 0) === top) : [], pr = before.map(q => q.reps), pa = pr.length ? pr.reduce((a, b) => a + b, 0) / pr.length : null;
    /* a rep range set on the routine in Hevy decides when the weight goes up; without one, the routine's own reps (G, one for each set) do, or 6 if it has none */
    const R = (ex.sets || []).map(q => q.range).find(Boolean), own = R || !top ? [] : planned(ex, help).list, G = own.length && own.every(v => v > 0) ? own : null;
    const lo = R ? R[0] : G ? Math.min(6, ...G) : 6, hi = R ? R[1] : null, want = G && (Math.min(...G) === Math.max(...G) ? G[0] : "your routine's reps");
    const hit = (l, over = 0) => l.length > 0 && l.every((v, i) => v >= (G ? G[Math.min(i, G.length - 1)] : hi || 6) + over);
    let go = 0, why, match = false;
    /* the time before, at the same weight */
    const prpe = before.reduce((a, q) => q.rpe == null ? a : Math.max(a ?? 0, q.rpe), null), pmin = pr.length ? Math.min(...pr) : null;
    const isTop = !!role && role.part === "top", floor = Math.min(TOP_MIN, lo), goal = hi || want || 6, met = hit(reps), wasMet = hit(pr), wasGood = wasMet && (prpe == null || prpe <= Q.up);
    const again = "do that once more before adding weight", retry = "give it one more try", n = min + (min === 1 ? " rep" : " reps");
    if (isTop) {
      if (min < floor && !(rpe <= 8 && rpe != null)) {
        if (Q.downTwice && !(pmin != null && pmin < floor && !(prpe <= 8 && prpe != null))) { match = true; why = n + " is under " + floor + ", but " + retry; }
        else { go = -1; why = n + " is under " + floor + ", so drop a little"; }
      }
      else if (met && (rpe != null ? rpe <= Q.up && (!Q.upTwice || wasGood) : Q === STYLES.bold || wasMet)) { go = 1; why = n + (rpe != null ? " at RPE " + rpe + (rpe > 8 ? ", so try a little more" : ", so you had more in the tank") : wasMet ? ", two sessions running" : ", so try a little more"); }
      else if (rpe >= 9 && min >= floor) { match = true; why = met ? "RPE " + rpe + " was hard, so match it first" : n + " is enough to keep this weight"; }
      else why = met ? n + ", so " + again : n + (min < floor ? " with some left" : " is enough to keep this weight") + ", so build towards " + goal;
    }
    else if (rpe != null) {
      if (rpe >= Q.down && min < lo) {
        why = "RPE " + rpe + " and down to " + n;
        if (Q.downTwice && !(pmin != null && pmin < lo && (prpe == null || prpe >= Q.down))) { match = true; why += ", but " + retry; }
        else go = -1;
      }
      else if (rpe >= 9) { match = true; why = "RPE " + rpe + " was hard, so match it first"; }
      else if (rpe > Q.up) why = "RPE " + rpe + " was about right, so " + (G && met ? "match it until it feels easier" : "build your reps");
      else if (met && Q.upTwice && !wasGood) why = "RPE " + rpe + " was good, so " + again;
      else if (met) { go = 1; why = "RPE " + rpe + (hi ? " at the top of your " + lo + " to " + hi + " range" : rpe > 8 ? ", so try a little more" : ", so you had more in the tank"); }
      else why = hi || G ? "RPE " + rpe + ", so add reps until every set reaches " + goal : "Only " + min + " reps on a set, so build reps first";
    }
    else if (hi) {
      if (min >= hi && Q.upTwice && !wasGood) why = "Every set reached " + hi + " reps, so " + again;
      else if (min >= hi) { go = 1; why = "Every set reached " + hi + " reps, the top of your range"; }
      else if (min < lo && pa != null && avg < pa && Q.downTwice && pmin >= lo) { match = true; why = "Reps fell to " + min + ", below your " + lo + " to " + hi + " range, but " + retry; }
      else if (min < lo && pa != null && avg < pa) { go = -1; why = "Reps fell to " + min + ", below your " + lo + " to " + hi + " range"; }
      else why = "Build up to " + hi + " reps on every set first";
    }
    else if (G && met) {
      if (Q === STYLES.bold || wasMet || !Q.upTwice && hit(reps, 2)) { go = 1; why = "Every set reached " + want + (typeof want === "number" ? " reps" : "") + (Q !== STYLES.bold && wasMet ? ", two sessions running" : ""); }
      else why = "Every set reached " + want + (typeof want === "number" ? " reps" : "") + ", so " + again;
    }
    else if (!G && Q.upTwice && min >= 10 && !(pmin >= 10 && avg >= pa)) why = n + " or more on every set, so " + again;
    else if (!G && min >= 12) { go = 1; why = "Every set reached 12 reps"; }
    else if (!G && Q === STYLES.bold && min >= 8) { go = 1; why = "8 or more reps on every set"; }
    else if (!G && pa != null && min >= (Q.upTwice ? 10 : 8) && avg >= pa) { go = 1; why = (Q.upTwice ? 10 : 8) + " or more reps on every set, two sessions running"; }
    else if (Q.downTwice && pa != null && min < Math.min(5, lo) && avg < pa && pmin >= Math.min(5, lo)) { match = true; why = "Reps fell to " + min + ", but " + retry; }
    else if (pa != null && min < (style === "steady" ? lo : Math.min(5, lo)) && avg < pa) { go = -1; why = "Reps fell to " + min + ", fewer than the time before"; }
    else why = G ? "Build up to " + want + (typeof want === "number" ? " reps" : "") + " on every set first" : "Build your reps before adding weight";
    const m = Object.entries(musclesOf(id, tpl)).find(q => q[1] === 1), p = m && rec ? rec[m[0]].pct : 100;
    const plain = go;
    if (p < 60) { if (go > 0) match = true; go = Math.max(-1, go - 1); why = m[0] + " only " + p + "% recovered, so " + (go < 0 ? "go easier" : "hold for now"); }
    else if (p < READY && go > 0) { go = 0; match = true; why = m[0] + " " + p + "% recovered, so hold for now"; }
    const st = step(id, ex.title, workouts, lb), weight = top ? Math.max(0, Math.round((top + (help ? -go : go) * st) * 100) / 100) : 0;
    const more = match ? Math.max(min, Math.round(avg)) : hi || G ? Math.max(min, Math.min(hi || Math.max(...G), min + 1)) : min + 1;
    const aim = top ? (go && G ? Math.max(...G) : go > 0 ? (R ? lo : Math.max(5, min - 1)) : go < 0 ? (isTop ? Math.max(floor, min) : min) : more) : go < 0 ? Math.max(1, min - 1) : go > 0 ? min + 1 : more;
    return { go, weight, reps: aim, help, why, tired: go !== plain, last: { weight: top, reps, rpe, all: at.length === s.length, date: ws[0].w.start_time } };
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
  /* What a lift's v means as strength, for working out percentages. Reps need the 30 because one more rep is about a thirtieth of a one-rep max, and added weight needs bodyweight. */
  const power = (title, v, bw) => Std.counts(title) ? v + 30 : Std.adds(title) ? v + (bw || 0) : v;
  /* best estimated one-rep max per session for every weighted exercise, or reps for plain pull-ups, chin-ups and triceps dips (reps1) */
  function lifts(workouts, bw) {
    const o = {};
    newestFirst(workouts).reverse().forEach(w => w.exercises.forEach(e => {
      const n = Std.counts(e.title), worth = q => Std.worth(e.title, q, bw), s = work(e).filter(q => worth(q) != null);
      if (!s.length || /assist/i.test(e.title)) return;
      const L = o[e.exercise_template_id] || (o[e.exercise_template_id] = { id: e.exercise_template_id, title: e.title, reps1: n, points: [] });
      const best = s.reduce((a, b) => worth(b) > worth(a) ? b : a);
      L.points.push({ t: w.start_time, v: Math.round(worth(best) * 10) / 10, weight: best.weight_kg || 0, reps: best.reps });
    }));
    return Object.values(o).sort((a, b) => b.points.length - a.points.length);
  }
  /* sessions that beat every earlier one; a first go or a tie doesn't count */
  function bests(all) {
    const out = [];
    all.forEach(L => { let top = L.points[0].v; L.points.slice(1).forEach(p => { if (p.v > top) { out.push({ id: L.id, title: L.title, reps1: L.reps1, t: p.t, was: top, v: p.v, weight: p.weight, reps: p.reps }); top = p.v; } }); });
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
  const LEVELS = ["Beginner", "Novice", "Intermediate", "Advanced", "Elite"];
  /* the big lifts that count towards the strength score */
  const MAIN = /deadlift|squat|lunge|leg (press|extension|curl)|bench press|chest press|pulldown|pull up|chin up|(?<!upright )\brow\b|(shoulder|overhead|military) press/i;
  /* me: {sex: "m" or "f", age}, both optional. v is the estimated one-rep max; for weighted pull-ups, chin-ups and dips it's the weight added, and for plain pull-ups, chin-ups and triceps dips it's reps. */
  function level(title, v, bw, me) {
    const L = Std.levels(title, bw, me); if (!L) return null;
    const t = L.at, own = L.plus ? bw : 0, r = v + own, i = t.filter(x => r >= x).length, lo = i ? t[i - 1] : L.from, part = i > 3 ? 1 : Math.max(0, (r - lo) / (t[i] - lo));
    return { name: LEVELS[i], i, main: MAIN.test(title), measured: L.measured, own: L.own, next: i < 4 ? Math.ceil(t[i] - own) : null, part, pct: i > 3 ? 100 : Math.round((i + part) * 25),
      /* 0 to 4.5 for the leagues: Elite is 4, with a little room above so one weaker lift doesn't rule it out */
      score: i > 3 ? 4 + Math.min(0.5, (r - t[3]) / (t[3] - t[2])) : i + part };
  }
  /* The muscle leagues. H is history(), rate(title, v) gives a lift's level. A league averages its lifts from the last 90 days, with published ones counting double.
     counted: those lifts. rest: this muscle's other recent lifts. missing: names of league lifts not done lately. i is null until something counts. */
  function leagues(H, tpl, rate, now = Date.now()) {
    const all = Object.values(H).filter(L => L.points.length).map(L => ({ L, f: form(L, now), age: (now - new Date(L.points[L.points.length - 1].t)) / 864e5 })).filter(x => x.age < 90);
    return Std.LEAGUES.map(G => {
      const counted = [], rest = [], got = new Set();
      all.forEach(x => {
        const k = G.lifts.findIndex(q => q[1].includes(x.L.title)), l = k < 0 || (x.L.bw && !x.L.count) || x.L.help ? null : rate(x.L.title, x.f.cur), m = musclesOf(x.L.id, tpl);
        if (k >= 0 && (!x.L.bw || x.L.count)) got.add(k);
        if (l) { const was = x.f.by ? rate(x.L.title, x.f.cur - x.f.by) : l; counted.push({ ...x, l, w: l.measured ? 2 : 1, by: l.score - was.score }); }
        else if (k >= 0 || G.muscles.some(n => m[n] === 1)) rest.push(x);
      });
      const late = (a, b) => a.age - b.age, W = counted.reduce((a, x) => a + x.w, 0), avg = g => counted.reduce((a, x) => a + g(x) * x.w, 0) / W, s = W ? avg(x => x.l.score) : null, i = W ? Math.min(4, Math.floor(s)) : null;
      return { name: G.name, muscles: G.muscles, open: !!G.lifts.length, counted: counted.sort((a, b) => b.w - a.w || late(a, b)), rest: rest.sort(late), missing: G.lifts.filter((q, k) => !got.has(k)).map(q => q[0]), i, part: W ? i > 3 ? 1 : s - i : 0, pct: W ? Math.min(100, Math.round(s * 25)) : 0, by: W ? avg(x => x.by) * 25 : 0 };
    });
  }

  /* Every exercise over time, oldest first, one point per workout. v is the estimated one-rep max, the most reps when it's
     bodyweight only (bw), or the least help when the machine assists (help). Plain pull-ups, chin-ups and triceps dips (count) are always
     in reps, and weighted ones and dips (added) in weight added, once bw is known. */
  function history(workouts, bw) {
    const o = {};
    newestFirst(workouts).reverse().forEach(w => w.exercises.forEach(e => {
      const s = work(e), k = e.exercise_template_id; if (!s.length) return;
      const L = o[k] || (o[k] = { id: k, points: [] }), last = L.points[L.points.length - 1];
      L.title = e.title;
      if (last && last.id === w.id) last.sets.push(...s); else L.points.push({ id: w.id, t: w.start_time, sets: [...s] });
    }));
    Object.values(o).forEach(L => {
      const loaded = p => p.sets.some(s => s.weight_kg > 0), newest = L.points[L.points.length - 1];
      L.help = /assist/i.test(L.title); L.count = Std.counts(L.title); L.added = Std.adds(L.title);
      if (L.count || (L.added && bw)) { L.bw = L.count; L.points.forEach(p => p.v = Math.round(Math.max(...p.sets.map(s => Std.worth(L.title, s, bw))) * 10) / 10); return; }
      L.bw = !L.help && !loaded(newest);
      L.points = L.points.filter(p => L.bw ? !loaded(p) : loaded(p) || (L.help && p === newest));
      L.points.forEach(p => p.v = L.bw ? Math.max(...p.sets.map(s => s.reps)) : L.help ? Math.min(...p.sets.map(s => s.weight_kg || 0)) : Math.round(Math.max(...p.sets.filter(s => s.weight_kg > 0).map(e1rm)) * 10) / 10);
    });
    return o;
  }
  /* the best of the last 30 days (or the latest, if there's nothing since) and how that compares with the 30 before */
  function form(L, now = Date.now()) {
    const best = (a, b) => { const v = L.points.filter(p => { const n = (now - new Date(p.t)) / 864e5; return n >= a && n < b; }).map(p => p.v); return v.length ? Math[L.help ? "min" : "max"](...v) : null; };
    const a = best(0, 30), b = best(30, 60), cur = a != null ? a : L.points[L.points.length - 1].v;
    return { cur, by: b == null ? 0 : cur - b };
  }

  const volume = w => w.exercises.reduce((a, e) => a + work(e).reduce((x, s) => x + (s.weight_kg || 0) * s.reps, 0), 0);
  /* Personal bests set in one workout, judged only against the workouts before it. A first go or a tie doesn't count, and assisted
     lifts are skipped because more weight there means more help. sameDay(x) says whether another workout is the same kind of session. */
  function pbs(w, all, sameDay = () => false, bw = null) {
    const stats = x => {
      const by = {}, out = {};
      x.exercises.forEach(e => { const s = work(e); if (s.length && !/assist/i.test(e.title)) (by[e.exercise_template_id] || (by[e.exercise_template_id] = { title: e.title, s: [] })).s.push(...s); });
      for (const id in by) { const s = by[id].s, k = s.filter(q => q.weight_kg > 0); out[id] = { title: by[id].title, v: k.length && !Std.counts(by[id].title) ? { e1rm: Math.round(Math.max(...k.map(q => Std.worth(by[id].title, q, bw))) * 10) / 10, weight: Math.max(...k.map(q => q.weight_kg)), volume: Math.round(k.reduce((a, q) => a + q.weight_kg * q.reps, 0)) } : { reps: Math.max(...s.map(q => q.reps)) } }; }
      return out;
    };
    const cur = stats(w), best = {}, out = []; let session = 0;
    all.filter(x => x.id !== w.id && new Date(x.start_time) < new Date(w.start_time)).forEach(x => {
      const s = stats(x);
      for (const id in s) if (cur[id]) for (const k in s[id].v) { const key = id + k; best[key] = Math.max(best[key] || 0, s[id].v[k]); }
      if (sameDay(x)) session = Math.max(session, Math.round(volume(x)));
    });
    if (session && Math.round(volume(w)) > session) out.push({ kind: "session", id: null, title: null, was: session, v: Math.round(volume(w)) });
    for (const id in cur) for (const k in cur[id].v) { const b = best[id + k]; if (b && cur[id].v[k] > b) out.push({ kind: k, id, title: cur[id].title, was: b, v: cur[id].v[k] }); }
    return out;
  }

  /* How each exercise in a workout went against the last time it was done, in the same kind of session if there is one.
     go: 1 better, 0 the same, -1 worse, null the first time. kg, reps and sets: the difference, in the heaviest set (the lightest, when the weight is help), then in reps, then in sets. */
  function versus(w, all, tpl, sameDay = () => false) {
    const seen = {}, before = newestFirst(all).filter(x => x.id !== w.id && new Date(x.start_time) < new Date(w.start_time)), nth = (x, id, n) => { const l = x.exercises.filter(e => e.exercise_template_id === id && work(e).length); return l[n] || l[0]; };
    return w.exercises.filter(e => work(e).length).map(e => {
      const id = e.exercise_template_id, n = seen[id] = id in seen ? seen[id] + 1 : 0, s = work(e), help = assisted(e, tpl), had = before.filter(x => nth(x, id, n)), x = had.find(sameDay) || had[0];
      const top = l => (help ? Math.min : Math.max)(...l.map(q => q.weight_kg || 0)), out = { e, s, help, top: top(s), go: null, kg: 0, reps: 0, sets: 0, last: null };
      if (!x) return out;
      const l = work(nth(x, id, n)), sum = a => a.reduce((t, q) => t + q.reps, 0), kg = Math.round((out.top - top(l)) * 100) / 100; out.last = { s: l, w: x, same: sameDay(x) };
      if (Math.abs(kg) >= 0.1) return { ...out, kg, go: Math.sign(kg) * (help ? -1 : 1) };
      if (s.length !== l.length) return { ...out, sets: s.length - l.length, go: Math.sign(s.length - l.length) };
      return { ...out, reps: sum(s) - sum(l), go: Math.sign(sum(s) - sum(l)) };
    });
  }

  /* ---------- swaps ---------- */
  /* the movement a name describes, most exact first */
  const MOVES = [["legcurl", /leg curl|nordic|hamstring curl/], ["legext", /leg extension/], ["thrust", /hip thrust|glute bridge/], ["hinge", /deadlift|good morning|back extension|hyperextension|pull through/], ["calf", /calf/], ["lunge", /lunge|split squat|step.?up/], ["squat", /squat|leg press|hack|pendulum/],
    ["rear", /rear delt|reverse fly|face pull/], ["lateral", /lateral raise/], ["front", /front raise/], ["fly", /fly|crossover|pec deck|butterfly/], ["ohp", /(shoulder|overhead|military|arnold|push) press/], ["incline", /incline.*(bench|press)/], ["dip", /\bdips?\b/], ["bench", /bench|chest press|push.?up|floor press/],
    ["pulldown", /pulldown|pull.?up|chin.?up/], ["pullover", /pullover|straight arm/], ["shrug", /shrug|upright row/], ["row", /\brow/], ["triceps", /triceps|pushdown|skull|kickback/], ["hammer", /hammer/], ["curl", /curl/], ["legraise", /leg raise|knee raise/], ["crunch", /crunch|sit.?up|\bab\b/]];
  const moveOf = t => (MOVES.find(m => m[1].test(t.toLowerCase())) || [null])[0];
  const NEAR = { incline: "bench", bench: "incline", hammer: "curl", curl: "hammer", lunge: "squat", squat: "lunge", dip: "triceps" };
  /* what it's done on, from the end of Hevy's name: "Bench Press (Barbell)" */
  const gearOf = t => ((t.match(/\(([^)]+)\)\s*$/) || [])[1] || "").toLowerCase();
  const plain = t => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  /* Exercises for the same main muscle, closest first: the same movement, then ones this person has done, then different equipment,
     since whatever was planned is busy. skip: exercise ids already in the session,
     including ones swapped out of it. A copy with the same name under another id is skipped too. */
  function swaps(ex, workouts, tpl, skip = []) {
    const id = ex.exercise_template_id, t = tpl[id], main = t && GROUP[t.primary_muscle_group];
    if (!main) return [];
    const move = moveOf(t.title), gear = gearOf(t.title), timed = x => TIMED.includes(x) || !/reps|bodyweight/.test(x), names = new Set([id, ...skip].map(x => tpl[x] && plain(tpl[x].title))), side = new Set((t.secondary_muscle_groups || []).map(g => GROUP[g]));
    return Object.values(tpl).filter(x => x.id !== id && !skip.includes(x.id) && !names.has(plain(x.title)) && GROUP[x.primary_muscle_group] === main && timed(x.type) === timed(t.type)).map(x => {
      const m = moveOf(x.title), same = !!move && m === move, last = lastDone(workouts, x.id);
      return { id: x.id, title: x.title, last, same,
        score: (same ? 6 : move && NEAR[move] === m ? 3 : 0) + (x.primary_muscle_group === t.primary_muscle_group ? 2 : 0) + (last ? 3 : 0) + (gearOf(x.title) === gear ? -1 : 2) + new Set((x.secondary_muscle_groups || []).map(g => GROUP[g]).filter(g => side.has(g))).size / 2 };
    }).sort((a, b) => b.score - a.score || (a.title < b.title ? -1 : 1));
  }
  /* any exercise whose name has all the words, ones this person has done first. Timed and counted exercises aren't mixed, because the sets carry over. */
  function find(ex, q, workouts, tpl, skip = []) {
    const words = plain(q).split(" ").filter(Boolean), t = tpl[ex.exercise_template_id], timed = x => TIMED.includes(x) || !/reps|bodyweight/.test(x);
    if (!words.length) return [];
    return Object.values(tpl).filter(x => x.id !== ex.exercise_template_id && !skip.includes(x.id) && (!t || timed(x.type) === timed(t.type)) && words.every(w => plain(x.title).includes(w)))
      .map(x => ({ id: x.id, title: x.title, last: lastDone(workouts, x.id) })).sort((a, b) => !!b.last - !!a.last || a.title.length - b.title.length || (a.title < b.title ? -1 : 1));
  }
  /* what the routine has now for an exercise: the top working weight (the least help when it's assisted), and the sets at that weight. at: where those sets are. list: the reps of each, or its range */
  function planned(ex, help) {
    const s = lifting(ex).map(q => q[0]), kg = s.map(q => q.weight_kg).filter(v => v > 0), top = kg.length ? Math[help ? "min" : "max"](...kg) : null;
    const at = top == null ? s : s.filter(q => q.weight_kg > 0 && Math.abs(q.weight_kg - top) < 0.01), reps = at.map(q => q.reps).filter(v => v > 0), range = (at.find(q => q.range) || {}).range || null;
    return { top, sets: Math.max(1, at.length), range, at: at.map(q => ex.sets.indexOf(q)), list: at.map(q => q.range || q.reps || null), reps: range || (reps.length ? [Math.min(...reps), Math.max(...reps)] : null) };
  }
  /* the working sets that aren't in at (positions in the routine), with neighbours at the same weight together: [{kg, n: how many, reps: [fewest, most]}] */
  function others(ex, at) {
    const out = [];
    lifting(ex).filter(q => !at.includes(q[1])).forEach(([s]) => {
      const g = out[out.length - 1], kg = s.weight_kg > 0 ? s.weight_kg : null, r = s.range || (s.reps > 0 ? [s.reps, s.reps] : null);
      if (!g || g.kg !== kg) return out.push({ kg, n: 1, reps: r });
      g.n++; if (r) g.reps = g.reps ? [Math.min(g.reps[0], r[0]), Math.max(g.reps[1], r[1])] : r;
    });
    return out;
  }
  return { TEST, isTest, GROUP, power, find, planned, others, topKey, lifting, guessTops, parts, cleanTops, remember, withAims, cleanAims, assisted, timed: t => TIMED.includes((t || {}).type), HOURS, LEARN, hoursFor, cleanHours, learned, recoveryTrend, MUSCLES, READY, ymd, daysAgo, join, work, newestFirst, musclesOf, load, mainMuscles, needed, recovery, cleanFeel, answer, checks, splitAt, changeSplit, cosine, linked, dayOf, inUse, suggest, STYLES, cleanStyle, pace, fit, step, target, looksLikePounds, lifts, bests, monday, streak, LEVELS, level, leagues, history, form, volume, pbs, versus, swaps };
})();
if (typeof module !== "undefined") module.exports = Engine;
