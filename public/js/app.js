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
  const cleanLog = l => (Array.isArray(l) ? l : []).filter(e => e && /^\d{4}-\d\d-\d\d$/.test(e.d) && Array.isArray(e.days)).map(e => ({ d: e.d, days: e.days.filter(d => d && d.id).slice(0, 8).map(d => ({ id: String(d.id).slice(0, 40), name: String(d.name || "").slice(0, 30), routine: String(d.routine || "").slice(0, 60) })) })).sort((a, b) => a.d < b.d ? -1 : 1);
  let S;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  /* switch to a set of workouts, with the choices saved for that person */
  function use(data, key) {
    D = Hevy.withRepeats(data); KEY = key;
    tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
    lifts = E.lifts(D.workouts); bests = E.bests(lifts);
    S = { split: [], feel: {}, minutes: 0, pick: null, bw: null, unit: null };
    try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; S = { ...S, ...o, split: cleanLog(o.split) }; } catch (e) {}
    if (!S.unit) S.unit = E.looksLikePounds(D.workouts) ? "lb" : "kg";
    if (!S.split.length) { const l = E.suggestSplit(D.workouts, D.routines, tpl); if (l.length) S.split = [{ d: "2000-01-01", days: l }]; }
  }

  const days = () => E.splitAt(S.split, E.ymd(Date.now()));
  function state() {
    const now = Date.now(), rec = E.recovery(D.workouts, tpl, S.feel, now), pick = S.pick && S.pick.d === E.ymd(now) ? S.pick.id : null;
    return { rec, ...E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days: days(), rec, pick, now }) };
  }
  const top = () => `<div class="top"><span>Primed</span><span id="who">${esc(busy || who.name || "Signed in")}</span></div>${trouble ? `<p class="alert" role="status">${esc(trouble)} <button type="button" id="retry">Try again</button></p>` : ""}`;
  const page = (title, why, tiles) => `<div class="in">${top()}<header class="hd"><h1>${title}</h1>${why ? `<p class="why">${why}</p>` : ""}</header>${tiles}</div>`;
  const tier = p => p >= E.READY ? "" : p >= 45 ? "mid" : "low";
  const KEYS = '<p class="key"><span><i style="--c:var(--good)"></i>Ready</span><span><i style="--c:var(--mid)"></i>Nearly there</span><span><i style="--c:#ff7a86"></i>Needs rest</span></p>';
  const pressed = b => `aria-pressed="${!!b}"`;
  const feelSeg = (m, r) => `<div class="seg" role="group" aria-label="How does your ${m.toLowerCase()} feel?">${["fresh", "okay", "sore"].map(v => `<button type="button" id="f-${m}-${v}" data-feel="${m}" data-v="${v}" ${pressed(r.said === v)}>${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div>`;

  /* ---------- today ---------- */
  function today() {
    const s = state();
    if (s.kind === "none") return D.routines.length
      ? page("Set up your split", "Add at least one day with a routine and your first suggestion appears here.", '<a class="big" href="#split">Go to my split</a>')
      : page("Nothing to go on yet", "Save a routine in Hevy, or log the same workout twice, then come back. Primed reads those to suggest what to train.", '<button type="button" class="big" id="sync">Check again</button>');
    const { at, rec } = s, routine = D.routines.find(r => r.id === at.day.routine), perSet = E.pace(D.workouts), f = E.fit(routine, S.minutes, perSet);
    const title = s.kind === "rest" ? "Rest or go light" : at.day.name;
    const rows = f.keep.map(q => {
      const t = E.target(q.e, D.workouts, tpl, rec, S.unit === "lb"), w = t.timed ? ["", "As before"] : t.go > 0 ? ["u", t.help ? "Less help" : t.weight ? "Go up" : "More reps"] : t.go < 0 ? ["d", "Ease off"] : ["", t.first ? "First time" : "Same weight"];
      return `<li class="lift"><h3>${esc(q.e.title)}</h3><div class="num">${t.timed ? "Timed" : t.first ? "Start light" : t.weight ? wt(t.weight) + (t.help ? " help" : "") : "Bodyweight"}<small>${t.timed ? plural(q.sets, "set") : q.sets + " × " + (t.reps || (q.e.sets[0] && q.e.sets[0].reps) || 10)}</small></div>
        <small style="grid-column:1/-1"><span class="go ${w[0]}">${w[1]}.</span> ${esc(t.why)}.${q.sets < q.was ? ` Cut from ${q.was} sets.` : ""}</small></li>`;
    }).join("");
    return page(esc(title), s.kind === "done" ? "You've trained today. This is next: " + esc(s.why[0].toLowerCase() + s.why.slice(1)) : esc(s.why), `
      <div class="chips" style="margin-top:0" role="group" aria-label="Choose a day">${s.list.map(x => `<button type="button" class="chip" id="d-${esc(x.day.id)}" data-day="${esc(x.day.id)}" ${pressed(x === at)}>${esc(x.day.name)}</button>`).join("")}</div>
      <section class="glass"><div class="bodies">${Body.draw("front", rec, { focus: at.main, tier })}${Body.draw("back", rec, { focus: at.main, tier })}</div>${KEYS}</section>
      <section class="glass"><h2>How do they feel?</h2><small>Your answer updates today's plan and teaches Primed how fast you recover.</small>
        ${!at.main.length ? '<p class="note">This session has no muscles to track.</p>' : ""}${at.main.map(m => `<div class="feel"><div><b>${m}</b><small>${rec[m].pct}% recovered</small></div>${feelSeg(m, rec[m])}</div>`).join("")}</section>
      <section class="glass"><h2>How long have you got?</h2><small>About ${f.full} minutes in full, going by how long you usually take.</small>
        <div class="chips" role="group" aria-label="Time available">${[0, 30, 40, 50, 60].map(m => `<button type="button" class="chip" id="t-${m}" data-min="${m}" ${pressed(S.minutes === m)}>${m ? m + " min" : "Full session"}</button>`).join("")}</div></section>
      <section class="glass"><h2>What to lift, about ${f.minutes} min</h2><ul>${rows}</ul>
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
      <section class="glass"><h2>Lifts</h2><small>Add your bodyweight to see rough strength levels. It stays on this device.</small>
      <div class="bw"><label for="bw"><b>Bodyweight, ${S.unit}</b></label><input id="bw" type="number" inputmode="decimal" step="0.1" value="${S.bw ? num(S.unit === "lb" ? Math.round(S.bw * LB * 10) / 10 : S.bw) : ""}" placeholder="${S.unit === "lb" ? "e.g. 175" : "e.g. 80"}"></div>
      ${lifts.map(L => { const P = L.points, v = P[P.length - 1].v, l = E.level(L.title, v, S.bw); return `<details class="l" data-lift="${esc(L.id)}"${openLift === L.id ? " open" : ""}><summary><span><b>${esc(L.title)}</b><br><small>${l ? l.name + (l.next ? ", next level at " + wt(l.next) : "") : plural(P.length, "session")}</small></span><b class="n">${wt(v)}</b></summary>${P.length > 1 ? chart(P) : '<p class="note">One session so far. A chart appears after the next.</p>'}</details>`; }).join("")}
      <p class="note">Figures are estimated one-rep maxes. Levels are approximate and don't account for age or sex.</p></section>`);
  }

  /* ---------- split ---------- */
  let msg = "";
  function split() {
    const L = days();
    return page("My split", "The days you rotate through. Link each one to a Hevy routine and Primed works out which is due.", `
      <section class="glass"><h2>${plural(L.length, "day")}</h2><small>Call them anything. Changes save as you go, and past weeks keep the split they had.</small>
      ${L.map((d, i) => `<div class="day"><label class="f">Name<input id="n-${esc(d.id)}" data-name="${i}" maxlength="30" value="${esc(d.name)}"></label><label class="f">Routine<select id="s-${esc(d.id)}" data-routine="${i}"><option value="">Choose one</option>${D.routines.map(r => `<option value="${esc(r.id)}"${r.id === d.routine ? " selected" : ""}>${esc(r.title)}</option>`).join("")}</select></label><button type="button" data-del="${i}" aria-label="Remove ${esc(d.name)}">×</button></div>`).join("")}
      ${L.length < 8 ? '<button type="button" class="big alt" id="add">Add a day</button>' : ""}<button type="button" class="big alt" id="reset">Suggest a split from my routines</button></section>
      <section class="glass"><h2>Move it to another device</h2><small>Copy your split here, then paste it in on the other device.</small>
      <label class="f" style="margin-top:12px">Split backup<textarea id="backup" rows="3" spellcheck="false">${esc(JSON.stringify(S.split))}</textarea></label>
      <div class="row"><button type="button" class="big alt" id="copy">Copy</button><button type="button" class="big alt" id="restore">Restore</button></div><p class="note" role="status">${esc(msg)}</p></section>
      <section class="glass"><h2>Units</h2><div class="chips" role="group" aria-label="Units">${["kg", "lb"].map(u => `<button type="button" class="chip" id="u-${u}" data-unit="${u}" ${pressed(S.unit === u)}>${u}</button>`).join("")}</div></section>
      <section class="glass"><h2>Your Hevy account</h2><p class="note" style="margin-top:6px">Signed in as ${esc(who.name || "you")}, with ${plural(D.workouts.length, "workout")} read${D.synced ? ", last checked at " + new Date(D.synced).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}. They're kept in this browser only.</p>
        <button type="button" class="big alt" id="sync">Check for new workouts</button><button type="button" class="big alt" id="leave">Sign out and delete my data</button>
        <p class="note">This removes your workouts and choices from this browser. To withdraw Primed's permission as well, open your Hevy profile settings and go to Apps and AI plugins.</p></section>
      <p class="foot">Primed is an independent companion for Hevy, not made or endorsed by Hevy. <a href="privacy.html">Privacy</a></p>`);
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
      <details><summary>What Primed reads and where it goes</summary><ul class="reads"><li><b>Workouts</b><small>For recovery, target weights and personal bests</small></li><li><b>Routines</b><small>To pick your next session and trim it to your time</small></li><li><b>Exercises</b><small>To know which muscles each one trains</small></li><li><b>Username</b><small>To show whose account is signed in. Hevy also sends a profile picture, which isn't used or kept.</small></li></ul>
      <p class="note">Your workouts pass through Primed's server on Cloudflare and are kept only in this browser. There's no database, no adverts and no AI. You can sign out and delete everything from My split.</p></details></section>
      <p class="foot">An independent companion for Hevy, not made or endorsed by Hevy. For ages 16 and over. <a href="privacy.html">Privacy notice</a></p></div>`;
  }
  /* signed in, but nothing has been read yet */
  const waiting = () => page("Getting to know your training", "Reading your workouts from Hevy. The first time takes a little longer.", trouble ? '<button type="button" class="big alt" id="leave">Sign out</button>' : '<section class="glass"><p class="wait" style="margin:0" role="status">This page fills in by itself</p></section>');

  /* ---------- drawing and events ---------- */
  const VIEWS = { today, muscles, progress, split }, here = () => { const h = location.hash.slice(1).split("-")[0]; return VIEWS[h] ? h : "today"; };
  function draw(keep) {
    const id = document.activeElement && document.activeElement.id, scr = [...view.querySelectorAll(".chips")].map(c => c.scrollLeft), y = scrollY;
    /* on the sign-in page only the tile changes, so the figures don't start their animation again */
    const tile = !who && $(".splash .glass");
    if (tile) { const t = document.createElement("template"); t.innerHTML = splash(); tile.replaceWith(t.content.querySelector(".glass")); }
    else view.innerHTML = !who ? splash() : !D.synced ? waiting() : VIEWS[here()]();
    const nav = $("nav"); nav.hidden = !who;
    [...nav.children].forEach((a, i) => { if (a.hash.slice(1) !== here()) return a.removeAttribute("aria-current"); a.setAttribute("aria-current", "page"); nav.style.setProperty("--i", i); });
    if (!keep) return scrollTo(0, 0);
    view.querySelectorAll(".chips").forEach((c, i) => c.scrollLeft = scr[i] || 0);
    scrollTo(0, y);
    const el = id && document.getElementById(id); if (el) el.focus({ preventScroll: true });
  }
  const setDays = l => { S.split = E.changeSplit(S.split, l); save(); };
  addEventListener("hashchange", () => { msg = ""; draw(); });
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
    else if (b.id === "sync" || b.id === "retry") return void refresh(true);
    else if (b.id === "leave") return void leave();
    else if (d.del) { const l = days().map(x => ({ ...x })); l.splice(+d.del, 1); setDays(l); }
    else if (b.id === "add") setDays([...days(), { id: "d" + Date.now().toString(36), name: "Day " + (days().length + 1), routine: "" }]);
    else if (b.id === "reset") setDays(E.suggestSplit(D.workouts, D.routines, tpl));
    else if (b.id === "copy") { const done = t => { msg = t; draw(true); }; navigator.clipboard ? navigator.clipboard.writeText(JSON.stringify(S.split)).then(() => done("Copied."), () => done("Couldn't copy. Select the text and copy it yourself.")) : done("Couldn't copy. Select the text and copy it yourself."); return; }
    else if (b.id === "restore") { let l = []; try { l = cleanLog(JSON.parse($("#backup").value)); } catch (x) {} if (l.length) { S.split = l; msg = "Split restored."; } else msg = "That isn't a split backup. Paste the whole text you copied."; }
    else return;
    save(); draw(true);
  });
  /* the estimate as it stood before today's answer, so changing your mind doesn't count twice */
  const unanswered = m => { const f = { ...S.feel }, a = f[m]; if (a && a.d === E.ymd(Date.now())) f[m] = { f: a.b, b: a.b, d: null, v: null }; return f; };
  view.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.muscle) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
  view.addEventListener("change", e => {
    const d = e.target.dataset, l = days().map(x => ({ ...x }));
    if (d.name) { l[+d.name].name = e.target.value.trim() || "Day " + (+d.name + 1); setDays(l); $("#backup").value = JSON.stringify(S.split); }
    else if (d.routine) { l[+d.routine].routine = e.target.value; setDays(l); $("#backup").value = JSON.stringify(S.split); }
    else if (e.target.id === "bw") { const v = +e.target.value / (S.unit === "lb" ? LB : 1); S.bw = v >= 30 && v <= 300 ? v : null; save(); draw(true); }
  });
  view.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.lift; if (k) openLift = e.target.open ? k : openLift === k ? null : openLift; }, true);
  /* ---------- live data ---------- */
  const TROUBLE = { offline: "You're offline.", busy: "Hevy is busy. Wait a few minutes.", hevy: "Couldn't reach Hevy." };
  const mine = () => BASE + ":" + who.user;
  /* back to the sign-in page, leaving nothing of theirs behind */
  function forget() {
    who = null; D = null; busy = trouble = ""; gate = "ready";
    try { Object.keys(localStorage).filter(k => k.startsWith(BASE)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    return Hevy.wipe();
  }
  async function leave() {
    try { await Hevy.logout(); } catch (e) { trouble = "Couldn't sign out. Check your connection."; return draw(true); }
    await forget(); bye = "You're signed out, and your data has been deleted from this browser."; history.replaceState(null, "", "#today"); draw();
  }
  /* don't redraw under someone who is typing; the next tap or tab shows the new numbers */
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
  const redraw = () => { if (!typing()) draw(true); };
  let running = false;
  async function refresh(force) {
    if (running || !who || (!force && D.synced && Date.now() - D.synced < 3e5)) return;
    running = true; trouble = "";
    const say = t => { busy = t; const el = $("#who"); if (el) el.textContent = t; };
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
    if (location.hash.startsWith("#connect")) history.replaceState(null, "", "#today");
    if (!D.synced) busy = "Reading your workouts";
    draw(); refresh(true);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && who) { if (here() !== "split" && !running) redraw(); refresh(); } });
  start();
}
