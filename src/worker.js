/* Gradatim+'s backend. It signs people in with Hevy, passes reads on, and makes two kinds of change, each only when asked: editing a routine (or putting a new one in its place), and adding a new one. It has no database:
   Hevy's tokens live in an encrypted cookie that only this Worker can open, and workouts pass straight through to the browser. */
const COOKIE = "__Host-primed", STATE = "__Host-primed-state", DAYS = 90;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

/* the cookie key comes from the client secret, so there is one secret to look after; changing it signs everyone out */
async function key(env) {
  const base = await crypto.subtle.importKey("raw", enc.encode(env.HEVY_CLIENT_SECRET), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode("primed"), info: enc.encode("session-v1") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function seal(env, o) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return b64(iv) + "." + b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(env), enc.encode(JSON.stringify(o))));
}
export async function open(env, s) {
  try {
    const [iv, data] = s.split(".");
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await key(env), unb64(data))));
  } catch (e) { return null; }
}
const cookies = r => Object.fromEntries((r.headers.get("cookie") || "").split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf("="); return [c.slice(0, i), c.slice(i + 1)]; }));
const set = (name, value, age) => `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const SAFE = { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" };
const json = (o, status = 200, ck = []) => { const h = new Headers({ ...SAFE, "content-type": "application/json" }); ck.forEach(c => h.append("set-cookie", c)); return new Response(JSON.stringify(o), { status, headers: h }); };
const go = (to, ck = []) => { const h = new Headers({ ...SAFE, location: to }); ck.forEach(c => h.append("set-cookie", c)); return new Response(null, { status: 302, headers: h }); };

const site = env => env.HEVY_SITE || "https://hevy.com", api = env => env.HEVY_API || "https://api.hevyapp.com";
const token = (env, body) => fetch(site(env) + "/api/token", { method: "POST", body: new URLSearchParams({ ...body, client_id: env.HEVY_CLIENT_ID, client_secret: env.HEVY_CLIENT_SECRET }) });
const expiry = t => Date.now() + (Number(t.expires_in) || 3600) * 1000;
const READS = { "/api/workouts": ["/v1/workouts", 10], "/api/events": ["/v1/workouts/events", 10], "/api/routines": ["/v1/routines", 10], "/api/exercises": ["/v1/exercise_templates", 100], "/api/measurements": ["/v1/body_measurements", 10] };

async function login(url, env) {
  const state = (url.searchParams.get("add") ? "add-" : "") + b64(crypto.getRandomValues(new Uint8Array(24)));
  const to = new URL(site(env) + "/oauth/authorize");
  to.search = new URLSearchParams({ client_id: env.HEVY_CLIENT_ID, redirect_uri: url.origin + "/oauth/callback", state });
  return go(to.href, [set(STATE, state, 600)]);
}
async function callback(url, env, ck) {
  const q = url.searchParams, clear = set(STATE, "", 0);
  if (!ck[STATE] || ck[STATE] !== q.get("state")) return go("/#connect-expired", [clear]);
  if (q.get("error") || !q.get("code")) return go("/#connect-declined", [clear]);
  const r = await token(env, { grant_type: "authorization_code", code: q.get("code") });
  if (!r.ok) return go("/#connect-failed", [clear]);
  const t = await r.json();
  if (!t.access_token || !t.refresh_token) return go("/#connect-failed", [clear]);
  const who = { a: t.access_token, r: t.refresh_token, x: expiry(t), u: String(t.user_id || ""), n: String(t.username || "").slice(0, 60) };
  if (ck[STATE].startsWith("add-")) { const k = await seal(env, { ...who, h: Date.now() + HOUR }); return go(k.length > 3900 ? "/#connect-failed" : `/?k=${k}&t=${Date.now() + HOUR}`, [clear, set(COOKIE, "", 0)]); }
  const s = await seal(env, who);
  if (s.length > 3900) return go("/#connect-failed", [clear]);
  return go("/#home", [clear, set(COOKIE, s, DAYS * 86400)]);
}
/* An iPhone's Home Screen app can't see Safari's cookies, and Hevy's sign-in always comes back to Safari. So a sign-in that may be headed for
   the Home Screen isn't put in a cookie: it's sealed into the page's address, which the Home Screen app opens with, and lasts an hour.
   Whichever takes it, the app or the browser, becomes the only one signed in, because each refresh token works once. */
const HOUR = 36e5;
async function claim(request, env) {
  const b = await request.json().catch(() => null), s = b && typeof b.k === "string" && b.k.length < 4000 && await open(env, b.k);
  if (!s || !(s.h > Date.now())) return json({ error: "expired" }, 410);
  const { h, ...who } = s;
  return json({ ok: true }, 200, [set(COOKIE, await seal(env, who), DAYS * 86400)]);
}
/* the same details as manifest.webmanifest, but the app opens already carrying the sign-in */
async function manifest(url, env) {
  const file = await (await env.ASSETS.fetch(new Request(url.origin + "/manifest.webmanifest"))).text(), m = JSON.parse(env.TEST_COPY ? beta(file) : file), k = url.searchParams.get("k") || "", t = url.searchParams.get("t") || "";
  const start = /^[\w-]+\.[\w-]+$/.test(k) && /^\d+$/.test(t) ? `/?k=${k}&t=${t}` : "/";
  return json({ ...m, id: "/", start_url: start, scope: "/", icons: m.icons.map(i => ({ ...i, src: "/" + i.src })) });
}
/* Says who is signed in, and is the only place tokens are refreshed, because each refresh token works once.
   The page calls it on its own before reading anything, never at the same time as another copy of itself. */
async function session(env, ck, fresh) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ connected: false }, 200, ck[COOKIE] ? [set(COOKIE, "", 0)] : []);
  const me = { connected: true, user: s.u, name: s.n };
  if (!fresh && s.x - Date.now() > 6e5) return json(me);
  const r = await token(env, { grant_type: "refresh_token", refresh_token: s.r });
  if (r.status === 400 || r.status === 401 || r.status === 403) return json({ connected: false, ended: true }, 200, [set(COOKIE, "", 0)]);
  if (!r.ok) return json({ error: "hevy" }, 503);
  const t = await r.json();
  if (!t.access_token) return json({ error: "hevy" }, 503);
  return json(me, 200, [set(COOKIE, await seal(env, { ...s, a: t.access_token, r: t.refresh_token || s.r, x: expiry(t) }), DAYS * 86400)]);
}
async function read(url, env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ error: "signed-out" }, 401);
  const [path, size] = READS[url.pathname], page = Number(url.searchParams.get("page") || 1), since = url.searchParams.get("since");
  if (!Number.isInteger(page) || page < 1 || page > 1000) return json({ error: "page" }, 400);
  const q = new URLSearchParams({ page, pageSize: size });
  if (path.endsWith("/events")) { if (!since || isNaN(Date.parse(since))) return json({ error: "since" }, 400); q.set("since", new Date(since).toISOString()); }
  const r = await fetch(api(env) + path + "?" + q, { headers: { authorization: "Bearer " + s.a } });
  if (r.ok) return new Response(r.body, { headers: { ...SAFE, "content-type": "application/json" } });
  return refused(r);
}
/* Whether they pay for Hevy Pro. Nothing else in the profile is passed on. Needs the read-profile permission. */
async function pro(env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ error: "signed-out" }, 401);
  const r = await fetch(api(env) + "/v1/user/info", { headers: { authorization: "Bearer " + s.a } });
  if (!r.ok) return refused(r);
  const o = await r.json(), u = o.data || o;
  return json({ pro: typeof u.is_pro === "boolean" ? u.is_pro : null });
}
const refused = r => json({ error: r.status === 429 ? "busy" : r.status === 401 ? "signed-out" : r.status === 404 ? "none" : r.status === 403 ? "scope" : "hevy" }, [401, 403, 404, 429].includes(r.status) ? r.status : 502);

/* ---------- editing a routine ---------- */
/* Hevy replaces the whole routine on every edit, so it is read fresh, changed as little as possible and sent back with everything else as it was.
   What Hevy sends and what it accepts differ: supersets_id comes back as superset_id, and rest can arrive as text. */
const value = v => v === undefined || v === "" ? null : v;
const tidySet = s => ({ type: s.type || "normal", weight_kg: value(s.weight_kg), reps: value(s.reps), distance_meters: value(s.distance_meters), duration_seconds: value(s.duration_seconds), custom_metric: value(s.custom_metric), ...(s.rep_range ? { rep_range: { start: value(s.rep_range.start), end: value(s.rep_range.end) } } : {}) });
const tidy = e => ({ exercise_template_id: e.exercise_template_id, superset_id: value(e.supersets_id !== undefined ? e.supersets_id : e.superset_id), rest_seconds: value(e.rest_seconds) == null ? null : Number(e.rest_seconds), notes: value(e.notes), sets: (e.sets || []).map(tidySet) });
const ID = /^[\w-]{1,64}$/, whole = (v, max) => v == null || (Number.isInteger(v) && v > 0 && v <= max), load = v => v == null || (Number.isFinite(v) && v >= 0 && v <= 1000);
/* i and id say which exercise, and must still match. Then one of:
   kg (and reps): the new working weight. Only the sets at the top weight move, so warm-ups and lighter sets stay. help: assisted, so the top is the lightest.
     aims: instead of reps, what each of those sets should have: a number, a rep range [from, to], or null to leave it. The routine must still have as many, of the same kind.
     sets: look at only these sets, by position, for a top set or its back-off sets.
   to (and kg): another exercise in the same place, with the same sets, reps and rest.
   restore: an exercise as it was before a swap. */
const goal = v => v === null || (whole(v, 1000) && v !== undefined) || (Array.isArray(v) && v.length === 2 && v.every(n => n && whole(n, 1000)) && v[0] <= v[1]);
const valid = c => c && Number.isInteger(c.i) && c.i >= 0 && ID.test(c.id) && (c.restore ? ID.test(c.restore.exercise_template_id) && Array.isArray(c.restore.sets) && c.restore.sets.length <= 60 : c.to != null ? ID.test(c.to) && load(c.kg) : c.kg != null && load(c.kg) && whole(c.reps, 200) && (c.aims == null || (Array.isArray(c.aims) && c.aims.length <= 60 && c.aims.every(goal))) && (c.sets == null || (Array.isArray(c.sets) && c.sets.length > 0 && c.sets.length <= 60 && c.sets.every(n => Number.isInteger(n) && n >= 0))));
export function edit(routine, changes) {
  const exercises = (routine.exercises || []).map(tidy), before = [];
  for (const c of changes) {
    const e = exercises[c.i];
    if (!e || e.exercise_template_id !== c.id) return null;
    before.push(structuredClone(e));
    if (c.sets && !c.sets.every(n => e.sets[n] && e.sets[n].type !== "warmup")) return null;
    const work = e.sets.filter((s, n) => s.type !== "warmup" && (!c.sets || c.sets.includes(n)));
    if (c.restore) exercises[c.i] = tidy(c.restore);
    else if (c.to != null) { e.exercise_template_id = c.to; e.sets.forEach(s => s.weight_kg = s.type === "warmup" ? null : value(c.kg)); }
    else {
      const kg = work.map(s => s.weight_kg).filter(v => v > 0), top = kg.length ? Math[c.help ? "min" : "max"](...kg) : null;
      const l = work.filter(s => top == null || (s.weight_kg > 0 && Math.abs(s.weight_kg - top) < 0.01)), spread = s => !!s.rep_range && s.rep_range.start > 0 && s.rep_range.end > s.rep_range.start;
      if (c.aims && (c.aims.length !== l.length || l.some((s, n) => c.aims[n] !== null && Array.isArray(c.aims[n]) !== spread(s)))) return null;
      l.forEach((s, n) => {
        s.weight_kg = c.kg; const a = c.aims && c.aims[n];
        if (Array.isArray(a)) s.rep_range = { start: a[0], end: a[1] };
        else if (a) { s.reps = a; if (s.rep_range) s.rep_range = { start: a, end: a }; }
        else if (!c.aims && c.reps && !s.rep_range) s.reps = c.reps;
      });
    }
  }
  return { before, body: { routine: { title: routine.title, ...(routine.notes ? { notes: routine.notes } : {}), exercises } } };
}
async function change(url, request, env, ck) {
  const b = await request.json().catch(() => null), list = b && b.changes;
  if (b && b.edit) return rewrite(url, b, env, ck);
  if (b && b.had) return replace(url, b, env, ck);
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ error: "signed-out" }, 401);
  const id = url.searchParams.get("id") || "";
  if (!ID.test(id) || !Array.isArray(list) || !list.length || list.length > 60 || !list.every(valid)) return json({ error: "changes" }, 400);
  const at = api(env) + "/v1/routines/" + id, headers = { authorization: "Bearer " + s.a };
  const get = async () => { const r = await fetch(at, { headers }); if (!r.ok) return [r]; const o = await r.json(), q = o.routine || o; return [r, Array.isArray(q) ? q[0] : q]; };
  const [r, now] = await get();
  if (!r.ok) return refused(r);
  const next = now && edit(now, list);
  if (!next) return json({ error: "changed" }, 409);
  const put = await fetch(at, { method: "PUT", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(next.body) });
  if (!put.ok) return refused(put);
  /* read it back, so the page shows what Hevy really stored */
  const [, saved] = await get().catch(() => []);
  return json({ before: next.before, routine: saved || { ...now, exercises: next.body.routine.exercises } });
}

/* ---------- adding a routine ---------- */
const TYPES = ["normal", "warmup", "dropset", "failure"], within = (v, max) => v == null || (Number.isFinite(v) && v >= 0 && v <= max);
const goodSet = s => s && TYPES.includes(s.type) && within(s.weight_kg, 5000) && whole(s.reps, 10000) && whole(s.duration_seconds, 86400) && (s.rep_range == null || (whole(s.rep_range.start, 10000) && whole(s.rep_range.end, 10000)));
const goodNew = b => b && typeof b.title === "string" && b.title.trim() && b.title.length <= 60 && Array.isArray(b.exercises) && b.exercises.length > 0 && b.exercises.length <= 40
  && b.exercises.every(e => e && ID.test(e.id) && Array.isArray(e.sets) && e.sets.length > 0 && e.sets.length <= 60 && e.sets.every(goodSet));
async function create(request, env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ error: "signed-out" }, 401);
  const b = await request.json().catch(() => null);
  if (!goodNew(b)) return json({ error: "routine" }, 400);
  const at = api(env) + "/v1/routines", headers = { authorization: "Bearer " + s.a }, title = b.title.trim();
  const body = { routine: { title, folder_id: null, exercises: b.exercises.map(e => ({ exercise_template_id: e.id, superset_id: null, rest_seconds: null, sets: e.sets.map(tidySet) })) } };
  const r = await fetch(at, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) });
  /* Hevy also answers 403 when a free account has all the routines it's allowed */
  if (r.status === 403 && /limit/i.test(await r.clone().text())) return json({ error: "limit" }, 403);
  if (!r.ok) return refused(r);
  const o = await r.json().catch(() => ({})), one = v => Array.isArray(v) ? v[0] : v;
  let made = one(o && o.routine || o);
  /* it's saved, but the answer didn't say as what, so look for it */
  if (!made || !made.id) { const l = await fetch(at + "?page=1&pageSize=10", { headers }).then(q => q.json()).catch(() => ({})); made = (l.routines || []).filter(q => q.title === title).sort((x, y) => x.created_at < y.created_at ? 1 : -1)[0]; }
  return made && made.id ? json({ routine: { ...made, title: made.title || title, exercises: made.exercises || body.routine.exercises } }) : json({ error: "hevy" }, 502);
}

/* Hevy has no way to delete a routine, so an old one makes room by being overwritten with the new one, in the same place.
   had: the title and exercises the person was shown. If it has changed in Hevy since, it's left alone. */
async function replace(url, b, env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ error: "signed-out" }, 401);
  const id = url.searchParams.get("id") || "", had = b.had;
  if (!ID.test(id) || !goodNew(b) || !had || typeof had.title !== "string" || !Array.isArray(had.ids)) return json({ error: "routine" }, 400);
  const at = api(env) + "/v1/routines/" + id, headers = { authorization: "Bearer " + s.a };
  const get = async () => { const r = await fetch(at, { headers }); if (!r.ok) return [r]; const o = await r.json(), q = o.routine || o; return [r, Array.isArray(q) ? q[0] : q]; };
  const [r, now] = await get();
  if (!r.ok) return refused(r);
  if (!now || String(now.title || "Routine") !== had.title || (now.exercises || []).map(e => e.exercise_template_id).join() !== had.ids.join()) return json({ error: "changed" }, 409);
  const exercises = b.exercises.map(e => ({ exercise_template_id: e.id, superset_id: null, rest_seconds: null, sets: e.sets.map(tidySet) })), title = b.title.trim();
  const put = await fetch(at, { method: "PUT", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ routine: { title, exercises } }) });
  if (!put.ok) return refused(put);
  const [, saved] = await get().catch(() => []);
  return json({ routine: saved || { id, title, exercises } });
}

/* The whole routine, edited in the app. had: the routine as the app read it, which must still be what Hevy has.
   edit: the exercises it should have now. from says which one of had it was, so its superset and notes carry over; null means it's new. */
const goodEdit = b => typeof b.title === "string" && b.title.trim() && b.title.length <= 200 && b.had && typeof b.had === "object" && Array.isArray(b.had.exercises) && b.had.exercises.every(e => e && typeof e === "object" && (e.sets == null || (Array.isArray(e.sets) && e.sets.every(s => s && typeof s === "object"))))
  && Array.isArray(b.edit) && b.edit.length > 0 && b.edit.length <= 60 && b.edit.every(e => e && ID.test(e.id) && (e.from === null || (Number.isInteger(e.from) && e.from >= 0 && e.from < b.had.exercises.length)) && within(e.rest, 86400) && Array.isArray(e.sets) && e.sets.length <= 60 && e.sets.every(editedSet))
  && new Set(b.edit.filter(e => e.from !== null).map(e => e.from)).size === b.edit.filter(e => e.from !== null).length;
const editedSet = s => s && TYPES.includes(s.type || "normal") && within(value(s.weight_kg), 5000) && [s.reps, s.duration_seconds, s.distance_meters, s.custom_metric].every(v => within(value(v), 1e6)) && (s.rep_range == null || (typeof s.rep_range === "object" && within(value(s.rep_range.start), 10000) && within(value(s.rep_range.end), 10000)));
export function rebuilt(b) {
  const was = b.had.exercises.map(tidy), pairs = l => l.reduce((n, e) => e.superset_id == null ? n : { ...n, [e.superset_id]: (n[e.superset_id] || 0) + 1 }, {});
  const exercises = b.edit.map(e => ({ exercise_template_id: e.id, superset_id: e.from === null ? null : was[e.from].superset_id, rest_seconds: value(e.rest), notes: e.from === null ? null : was[e.from].notes, sets: e.sets.map(tidySet) }));
  /* one exercise left on its own isn't a superset any more */
  const then = pairs(was), now = pairs(exercises);
  exercises.forEach(e => { if (e.superset_id != null && now[e.superset_id] === 1 && then[e.superset_id] > 1) e.superset_id = null; });
  return exercises;
}
async function rewrite(url, b, env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ error: "signed-out" }, 401);
  const id = url.searchParams.get("id") || "";
  if (!ID.test(id) || !goodEdit(b)) return json({ error: "routine" }, 400);
  const at = api(env) + "/v1/routines/" + id, headers = { authorization: "Bearer " + s.a };
  const get = async () => { const r = await fetch(at, { headers }); if (!r.ok) return [r]; const o = await r.json(), q = o.routine || o; return [r, Array.isArray(q) ? q[0] : q]; };
  const [r, now] = await get();
  if (!r.ok) return refused(r);
  const title = b.title.trim(), exercises = rebuilt(b), same = (t, l) => !!now && JSON.stringify([now.title, (now.exercises || []).map(tidy)]) === JSON.stringify([t, l]);
  /* an earlier try got through without its answer getting back */
  if (same(title, exercises)) return json({ routine: now });
  if (!same(b.had.title, b.had.exercises.map(tidy))) return json({ error: "changed" }, 409);
  const put = await fetch(at, { method: "PUT", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ routine: { title, ...(now.notes ? { notes: now.notes } : {}), exercises } }) });
  if (!put.ok) return refused(put);
  const [, saved] = await get().catch(() => []);
  return json({ routine: saved || { ...now, title, exercises } });
}
/* one routine, with everything Hevy has on it, for editing */
async function routine(url, env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]), id = url.searchParams.get("id") || "";
  if (!s) return json({ error: "signed-out" }, 401);
  if (!ID.test(id)) return json({ error: "routine" }, 400);
  const r = await fetch(api(env) + "/v1/routines/" + id, { headers: { authorization: "Bearer " + s.a } });
  if (!r.ok) return refused(r);
  const o = await r.json(), q = o.routine || o;
  return json({ routine: Array.isArray(q) ? q[0] : q });
}

/* iPhones only play a video if the server can send it in pieces, which the file store may not do by itself */
async function video(request, env) {
  const r = await env.ASSETS.fetch(new Request(request.url, { method: request.method })), m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  const h = new Headers(r.headers); h.set("accept-ranges", "bytes");
  if (r.status !== 200 || request.method !== "GET" || !m || !(m[1] || m[2])) return new Response(r.body, { status: r.status, headers: h });
  const all = await r.arrayBuffer(), n = all.byteLength, from = m[1] ? +m[1] : Math.max(0, n - m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  h.delete("content-length");
  if (from > to) { h.set("content-range", "bytes */" + n); return new Response(null, { status: 416, headers: h }); }
  h.set("content-range", `bytes ${from}-${to}/${n}`);
  return new Response(all.slice(from, to + 1), { status: 206, headers: h });
}

/* The test copy wears a beta tag: its own icons, and "- Beta" after its name. Only wrangler.jsonc's env.test sends these pages here, so the live app never shows it.
   The file store's ETag is dropped both ways, because it describes the page before these changes. */
const PAGES = ["/", "/index.html", "/privacy", "/privacy.html", "/manifest.webmanifest"];
export const beta = s => s.replace(/icon-(180|512)\.png(\?v=\d+)?/g, "icon-beta-$1.png").replace(/icon\.svg(\?v=\d+)?/g, "icon-beta.svg")
  .replace("</title>", " - Beta</title>").replace(/"((?:short_)?name)":"([^"]*)"/g, '"$1":"$2 - Beta"');
async function page(request, env) {
  const ask = new Headers(request.headers); ["if-none-match", "if-modified-since", "range"].forEach(k => ask.delete(k));
  const r = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: ask, redirect: "manual" }));
  if (r.status !== 200) return r;
  const h = new Headers(r.headers); ["etag", "last-modified", "content-length"].forEach(k => h.delete(k)); h.set("cache-control", "no-cache");
  return new Response(request.method === "HEAD" ? null : beta(await r.text()).replace("<html ", `<html data-version="${env.BETA_VERSION || ""}" data-updated="${env.DEPLOYED?.timestamp || ""}" `), { headers: h });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname, ck = cookies(request), from = request.headers.get("sec-fetch-site");
    if (p.startsWith("/videos/")) return video(request, env);
    if (env.TEST_COPY && PAGES.includes(p) && /^(GET|HEAD)$/.test(request.method)) return page(request, env);
    if (!p.startsWith("/api/") && !p.startsWith("/oauth/")) return env.ASSETS.fetch(request);
    if (!env.HEVY_CLIENT_SECRET) return p === "/api/session" ? json({ connected: false, setup: true }) : json({ error: "The Hevy secret hasn't been set in Cloudflare yet." }, 503);
    try {
      if (p.startsWith("/api/") && from && from !== "same-origin") return json({ error: "origin" }, 403);
      if (p === "/api/logout" && request.method === "POST") return json({ ok: true }, 200, [set(COOKIE, "", 0)]);
      if (p === "/api/session" && request.method === "POST") {
        const r = await session(env, ck, url.searchParams.has("fresh"));
        if (env.TEST_COPY) r.headers.set("x-test-copy", "1"); /* lets the page label itself, so it's never mistaken for the live app */
        return r;
      }
      if (p === "/api/routine" && request.method === "POST") return await (url.searchParams.has("id") ? change(url, request, env, ck) : create(request, env, ck));
      if (p === "/api/claim" && request.method === "POST") return await claim(request, env);
      if (request.method !== "GET") return json({ error: "method" }, 405);
      if (p === "/api/manifest") return await manifest(url, env);
      if (p === "/oauth/login") return await login(url, env);
      if (p === "/oauth/callback") return await callback(url, env, ck);
      if (p === "/api/pro") return await pro(env, ck);
      if (p === "/api/routine") return await routine(url, env, ck);
      if (READS[p]) return await read(url, env, ck);
      return json({ error: "not found" }, 404);
    } catch (e) {
      return p.startsWith("/oauth/") ? go("/#connect-failed") : json({ error: "hevy" }, 502);
    }
  }
};
