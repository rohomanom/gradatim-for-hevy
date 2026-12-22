/* Screens. Nothing but the sign-in page is shown until someone has signed in with Hevy. After that this reads their data in Hevy's shape,
   asks engine.js for the answers and draws them. Choices are kept in this browser only. */
{
  const E = Engine, $ = (s, r = document) => r.querySelector(s), view = $("#view");
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BASE = "primed-v1";
  let D, tpl, lifts, bests, KEY;
  /* who: null until signed in, then {user, name}. gate: what the sign-in page offers: "checking", "ready", "retry" or "closed" */
  let who = null, gate = "checking", busy = "", trouble = "", bye = "";
  const num = v => String(Math.round(v * 100) / 100), LB = 2.20462;
  /* weights are kept in kg and shown in the person's unit */
  const wt = kg => S.unit === "lb" ? num(Math.round(kg * LB * 2) / 2) + " lb" : num(kg) + " kg";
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
    S = { split: [], set: false, draft: null, feel: {}, minutes: 0, pick: null, bw: null, unit: null, call: "" };
    try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; S = { ...S, ...o, split: cleanLog(o.split), draft: cleanDraft(o.draft) }; } catch (e) {}
    if (!S.unit) S.unit = E.looksLikePounds(D.workouts) ? "lb" : "kg";
  }

  const days = () => E.splitAt(S.split, E.ymd(Date.now()));
  function state() {
    const now = Date.now(), rec = E.recovery(D.workouts, tpl, S.feel, now), pick = S.pick && S.pick.d === E.ymd(now) ? S.pick.id : null;
    return { rec, ...E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days: days(), rec, pick, now }) };
  }
  const alertBar = () => trouble ? `<p class="alert" role="status">${esc(trouble)} <button type="button" id="retry">Try again</button></p>` : "";
  /* when it last read Hevy (tap to read again), and the way to Settings */
  const tools = () => `<div class="tools"><button type="button" class="sync${busy ? " on" : ""}" id="resync" aria-label="Check for new workouts, last checked at ${clock(D.synced)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/></svg><span>${busy ? "Updating" : clock(D.synced)}</span></button><a class="gear" href="#settings" aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></a></div>`;
  const top = () => `<div class="top"><span>Primed</span>${D.synced && !inSetup() && !ed ? tools() : `<span id="who">${esc(who.name || "Signed in")}</span>`}</div>${alertBar()}`;
  const page = (title, why, tiles, back = "") => `<div class="in">${top()}<header class="hd">${back}<h1 tabindex="-1">${title}</h1>${why ? `<p class="why">${why}</p>` : ""}</header>${tiles}</div>`;
  const tier = p => p >= E.READY ? "" : p >= 45 ? "mid" : "low";
  const mark = d => `<span class="ti" style="--c:${d.color}"><svg viewBox="0 0 24 24" aria-hidden="true">${Split.ICONS[d.icon][1]}</svg></span>`;
  const KEYS = '<p class="key"><span><i style="--c:var(--good)"></i>Ready</span><span><i style="--c:var(--mid)"></i>Nearly there</span><span><i style="--c:#ff7a86"></i>Needs rest</span></p>';
  const pressed = b => `aria-pressed="${!!b}"`;
  const feelSeg = (m, r) => `<div class="seg" role="group" aria-label="How does your ${m.toLowerCase()} feel?">${["fresh", "okay", "sore"].map(v => `<button type="button" id="f-${m}-${v}" data-feel="${m}" data-v="${v}" ${pressed(r.said === v)}>${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div>`;

  /* ---------- home ---------- */
  const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const hello = (h = new Date().getHours()) => h >= 4 && h < 12 ? "Good morning" : h >= 12 && h < 18 ? "Good afternoon" : "Good evening";
  const callMe = () => S.call || who.name || "";
  const length = cm => S.unit === "lb" ? num(Math.round(cm / 2.54 * 10) / 10) + " in" : num(cm) + " cm";
  /* Hevy's measurements, in the order they're listed. Weight has a tile of its own. */
  const PARTS = { fat_percent: ["Body fat", v => num(v) + "%"], lean_mass_kg: ["Lean mass", wt], waist: ["Waist", length], chest_cm: ["Chest", length], shoulder_cm: ["Shoulders", length], abdomen: ["Abdomen", length], hips: ["Hips", length], neck_cm: ["Neck", length], left_bicep_cm: ["Left bicep", length], right_bicep_cm: ["Right bicep", length], left_forearm_cm: ["Left forearm", length], right_forearm_cm: ["Right forearm", length], left_thigh: ["Left thigh", length], right_thigh: ["Right thigh", length], left_calf: ["Left calf", length], right_calf: ["Right calf", length] };
  const day = d => new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  /* the newest value and the one before it */
  function reading(k, show) {
    const [a, b] = (D.body || []).filter(x => x[k]);
    if (!a) return null;
    const by = b ? show(Math.abs(Math.round((a[k] - b[k]) * 100) / 100)) : "";
    return { v: a[k], text: show(a[k]), on: day(a.date), was: !b ? "" : a[k] === b[k] ? "Same as " + day(b.date) : (a[k] > b[k] ? "Up " : "Down ") + by + " since " + day(b.date) };
  }
  const weighed = () => { const r = reading("weight_kg", wt); return r ? r.v : null; };
  const bodyweight = () => S.bw || weighed();
  function home() {
    const s = state(), { rec } = s, all = E.MUSCLES.map(m => rec[m].pct), score = Math.round(all.reduce((a, b) => a + b, 0) / all.length), ready = all.filter(p => p >= E.READY).length;
    const worst = [...E.MUSCLES].sort((a, b) => rec[a].pct - rec[b].pct).slice(0, 4), last = E.newestFirst(D.workouts)[0], L = days();
    const at = s.at, pill = { go: ["", "Train"], rest: ["low", "Recover"], done: ["", "Done today"], pick: ["mid", "Your pick"] }[s.kind];
    const lastDay = last && E.dayOf(last, L, D.routines, tpl), mins = last ? Math.round((new Date(last.end_time) - new Date(last.start_time)) / 6e4) : 0;
    const on = new Set(D.workouts.map(w => E.ymd(w.start_time))), mon = E.monday(Date.now()), td = E.ymd(Date.now()), week = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); return d; }), n = E.streak(D.workouts, Date.now());
    const kg = reading("weight_kg", wt), parts = Object.entries(PARTS).map(([k, [t, f]]) => [t, reading(k, f)]).filter(x => x[1]);
    const row = ([t, r]) => `<div class="rm"><span>${t}<small>${r.was || r.on}</small></span><b>${r.text}</b></div>`;
    return `<div class="in home"><header class="hi"><div><h1 tabindex="-1"><span class="nw">${hello()}${callMe() ? "," : ""}</span>${callMe() ? ` <span>${esc(callMe())}</span>` : ""}</h1><p class="sub">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p></div>${tools()}</header>${alertBar()}
      <a class="glass tap" href="#muscles"><h2 class="label">Muscle readiness</h2><div class="rdy"><div class="rr ${tier(score)}">${score}<span class="sr">% recovered on average</span></div><div class="rside"><span class="pill ${ready > 6 ? "" : ready > 3 ? "mid" : "low"}">${ready === all.length ? "Everything is ready" : ready + " of " + all.length + " ready"}</span>${worst.map(m => `<div class="rm"><span>${m}</span><b><i class="rq ${tier(rec[m].pct)}"></i>${rec[m].pct}%</b></div>`).join("")}</div></div></a>
      <a class="glass tap" href="${at || !D.routines.length ? "#today" : "#split"}"><h2 class="label">Today's suggestion</h2>${at ? `<div class="lwr">${mark(at.day)}<div class="val">${s.kind === "rest" ? "Rest or go light" : s.kind === "done" ? "Done for today" : esc(at.day.name)}</div><span class="pill ${pill[0]}">${pill[1]}</span></div><p class="small">${s.kind === "done" ? esc(at.day.name) + " is next. " : ""}${esc(s.why)}</p><p class="more">${s.kind === "done" ? "See what's next" : "See your workout"}, about ${E.fit(at.routine, S.minutes, E.pace(D.workouts)).minutes} min</p>` : `<div class="val">Nothing to go on yet</div><p class="small">${D.routines.length ? "Link a Hevy routine to one of your workouts." : "Save a routine in Hevy, or log the same workout twice."}</p>`}</a>
      <div class="two">
        <a class="glass tap" href="#progress"><h2 class="label">Last workout</h2>${last ? `<div class="val">${esc(lastDay ? lastDay.name : last.title)}</div><p class="small">${E.daysAgo(last.start_time, Date.now()) < 2 ? ago(last.start_time)[0].toUpperCase() + ago(last.start_time).slice(1) : ago(last.start_time)}, ${mins} min</p>` : '<div class="val">None yet</div>'}</a>
        ${D.bodyOff ? '<a class="glass tap" href="/oauth/login"><h2 class="label">Weight</h2><p class="small">Hevy isn\'t sharing your measurements yet.</p><p class="more">Sign in again to allow it</p></a>' : `<section class="glass"><h2 class="label">Weight</h2>${kg ? `<div class="val">${kg.text}</div><p class="small">${kg.was || kg.on}</p>` : '<div class="val">Not logged</div><p class="small">Add it under Measures in Hevy</p>'}</section>`}
      </div>
      ${parts.length ? `<section class="glass"><h2 class="label">Measurements</h2>${parts.slice(0, 4).map(row).join("")}${parts.length > 4 ? `<details class="rest"${openRest ? " open" : ""}><summary>${parts.length - 4} more</summary>${parts.slice(4).map(row).join("")}</details>` : ""}</section>` : ""}
      <a class="glass tap" href="#progress"><h2 class="label">This week</h2><div class="week">${week.map(d => { const k = E.ymd(d); return `<div class="${on.has(k) ? "on" : ""}${k === td ? " now" : ""}">${d.toLocaleDateString("en-GB", { weekday: "short" })}<b>${d.getDate()}</b>${on.has(k) ? '<span class="sr">trained</span>' : ""}</div>`; }).join("")}</div><p class="small">${n ? n + (n === 1 ? " week" : " weeks") + " in a row" : "Train this week to start a streak"}</p></a></div>`;
  }
  let openRest = false;

  /* ---------- today ---------- */
  function today() {
    const s = state();
    if (s.kind === "none") return D.routines.length
      ? page("Link a routine", "Link at least one Hevy routine to a workout and your first suggestion appears here.", '<a class="big" href="#split">Go to my split</a>')
      : page("Nothing to go on yet", "Save a routine in Hevy, or log the same workout twice, then come back. Primed reads those to suggest what to train.", '<button type="button" class="big" id="sync">Check again</button>');
    const { at, rec } = s, routine = at.routine, perSet = E.pace(D.workouts), f = E.fit(routine, S.minutes, perSet);
    const title = s.kind === "rest" ? "Rest or go light" : at.day.name;
    const rows = f.keep.map(q => {
      const t = E.target(q.e, D.workouts, tpl, rec, S.unit === "lb"), w = t.timed ? ["", "As before"] : t.go > 0 ? ["u", t.help ? "Less help" : t.weight ? "Go up" : "More reps"] : t.go < 0 ? ["d", "Ease off"] : ["", t.first ? "First time" : "Same weight"];
      return `<li class="lift"><h3>${esc(q.e.title)}</h3><div class="num">${t.timed ? "Timed" : t.first ? "Start light" : t.weight ? wt(t.weight) + (t.help ? " help" : "") : "Bodyweight"}<small>${t.timed ? plural(q.sets, "set") : q.sets + " × " + (t.reps || (q.e.sets[0] && q.e.sets[0].reps) || 10)}</small></div>
        <small style="grid-column:1/-1"><span class="go ${w[0]}">${w[1]}.</span> ${esc(t.why)}.${q.sets < q.was ? ` Cut from ${q.was} sets.` : ""}</small></li>`;
    }).join("");
    return page(esc(title), s.kind === "done" ? "You've trained today. This is next: " + esc(s.why[0].toLowerCase() + s.why.slice(1)) : esc(s.why), `
      <div class="chips" style="margin-top:0" role="group" aria-label="Choose a workout">${s.list.map(x => `<button type="button" class="chip" id="d-${esc(x.day.id)}" data-day="${esc(x.day.id)}" ${pressed(x === at)}>${mark(x.day)}${esc(x.day.name)}</button>`).join("")}</div>
      <section class="glass"><div class="bodies">${Body.draw("front", rec, { focus: at.main, tier })}${Body.draw("back", rec, { focus: at.main, tier })}</div>${KEYS}</section>
      <section class="glass"><h2>How do they feel?</h2><small>Your answer updates today's plan and teaches Primed how fast you recover.</small>
        ${!at.main.length ? '<p class="note">This session has no muscles to track.</p>' : ""}${at.main.map(m => `<div class="feel"><div><b>${m}</b><small>${rec[m].pct}% recovered</small></div>${feelSeg(m, rec[m])}</div>`).join("")}</section>
      <section class="glass"><h2>How long have you got?</h2><small>About ${f.full} minutes in full, going by how long you usually take.</small>
        <div class="chips" role="group" aria-label="Time available">${[0, 30, 40, 50, 60].map(m => `<button type="button" class="chip" id="t-${m}" data-min="${m}" ${pressed(S.minutes === m)}>${m ? m + " min" : "Full session"}</button>`).join("")}</div></section>
      <section class="glass"><h2>What to lift, about ${f.minutes} min</h2><small>From your Hevy routine ${esc(routine.title)}</small><ul>${rows}</ul>
        ${f.dropped.length ? `<p class="cut"><b>Left out to save time:</b> ${esc(E.join(f.dropped.map(q => q.e.title)))}.</p>` : ""}${f.over ? '<p class="cut">This is as short as the routine goes without dropping a main lift.</p>' : ""}
        <p class="note">Weights are a guide from your recent sessions. Go lighter if a warm-up feels wrong, and rest anything that hurts.</p></section>`);
  }

  /* ---------- muscles ---------- */
  let open = null, range = 7;
  function muscles() {
    const { rec } = state(), order = [...E.MUSCLES].sort((a, b) => rec[a].pct - rec[b].pct), ready = order.filter(m => rec[m].pct >= E.READY);
    const k = range === 7 ? "sets7" : "sets28", mx = Math.max(1, ...E.MUSCLES.map(m => rec[m][k])), by = [...E.MUSCLES].sort((a, b) => rec[b][k] - rec[a][k]);
    return page(ready.length === 10 ? "Everything is ready" : ready.length + " of 10 ready", ready.length === 10 ? "Train whatever you like." : "Still recovering: " + E.join(order.filter(m => rec[m].pct < E.READY).map(m => m.toLowerCase())) + ".", `
      <section class="glass"><div class="bodies">${Body.draw("front", rec, { tap: true, tier })}${Body.draw("back", rec, { tap: true, tier })}</div>${KEYS}<p class="foot">Tap a muscle to say how it feels.</p></section>
      <section class="glass"><h2>Recovery</h2><small>An estimate from your sets and the hours since.</small>
      ${order.map(m => `<div class="mrow" id="m-${m}"><button type="button" class="hd2" id="h-${m}" data-open="${m}" aria-expanded="${open === m}"><span><b>${m}</b><br><small>${rec[m].last ? "Trained " + ago(rec[m].last) : "Not trained yet"}${rec[m].said ? ", you said " + rec[m].said : ""}</small></span><b class="p">${rec[m].pct}%</b><span class="bar"><i class="${tier(rec[m].pct)}" style="width:${rec[m].pct}%"></i></span></button>${open === m ? feelSeg(m, rec[m]) : ""}</div>`).join("")}</section>
      <section class="glass"><h2>Balance</h2><small>Sets per muscle. Helper muscles count as half.</small>
      <div class="chips" role="group" aria-label="Period">${[[7, "Last 7 days"], [28, "Last 4 weeks"]].map(([n, t]) => `<button type="button" class="chip" id="r-${n}" data-range="${n}" ${pressed(range === n)}>${t}</button>`).join("")}</div><div style="margin-top:14px">
      ${by.map(m => `<div class="bal"><span>${m}</span><span class="bar"><i style="width:${rec[m][k] / mx * 100}%"></i></span><b>${num(rec[m][k])}</b></div>`).join("")}</div>
      <p class="note">${rec[by[9]][k] ? by[9] + " had the fewest sets." : E.join(by.filter(m => !rec[m][k])) + " had no sets in this period."}</p></section>`);
  }

  /* ---------- progress ---------- */
  function chart(P) {
    const p = P.slice(-20), W = 340, H = 150, v = p.map(q => q.v), lo = Math.min(...v), hi = Math.max(...v), t0 = +new Date(p[0].t), t1 = +new Date(p[p.length - 1].t);
    const x = q => 6 + (new Date(q.t) - t0) / ((t1 - t0) || 1) * (W - 14), y = q => 108 - (q.v - lo) / ((hi - lo) || 1) * 76;
    return `<svg class="line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Estimated one-rep max from ${wt(v[0])} to ${wt(v[v.length - 1])}"><path d="M${p.map(q => x(q).toFixed(1) + " " + y(q).toFixed(1)).join("L")}L${x(p[p.length - 1])} 122L6 122Z" fill="rgba(124,196,255,.16)"/><path d="M${p.map(q => x(q).toFixed(1) + " " + y(q).toFixed(1)).join("L")}" fill="none" stroke="var(--blue)" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(p[p.length - 1])}" cy="${y(p[p.length - 1])}" r="5" fill="#fff"/><text x="6" y="${Math.max(14, y(p[0]) - 12)}">${wt(v[0])}</text><text x="${W - 2}" y="${Math.max(14, y(p[p.length - 1]) - 12)}" text-anchor="end">${wt(v[v.length - 1])}</text><text x="6" y="143">${date(p[0].t)}</text><text x="${W - 2}" y="143" text-anchor="end">${date(p[p.length - 1].t)}</text></svg>`;
  }
  let openLift = null;
  function progress() {
    const now = Date.now(), on = new Set(D.workouts.map(w => E.ymd(w.start_time))), m = E.monday(now), cells = [...Array(28)].map((_, i) => { const d = new Date(m); d.setDate(d.getDate() - 21 + i); return d; });
    const td = E.ymd(now), recent = bests.filter(b => now - new Date(b.t) < 30 * 864e5), seen = new Set(), list = recent.filter(b => !seen.has(b.id) && seen.add(b.id)).slice(0, 5);
    const sess = D.workouts.filter(w => now - new Date(w.start_time) < 28 * 864e5).length, n = E.streak(D.workouts, now);
    return page(n ? n + (n === 1 ? " week" : " weeks") + " in a row" : "Start a streak", "", `
      <div class="stats"><div class="glass"><b>${sess}</b><small>sessions in 4 weeks</small></div><div class="glass"><b>${recent.length}</b><small>personal bests in 30 days</small></div><div class="glass"><b>${Math.round(E.pace(D.workouts) * 10) / 10}</b><small>minutes per set</small></div></div>
      <section class="glass"><h2>Last 4 weeks</h2><div class="cal">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<span>${d}</span>`).join("")}${cells.map(d => { const k = E.ymd(d); return `<i class="${on.has(k) ? "on" : ""}${k === td ? " now" : ""}${k > td ? " next" : ""}"${on.has(k) ? ' aria-label="' + d.getDate() + ', trained"' : ""}>${d.getDate()}</i>`; }).join("")}</div></section>
      <section class="glass"><h2>Latest personal bests</h2><small>By estimated one-rep max, the newest for each lift.</small>
      ${list.map(b => `<div class="pb"><b>${esc(b.title)}</b><b class="n">${wt(b.weight)} × ${b.reps}</b><small>${date(b.t)}</small><small class="go u">+${wt(b.v - b.was)} est. max</small></div>`).join("") || '<p class="note">None in the last 30 days. Your next one will show here.</p>'}</section>
      <section class="glass"><h2>Lifts</h2><small>${!S.bw && weighed() ? "Strength levels use your latest weight from Hevy, " + wt(weighed()) + ". Type one here to use that instead." : "Add your bodyweight to see rough strength levels. It stays on this device."}</small>
      <div class="bw"><label for="bw"><b>Bodyweight, ${S.unit}</b></label><input id="bw" type="number" inputmode="decimal" step="0.1" value="${S.bw ? num(S.unit === "lb" ? Math.round(S.bw * LB * 10) / 10 : S.bw) : ""}" placeholder="${S.unit === "lb" ? "e.g. 175" : "e.g. 80"}"></div>
      ${lifts.map(L => { const P = L.points, v = P[P.length - 1].v, l = E.level(L.title, v, bodyweight()); return `<details class="l" data-lift="${esc(L.id)}"${openLift === L.id ? " open" : ""}><summary><span><b>${esc(L.title)}</b><br><small>${l ? l.name + (l.next ? ", next level at " + wt(l.next) : "") : plural(P.length, "session")}</small></span><b class="n">${wt(v)}</b></summary>${P.length > 1 ? chart(P) : '<p class="note">One session so far. A chart appears after the next.</p>'}</details>`; }).join("")}
      <p class="note">Figures are estimated one-rep maxes. Levels are approximate and don't account for age or sex.</p></section>`);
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
  function settings() {
    const L = days();
    return page("Settings", "", `<section class="glass"><label class="f">What should Primed call you?<input id="call" maxlength="30" autocomplete="given-name" placeholder="${esc(who.name || "Your name")}" value="${esc(S.call || "")}"></label></section>
      <a class="glass go2" href="#split"><h2>My split</h2><small>${L.length ? esc(E.join(L.map(d => d.name))) : "No workouts yet"}</small><span class="marks" aria-hidden="true">${L.map(mark).join("")}</span></a>
      <section class="glass"><h2>Units</h2><div class="chips" role="group" aria-label="Units">${["kg", "lb"].map(u => `<button type="button" class="chip" id="u-${u}" data-unit="${u}" ${pressed(S.unit === u)}>${u}</button>`).join("")}</div></section>
      <section class="glass"><h2>Your Hevy account</h2><p class="note" style="margin-top:6px">Signed in as ${esc(who.name || "you")}, with ${plural(D.workouts.length, "workout")} read${D.synced ? ", last checked at " + clock(D.synced) : ""}. They're kept in this browser only.</p>
        <button type="button" class="big alt" id="sync">Check for new workouts</button><button type="button" class="big alt" id="leave">Sign out and delete my data</button>
        <p class="note">This removes your workouts and choices from this browser. To withdraw Primed's permission as well, open your Hevy profile settings and go to Apps and AI plugins.</p></section>
      <p class="foot">Primed is an independent companion for Hevy, not made or endorsed by Hevy. <a href="privacy.html">Privacy</a></p>`, '<a class="back" href="#home">Home</a>');
  }

  /* ---------- sign in ---------- */
  const WHY = { declined: "You chose not to connect, so nothing was shared.", expired: "That sign-in took too long or started in another tab. Please try again.", failed: "Hevy didn't finish the sign-in. Please try again in a minute.", ended: "Your Hevy connection has ended, so your workouts were deleted from this browser." };
  const RESTED = Object.fromEntries(E.MUSCLES.map(m => [m, { pct: 100 }]));
  function splash() {
    const why = trouble || bye || WHY[location.hash.split("-")[1]];
    return `<div class="in splash"><div class="brand"><img src="icon.svg" alt="" width="34" height="34">Primed</div>
      <div class="bodies" aria-hidden="true">${Body.draw("front", RESTED, { tier })}${Body.draw("back", RESTED, { tier })}</div>
      <section class="glass"><h1>Know what to train today</h1><p class="why">Primed reads your Hevy workouts to see which muscles have recovered, then picks your session, how long it'll take and what to lift.</p>
      ${why ? `<p class="alert" role="status" style="margin-top:14px">${esc(why)}</p>` : ""}
      ${{ checking: '<p class="wait" role="status">Checking your sign-in</p>', ready: '<a class="big" id="signin" href="/oauth/login">Sign in with Hevy</a>', retry: '<button type="button" class="big" id="again">Try again</button>', closed: '<p class="note">Sign-in isn\'t available here yet.</p>' }[gate]}
      <p class="ro">Read-only. Primed can't change anything in Hevy.</p>
      <details><summary>What Primed reads and where it goes</summary><ul class="reads"><li><b>Workouts</b><small>For recovery, target weights and personal bests</small></li><li><b>Routines</b><small>To pick your next session and trim it to your time</small></li><li><b>Exercises</b><small>To know which muscles each one trains</small></li><li><b>Body measurements</b><small>To show your weight and measurements, and work out strength levels</small></li><li><b>Username</b><small>To show whose account is signed in. Hevy also sends a profile picture, which isn't used or kept.</small></li></ul>
      <p class="note">Your workouts pass through Primed's server on Cloudflare and are kept only in this browser. There's no database, no adverts and no AI. You can sign out and delete everything from Settings.</p></details></section>
      <p class="foot">An independent companion for Hevy, not made or endorsed by Hevy. For ages 16 and over. <a href="privacy.html">Privacy notice</a></p></div>`;
  }
  /* signed in, but nothing has been read yet */
  const waiting = () => page("Getting to know your training", "Reading your workouts from Hevy. The first time takes a little longer.", trouble ? '<button type="button" class="big alt" id="leave">Sign out</button>' : `<section class="glass"><p class="wait" style="margin:0" role="status" id="busy">${esc(busy || "This page fills in by itself")}</p></section>`);

  /* ---------- drawing and events ---------- */
  const VIEWS = { home, today, muscles, progress, split, settings }, here = () => { const h = location.hash.slice(1).split("-")[0]; return VIEWS[h] ? h : "home"; };
  const inSetup = () => !S.set || !!S.draft;
  /* a new step: start at the top, and tell screen readers where they are */
  const turn = () => { picking = null; msg = ""; draw(); const h = $("h1"); if (h) h.focus({ preventScroll: true }); };
  function draw(keep) {
    const id = document.activeElement && document.activeElement.id, scr = [...view.querySelectorAll(".chips")].map(c => c.scrollLeft), y = scrollY;
    /* on the sign-in page only the tile changes, so the figures don't start their animation again */
    const tile = !who && $(".splash .glass");
    if (tile) { const t = document.createElement("template"); t.innerHTML = splash(); tile.replaceWith(t.content.querySelector(".glass")); }
    else view.innerHTML = !who ? splash() : !D.synced ? waiting() : ed ? editor() : inSetup() ? setup() : VIEWS[here()]();
    const nav = $("nav"); nav.hidden = !who || (!!D.synced && (inSetup() || !!ed));
    nav.classList.toggle("off", ["settings", "split"].includes(here()));
    [...nav.children].forEach((a, i) => { if (a.hash.slice(1) !== here()) return a.removeAttribute("aria-current"); a.setAttribute("aria-current", "page"); nav.style.setProperty("--i", i); });
    if (!keep) return scrollTo(0, 0);
    view.querySelectorAll(".chips").forEach((c, i) => c.scrollLeft = scr[i] || 0);
    scrollTo(0, y);
    const el = id && document.getElementById(id); if (el) el.focus({ preventScroll: true });
  }
  const setDays = l => { S.split = E.changeSplit(S.split, l); save(); };
  addEventListener("hashchange", () => { msg = ""; ed = picking = null; draw(); });
  /* coming back with the Back button can show a page from before signing in or out */
  addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
  view.addEventListener("click", e => {
    const b = e.target.closest("button,[data-muscle]"); if (!b) return;
    const d = b.dataset;
    if (b.id === "again") return void start();
    if (d.feel) { const r = state().rec[d.feel]; S.feel = { ...S.feel, [d.feel]: E.answer(S.feel[d.feel], r.said === d.v ? null : d.v, E.recovery(D.workouts, tpl, unanswered(d.feel))[d.feel].pct) }; }
    else if (d.min) S.minutes = +d.min;
    else if (d.day) { const s = state(); S.pick = s.auto && s.auto.day.id === d.day ? null : { d: E.ymd(Date.now()), id: d.day }; }
    else if (d.open) open = open === d.open ? null : d.open;
    else if (d.muscle) { open = d.muscle; draw(true); $("#m-" + open).scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); return; }
    else if (d.range) range = +d.range;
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
  /* the estimate as it stood before today's answer, so changing your mind doesn't count twice */
  const unanswered = m => { const f = { ...S.feel }, a = f[m]; if (a && a.d === E.ymd(Date.now())) f[m] = { f: a.b, b: a.b, d: null, v: null }; return f; };
  view.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.muscle) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
  view.addEventListener("change", e => {
    const d = e.target.dataset;
    if (d.link) { setEditing(Split.link(editing(), editing()[+d.to].id, d.link)); draw(true); }
    else if (e.target.id === "bw") { const v = +e.target.value / (S.unit === "lb" ? LB : 1); S.bw = v >= 30 && v <= 300 ? v : null; save(); draw(true); }
    else if (e.target.id === "call") { S.call = e.target.value.trim(); save(); }
  });
  view.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.lift; if (k) openLift = e.target.open ? k : openLift === k ? null : openLift; else if (e.target.className === "rest") openRest = e.target.open; }, true);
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
