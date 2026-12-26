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
test("a sign-in headed for the Home Screen waits in the address, and can be taken for an hour", async () => {
  const { run, open, seal } = await setup(), state = jar(await run("/oauth/login?add=1"))["__Host-primed-state"]; assert.match(state, /^add-/);
  global.fetch = async () => Response.json({ access_token: "AAA", refresh_token: "RRR", expires_in: 3600, user_id: "u", username: "jo" });
  const r = await run("/oauth/callback?code=c&state=" + state, { headers: { cookie: "__Host-primed-state=" + state } }), to = r.headers.get("location"), k = new URL(to, "https://x.dev").searchParams.get("k");
  assert.ok(!to.includes("AAA")); assert.equal(jar(r)["__Host-primed"], "");
  const claim = k => run("/api/claim", { method: "POST", body: JSON.stringify({ k }) }), c = await claim(k), s = await open(env, jar(c)["__Host-primed"]);
  assert.equal(s.r, "RRR"); assert.equal(s.h, undefined);
  assert.equal((await claim(await seal(env, { a: "a", r: "r", h: Date.now() - 1 }))).status, 410); assert.equal((await claim(jar(c)["__Host-primed"])).status, 410); assert.equal((await claim("junk")).status, 410);
  const e = { ...env, ASSETS: { fetch: () => Response.json({ name: "G", icons: [{ src: "i.png" }] }) } }, m = async q => (await run("/api/manifest" + q, {}, e)).json();
  assert.equal((await m("?k=" + k + "&t=5")).start_url, "/?k=" + k + "&t=5"); assert.equal((await m("?k=//evil&t=5")).start_url, "/");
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
test("only the test copy wears the beta icon and name", async () => {
  const { run } = await setup(), fs = require("node:fs"), file = { "/": "index.html", "/manifest.webmanifest": "manifest.webmanifest" }, seen = [];
  const e = { ...env, ASSETS: { fetch: r => { seen.push(r.headers.get("if-none-match")); return new Response(fs.readFileSync("public/" + file[new URL(r.url).pathname], "utf8"), { headers: { etag: "x", "x-kept": "1" } }); } } }, t = { ...e, TEST_COPY: "yes", BETA_VERSION: "0.60", DEPLOYED: { timestamp: "2026-12-23T03:00:00.000Z" } };
  assert.doesNotMatch(await (await run("/", {}, e)).text() + JSON.stringify(await (await run("/api/manifest", {}, e)).json()), /beta/i);
  seen.length = 0; const r = await run("/", { headers: { "if-none-match": "x" } }, t), html = await r.text();
  assert.match(html, /<title>Gradatim\+ for Hevy - Beta<\/title>/); assert.match(html, /<html data-version="0\.60" data-updated="2026-12-23T03:00:00\.000Z" lang="en">/); assert.match(html, /href="icon-beta\.svg"/); assert.match(html, /href="icon-beta-180\.png"/);
  assert.deepEqual([seen[0], r.headers.get("etag"), r.headers.get("x-kept")], [null, null, "1"]);
  for (const p of ["/manifest.webmanifest", "/api/manifest"]) { const m = await (await run(p, {}, t)).json(); assert.deepEqual([m.name, m.short_name], ["Gradatim+ for Hevy - Beta", "Gradatim+ - Beta"]); m.icons.forEach(i => assert.ok(fs.existsSync("public/" + i.src.replace(/^\//, "")) && /beta/.test(i.src))); }
});

test("measurements pass through, and a missing permission is told apart from a fault", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: Date.now() + 36e5, u: "u", n: "jo" }) }, hit = [];
  global.fetch = async u => { hit.push(u); return Response.json({ page: 1, page_count: 1, body_measurements: [] }); };
  assert.equal((await run("/api/measurements", { headers: ck })).status, 200); assert.deepEqual(hit, ["https://api.hevyapp.com/v1/body_measurements?page=1&pageSize=10"]);
  global.fetch = async () => new Response("", { status: 403 }); const r = await run("/api/measurements", { headers: ck }); assert.equal(r.status, 403); assert.equal((await r.json()).error, "scope");
});

/* ---------- editing a routine ---------- */
const PLAN = () => ({ id: "r1", title: "Push", folder_id: 3, notes: "Go steady", exercises: [
  { index: 0, title: "Bench", exercise_template_id: "bench", supersets_id: 2, rest_seconds: "120", notes: "Elbows in", sets: [{ index: 0, type: "warmup", weight_kg: 75, reps: 10 }, { index: 1, type: "normal", weight_kg: 65, reps: 8 }, { index: 2, type: "normal", weight_kg: 75, reps: 8 }, { index: 3, type: "normal", weight_kg: 75, reps: null, rep_range: { start: 6, end: 8 } }] },
  { index: 1, title: "Plank", exercise_template_id: "plank", supersets_id: null, rest_seconds: 0, notes: "", sets: [{ index: 0, type: "normal", duration_seconds: 60 }] }] });
test("a new weight moves only the top working sets, and everything else goes back as it was", async () => {
  const { edit } = await setup(), { body, before } = edit(PLAN(), [{ i: 0, id: "bench", kg: 77.5, reps: 7 }]), [b, p] = body.routine.exercises;
  assert.deepEqual(b.sets.map(s => [s.type, s.weight_kg, s.reps]), [["warmup", 75, 10], ["normal", 65, 8], ["normal", 77.5, 7], ["normal", 77.5, null]]);
  assert.deepEqual(b.sets[3].rep_range, { start: 6, end: 8 }); assert.deepEqual([b.superset_id, b.rest_seconds, b.notes], [2, 120, "Elbows in"]);
  assert.deepEqual([p.superset_id, p.rest_seconds, p.notes, p.sets[0].duration_seconds], [null, 0, null, 60]);
  assert.deepEqual([body.routine.title, body.routine.notes, "folder_id" in body.routine, "supersets_id" in b, "index" in b.sets[0]], ["Push", "Go steady", false, false, false]);
  assert.equal(before[0].sets[2].weight_kg, 75);
});
test("a swap keeps the sets, and restoring it puts back exactly what was there", async () => {
  const { edit } = await setup(), a = edit(PLAN(), [{ i: 0, id: "bench", to: "machine", kg: 60 }]), m = a.body.routine.exercises[0];
  assert.deepEqual([m.exercise_template_id, m.superset_id, m.rest_seconds, m.sets.map(s => s.weight_kg)], ["machine", 2, 120, [null, 60, 60, 60]]);
  const back = edit(a.body.routine, [{ i: 0, id: "machine", restore: a.before[0] }]);
  assert.deepEqual(back.body, edit(PLAN(), []).body);
  assert.equal(edit(PLAN(), [{ i: 1, id: "bench", kg: 80 }]), null); assert.equal(edit(PLAN(), [{ i: 9, id: "bench", kg: 80 }]), null);
});
test("sets with no weight take the new one, and assisted lifts go by the least help", async () => {
  const { edit } = await setup(), kg = (sets, c) => edit({ title: "x", exercises: [{ exercise_template_id: "a", sets }] }, [{ i: 0, id: "a", ...c }]).body.routine.exercises[0].sets.map(s => s.weight_kg);
  assert.deepEqual(kg([{ type: "normal", weight_kg: null }, { type: "normal" }], { kg: 20 }), [20, 20]);
  assert.deepEqual(kg([{ type: "normal", weight_kg: 40 }, { type: "normal", weight_kg: 30 }], { kg: 25, help: true }), [40, 25]);
});
test("a routine is read, changed, written and read back", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: 9e15, u: "u" }) }, hit = []; let now = PLAN();
  const post = (id, changes, h = {}) => run("/api/routine?id=" + id, { method: "POST", headers: { ...ck, ...h }, body: JSON.stringify({ changes }) });
  global.fetch = async (u, o = {}) => { hit.push([o.method || "GET", u, o.headers.authorization]); if (o.method === "PUT") { now = { ...now, ...JSON.parse(o.body).routine }; return Response.json({}); } return Response.json({ routine: now }); };
  const r = await post("r1", [{ i: 0, id: "bench", kg: 80, reps: 6 }]), o = await r.json(), at = "https://api.hevyapp.com/v1/routines/r1";
  assert.equal(r.status, 200); assert.equal(o.routine.exercises[0].sets[2].weight_kg, 80); assert.equal(o.before[0].sets[2].weight_kg, 75); assert.deepEqual(hit, [["GET", at, "Bearer tok"], ["PUT", at, "Bearer tok"], ["GET", at, "Bearer tok"]]);
  hit.length = 0;
  assert.equal((await post("r1", [{ i: 0, id: "other", kg: 80 }])).status, 409); assert.equal(hit.filter(h => h[0] === "PUT").length, 0);
  hit.length = 0;
  for (const bad of [[], [{ i: 0, id: "bench" }], [{ i: 0, id: "bench", kg: -5 }], [{ i: 0, id: "bench", kg: "80" }], [{ i: 0, id: "bench", kg: 80, reps: 1.5 }], [{ i: 0, id: "bench", to: "../x" }], [null]]) assert.equal((await post("r1", bad)).status, 400);
  assert.equal((await post("..%2Fworkouts", [{ i: 0, id: "bench", kg: 80 }])).status, 400); assert.equal((await post("r1", [{ i: 0, id: "bench", kg: 80 }], { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await run("/api/routine?id=r1", { method: "POST", body: "{}" })).status, 401); assert.equal(hit.length, 0);
  global.fetch = async (u, o = {}) => o.method === "PUT" ? new Response("", { status: 403 }) : Response.json({ routine: now });
  const no = await post("r1", [{ i: 0, id: "bench", kg: 80 }]); assert.equal(no.status, 403); assert.equal((await no.json()).error, "scope");
});
test("videos can be sent in pieces, which iPhones need", async () => {
  const { run } = await setup(), e = { ...env, ASSETS: { fetch: r => r.url.endsWith("/home.mp4") ? new Response("0123456789", { headers: { "content-type": "video/mp4" } }) : new Response("", { status: 404 }) } };
  const ask = (range, f = "home") => run(`/videos/${f}.mp4`, range ? { headers: { range } } : {}, e);
  for (const [range, text, says] of [["bytes=0-1", "01", "bytes 0-1/10"], ["bytes=7-", "789", "bytes 7-9/10"], ["bytes=-2", "89", "bytes 8-9/10"], ["bytes=5-99", "56789", "bytes 5-9/10"]]) {
    const r = await ask(range); assert.equal(r.status, 206); assert.equal(await r.text(), text); assert.equal(r.headers.get("content-range"), says); assert.equal(r.headers.get("content-type"), "video/mp4");
  }
  assert.equal((await ask("bytes=10-")).status, 416); assert.equal((await ask()).status, 200); assert.equal((await ask("bytes=0-1", "today")).status, 404);
});

test("a key Hevy stops accepting early can be renewed on request", async () => {
  const { run, seal, open } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "old", r: "r1", x: Date.now() + 36e5, u: "u", n: "jo" }) }; let asked = 0;
  global.fetch = async () => { asked++; return Response.json({ access_token: "new", refresh_token: "r2", expires_in: 3600 }); };
  await run("/api/session", { method: "POST", headers: ck }); assert.equal(asked, 0);
  const r = await run("/api/session?fresh=1", { method: "POST", headers: ck }), c = /__Host-primed=([^;]+)/.exec(r.headers.get("set-cookie"))[1];
  assert.equal(asked, 1); assert.equal((await open(env, c)).a, "new");
  global.fetch = async () => Response.json({}); const bad = await run("/api/session?fresh=1", { method: "POST", headers: ck });
  assert.equal(bad.status, 503); assert.equal(bad.headers.get("set-cookie"), null);
});

