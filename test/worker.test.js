const test = require("node:test"), assert = require("node:assert");
const env = { HEVY_CLIENT_ID: "id", HEVY_CLIENT_SECRET: "shh", ASSETS: { fetch: () => new Response("asset") } };
const req = (p, o = {}) => new Request("https://x.dev" + p, o);
const jar = r => Object.fromEntries(r.headers.getSetCookie().map(c => { const [a] = c.split(";"), i = a.indexOf("="); return [a.slice(0, i), a.slice(i + 1)]; }));
const setup = async () => { const m = await import("../src/worker.js"); return { ...m, run: (p, o, e = env) => m.default.fetch(req(p, o), e) }; };

test("sign-in sends a random state and the right address", async () => {
  const { run } = await setup(), r = await run("/oauth/login"), u = new URL(r.headers.get("location"));
  assert.equal(u.origin + u.pathname, "https://hevy.com/oauth/authorize"); assert.equal(u.searchParams.get("redirect_uri"), "https://x.dev/oauth/callback");
  assert.equal(u.searchParams.get("state"), jar(r)["__Host-primed-state"]); assert.ok(!r.headers.get("location").includes("shh"));
});
test("a forged callback is refused without calling Hevy", async () => {
  const { run } = await setup(); global.fetch = () => assert.fail("called Hevy");
  assert.match((await run("/oauth/callback?code=a&state=b")).headers.get("location"), /expired/);
  assert.match((await run("/oauth/callback?error=access_denied&state=b", { headers: { cookie: "__Host-primed-state=b" } })).headers.get("location"), /declined/);
});
test("callback seals the tokens", async () => {
  const { run, open } = await setup(); global.fetch = async (u, o) => { assert.equal(o.body.get("client_secret"), "shh"); return Response.json({ access_token: "AAA", refresh_token: "RRR", expires_in: 3600, user_id: "u", username: "jo" }); };
  const r = await run("/oauth/callback?code=c&state=s", { headers: { cookie: "__Host-primed-state=s" } }), c = jar(r)["__Host-primed"];
  assert.ok(!c.includes("AAA")); assert.equal((await open(env, c)).a, "AAA"); assert.equal(await open({ HEVY_CLIENT_SECRET: "other" }, c), null);
  r.headers.getSetCookie().forEach(x => assert.match(x, /HttpOnly; Secure; SameSite=Lax/));
});
test("refresh, revoked and Hevy down", async () => {
  const { run, seal, open } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "old", r: "r1", x: 0, u: "u", n: "jo" }) }, ask = () => run("/api/session", { method: "POST", headers: ck });
  global.fetch = async () => Response.json({ access_token: "new", refresh_token: "r2", expires_in: 3600 });
  let r = await ask(); assert.deepEqual(await r.json(), { connected: true, user: "u", name: "jo" }); assert.equal((await open(env, jar(r)["__Host-primed"])).r, "r2");
  global.fetch = async () => new Response("", { status: 400 }); r = await ask(); assert.equal((await r.json()).ended, true); assert.equal(jar(r)["__Host-primed"], "");
  global.fetch = async () => new Response("", { status: 500 }); r = await ask(); assert.equal(r.status, 503); assert.equal(r.headers.getSetCookie().length, 0);
});
test("reads are limited to the listed paths, methods and pages", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: 9e15, u: "u" }) }; let hit;
  global.fetch = async (u, o) => { hit = [u, o.headers.authorization]; return Response.json({}); };
  assert.equal((await run("/api/workouts?page=2&pageSize=999", { headers: ck })).status, 200); assert.deepEqual(hit, ["https://api.hevyapp.com/v1/workouts?page=2&pageSize=10", "Bearer tok"]);
  assert.equal((await run("/api/workouts")).status, 401); assert.equal((await run("/api/user", { headers: ck })).status, 404); assert.equal((await run("/api/workouts?page=0", { headers: ck })).status, 400);
  assert.equal((await run("/api/events?since=junk", { headers: ck })).status, 400); assert.equal((await run("/api/workouts", { method: "POST", headers: ck })).status, 405);
  assert.equal((await run("/api/workouts", { headers: { ...ck, "sec-fetch-site": "cross-site" } })).status, 403);
  global.fetch = async () => new Response("", { status: 429 }); assert.equal((await run("/api/workouts", { headers: ck })).status, 429);
});
test("says so when the secret is missing", async () => { const { run } = await setup(); assert.equal((await (await run("/api/session", { method: "POST" }, { ...env, HEVY_CLIENT_SECRET: "" })).json()).setup, true); });
test("only the test copy labels itself", async () => { const { run } = await setup(), ask = e => run("/api/session", { method: "POST" }, e); assert.equal((await ask(env)).headers.get("x-test-copy"), null); assert.equal((await ask({ ...env, TEST_COPY: "yes" })).headers.get("x-test-copy"), "1"); });

test("measurements pass through, and a missing permission is told apart from a fault", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: Date.now() + 36e5, u: "u", n: "jo" }) }, hit = [];
  global.fetch = async u => { hit.push(u); return Response.json({ page: 1, page_count: 1, body_measurements: [] }); };
  assert.equal((await run("/api/measurements", { headers: ck })).status, 200); assert.deepEqual(hit, ["https://api.hevyapp.com/v1/body_measurements?page=1&pageSize=10"]);
  global.fetch = async () => new Response("", { status: 403 }); const r = await run("/api/measurements", { headers: ck }); assert.equal(r.status, 403); assert.equal((await r.json()).error, "scope");
});
