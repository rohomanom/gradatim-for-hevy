/* Reads the signed-in person's Hevy data through the Worker, sends the routine changes they save, and keeps a trimmed copy in this browser (IndexedDB).
   First visit: the newest 400 workouts. After that: only what changed since last time. */
const Hevy = (() => {
  const MAX_PAGES = 40, HOUR = 36e5, PICS = "https://pump-app.s3.eu-west-2.amazonaws.com/";
  class Fail extends Error { constructor(code) { super(code); this.code = code; } }
  const db = () => new Promise((ok, no) => { const r = indexedDB.open("primed", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction("kv", mode), q = f(t.objectStore("kv")); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
  const load = () => run("readonly", s => s.get("data")).catch(() => null);
  const store = o => run("readwrite", s => s.put(o, "data")).catch(() => {});
  const wipe = () => run("readwrite", s => s.delete("data")).catch(() => {});

  /* one at a time, across tabs too: a refresh token can only be used once */
  let asking = null;
  /* a connection that has stalled counts as dropped, or everything after it would wait for ever */
  const limit = s => AbortSignal.timeout ? { signal: AbortSignal.timeout(s * 1000) } : {};
  /* fresh: Hevy refused a key that should still work, so get a new one */
  function session(fresh) {
    const ask = async () => { const r = await fetch("/api/session" + (fresh ? "?fresh=1" : ""), { method: "POST", ...limit(30) }); if (!/json/.test(r.headers.get("content-type") || "")) throw new Fail("no-server"); if (r.headers.get("x-test-copy")) document.documentElement.dataset.test = ""; const o = await r.json(); if (!r.ok) throw new Fail(o.error || "hevy"); return o; };
    return asking || (asking = (navigator.locks ? navigator.locks.request("primed-session", ask) : ask()).finally(() => asking = null));
  }
  /* A first read is dozens of pages, so a page Hevy stumbles on is tried twice more before giving up on all of them.
     Only session() may say someone is signed out, because that deletes what's saved here. */
  const WAITS = [700, 2500];
  async function get(path, again = true, tries = 0) {
    const lost = () => { throw new Fail("offline"); }, r = await fetch("/api/" + path, limit(30)).catch(lost);
    if (r.ok) return r.json().catch(lost);
    if (r.status === 404) return null; /* a page past the end */
    if (r.status === 401 && again) { if (!(await session(!/^(measurements|pro)/.test(path))).connected) throw new Fail("signed-out"); return get(path, false, tries); }
    if ((r.status === 429 || r.status >= 500) && tries < WAITS.length) { await new Promise(ok => setTimeout(ok, WAITS[tries])); return get(path, again, tries + 1); }
    throw new Fail(r.status === 429 ? "busy" : r.status === 401 ? "refused" : r.status === 403 ? "scope" : "hevy");
  }
  /* every page, three at a time */
  async function all(path, field, max = 50, tick = () => {}) {
    const j = path.includes("?") ? "&" : "?", first = await get(path + j + "page=1"), out = [first ? first[field] || [] : []], n = Math.min(max, first ? first.page_count || 1 : 1);
    let next = 2, done = 1; tick(done, n);
    await Promise.all([0, 1, 2].map(async () => { while (next <= n) { const i = next++, p = await get(path + j + "page=" + i); out[i - 1] = p ? p[field] || [] : []; tick(++done, n); } }));
    return out.flat();
  }
  const sets = e => (e.sets || []).map(s => ({ type: s.type, weight_kg: s.weight_kg, reps: s.reps, rpe: s.rpe }));
  /* only what the maths needs: no notes, photos or descriptions */
  const slimW = w => ({ id: w.id, title: w.title || "Workout", routine_id: w.routine_id || null, start_time: w.start_time, end_time: w.end_time, exercises: (w.exercises || []).map(e => ({ title: e.title || "Exercise", exercise_template_id: e.exercise_template_id, sets: sets(e) })) });
  const slimR = r => ({ id: r.id, title: r.title || "Routine", exercises: (r.exercises || []).map(e => ({ title: e.title || "Exercise", exercise_template_id: e.exercise_template_id, sets: (e.sets || []).map(s => ({ type: s.type, weight_kg: s.weight_kg, reps: s.reps || (s.rep_range && s.rep_range.start) || null, ...(s.rep_range && s.rep_range.start && s.rep_range.end > s.rep_range.start ? { range: [s.rep_range.start, s.rep_range.end] } : {}) })) })) });
  const slimT = t => ({ id: t.id, title: t.title || "Exercise", type: t.type, primary_muscle_group: t.primary_muscle_group, secondary_muscle_groups: t.secondary_muscle_groups || [], ...(String(t.thumbnail_url || "").startsWith(PICS) ? { pic: t.thumbnail_url } : {}) });

  /* body measurements, newest first, up to 400. They need their own permission, so being refused here never signs anyone out. */
  const PARTS = ["weight_kg", "fat_percent", "lean_mass_kg", "neck_cm", "shoulder_cm", "chest_cm", "left_bicep_cm", "right_bicep_cm", "left_forearm_cm", "right_forearm_cm", "abdomen", "waist", "hips", "left_thigh", "right_thigh", "left_calf", "right_calf"];
  const slimB = b => ({ date: String(b.date || "").slice(0, 10), ...Object.fromEntries(PARTS.filter(k => +b[k] > 0).map(k => [k, +b[k]])) });
  async function measure(had, start) {
    const old = had && had.body || [], full = !had || !had.bodyAt || had.bodyV !== 2 || start - had.bodyAt > 72 * HOUR;
    try {
      const rows = (await all("measurements", "body_measurements", full ? MAX_PAGES : 1)).map(slimB).filter(b => /^\d{4}-\d\d-\d\d$/.test(b.date)).sort((a, b) => a.date < b.date ? 1 : -1);
      /* a quick check reads the newest ten, which replace everything saved from those dates on */
      return { body: full ? rows : rows.length ? [...rows, ...old.filter(b => b.date < rows[rows.length - 1].date)] : [], bodyAt: full ? start : had.bodyAt, bodyV: 2, bodyOff: false };
    } catch (e) {
      if (["scope", "refused", "signed-out"].includes(e.code)) return { body: [], bodyAt: 0, bodyOff: true };
      return { body: old, bodyAt: had && had.bodyAt || 0, bodyV: had && had.bodyV, bodyOff: !!(had && had.bodyOff) };
    }
  }

  /* true or false once Hevy says whether they have Pro. Null while it won't, which is when that permission is missing. */
  const paid = had => get("pro").then(o => o && typeof o.pro === "boolean" ? o.pro : null, e => ["scope", "refused", "signed-out"].includes(e.code) || !had || had.pro === undefined ? null : had.pro);

  async function sync(user, old, say = () => {}) {
    const start = Date.now(), had = old && old.user === user ? old : null, d = { user, workouts: [], routines: [], exercise_templates: had ? had.exercise_templates : [], templatesAt: had && had.templatesV === 2 ? had.templatesAt : 0, templatesV: 2, synced: start };
    if (had) {
      say("Checking for new workouts");
      const m = new Map(had.workouts.map(w => [w.id, w])), seen = new Set();
      /* newest event first, so the first one seen for a workout is the one that counts; ten minutes of overlap for slow clocks */
      (await all("events?since=" + encodeURIComponent(new Date(had.synced - 6e5).toISOString()), "events", 100)).forEach(e => { const id = e.type === "deleted" ? e.id : (e.workout || {}).id; if (!id || seen.has(id)) return; seen.add(id); e.type === "deleted" ? m.delete(id) : m.set(id, slimW(e.workout)); });
      d.workouts = [...m.values()];
    } else {
      d.workouts = (await all("workouts", "workouts", MAX_PAGES, (i, n) => say(`Reading your workouts, ${i} of ${n}`))).map(slimW);
    }
    d.workouts = [...new Map(d.workouts.filter(w => !isNaN(Date.parse(w.start_time)) && !isNaN(Date.parse(w.end_time))).map(w => [w.id, w])).values()];
    say("Reading your routines");
    d.routines = (await all("routines", "routines")).map(slimR);
    const known = new Set(d.exercise_templates.map(t => t.id)), missing = [...d.workouts, ...d.routines].some(w => w.exercises.some(e => !known.has(e.exercise_template_id)));
    if (!known.size || start - d.templatesAt > 24 * HOUR || (missing && start - d.templatesAt > HOUR)) { say("Reading your exercises"); d.exercise_templates = (await all("exercises", "exercise_templates")).map(slimT); d.templatesAt = start; }
    say("Reading your measurements");
    const [body, pro] = await Promise.all([measure(had, start), paid(had)]);
    Object.assign(d, body, { pro });
    await store(d);
    return d;
  }
  /* Change one routine in Hevy. Gives back the routine as Hevy now has it, and from edit each changed exercise as it was. */
  const edit = (id, changes) => change(id, { changes }), rewrite = (id, b) => change(id, b);
  /* one routine fresh from Hevy, with its rest timers and notes, or null if it has gone */
  const one = id => get("routine?id=" + encodeURIComponent(id)).then(o => o && o.routine || null);
  async function change(id, body, again = true) {
    const r = await fetch("/api/routine?id=" + encodeURIComponent(id), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), ...limit(45) }).catch(() => { throw new Fail("offline"); });
    if (r.ok) return r.json();
    if (r.status === 401 && again) { if (!(await session()).connected) throw new Fail("signed-out"); return change(id, body, false); }
    /* signed in, and still refused: the permission to edit routines is missing */
    throw new Fail({ 401: "scope", 403: "scope", 404: "changed", 409: "changed", 429: "busy" }[r.status] || "hevy");
  }
  /* Add a routine to Hevy, and give back what Hevy stored. exercises: [{id, sets}]. over: an old routine to put it in place of, which Hevy then no longer has. */
  async function create(title, exercises, over = null, again = true) {
    const had = over && { title: over.title, ids: over.exercises.map(e => e.exercise_template_id) };
    const r = await fetch("/api/routine" + (over ? "?id=" + encodeURIComponent(over.id) : ""), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, exercises, ...(over ? { had } : {}) }), ...limit(45) }).catch(() => { throw new Fail("offline"); });
    if (r.ok) return (await r.json().catch(() => { throw new Fail("offline"); })).routine;
    if (r.status === 401 && again) { if (!(await session()).connected) throw new Fail("signed-out"); return create(title, exercises, over, false); }
    const { error } = await r.json().catch(() => ({}));
    throw new Fail(error === "limit" ? "limit" : { 401: "scope", 403: "scope", 404: "changed", 409: "changed", 429: "busy" }[r.status] || "hevy");
  }
  /* put a changed or new routine into the saved copy. Stand-ins (repeat, from withRepeats) are worked out each time, so they aren't saved. */
  async function keep(d, routine) {
    const names = Object.fromEntries(d.exercise_templates.map(t => [t.id, t.title])), q = slimR(routine);
    q.exercises.forEach(e => { e.title = names[e.exercise_template_id] || e.title || "Exercise"; });
    const next = { ...d, routines: d.routines.some(r => r.id === q.id) ? d.routines.map(r => r.id === q.id ? q : r) : [q, ...d.routines] }, { repeats, ...rest } = next;
    await store({ ...rest, routines: next.routines.filter(r => !r.repeat) });
    return next;
  }
  /* People who don't save routines still get suggestions: workouts they repeat by name stand in for them.
     Once a real routine is saved, only the stand-ins their split still uses (keep) stay, until those are saved too. */
  function withRepeats(d, keep = [], now = Date.now()) {
    /* the strength test's routine is kept apart, so it never turns up as one for a split */
    const T = typeof module !== "undefined" ? require("./engine.js") : Engine, test = d.routines.find(T.isTest) || d.test || null;
    if (test && test !== d.test) d = { ...d, test, routines: d.routines.filter(r => !T.isTest(r)) };
    const real = d.routines.filter(r => !r.repeat), names = new Set(real.map(r => r.title.trim().toLowerCase())), by = new Map();
    if (real.length && !keep.some(id => id.startsWith("t:"))) return real.length === d.routines.length && !d.repeats ? d : { ...d, repeats: false, routines: real };
    [...d.workouts].filter(w => !T.isTest(w) && now - new Date(w.start_time) < 90 * 864e5).sort((a, b) => new Date(b.start_time) - new Date(a.start_time)).forEach(w => { const k = w.title.trim().toLowerCase(); by.has(k) || by.set(k, []); by.get(k).push(w); });
    const stand = [...by].filter(([k, a]) => a.length > 1 && a[0].exercises.length && (!real.length || (keep.includes("t:" + k) && !names.has(k)))).map(([k, a]) => ({ id: "t:" + k, title: a[0].title, exercises: a[0].exercises, repeat: true }));
    return { ...d, repeats: !real.length, routines: [...real, ...stand] };
  }
  const logout = async () => { await wipe(); const r = await fetch("/api/logout", { method: "POST" }); if (!r.ok) throw new Fail("hevy"); };
  /* turn a sign-in carried in the address into this app's own */
  const claim = async k => { const r = await fetch("/api/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ k }) }).catch(() => { throw new Fail("offline"); }); if (!r.ok) throw new Fail(r.status === 410 ? "expired" : "hevy"); };
  return { session, claim, sync, one, edit, rewrite, create, keep, load, wipe, logout, withRepeats };
})();
if (typeof module !== "undefined") module.exports = Hevy;