test("a weight can go on only the top set, or only the back-off sets", async () => {
  const { edit } = await setup(), kg = c => { const r = edit(PLAN(), c); return r && r.body.routine.exercises[0].sets.map(s => s.weight_kg); }, was = PLAN().exercises[0].sets.map(s => s.weight_kg);
  assert.deepEqual(kg([{ i: 0, id: "bench", kg: 70, sets: [1] }]), was.map((v, i) => i === 1 ? 70 : v));
  assert.deepEqual(kg([{ i: 0, id: "bench", kg: 70, sets: [1] }, { i: 0, id: "bench", kg: 80, sets: [2, 3] }]).slice(0, 3), [75, 70, 80]);
  assert.equal(kg([{ i: 0, id: "bench", kg: 70, sets: [0] }]), null); assert.equal(kg([{ i: 0, id: "bench", kg: 70, sets: [40] }]), null);
});

test("a new routine is checked, added and handed back", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: 9e15, u: "u" }) }, hit = [];
  const post = (b, h = ck) => run("/api/routine", { method: "POST", headers: h, body: JSON.stringify(b) }), good = { title: " Push ", exercises: [{ id: "bench", sets: [{ type: "normal", weight_kg: 60, reps: 8 }] }] };
  global.fetch = async (u, o = {}) => { hit.push([o.method || "GET", u]); return Response.json({ routine: [{ id: "new1", ...JSON.parse(o.body).routine }] }, { status: 201 }); };
  const r = await post(good), o = await r.json(); assert.equal(r.status, 200); assert.equal(o.routine.id, "new1"); assert.equal(o.routine.title, "Push"); assert.equal(o.routine.folder_id, null); assert.equal(o.routine.exercises[0].sets[0].weight_kg, 60);
  assert.deepEqual(hit, [["POST", "https://api.hevyapp.com/v1/routines"]]); hit.length = 0;
  for (const bad of [{}, { ...good, title: " " }, { ...good, exercises: [] }, { title: "x", exercises: [{ id: "../x", sets: [{ type: "normal" }] }] }, { title: "x", exercises: [{ id: "a", sets: [{ type: "odd" }] }] }, { title: "x", exercises: [{ id: "a", sets: [{ type: "normal", reps: "8" }] }] }]) assert.equal((await post(bad)).status, 400);
  assert.equal((await post(good, {})).status, 401); assert.equal(hit.length, 0);
  global.fetch = async () => Response.json({ error: "routine-limit-exceeded" }, { status: 403 }); assert.equal((await (await post(good)).json()).error, "limit");
  global.fetch = async () => Response.json({ error: "no" }, { status: 403 }); assert.equal((await (await post(good)).json()).error, "scope");
  global.fetch = async (u, o = {}) => o.method === "POST" ? new Response("", { status: 201 }) : Response.json({ routines: [{ id: "old", title: "Push", created_at: "2026-01-01" }, { id: "new2", title: "Push", created_at: "2026-12-01" }] });
  assert.equal((await (await post(good)).json()).routine.id, "new2");
});

