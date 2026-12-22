/* Primed's backend. It signs people in with Hevy and passes read-only requests on. It has no database:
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
  const state = b64(crypto.getRandomValues(new Uint8Array(24)));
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
  const s = await seal(env, { a: t.access_token, r: t.refresh_token, x: expiry(t), u: String(t.user_id || ""), n: String(t.username || "").slice(0, 60) });
  if (s.length > 3900) return go("/#connect-failed", [clear]);
  return go("/#home", [clear, set(COOKIE, s, DAYS * 86400)]);
}
/* Says who is signed in, and is the only place tokens are refreshed, because each refresh token works once.
   The page calls it on its own before reading anything, never at the same time as another copy of itself. */
async function session(env, ck) {
  const s = ck[COOKIE] && await open(env, ck[COOKIE]);
  if (!s) return json({ connected: false }, 200, ck[COOKIE] ? [set(COOKIE, "", 0)] : []);
  const me = { connected: true, user: s.u, name: s.n };
  if (s.x - Date.now() > 6e5) return json(me);
  const r = await token(env, { grant_type: "refresh_token", refresh_token: s.r });
  if (r.status === 400 || r.status === 401 || r.status === 403) return json({ connected: false, ended: true }, 200, [set(COOKIE, "", 0)]);
  if (!r.ok) return json({ error: "hevy" }, 503);
  const t = await r.json();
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
  return json({ error: r.status === 429 ? "busy" : r.status === 401 ? "signed-out" : r.status === 404 ? "none" : r.status === 403 ? "scope" : "hevy" }, [401, 403, 404, 429].includes(r.status) ? r.status : 502);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname, ck = cookies(request), from = request.headers.get("sec-fetch-site");
    if (!p.startsWith("/api/") && !p.startsWith("/oauth/")) return env.ASSETS.fetch(request);
    if (!env.HEVY_CLIENT_SECRET) return p === "/api/session" ? json({ connected: false, setup: true }) : json({ error: "The Hevy secret hasn't been set in Cloudflare yet." }, 503);
    try {
      if (p.startsWith("/api/") && from && from !== "same-origin") return json({ error: "origin" }, 403);
      if (p === "/api/logout" && request.method === "POST") return json({ ok: true }, 200, [set(COOKIE, "", 0)]);
      if (p === "/api/session" && request.method === "POST") {
        const r = await session(env, ck);
        if (env.TEST_COPY) r.headers.set("x-test-copy", "1"); /* lets the page label itself, so it's never mistaken for the live app */
        return r;
      }
      if (request.method !== "GET") return json({ error: "method" }, 405);
      if (p === "/oauth/login") return await login(url, env);
      if (p === "/oauth/callback") return await callback(url, env, ck);
      if (READS[p]) return await read(url, env, ck);
      return json({ error: "not found" }, 404);
    } catch (e) {
      return p.startsWith("/oauth/") ? go("/#connect-failed") : json({ error: "hevy" }, 502);
    }
  }
};
