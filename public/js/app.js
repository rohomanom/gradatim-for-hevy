/* Screens. Nothing but the sign-in page is shown until someone has signed in with Hevy. After that this reads their data in Hevy's shape,
   asks engine.js for the answers and draws them. Choices are kept in this browser only. */
{
  const E = Engine, T = Trends, $ = (s, r = document) => r.querySelector(s), view = $("#view");
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BASE = "primed-v1";
  let D, tpl, lifts, bests, KEY;
  /* who: null until signed in, then {user, name}. gate: what the sign-in page offers: "checking", "ready", "retry" or "closed" */
  let who = null, gate = "checking", busy = "", trouble = "", bye = "";
  const num = v => String(Math.round(v * 100) / 100), LB = 2.20462;
  /* weights are kept in kg and shown in the person's unit */
  const wt = kg => S.unit === "lb" ? num(Math.round(kg * LB * 2) / 2) + " lb" : num(kg) + " kg";
  /* bodyweight and changes in it keep their decimals, where wt() rounds pounds to what a bar can hold */
  const mass = (kg, dp = 1) => { const f = 10 ** (S.unit === "lb" ? 1 : dp); return num(Math.round(kg * (S.unit === "lb" ? LB : 1) * f) / f) + " " + S.unit; };
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  const date = t => new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const ago = t => { const n = E.daysAgo(t, Date.now()); return n === 0 ? "today" : n === 1 ? "yesterday" : n + " days ago"; };

  /* ---------- saved choices ---------- */
  const cleanLog = l => (Array.isArray(l) ? l : []).filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.d) && Array.isArray(e.days)).map(e => ({ d: e.d, days: Split.clean(e.days) })).sort((a, b) => a.d < b.d ? -1 : 1);
  /* a half-finished setup, kept so closing the page doesn't lose it */
  const cleanDraft = q => q && Array.isArray(q.days) ? { step: q.step === 2 ? 2 : 1, days: Split.clean(q.days), off: Split.clean(q.off), again: !!q.again } : null;
  let S;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  /* switch to a set of workouts, with the choices saved for that person */
  function use(data, key) {
    D = Hevy.withRepeats(data); KEY = key;
    tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
    lifts = E.lifts(D.workouts); bests = E.bests(lifts);
    S = { split: [], set: false, draft: null, bw: null, unit: null, call: "", phase: null, goal: null };
    try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; S = { ...S, ...o, split: cleanLog(o.split), draft: cleanDraft(o.draft) }; if (!T.PHASES[S.phase]) S.phase = null; } catch (e) {}
    if (!S.unit) S.unit = E.looksLikePounds(D.workouts) ? "lb" : "kg";
  }

  const days = () => E.splitAt(S.split, E.ymd(Date.now()));
  /* what to train next */
  function state() {
    const now = Date.now(), rec = E.recovery(D.workouts, tpl, {}, now);
    return { rec, ...E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days: days(), rec, now }) };
  }
  const alertBar = () => trouble ? `<p class="alert" role="status">${esc(trouble)} <button type="button" id="retry">Try again</button></p>` : "";
  /* when it last read Hevy (tap to read again), and the way to Settings */
  const tools = () => `<div class="tools"><button type="button" class="sync${busy ? " on" : ""}" id="resync" aria-label="Check for new workouts, last checked at ${clock(D.synced)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/></svg><span>${busy ? "Updating" : clock(D.synced)}</span></button><a class="gear" href="#settings" aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></a></div>`;
  const top = () => `<div class="top"><span>Primed</span>${D.synced && !inSetup() && !ed ? tools() : `<span id="who">${esc(who.name || "Signed in")}</span>`}</div>${alertBar()}`;
  const page = (title, why, tiles, back = "") => `<div class="in">${top()}<header class="hd">${back}<h1 tabindex="-1">${title}</h1>${why ? `<p class="why">${why}</p>` : ""}</header>${tiles}</div>`;
  const tier = p => p >= E.READY ? "" : p >= 45 ? "mid" : "low";
  const mark = d => `<span class="ti" style="--c:${d.color}"><svg viewBox="0 0 24 24" aria-hidden="true">${Split.ICONS[d.icon][1]}</svg></span>`;
  const pressed = b => `aria-pressed="${!!b}"`;

  /* ---------- home ---------- */
  const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const hello = (h = new Date().getHours()) => h >= 4 && h < 12 ? "Good morning" : h >= 12 && h < 18 ? "Good afternoon" : "Good evening";
  const callMe = () => S.call || who.name || "";
  const length = cm => S.unit === "lb" ? num(Math.round(cm / 2.54 * 10) / 10) + " in" : num(cm) + " cm";
  /* Hevy's measurements, in the order they're listed. Weight has a tile of its own. */
  const PARTS = { fat_percent: ["Body fat", v => num(v) + "%"], lean_mass_kg: ["Lean mass", v => mass(v)], waist: ["Waist", length], chest_cm: ["Chest", length], shoulder_cm: ["Shoulders", length], abdomen: ["Abdomen", length], hips: ["Hips", length], neck_cm: ["Neck", length], left_bicep_cm: ["Left bicep", length], right_bicep_cm: ["Right bicep", length], left_forearm_cm: ["Left forearm", length], right_forearm_cm: ["Right forearm", length], left_thigh: ["Left thigh", length], right_thigh: ["Right thigh", length], left_calf: ["Left calf", length], right_calf: ["Right calf", length] };
  const day = d => new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  /* the newest value and the one before it */
  function reading(k, show) {
    const [a, b] = (D.body || []).filter(x => x[k]);
    if (!a) return null;
    const by = b ? show(Math.abs(Math.round((a[k] - b[k]) * 100) / 100)) : "";
    return { v: a[k], text: show(a[k]), on: day(a.date), was: !b ? "" : a[k] === b[k] ? "Same as " + day(b.date) : (a[k] > b[k] ? "Up " : "Down ") + by + " since " + day(b.date) };
  }
  const weighed = () => { const r = reading("weight_kg", mass); return r ? r.v : null; };
  const bodyweight = () => weighed() || S.bw;
  function home() {
    const s = state(), last = E.newestFirst(D.workouts)[0], L = days();
    const at = s.at, pill = { go: ["", "Train"], rest: ["low", "Recover"], done: ["", "Done today"] }[s.kind];
    const lastDay = last && E.dayOf(last, L, D.routines, tpl), mins = last ? Math.round((new Date(last.end_time) - new Date(last.start_time)) / 6e4) : 0;
    const on = new Set(D.workouts.map(w => E.ymd(w.start_time))), mon = E.monday(Date.now()), td = E.ymd(Date.now()), week = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); return d; }), n = E.streak(D.workouts, Date.now());
    const kg = reading("weight_kg", v => mass(v, 2)), how = pace().how, parts = Object.entries(PARTS).map(([k, [t, f]]) => [t, reading(k, f)]).filter(x => x[1]);
    const row = ([t, r]) => `<div class="rm"><span>${t}<small>${r.was || r.on}</small></span><b>${r.text}</b></div>`;
    return `<div class="in home"><header class="hi"><div><h1 tabindex="-1"><span class="nw">${hello()}${callMe() ? "," : ""}</span>${callMe() ? ` <span>${esc(callMe())}</span>` : ""}</h1><p class="sub">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p></div>${tools()}</header>${alertBar()}
      ${at || !D.routines.length ? '<section class="glass">' : '<a class="glass tap" href="#split">'}<h2 class="label">Today's suggestion</h2>${at ? `<div class="lwr">${mark(at.day)}<div class="val">${s.kind === "rest" ? "Rest or go light" : s.kind === "done" ? "Done for today" : esc(at.day.name)}</div><span class="pill ${pill[0]}">${pill[1]}</span></div><p class="small">${s.kind === "done" ? esc(at.day.name) + " is next. " : ""}${esc(s.why)}</p>` : `<div class="val">Nothing to go on yet</div><p class="small">${D.routines.length ? "Link a Hevy routine to one of your workouts." : "Save a routine in Hevy, or log the same workout twice."}</p>`}${at || !D.routines.length ? "</section>" : "</a>"}
      <div class="two">
        <a class="glass tap" href="#progress"><h2 class="label">Last workout</h2>${last ? `<div class="val">${esc(lastDay ? lastDay.name : last.title)}</div><p class="small">${E.daysAgo(last.start_time, Date.now()) < 2 ? ago(last.start_time)[0].toUpperCase() + ago(last.start_time).slice(1) : ago(last.start_time)}, ${mins} min</p>` : '<div class="val">None yet</div>'}</a>
        ${D.bodyOff ? '<a class="glass tap" href="/oauth/login"><h2 class="label">Weight</h2><p class="small">Hevy isn\'t sharing your measurements yet.</p><p class="more">Sign in again to allow it</p></a>' : `<a class="glass tap" href="#progress"><h2 class="label">Weight</h2>${kg ? `<div class="val">${kg.text}</div><p class="small">${S.goal ? toGoal(kg.v) : kg.was || kg.on}</p>${how ? `<span class="pill ${how[0]}">${PH[S.phase][0]}: ${how[1].toLowerCase()}</span>` : ""}` : '<div class="val">Not logged</div><p class="small">Add it under Measures in Hevy</p>'}</a>`}
      </div>
      ${parts.length ? `<section class="glass"><h2 class="label">Measurements</h2>${parts.slice(0, 4).map(row).join("")}${parts.length > 4 ? `<details class="rest"${openRest ? " open" : ""}><summary>${parts.length - 4} more</summary>${parts.slice(4).map(row).join("")}</details>` : ""}</section>` : ""}
      <a class="glass tap" href="#progress"><h2 class="label">This week</h2><div class="week">${week.map(d => { const k = E.ymd(d); return `<div class="${on.has(k) ? "on" : ""}${k === td ? " now" : ""}">${d.toLocaleDateString("en-GB", { weekday: "short" })}<b>${d.getDate()}</b>${on.has(k) ? '<span class="sr">trained</span>' : ""}</div>`; }).join("")}</div><p class="small">${n ? n + (n === 1 ? " week" : " weeks") + " in a row" : "Train this week to start a streak"}</p></a></div>`;
  }
  let openRest = false;

  /* ---------- phase and goal ---------- */
  const PH = T.PHASES, phaseSeg = () => `<div class="seg wide" role="group" aria-label="Phase">${Object.entries(PH).map(([k, [n]]) => `<button type="button" id="ph-${k}" data-phase="${k}" ${pressed(S.phase === k)}>${n}</button>`).join("")}</div>`;
  const weights = () => T.series(D.body, "weight_kg");
  /* where the weight is heading, against the phase and the goal */
  function pace() {
    const p = weights(), w = T.weekly(p), last = p.length ? p[p.length - 1].v : null;
    return { w, last, how: w && S.phase ? T.verdict(S.phase, w.pct) : null, weeks: w && S.goal ? T.weeksTo(S.goal, last, w.kg) : null };
  }
  const toGoal = kg => { const g = Math.abs(S.goal - kg); return g < 0.05 ? "At your goal" : mass(g) + (kg > S.goal ? " above" : " below") + " your goal"; };

  /* ---------- progress ---------- */
  const SPANS = [[7, "Week"], [30, "Month"], [91, "3 months"], [365, "Year"]], spans = {}, shut = new Set();
  /* opens on the shortest period with enough readings to be worth drawing */
  const spanOf = (k, pts) => spans[k] || (SPANS.slice(1).find(([d]) => T.within(pts, d).length >= 4) || [365])[0];
  const spanSeg = (k, on, list = SPANS) => `<div class="seg wide" role="group" aria-label="Period">${list.map(([d, n]) => `<button type="button" id="s-${k}-${d}" data-span="${k}" data-v="${d}" ${pressed(d === on)}>${n}</button>`).join("")}</div>`;
  const fold = (name, body, side = "") => `<details class="glass fold" data-tile="${name}"${shut.has(name) ? "" : " open"}><summary><h2 class="label">${name}</h2>${side}<i class="chev" aria-hidden="true"></i></summary>${body}</details>`;
  /* good: 1 when up is good, -1 when down is, 0 when neither */
  const moved = (by, text, good = 0, flat = 0.05) => { const d = by > flat ? 1 : by < -flat ? -1 : 0; return `<span class="mv ${!d || !good ? "" : d === good ? "u" : "d"}">${d > 0 ? "↑" : d < 0 ? "↓" : "→"} ${d ? text(Math.abs(by)) : "No change"}</span>`; };
  /* a chart with its period buttons, and the change over that period */
  function track(k, pts, { say, gap = say, good = 0, color, label, ref, refText }) {
    const d = spanOf(k, pts), p = T.within(pts, d), name = SPANS.find(q => q[0] === d)[1].toLowerCase();
    return `<p class="small">${p.length > 1 ? moved(p[p.length - 1].v - p[0].v, gap, good) + ` over the ${name === "3 months" ? "last 3 months" : "last " + name}, from ${p.length} readings` : "Not enough readings in this period."}</p>${spanSeg(k, d)}${p.length > 1 ? T.chart(p.map(q => ({ t: T.at(q.d), v: q.v })), { color, say, day: shortDay, label, ref, refText }) : ""}`;
  }
  const shortDay = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const latest = p => p[p.length - 1], pc = v => num(Math.round(v * 10) / 10) + "%";
  /* the top tile: what each metric says about the chosen phase */
  function phaseTile(fat, lean) {
    if (!S.phase) return `<section class="glass"><h2 class="label">How you're getting on</h2><div class="val">No phase set yet</div><p class="small">Tell Primed whether you're cutting, maintaining or bulking, and this will show what your weight, body fat, lean mass and strength say about it.</p><a class="big" href="#settings-phase">Choose a phase in Settings</a></section>`;
    const name = PH[S.phase][0], { last, weeks } = pace(), o = T.overview({ phase: S.phase, weight: weights(), fat, lean, strength: T.strength(lifts, (t, v) => E.level(t, v, bodyweight())).change, workouts: D.workouts });
    const sign = v => v > 0 ? "+" : v < 0 ? "−" : "", fmt = { weight: v => sign(v) + mass(Math.abs(v), 2) + " a week", fat: (v, n) => sign(v) + num(Math.abs(Math.round(v * 10) / 10)) + " points in " + n + " weeks", lean: (v, n) => sign(v) + mass(Math.abs(v)) + " in " + n + " weeks", strength: v => sign(v) + num(Math.abs(Math.round(v * 10) / 10)) + " points on last month", training: v => num(Math.round(v * 10) / 10) + " sessions a week" };
    const list = a => E.join(a.map(r => r.name.toLowerCase())), cap = t => t[0].toUpperCase() + t.slice(1), head = { "On track": `Your ${name.toLowerCase()} is on track`, "Mostly on track": `Your ${name.toLowerCase()} is mostly on track`, Mixed: "Some good signs, some to watch", "Off track": `Your weight is going the wrong way for a ${name.toLowerCase()}`, "Not enough data yet": "Not enough data yet" };
    if (S.phase === "maintain") Object.assign(head, { "On track": "You're holding steady", "Mostly on track": "You're mostly holding steady" });
    return fold("How you're getting on", `<div class="val">${head[o.sum[1]]}</div>
      ${o.good.length || o.off.length ? `<p class="small">${o.good.length ? "Going well: " + list(o.good) + ". " : ""}${o.off.length ? "Worth watching: " + list(o.off) + "." : ""}</p>` : ""}
      ${o.rows.map(r => `<div class="rm"><span>${r.name}<small>${fmt[r.key](r.by, r.weeks)}</small></span><b class="says"><i class="rq ${r.tone}"></i>${r.word}</b></div>`).join("")}
      ${o.missing.length ? `<p class="small">${cap(E.join(o.missing))} ${o.missing.length > 1 ? "need" : "needs"} more recent readings in Hevy before ${o.missing.length > 1 ? "they" : "it"} can be judged.</p>` : ""}
      ${S.goal && last ? `<p class="small">${toGoal(last)}${weeks ? ", about " + plural(weeks, "week") + " away at this pace" : ""}.</p>` : ""}
      <p class="small">${PH[S.phase][1]} <a href="#settings-phase">Change phase or goal</a></p>`, `<span class="pill ${o.sum[0]}">${name}</span>`);
  }
  function madeOf() {
    const list = SPANS.slice(1), n = spans.mix || (list.find(([d]) => T.split(D.body, d).fat != null) || [91])[0], m = T.split(D.body, n), seg = spanSeg("mix", n, list);
    if (m.fat == null) return fold("Fat and lean change", `${seg}<p class="small">Needs at least three body fat readings, each within three days of a weigh-in, covering half of this period. Found ${m.n}${m.n > 1 ? ", covering " + plural(m.span, "day") : ""}.</p>`);
    const mx = Math.max(Math.abs(m.fat), Math.abs(m.lean), 0.1), row = (t, v, good, c) => `<div class="mix"><span>${t}</span><span class="bar"><i style="width:${Math.abs(v) / mx * 100}%;background:${c}"></i></span><b>${moved(v, x => mass(x), good)}</b></div>`;
    return fold("Fat and lean change", `<div class="val">${m.share == null ? (m.fat < -0.05 && m.lean > 0.05 ? "Fat down, lean up" : m.fat > 0.05 && m.lean < -0.05 ? "Fat up, lean down" : "Little overall change") : m.total < 0 ? m.share + "% of the loss was fat" : 100 - m.share + "% of the gain was lean"}</div>${seg}${row("Fat", m.fat, -1, "#d7a8ff")}${row("Lean", m.lean, 1, "#7ee0b0")}
      <p class="small">Worked out from your weight and body fat % over ${plural(m.span, "day")}. Lean includes water, and body fat readings are rough, so trust longer periods more.</p>`);
  }
  let openLift = null;
  function strengthTile() {
    const s = T.strength(lifts, (t, v) => E.level(t, v, bodyweight())), seen = new Set(), pbs = bests.filter(b => Date.now() - new Date(b.t) < 90 * 864e5 && !seen.has(b.id) && seen.add(b.id)).slice(0, 4);
    return fold("Strength", `${s.score != null ? `<div class="score"><b>${s.score}</b><p class="small">out of 100, averaged across your ${s.main.length === 1 ? "main lift" : s.main.length + " main lifts"} against your bodyweight.${s.change != null ? " " + moved(s.change, x => num(Math.round(x * 10) / 10) + " points", 1, 0.5) + " on the month before." : ""}</p></div>` : bodyweight() ? '<p class="small">A score appears once you\'ve logged a main lift such as bench, squat, deadlift or row.</p>' : '<p class="small">Log your weight in Hevy, or <a href="#settings">add it in Settings</a>, to get a strength score.</p>'}
      ${s.movers.length ? `<h3 class="label">Biggest movers, 30 days</h3>${s.movers.map(m => `<div class="rm"><span>${esc(m.title)}</span><b>${moved(m.by, x => mass(x), 1, 1)}</b></div>`).join("")}` : ""}
      <h3 class="label">Recent bests, estimated one-rep max</h3>${pbs.map(b => `<div class="rm"><span>${esc(b.title)}<small>${date(b.t)}, ${wt(b.weight)} × ${b.reps}</small></span><b>${mass(b.v)}</b></div>`).join("") || '<p class="small">None in the last 90 days.</p>'}`);
  }
  function consistencyTile() {
    const now = Date.now(), m = E.monday(now), key = t => E.ymd(E.monday(t)), weeks = [...Array(12)].map((_, i) => { const d = new Date(m); d.setDate(d.getDate() - 7 * (11 - i)); return E.ymd(d); });
    const L = days(), recent = D.workouts.filter(w => key(w.start_time) >= weeks[0]).map(w => ({ k: key(w.start_time), day: E.dayOf(w, L, D.routines, tpl) })), n = weeks.map(k => recent.filter(w => w.k === k).length), mx = Math.max(5, ...n), n0 = E.streak(D.workouts, now);
    const say = i => (i === 11 ? "This week" : "Week of " + day(weeks[i])) + ": " + plural(n[i], "session"), top = E.newestFirst(D.workouts);
    return fold("Consistency", `<p class="small">Sessions a week over the last 12 weeks, ${num(Math.round(n.reduce((a, b) => a + b, 0) / 12 * 10) / 10)} on average.</p>
      <svg class="line" viewBox="0 0 320 118" role="img" aria-label="Sessions a week, oldest first: ${n.join(", ")}" data-pts="${esc(JSON.stringify(n.map((c, i) => [22.5 + i * 25, 92 - c / mx * 74, say(i)])))}">${n.map((c, i) => `<rect x="${14 + i * 25}" y="${92 - Math.max(2, c / mx * 74)}" width="17" height="${Math.max(2, c / mx * 74)}" rx="4" fill="${i === 11 ? "#fff" : "#7cc4ff"}" opacity=".85"/><text x="${22.5 + i * 25}" y="${86 - c / mx * 74}" text-anchor="middle">${c}</text>`).join("")}<text x="14" y="112">${day(weeks[0])}</text><text x="306" y="112" text-anchor="end">This week</text></svg>
      ${L.length ? `<h3 class="label">By workout</h3>${L.map(d => {
        const last = top.find(w => E.dayOf(w, L, D.routines, tpl) === d), a = last ? E.daysAgo(last.start_time, now) : null, c = weeks.map(k => recent.some(w => w.k === k && w.day === d)), st = a == null ? ["none", "Not done yet"] : a > 21 ? ["low", "Neglected"] : a > 7 ? ["mid", "Slipping"] : ["", "On track"];
        return `<div class="cr">${mark(d)}<div><b>${esc(d.name)}</b><small>${plural(recent.filter(w => w.day === d).length, "session")}${last ? ", last " + ago(last.start_time) : ""}</small></div><span class="pill ${st[0]}">${st[1]}</span><span class="cw" aria-hidden="true">${c.map(x => `<i${x ? ` style="background:${d.color}"` : ""}></i>`).join("")}</span></div>`; }).join("")}` : ""}`, n0 ? `<span class="pill mid">${plural(n0, "week")} in a row</span>` : "");
  }
  let tape = null;
  function progress() {
    const W = weights(), F = T.series(D.body, "fat_percent"), G = T.series(D.body, "lean_mass_kg"), P = T.parts(D.body), est = !G.length, lean = est ? P.map(p => ({ d: p.d, v: p.lean })) : G, good = { cut: -1, bulk: 1 }[S.phase] || 0;
    const tapes = Object.keys(PARTS).filter(k => !/fat|lean/.test(k) && T.series(D.body, k).length), k = tapes.includes(tape) ? tape : tapes[0], M = k ? T.series(D.body, k) : [];
    const off = D.bodyOff ? '<p class="small">Hevy isn\'t sharing your measurements yet. <a href="/oauth/login">Sign in again to allow it</a>.</p>' : null, none = t => off || `<p class="small">${t}</p>`, on = p => `<small>${shortDay(T.at(latest(p).d))}</small>`;
    return page("Progress", "", `${phaseTile(F, lean)}
      ${fold("Weight", W.length ? `<div class="val">${mass(latest(W).v, 2)}${on(W)}</div>${S.goal ? `<p class="small">${toGoal(latest(W).v)}</p>` : ""}${track("w", W, { say: v => mass(v, 2), gap: v => mass(v), good, label: "Weight", ref: S.goal, refText: S.goal ? "Goal " + mass(S.goal) : "" })}` : none("Log your weight under Measures in Hevy and it will be charted here."))}
      ${fold("Body fat", F.length ? `<div class="val">${pc(latest(F).v)}${on(F)}</div>${P.length ? `<p class="small">About ${mass(latest(P).fat)} of fat, from your weight and body fat %.</p>` : ""}${track("f", F, { say: pc, gap: v => num(Math.round(v * 10) / 10) + " points", good: -1, color: "#d7a8ff", label: "Body fat" })}` : none("Log your body fat % under Measures in Hevy and it will be charted here."))}
      ${fold("Lean mass", lean.length ? `<div class="val">${mass(latest(lean).v)}${on(lean)}</div><p class="small">${est ? "Estimated from your weight and body fat %. Log lean mass in Hevy to use that instead." : "As logged in Hevy. It includes water and bone as well as muscle."}</p>${track("l", lean, { say: v => mass(v), good: 1, color: "#7ee0b0", label: "Lean mass" })}` : none("Needs lean mass, or a weight and body fat % close together, in Hevy."))}
      ${W.length && F.length ? madeOf() : ""}
      ${k ? fold("Tape measurements", `<div class="chips" role="group" aria-label="Measurement">${tapes.map(q => `<button type="button" class="chip" id="q-${q}" data-tape="${q}" ${pressed(q === k)}>${PARTS[q][0]}</button>`).join("")}</div><div class="val">${length(latest(M).v)}${on(M)}</div>${track("t", M, { say: length, label: PARTS[k][0], color: "#ffb86b" })}`) : ""}
      ${strengthTile()}${consistencyTile()}
      ${lifts.length ? fold("Lifts", `<p class="small">Estimated one-rep max for each lift. Tap one for its chart.</p>${lifts.map(L => { const Q = L.points, v = latest(Q).v, l = E.level(L.title, v, bodyweight()); return `<details class="l" data-lift="${esc(L.id)}"${openLift === L.id ? " open" : ""}><summary><span><b>${esc(L.title)}</b><small>${l ? l.name + (l.next ? ", next level at " + mass(l.next) : "") : plural(Q.length, "session")}</small></span><b class="n">${mass(v)}</b></summary>${openLift !== L.id ? "" : Q.length > 1 ? T.chart(Q.map(p => ({ t: +new Date(p.t), v: p.v })), { say: x => mass(x), day: shortDay, label: L.title }) : '<p class="note">One session so far. A chart appears after the next.</p>'}</details>`; }).join("")}<p class="small">Levels are approximate and don't account for age or sex.</p>`) : ""}
      <p class="foot">Tap or slide along a chart to read a value. These are training estimates, not medical advice.</p>`);
  }

  /* ---------- split ---------- */
  let msg = "", picking = null, ed = null;
  /* setup works on a draft; My split changes the real thing */
  const editing = () => S.draft ? S.draft.days : days();
  const setEditing = l => { if (S.draft) { S.draft.days = l; save(); } else setDays(l); };
  const used = r => D.workouts.filter(w => w.routine_id === r.id || (!w.routine_id && w.title.trim().toLowerCase() === r.title.trim().toLowerCase())).length;
  /* one tile per workout, with the Hevy routines linked to it */
  function cards() {
    const L = editing(), all = D.routines.map(r => ({ r, n: used(r), own: L.find(d => d.routines.includes(r.id)) }));
    const free = all.filter(x => !x.own).map(x => x.r.title);
    return L.map((d, i) => {
      const mine = E.linked(d, D.routines), on = picking === d.id;
      const order = on ? [...all].sort((a, b) => (Split.guess(b.r, tpl) === d.id) - (Split.guess(a.r, tpl) === d.id) || b.n - a.n) : [];
      return `<section class="glass wo" id="w-${i}"><div class="woh">${mark(d)}<h2>${esc(d.name)}</h2><button type="button" class="mini" id="e-${i}" data-edit="${i}" aria-label="Edit ${esc(d.name)}">Edit</button></div>
      ${mine.length ? `<ul class="lk">${mine.map(r => `<li>${esc(r.title)}<small>${plural(r.exercises.length, "exercise")}</small></li>`).join("")}</ul>` : D.routines.length ? '<p class="note">No routine linked, so Primed won\'t suggest this one yet.</p>' : ""}
      ${D.routines.length ? `<button type="button" class="big alt" id="p-${i}" data-pick="${i}" aria-expanded="${on}">${on ? "Done" : mine.length ? "Change routines" : "Link a routine"}</button>` : ""}
      ${on ? `<ul class="pickl">${order.map(x => `<li><label><input type="checkbox" id="l-${i}-${all.indexOf(x)}" data-link="${esc(x.r.id)}" data-to="${i}"${x.own === d ? " checked" : ""}><span><b>${esc(x.r.title)}</b><small>${x.own && x.own !== d ? "Linked to " + esc(x.own.name) + ". Ticking it moves it here." : x.n ? "Done " + plural(x.n, "time") : "Not done yet"}</small></span></label></li>`).join("")}</ul>` : ""}</section>`;
    }).join("") + (free.length && L.length ? `<p class="foot">${free.length > 6 ? free.length + " routines aren't linked." : "Not linked: " + esc(E.join(free)) + "."} You can leave them, or link them later.</p>` : "");
  }

  /* ---------- setup: 1. pick workouts, 2. link routines ---------- */
  function setup() {
    if (!S.draft) S.draft = { step: 1, days: Split.start(D.workouts, D.routines, tpl), off: [], again: false };
    const q = S.draft, n = q.days.length, extra = `<button type="button" class="plain" id="${q.again ? "stop" : "leave"}">${q.again ? "Cancel" : "Sign out"}</button>`;
    if (q.step === 1) {
      const own = [...q.days, ...q.off].filter(d => !Split.READY_MADE.some(p => p.id === d.id)).sort((a, b) => a.id < b.id ? -1 : 1);
      const tiles = [...Split.READY_MADE.map(p => q.days.find(d => d.id === p.id) || q.off.find(d => d.id === p.id) || p), ...own];
      return page("What's in your split?", `Pick the workouts you rotate through.${n && !q.again ? " The ones that match your Hevy routines are already ticked." : ""}`, `<p class="step">Step 1 of 2</p>
        <div class="grid">${tiles.map(d => { const on = q.days.some(x => x.id === d.id); return `<button type="button" class="pk" id="k-${esc(d.id)}" data-toggle="${esc(d.id)}" style="--c:${d.color}" ${pressed(on)}${!on && n >= Split.MAX ? " disabled" : ""}>${mark(d)}<span>${esc(d.name)}</span></button>`; }).join("")}
        <button type="button" class="pk new" id="new"${n >= Split.MAX ? " disabled" : ""}><span class="ti" style="--c:#fff"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span>Make your own</span></button></div>
        <p class="foot" role="status">${n >= Split.MAX ? Split.MAX + " workouts is the most a split can have." : n ? plural(n, "workout") + " picked" : "Pick at least one to carry on."}</p>
        ${n ? '<button type="button" class="big" id="next">Next: link your routines</button>' : ""}${extra}`);
    }
    const ready = q.days.some(d => E.linked(d, D.routines).length);
    return page("Link your routines", D.routines.length ? (D.repeats ? "You have no saved routines in Hevy, so these are workouts you've repeated. " : "") + "Primed uses these to plan each session. Check each match and change any that are wrong." : "You don't have any routines in Hevy yet. Save one there, then come back and link it here.", `<p class="step">Step 2 of 2</p>${cards()}
      ${ready || !D.routines.length ? '<button type="button" class="big" id="finish">Finish setup</button>' : '<p class="foot" role="status">Link at least one routine to finish.</p>'}<button type="button" class="big alt" id="prev">Back to workouts</button>${extra}`);
  }
  /* make or change a workout: name, icon and colour */
  function editor() {
    return page(ed.i == null ? "Make your own workout" : "Edit workout", "", `<section class="glass"><div class="woh" id="look">${mark(ed)}<label class="f" style="flex:1">Name<input id="ed-name" maxlength="30" autocomplete="off" placeholder="e.g. Push A" value="${esc(ed.name)}"></label></div>${msg ? `<p class="alert" role="alert" style="margin-top:12px">${esc(msg)}</p>` : ""}</section>
      <section class="glass"><h2>Colour</h2><div class="sw" role="group" aria-label="Colour">${Object.entries({ ...Split.COLORS, ...(Split.COLORS[ed.color] ? {} : { [ed.color]: "Current" }) }).map(([c, n]) => `<button type="button" id="c-${c.slice(1)}" data-color="${c}" style="--c:${c}" aria-label="${n}" ${pressed(ed.color === c)}></button>`).join("")}</div></section>
      <section class="glass"><h2>Icon</h2><div class="ics" role="group" aria-label="Icon">${Object.entries(Split.ICONS).map(([k, [n]]) => `<button type="button" id="i-${k}" data-icon="${k}" aria-label="${n}" ${pressed(ed.icon === k)}>${mark({ icon: k, color: ed.color })}</button>`).join("")}</div></section>
      <button type="button" class="big" id="ed-save">${ed.i == null ? "Add to my split" : "Save"}</button><button type="button" class="big alt" id="ed-stop">Cancel</button>${ed.i != null && editing().length > 1 ? `<button type="button" class="plain" id="ed-del">Remove ${esc(editing()[ed.i].name)} from my split</button>` : ""}`);
  }
  function split() {
    return page("My split", "The workouts you rotate through, and the Hevy routines behind them.", `${cards()}
      <button type="button" class="big alt" style="margin-top:0" id="redo">Add or remove workouts</button>
      <section class="glass"><h2>Move it to another device</h2><small>Copy your split here, then paste it in on the other device.</small>
      <label class="f" style="margin-top:12px">Split backup<textarea id="backup" rows="3" spellcheck="false">${esc(JSON.stringify(S.split))}</textarea></label>
      <div class="row"><button type="button" class="big alt" id="copy">Copy</button><button type="button" class="big alt" id="restore">Restore</button></div><p class="note" role="status">${esc(msg)}</p></section>`, '<a class="back" href="#settings">Settings</a>');
  }

  /* ---------- settings ---------- */
  const inUnit = kg => kg ? num(S.unit === "lb" ? Math.round(kg * LB * 10) / 10 : kg) : "";
  function settings() {
    const L = days();
    return page("Settings", "", `<section class="glass"><label class="f">What should Primed call you?<input id="call" maxlength="30" autocomplete="given-name" placeholder="${esc(who.name || "Your name")}" value="${esc(S.call || "")}"></label></section>
      <a class="glass go2" href="#split"><h2>My split</h2><small>${L.length ? esc(E.join(L.map(d => d.name))) : "No workouts yet"}</small><span class="marks" aria-hidden="true">${L.map(mark).join("")}</span></a>
      <section class="glass" id="phase"><h2>Phase and goal</h2>${phaseSeg()}<p class="small">${S.phase ? PH[S.phase][1] : "Pick one to see how you're getting on in Progress."}</p>
        <div class="bw"><label for="goal">Goal weight, ${S.unit}</label><input id="goal" type="number" inputmode="decimal" step="0.1" value="${inUnit(S.goal)}" placeholder="None"></div>
        ${weighed() ? "" : `<div class="bw"><label for="bw">Bodyweight, ${S.unit}<small>For strength levels, until you log it in Hevy</small></label><input id="bw" type="number" inputmode="decimal" step="0.1" value="${inUnit(S.bw)}" placeholder="None"></div>`}</section>
      <section class="glass"><h2>Units</h2><div class="chips" role="group" aria-label="Units">${["kg", "lb"].map(u => `<button type="button" class="chip" id="u-${u}" data-unit="${u}" ${pressed(S.unit === u)}>${u}</button>`).join("")}</div></section>
      <section class="glass"><h2>Your Hevy account</h2><p class="note" style="margin-top:6px">Signed in as ${esc(who.name || "you")}, with ${plural(D.workouts.length, "workout")} read${D.synced ? ", last checked at " + clock(D.synced) : ""}. They're kept in this browser only.</p>
        <button type="button" class="big alt" id="sync">Check for new workouts</button><button type="button" class="big alt" id="leave">Sign out and delete my data</button>
        <p class="note">This removes your workouts and choices from this browser. To withdraw Primed's permission as well, open your Hevy profile settings and go to Apps and AI plugins.</p></section>
      <p class="foot">Primed is an independent companion for Hevy, not made or endorsed by Hevy. <a href="privacy.html">Privacy</a></p>`, location.hash === "#settings-phase" ? '<a class="back" href="#progress">Progress</a>' : '<a class="back" href="#home">Home</a>');
  }

  /* ---------- sign in ---------- */
  const WHY = { declined: "You chose not to connect, so nothing was shared.", expired: "That sign-in took too long or started in another tab. Please try again.", failed: "Hevy didn't finish the sign-in. Please try again in a minute.", ended: "Your Hevy connection has ended, so your workouts were deleted from this browser." };
  const RESTED = Object.fromEntries(E.MUSCLES.map(m => [m, { pct: 100 }]));
  function splash() {
    const why = trouble || bye || WHY[location.hash.split("-")[1]];
    return `<div class="in splash"><div class="brand"><img src="icon.svg" alt="" width="34" height="34">Primed</div>
      <div class="bodies" aria-hidden="true">${Body.draw("front", RESTED, { tier })}${Body.draw("back", RESTED, { tier })}</div>
      <section class="glass"><h1>Know what to train today</h1><p class="why">Primed reads your Hevy workouts and measurements to suggest your next session, and to show how your body and strength are changing.</p>
      ${why ? `<p class="alert" role="status" style="margin-top:14px">${esc(why)}</p>` : ""}
      ${{ checking: '<p class="wait" role="status">Checking your sign-in</p>', ready: '<a class="big" id="signin" href="/oauth/login">Sign in with Hevy</a>', retry: '<button type="button" class="big" id="again">Try again</button>', closed: '<p class="note">Sign-in isn\'t available here yet.</p>' }[gate]}
      <p class="ro">Read-only. Primed can't change anything in Hevy.</p>
      <details><summary>What Primed reads and where it goes</summary><ul class="reads"><li><b>Workouts</b><small>For your next session, strength, personal bests and streaks</small></li><li><b>Routines</b><small>To match your workouts to your split</small></li><li><b>Exercises</b><small>To know which muscles each one trains</small></li><li><b>Body measurements</b><small>To chart your weight, body fat and measurements, and work out strength levels</small></li><li><b>Username</b><small>To show whose account is signed in. Hevy also sends a profile picture, which isn't used or kept.</small></li></ul>
      <p class="note">Your workouts pass through Primed's server on Cloudflare and are kept only in this browser. There's no database, no adverts and no AI. You can sign out and delete everything from Settings.</p></details></section>
      <p class="foot">An independent companion for Hevy, not made or endorsed by Hevy. For ages 16 and over. <a href="privacy.html">Privacy notice</a></p></div>`;
  }
  /* signed in, but nothing has been read yet */
  const waiting = () => page("Getting to know your training", "Reading your workouts from Hevy. The first time takes a little longer.", trouble ? '<button type="button" class="big alt" id="leave">Sign out</button>' : `<section class="glass"><p class="wait" style="margin:0" role="status" id="busy">${esc(busy || "This page fills in by itself")}</p></section>`);

  /* ---------- drawing and events ---------- */
  const VIEWS = { home, progress, split, settings }, here = () => { const h = location.hash.slice(1).split("-")[0]; return VIEWS[h] ? h : "home"; };
  const inSetup = () => !S.set || !!S.draft;
  /* a new step: start at the top, and tell screen readers where they are */
  const turn = () => { picking = null; msg = ""; draw(); const h = $("h1"); if (h) h.focus({ preventScroll: true }); };
  function draw(keep) {
    const id = document.activeElement && document.activeElement.id, scr = [...view.querySelectorAll(".chips")].map(c => c.scrollLeft), y = scrollY;
    /* on the sign-in page only the tile changes, so the figures don't start their animation again */
    const tile = !who && $(".splash .glass");
    if (tile) { const t = document.createElement("template"); t.innerHTML = splash(); tile.replaceWith(t.content.querySelector(".glass")); }
    else view.innerHTML = !who ? splash() : !D.synced ? waiting() : ed ? editor() : inSetup() ? setup() : VIEWS[here()]();
    unlit();
    const nav = $("nav"); nav.hidden = !who || (!!D.synced && (inSetup() || !!ed));
    nav.classList.toggle("off", ["settings", "split"].includes(here()));
    [...nav.children].forEach((a, i) => { if (a.hash.slice(1) !== here()) return a.removeAttribute("aria-current"); a.setAttribute("aria-current", "page"); nav.style.setProperty("--i", i); });
    if (!keep) return scrollTo(0, 0);
    view.querySelectorAll(".chips").forEach((c, i) => c.scrollLeft = scr[i] || 0);
    scrollTo(0, y);
    const el = id && document.getElementById(id); if (el) el.focus({ preventScroll: true });
  }
  const setDays = l => { S.split = E.changeSplit(S.split, l); save(); };
  addEventListener("hashchange", () => { msg = ""; ed = picking = null; draw(); if (who && location.hash === "#settings-phase" && $("#phase")) $("#phase").scrollIntoView({ block: "center" }); });
  /* coming back with the Back button can show a page from before signing in or out */
  addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
  view.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (b.id === "again") return void start();
    if (d.phase) S.phase = S.phase === d.phase ? null : d.phase;
    else if (d.span) spans[d.span] = +d.v;
    else if (d.tape) tape = d.tape;
    else if (d.unit) S.unit = d.unit;
    else if (b.id === "sync" || b.id === "retry" || b.id === "resync") return void refresh(true);
    else if (b.id === "leave") return void leave();
    else if (d.toggle) toggle(d.toggle);
    else if (d.pick) { const id = editing()[+d.pick].id; picking = picking === id ? null : id; }
    else if (d.edit) { ed = { ...editing()[+d.edit], i: +d.edit }; return turn(); }
    else if (b.id === "new") { ed = { i: null, name: "", icon: "db", color: "#7cc4ff" }; return turn(); }
    else if (d.icon) ed.icon = d.icon;
    else if (d.color) ed.color = d.color;
    else if (b.id === "ed-stop") { ed = null; return turn(); }
    else if (b.id === "ed-save") return saveEd();
    else if (b.id === "ed-del") { const l = [...editing()], [gone] = l.splice(ed.i, 1); if (S.draft) S.draft.off.push(gone); setEditing(l); ed = null; return turn(); }
    else if (b.id === "next" || b.id === "prev") { S.draft.step = b.id === "next" ? 2 : 1; save(); return turn(); }
    else if (b.id === "redo") { S.draft = { step: 1, days: days(), off: [], again: true }; save(); return turn(); }
    else if (b.id === "stop") { S.draft = null; save(); return turn(); }
    else if (b.id === "finish") {
      const again = S.draft.again; S.split = again ? E.changeSplit(S.split, S.draft.days) : [{ d: "2000-01-01", days: S.draft.days }];
      S.set = true; S.draft = null; save(); history.replaceState(null, "", again ? "#split" : "#home"); return turn();
    }
    else if (b.id === "copy") { const done = t => { msg = t; draw(true); }; navigator.clipboard ? navigator.clipboard.writeText(JSON.stringify(S.split)).then(() => done("Copied."), () => done("Couldn't copy. Select the text and copy it yourself.")) : done("Couldn't copy. Select the text and copy it yourself."); return; }
    else if (b.id === "restore") { let l = []; try { l = cleanLog(JSON.parse($("#backup").value)); } catch (x) {} if (l.length) { S.split = l; msg = "Split restored."; } else msg = "That isn't a split backup. Paste the whole text you copied."; }
    else return;
    save(); draw(true);
  });
  /* tick or untick a workout in setup; unticked ones are remembered, so ticking again brings their links back */
  function toggle(id) {
    const q = S.draft, on = q.days.find(d => d.id === id);
    if (on) { q.days = q.days.filter(d => d !== on); q.off.push(on); return; }
    if (q.days.length >= Split.MAX) return;
    const taken = new Set(q.days.flatMap(d => d.routines)), was = q.off.find(d => d.id === id), d = was || Split.make(Split.READY_MADE.find(p => p.id === id));
    q.off = q.off.filter(x => x !== was);
    /* a new tick links the matching routines still in use, or any that match if none are */
    const match = l => l.filter(r => Split.guess(r, tpl) === id && !taken.has(r.id)).map(r => r.id), now = match(E.inUse(D.workouts, D.routines, tpl));
    const links = was ? was.routines : now.length ? now : match(D.routines);
    q.days = [...q.days, { ...d, routines: links.filter(r => !taken.has(r)) }];
  }
  function saveEd() {
    const name = ed.name.trim(), L = editing(), k = name.toLowerCase();
    msg = !name ? "Give it a name first." : L.some((d, i) => i !== ed.i && d.name.trim().toLowerCase() === k) ? "You already have a workout with that name." : "";
    if (msg) { draw(true); return $("#ed-name").focus(); }
    const look = { name, icon: ed.icon, color: ed.color };
    setEditing(ed.i == null ? [...L, { id: "c" + Date.now().toString(36), ...look, routines: [] }] : L.map((d, i) => i === ed.i ? { ...d, ...look } : d));
    ed = null; turn();
  }
  view.addEventListener("input", e => { if (e.target.id === "ed-name" && ed) ed.name = e.target.value; });
  view.addEventListener("change", e => {
    const d = e.target.dataset;
    if (d.link) { setEditing(Split.link(editing(), editing()[+d.to].id, d.link)); draw(true); }
    else if (e.target.id === "bw" || e.target.id === "goal") { const v = +e.target.value / (S.unit === "lb" ? LB : 1); S[e.target.id] = v >= 30 && v <= 300 ? v : null; save(); draw(true); }
    else if (e.target.id === "call") { S.call = e.target.value.trim(); save(); }
  });
  view.addEventListener("toggle", e => { const q = e.target.dataset || {}, k = q.lift, was = openLift; if (q.tile) shut[e.target.open ? "delete" : "add"](q.tile); else if (k) { openLift = e.target.open ? k : openLift === k ? null : openLift; if (openLift !== was) draw(true); } else if (e.target.className === "rest") openRest = e.target.open; }, true);
  /* touch or point at a chart to read the nearest value */
  const tip = document.createElement("div"); tip.id = "tip"; tip.hidden = true; document.body.append(tip);
  let lit = null;
  const unlit = () => { tip.hidden = true; if (lit) lit.remove(); lit = null; };
  function point(e) {
    const g = e.target.closest && e.target.closest("svg[data-pts]"); if (!g) return e.type === "pointerdown" || e.pointerType === "mouse" ? unlit() : undefined;
    const r = g.getBoundingClientRect(), k = r.width / g.viewBox.baseVal.width, x = (e.clientX - r.left) / k, p = JSON.parse(g.dataset.pts).reduce((a, q) => Math.abs(q[0] - x) < Math.abs(a[0] - x) ? q : a);
    unlit(); lit = document.createElementNS("http://www.w3.org/2000/svg", "circle"); Object.entries({ cx: p[0], cy: p[1], r: 5.5, fill: "#fff", stroke: "#0b1630", "stroke-width": 2 }).forEach(a => lit.setAttribute(...a)); g.append(lit);
    tip.textContent = p[2]; tip.hidden = false; const half = tip.offsetWidth / 2 + 8;
    tip.style.left = Math.max(half, Math.min(innerWidth - half, r.left + p[0] * k)) + "px"; tip.style.top = Math.max(40, r.top + p[1] * k - 12) + "px";
  }
  ["pointerdown", "pointermove"].forEach(t => document.addEventListener(t, point)); addEventListener("scroll", unlit, { passive: true });

  /* ---------- live data ---------- */
  const TROUBLE = { offline: "You're offline.", busy: "Hevy is busy. Wait a few minutes.", hevy: "Couldn't reach Hevy." };
  const mine = () => BASE + ":" + who.user;
  /* back to the sign-in page, leaving nothing of theirs behind */
  function forget() {
    who = null; D = null; ed = picking = null; busy = trouble = ""; gate = "ready";
    try { Object.keys(localStorage).filter(k => k.startsWith(BASE)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    return Hevy.wipe();
  }
  async function leave() {
    try { await Hevy.logout(); } catch (e) { trouble = "Couldn't sign out. Check your connection."; return draw(true); }
    await forget(); bye = "You're signed out, and your data has been deleted from this browser."; history.replaceState(null, "", "#home"); draw();
  }
  /* don't redraw under someone who is typing; the next tap or tab shows the new numbers */
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
  const redraw = () => { if (!typing()) draw(true); };
  let running = false;
  async function refresh(force) {
    if (running || !who || (!force && D.synced && Date.now() - D.synced < 3e5)) return;
    running = true; trouble = "";
    const say = t => { busy = t; const el = $("#busy"), b = $("#resync"); if (el) el.textContent = t; if (b) { b.classList.add("on"); b.lastChild.textContent = "Updating"; } };
    try {
      const me = await Hevy.session();
      if (!me.connected) throw Object.assign(new Error(), { code: "signed-out" });
      if (me.user !== who.user) return location.reload();
      const old = await Hevy.load(), first = !old || old.user !== who.user;
      const d = await Hevy.sync(who.user, old, say);
      busy = ""; use(d, mine()); save(); first ? draw() : redraw();
    } catch (e) {
      busy = "";
      if (e.code === "signed-out") { await forget(); history.replaceState(null, "", "#connect-ended"); draw(); }
      else { trouble = TROUBLE[e.code] || TROUBLE.hevy; draw(true); }
    } finally { running = false; }
  }
  async function start() {
    gate = "checking"; trouble = ""; draw();
    let me = null, old = null;
    try { me = await Hevy.session(); }
    catch (e) {
      /* no backend at this address; otherwise offline or Hevy is down, so show the saved copy of whoever was signed in */
      if (e.code === "no-server") { gate = "closed"; return draw(true); }
      old = await Hevy.load(); trouble = TROUBLE[e.code] || TROUBLE.offline;
      if (!old) { gate = "retry"; return draw(true); }
      who = { user: old.user, name: "" }; use(old, mine()); return draw();
    }
    if (!me.connected) { await forget(); if (me.setup) gate = "closed"; if (me.ended) history.replaceState(null, "", "#connect-ended"); return draw(true); }
    who = { user: me.user, name: me.name }; old = await Hevy.load();
    use(old && old.user === who.user ? old : { workouts: [], routines: [], exercise_templates: [] }, mine());
    if (location.hash.startsWith("#connect")) history.replaceState(null, "", "#home");
    if (!D.synced) busy = "Reading your workouts";
    draw(); refresh(true);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && who) { if (here() !== "split" && !running) redraw(); refresh(); } });
  start();
}