test("a new routine can take an old one's place, but only if the old one is as it was shown", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: 9e15, u: "u" }) }, hit = []; let now = { ...PLAN(), id: "r1" };
  const ids = PLAN().exercises.map(e => e.exercise_template_id), body = { title: "Arms", exercises: [{ id: "curl", sets: [{ type: "normal", reps: 12 }] }], had: { title: "Push", ids } };
  const post = (b, id = "r1") => run("/api/routine?id=" + id, { method: "POST", headers: ck, body: JSON.stringify(b) });
  global.fetch = async (u, o = {}) => { hit.push(o.method || "GET"); if (o.method === "PUT") { now = { id: "r1", ...JSON.parse(o.body).routine }; return Response.json({}); } return Response.json({ routine: now }); };
  for (const [b, code] of [[{ ...body, had: { title: "Pushy", ids } }, 409], [{ ...body, had: { title: "Push", ids: ["bench"] } }, 409], [{ ...body, exercises: [] }, 400], [{ ...body, had: { title: "Push" } }, 400]]) assert.equal((await post(b)).status, code);
  assert.ok(!hit.includes("PUT")); const r = await post(body), o = await r.json();
  assert.equal(r.status, 200); assert.deepEqual([o.routine.id, o.routine.title, o.routine.exercises.map(e => e.exercise_template_id)], ["r1", "Arms", ["curl"]]);
});
test("only whether someone has Hevy Pro is passed on from their profile", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: Date.now() + 36e5, u: "u", n: "jo" }) }, hit = [], ask = async o => { global.fetch = async u => { hit.push(u); return Response.json(o); }; return (await run("/api/pro", { headers: ck })).json(); };
  assert.deepEqual(await ask({ data: { id: "u", name: "Jo", is_pro: true } }), { pro: true }); assert.deepEqual(await ask({ data: { is_pro: false } }), { pro: false }); assert.deepEqual(await ask({ data: { id: "u" } }), { pro: null }); assert.equal(hit[0], "https://api.hevyapp.com/v1/user/info");
  global.fetch = async () => new Response("", { status: 403 }); assert.equal((await run("/api/pro", { headers: ck })).status, 403); assert.equal((await run("/api/pro")).status, 401);
});

test("a whole routine is saved only if Hevy still has what was read, and a repeat of the same save is harmless", async () => {
  const { run, seal } = await setup(), ck = { cookie: "__Host-primed=" + await seal(env, { a: "tok", r: "r", x: Date.now() + 36e5, u: "u", n: "jo" }) }; let now = PLAN(), puts = [];
  global.fetch = async (u, o = {}) => { if (o.method === "PUT") { puts.push(JSON.parse(o.body).routine); now = { ...now, ...puts.at(-1) }; return Response.json({}); } return Response.json({ routine: now }); };
  const post = b => run("/api/routine?id=r1", { method: "POST", headers: ck, body: JSON.stringify(b) });
  const had = (await (await run("/api/routine?id=r1", { headers: ck })).json()).routine; assert.equal(had.exercises[0].notes, "Elbows in");
  const body = { had, title: "Push A", edit: [{ from: 1, id: "plank", rest: 60, sets: [{ type: "normal", duration_seconds: 45 }] }, { from: 0, id: "bench", rest: 120, sets: had.exercises[0].sets }, { from: null, id: "dip", rest: null, sets: [{ type: "normal", reps: 10 }] }] };
  assert.equal((await post(body)).status, 200); assert.equal(puts.length, 1); assert.deepEqual([puts[0].title, puts[0].notes, puts[0].exercises.map(e => e.exercise_template_id), puts[0].exercises[1].notes], ["Push A", "Go steady", ["plank", "bench", "dip"], "Elbows in"]);
  assert.equal((await post(body)).status, 200); assert.equal(puts.length, 1);
  now = PLAN(); now.exercises[0].sets[2].weight_kg = 90; assert.equal((await post(body)).status, 409); assert.equal(puts.length, 1);
  for (const bad of [{ edit: [] }, { title: " " }, { had: null }, { edit: [{ ...body.edit[0], from: 7 }] }, { edit: [body.edit[0], body.edit[0]] }, { edit: [{ ...body.edit[0], id: "../x" }] }, { edit: [{ ...body.edit[0], sets: [{ type: "normal", reps: -1 }] }] }]) assert.equal((await post({ ...body, ...bad })).status, 400);
  assert.equal((await run("/api/routine?id=r1")).status, 401); assert.equal((await run("/api/routine?id=..%2Fx", { headers: ck })).status, 400);
});
test("each set gets its own reps, and a range moves only as a range", async () => {
  const { edit } = await setup(), R = sets => ({ title: "T", exercises: [{ exercise_template_id: "bench", sets }] }), go = (sets, aims) => { const o = edit(R(sets), [{ i: 0, id: "bench", kg: 65, aims }]); return o && o.body.routine.exercises[0].sets; };
  const two = [{ type: "warmup", weight_kg: 20, reps: 10 }, { type: "normal", weight_kg: 60, reps: 9 }, { type: "normal", weight_kg: 60, reps: 7 }];
  assert.deepEqual(go(two, [12, 10]).map(s => [s.weight_kg, s.reps]), [[20, 10], [65, 12], [65, 10]]); assert.deepEqual(go(two, [null, 10]).map(s => s.reps), [10, 9, 10]);
  assert.equal(go(two, [12]), null); assert.equal(go(two, [[8, 12], 10]), null);
  assert.deepEqual(go([{ type: "normal", weight_kg: 60, reps: null, rep_range: { start: 8, end: 12 } }], [[9, 13]])[0].rep_range, { start: 9, end: 13 });
});
