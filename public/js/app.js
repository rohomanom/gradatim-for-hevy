/* Screens. Nothing but the sign-in page is shown until someone has signed in with Hevy. After that this reads their data in Hevy's shape,
   asks engine.js for the answers and draws them. Choices are kept in this browser only. */
{
  const E = Engine, T = Trends, view = document.querySelector("#view"), ghost = document.querySelector("#ghost");
  /* the page sliding away stays in #ghost for a moment, last in the document, and doesn't count */
  const $ = (s, r = document) => { const e = r.querySelector(s); return e && ghost.contains(e) ? null : e; };
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BASE = "primed-v1";
  let D, tpl, KEY;
  /* The background belongs to this browser rather than the account, so it's already right while the sign-in is being checked.
     Its key starts with BASE, so signing out clears it with everything else. The colours are in app.css. Each is a moving scene in scene.js. */
  const BGS = { mountain: "Mountains", coast: "Coast", forest: "Forest", desert: "Desert", arctic: "Northern lights", autumn: "Autumn hills" }, BG = BASE + "-scene";
  let bg = "mountain";
  function paint(k) {
    bg = Object.hasOwn(BGS, k) ? k : "mountain"; document.documentElement.dataset.bg = bg; Scene.wake();
    $("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--night").trim();
  }
  try { paint(localStorage.getItem(BG)); } catch (e) { paint(); }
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
  const cleanLog = Backup.log;
  /* a half-finished setup, kept so closing the page doesn't lose it */
  const cleanDraft = q => q && Array.isArray(q.days) ? { step: [2, 3].includes(q.step) ? q.step : 1, day: q.day > 0 ? Math.floor(q.day) : 0, tops: E.cleanTops(q.tops), days: Split.clean(q.days), off: Split.clean(q.off), again: !!q.again,
    ask: q.again ? 0 : [0, 1, 2, 3].includes(q.ask) ? q.ask : 1, nosex: !!q.nosex, own: !!q.own } : null;
  let S, unsaved = false;
  /* When the phase or goal changed, so a recap is judged by what applied then. The first entry covers everything before it, and a second change in a day replaces the first. */
  function notePhase() {
    const l = S.phases, z = l[l.length - 1], d = E.ymd(Date.now()), now = { p: S.phase, g: S.goal }; if (z ? z.p === now.p && z.g === now.g : !now.p) return;
    S.phases = z ? [...l.filter(q => q.d < d), { d, ...now }] : [{ d: "0000-00-00", ...now }];
  }
  const save = () => { notePhase(); try { localStorage.setItem(KEY, JSON.stringify(S)); unsaved = false; } catch (e) { unsaved = true; } };
  /* switch to a set of workouts, with the choices saved for that person */
  function use(data, key) {
    /* in a browser that won't save anything, the choices made since opening the page are the only copy */
    const held = unsaved && KEY === key && S;
    D = data; KEY = key;
    tpl = Object.fromEntries(D.exercise_templates.map(t => [t.id, t]));
    if (held) return standIn();
    S = { split: [], set: false, draft: null, bw: null, unit: null, call: "", phase: null, goal: null, pick: null, swaps: null, pend: null, undo: null, sex: null, born: null, levels: null, mix: null, std: null, marks: null, hours: null, sore: {}, tops: {}, aims: {}, style: null, phases: [], recaps: [], reused: {}, go: [], pro: false, lost: {}, test: null, pics: [] };
    try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; S = { ...S, ...o, split: cleanLog(o.split), draft: cleanDraft(o.draft) }; if (!T.PHASES[S.phase]) S.phase = null; } catch (e) {}
    S.hours = E.cleanHours(S.hours); S.pics = Array.isArray(S.pics) ? S.pics : []; S.sore = E.cleanFeel(S.sore); S.tops = E.cleanTops(S.tops); S.aims = E.cleanAims(S.aims); S.style = E.cleanStyle(S.style); S.marks = Backup.marks(onlyAdded(S.marks)); S.phases = Backup.phases(S.phases); S.recaps = Backup.recaps(S.recaps); S.reused = Backup.reused(S.reused); S.test = Strength.clean(S.test); S.go = (Array.isArray(S.go) ? S.go : []).map(String).slice(0, 8); if (!S.lost || typeof S.lost !== "object") S.lost = {}; notePhase();
    if (!S.unit) S.unit = E.looksLikePounds(D.workouts) ? "lb" : "kg";
    standIn();
  }
  /* repeated workouts stand in for the routines a split has no real one for */
  const standIn = () => {
    /* a workout done before its routine was replaced by another goes by its name instead */
    const old = w => w.routine_id && +new Date(w.start_time) < S.reused[w.routine_id];
    if (D.workouts.some(old)) D = { ...D, workouts: D.workouts.map(w => old(w) ? { ...w, routine_id: null } : w) };
    D = Hevy.withRepeats(D, [...days(), ...(S.draft ? [...S.draft.days, ...S.draft.off] : [])].flatMap(d => d.routines));
  };

  const days = () => E.splitAt(S.split, E.ymd(Date.now()));
  /* what to train next */
  function state() {
    const now = Date.now(), rec = E.recovery(D.workouts, tpl, S.sore, now, S.hours), td = E.ymd(now);
    /* a workout picked by hand lasts for the day, or until it's been done */
    const p = S.pick && S.pick.d === td && !D.workouts.some(w => E.ymd(w.start_time) === td && +new Date(w.end_time) > S.pick.t && kind(w).id === S.pick.id) ? S.pick.id : null;
    return { rec, ...E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days: days(), rec, pick: p, now }) };
  }
  const alertBar = () => trouble ? `<p class="alert" role="status">${esc(trouble)} <button type="button" id="retry">Try again</button></p>` : D && S.set && !S.draft && !ed && ["home", "today"].includes(here()) && bare(days()).length ? `<p class="alert" id="lack" role="status">${needs(bare(days()))} <a href="#split">Save ${bare(days()).length === 1 ? "it" : "them"} now</a></p>` : "";
  /* ---------- help videos ---------- */
  /* Each screen's "?" plays public/videos/<key>.mp4. Until that file exists, a "coming soon" page shows instead, so adding a video is only adding the file. */
  const HELP = { you: "About you", goal: "Your goal", style: "Progression style", pick: "Choosing your split", link: "Linking your routines", tops: "Picking your top sets", edit: "Making a workout", home: "Home", checkin: "Check-in", today: "Today", workouts: "Workouts", workout: "A past workout", progress: "Progress", split: "My split", settings: "Settings", recovery: "Recovery time", values: "Level values", about: "About Gradatim+", test: "Strength test", feedback: "Leave feedback", "new-2": "What's new in version 2" };
  /* setup's questions, the strength test and Leave feedback have no videos, so they show no "?". Take a page out of here when its video is added. */
  const SILENT = ["you", "goal", "style", "test", "feedback"];
  const helpKey = () => ed ? "edit" : inSetup() ? S.draft && S.draft.ask ? SILENT[S.draft.ask - 1] : S.draft && S.draft.step > 1 ? S.draft.step === 3 ? "tops" : "link" : "pick" : tp && here() === "split" ? "tops" : here();
  /* A speech bubble points at the "?" on each page with a video, until that page's "?" or the bubble is tapped. Settings brings them all back.
     The key doesn't start with BASE, so signing out doesn't bring them back. */
  const HINTS = "gradatim-hints-seen";
  let hinted = [], hintAt = "";
  try { const l = JSON.parse(localStorage.getItem(HINTS)); if (Array.isArray(l)) hinted = l; } catch (e) {}
  const setHinted = l => { hinted = l; try { localStorage.setItem(HINTS, JSON.stringify(l)); } catch (e) {} };
  function hint(k) {
    if (k === "about" || hinted.includes(k)) return "";
    /* it fades in once per visit, not each time the page is redrawn */
    const fresh = hintAt !== k; hintAt = k;
    return `<span class="bub${fresh ? " new" : ""}" id="hint"><button type="button" class="hgo" data-help="${k}">First time? Start here</button><button type="button" id="hint-x" aria-label="Dismiss this suggestion">${ICO("M7 7l10 10M17 7L7 17", 2)}</button></span>`;
  }
  function unhint() {
    const k = helpKey(), el = $("#hint"); if (!el) return;
    setHinted([...hinted, k]); el.remove();
  }
  const helpButton = () => { const k = helpKey(); return SILENT.includes(k) ? "" : `<span class="askw"><button type="button" class="gear ask" id="help-b" data-help="${k}" aria-haspopup="dialog" aria-label="Help video: ${HELP[k]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 8.2a4.2 4.2 0 1 1 6.3 3.7c-1.4.8-2.1 1.6-2.1 3.1M12 19.4v.1"/></svg></button>${hint(k)}</span>`; };
  const film = document.createElement("dialog"); film.id = "help"; film.setAttribute("aria-labelledby", "help-t"); document.body.append(film);
  function openHelp(k) {
    film.innerHTML = `<div class="hpt"><h2 id="help-t">${HELP[k]}</h2><button type="button" class="shx" aria-label="Close">${ICO("M6 6l12 12M18 6L6 18", 1.9)}</button></div><video controls autoplay playsinline src="videos/${k}.mp4"></video>`;
    const v = $("video", film); let began = false;
    v.addEventListener("loadedmetadata", () => { began = true; film.classList.add("on"); });
    v.addEventListener("error", () => {
      if (!v.isConnected) return;
      film.classList.remove("on");
      const [a, b] = began || !navigator.onLine ? ["The video couldn't load", "Check your connection, then close this and try again."] : ["Video coming soon", "It will show you what to do on this page and how each part works."];
      v.outerHTML = `<div class="soon" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg><b>${a}</b><p>${b}</p></div>`;
    });
    film.showModal();
  }
  film.addEventListener("click", e => { if (e.target.closest(".shx")) film.close(); });
  /* taking the video away stops its sound. The page may have been redrawn meanwhile, so focus goes to the "?" that's there now. */
  film.addEventListener("close", () => { film.innerHTML = ""; film.classList.remove("on"); const b = $("#help-b"); if (b) b.focus({ preventScroll: true }); });

  /* ---------- welcome and what's new videos ---------- */
  /* Each plays once. The welcome is for someone new: after the Home Screen step, before setup. What's new is for someone already set up, the first time they open this version.
     The keys don't start with BASE, so signing out doesn't bring them back. For the next version's video, give NEWS and NEWS_FILE new names, and HELP its title. */
  const WELCOMED = "gradatim-welcomed", NEWS = "gradatim-news-2", NEWS_FILE = "new-2";
  const watched = k => { try { return !!localStorage.getItem(k); } catch (e) { return false; } }, watch = k => { try { localStorage.setItem(k, "1"); } catch (e) {} };
  const tour = document.createElement("dialog"); tour.id = "tour"; document.body.append(tour);
  const toured = new Set();
  /* everything is new to someone still in setup, so they've no need of what's new */
  const greet = () => { if (S.set) return play(NEWS, NEWS_FILE, HELP[NEWS_FILE]); if (!watched(NEWS)) watch(NEWS); play(WELCOMED, "onboarding", "Welcome video"); };
  function play(key, file, name) {
    if (tour.open || toured.has(key) || watched(key)) return;
    toured.add(key); tour.dataset.key = key; tour.setAttribute("aria-label", name);
    tour.innerHTML = `<video playsinline tabindex="-1" autofocus preload="auto" src="videos/${file}.mp4"></video><button type="button" class="tsk" id="tour-skip">Skip</button><button type="button" class="big" id="tour-go" hidden></button>`;
    const v = $("video", tour), go = $("#tour-go", tour);
    /* what the one button does depends on what the browser allowed */
    const show = () => { const t = v.paused && !v.ended ? "Play" : v.muted ? "Tap for sound" : ""; go.hidden = !t; go.textContent = t; };
    const quiet = () => { v.muted = true; v.play().catch(show); };
    const tap = () => { if (v.muted) { v.muted = false; v.currentTime = 0; v.play().catch(quiet); } else if (v.paused) v.play().catch(quiet); else v.pause(); };
    ["play", "pause", "volumechange"].forEach(t => v.addEventListener(t, show));
    v.addEventListener("ended", () => tour.close());
    /* if it can't load, carry on, and offer it again next time */
    v.addEventListener("error", () => { if (v.isConnected) { tour.dataset.failed = "1"; tour.close(); } });
    v.addEventListener("click", tap); go.addEventListener("click", tap); $("#tour-skip", tour).addEventListener("click", () => tour.close());
    /* the video opens with the same animation, so don't show it twice */
    const intro = $(".intro", document); if (intro) intro.click();
    tour.showModal();
    /* sound needs a recent tap, which there hasn't been when the app is opened from the Home Screen. Then it starts silent, with its captions. */
    v.play().catch(e => { if (e.name === "NotAllowedError") quiet(); });
  }
  tour.addEventListener("close", () => {
    if (!tour.dataset.failed) watch(tour.dataset.key);
    delete tour.dataset.failed; tour.innerHTML = ""; const h = $("h1"); if (h) h.focus({ preventScroll: true });
  });

  /* when it last read Hevy (tap to read again), help, and the way to Settings */
  const tools = () => `<div class="tools"><button type="button" class="sync${busy ? " on" : ""}" id="resync" aria-label="Check for new workouts, last checked at ${clock(D.synced)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-2.3-5.7M20 4v5h-5"/></svg><span>${busy ? "Updating" : clock(D.synced)}</span></button>${helpButton()}<a class="gear" href="#settings" aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></a></div>`;
  const top = () => `<div class="top"><span class="wm">${Intro.NAME}</span>${D.synced && !inSetup() && !ed ? tools() : `<div class="tools"><span id="who">${esc(who.name || "Signed in")}</span>${D.synced ? helpButton() : ""}</div>`}</div>${alertBar()}`;
  const page = (title, why, tiles, back = "", icon = "", end = "") => `<div class="in">${top()}<header class="hd">${back}${icon ? `<div class="ovh">${icon}` : ""}<h1 tabindex="-1">${title}</h1>${icon ? end + "</div>" : ""}${why ? `<p class="why">${why}</p>` : ""}</header>${tiles}</div>`;
  /* Today, Workouts and Progress: a first screen (.hero), then the details on one scrolling page (.blks). low: what sits at the bottom of the first screen. bar: the slim header once it has scrolled past. */
  const rel = ({ hero = "", low, cue, blocks, tail, bar, right = "", cls = "", color = "", extra = "" }) => `<div class="in rel"><section class="hero">${top()}${hero}<div class="low">${low}<button type="button" class="big wb" id="cue"><span>${cue}<i aria-hidden="true"></i></span></button></div></section>
    <div class="blks ${cls}"${color && ` style="--c:${color}"`}>${blocks}<div class="tail">${tail}</div></div><div class="shd" inert><span class="shn">${bar}</span>${right}</div>${extra}</div>`;
  const tier = p => p >= E.READY ? "" : p >= 45 ? "mid" : "low";
  const mark = d => `<span class="ti" style="--c:${d.color}"><svg viewBox="0 0 24 24" aria-hidden="true">${Split.ICONS[d.icon][1]}</svg></span>`;
  const pressed = b => `aria-pressed="${!!b}"`;

  /* ---------- home ---------- */
  const clock = t => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const hello = (h = new Date().getHours()) => h >= 4 && h < 12 ? "Good morning" : h >= 12 && h < 18 ? "Good afternoon" : "Good evening";
  /* once today's workout is in, praise instead: the next line each training day, the same one all that day */
  const PRAISE = ["Great job today", "Well done today", "Solid session", "Great work today", "Another one done", "You showed up"];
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
  /* Values for weighted lifts used to include bodyweight, so take it off. The new ones have their own key, so this happens once. */
  const onlyAdded = m => { const bw = bodyweight(), o = { ...m }; if (bw) Object.keys(o).filter(t => Standards.adds(t) && Standards.key(t) !== t && !/ added$/.test(t) && Array.isArray(o[t])).forEach(t => { const k = Standards.key(t); if (!o[k]) o[k] = o[t].map(v => v - bw); delete o[t]; }); return o; };
  /* every lift over time and its personal bests, worked out again only when the workouts or bodyweight change */
  let strong = { lifts: [], bests: [] }, strongFor = [];
  const strength = () => { const bw = bodyweight(); if (strongFor[0] !== D.workouts || strongFor[1] !== bw) { const lifts = E.lifts(D.workouts, bw); strong = { lifts, bests: E.bests(lifts) }; strongFor = [D.workouts, bw]; } return strong; };
  /* a lift's level for this person. STD goes up when the standards change, so levels that only moved for that reason aren't shown as promotions. */
  const STD = 8, me = () => ({ sex: S.sex, age: S.born ? new Date().getFullYear() - S.born : null, own: S.marks }), level = (title, v) => E.level(title, v, bodyweight(), me());
  /* when a muscle will be ready, in words */
  function when(t, now = Date.now()) {
    if (t == null || t <= now) return "now";
    const d = -E.daysAgo(t, now), h = new Date(t).getHours(), part = h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
    return d === 0 ? (part === "evening" ? "tonight" : "this " + part) : (d === 1 ? "tomorrow" : new Date(t).toLocaleDateString("en-GB", { weekday: "long" })) + " " + part;
  }
  const asks = () => E.checks(D.workouts, tpl, S.sore, Date.now(), S.hours);
  /* the workouts as cards, in the split's order, and which one Gradatim+ would put in front */
  function deal() {
    const s = state(), L = days(), list = (s.list || []).slice().sort((a, b) => L.indexOf(a.day) - L.indexOf(b.day));
    const own = s.kind === "pick", best = own ? E.suggest({ workouts: D.workouts, routines: D.routines, tpl, days: L, rec: s.rec, pick: null }) : s;
    return { s, list, own, best, at: list.findIndex(x => s.at && x.day === s.at.day), first: list.findIndex(x => best.at && x.day === best.at.day) };
  }
  const tagOf = (c, i) => i === c.first ? { rest: "Rest or go light", done: "Next up" }[c.best.kind] || "Suggested" : i === c.at ? "Your pick" : "";
  /* gold for what Gradatim+ suggests, green for ready now, orange for later today, red for not ready */
  function badge(c, i) {
    const x = c.list[i], tag = tagOf(c, i), t = Math.max(...x.main.map(m => c.s.rec[m].ready || 0)), away = t - Date.now(), tired = x.low.length > 0;
    if (tag === "Suggested") return ["sug", tag];
    const first = tag && tag !== "Your pick" ? `${tag}, ` : "", tone = !tired ? "" : away < 432e5 || E.ymd(t) === E.ymd(Date.now()) ? "mid" : "low";
    const say = !tired ? "ready now" : tone === "mid" || first ? `ready ${when(t)}` : `not ready until ${when(t)}`, all = first + say; return [tone, all[0].toUpperCase() + all.slice(1)];
  }
  const BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 12h7M7 6.5v11M4 9v6M17 6.5v11M20 9v6"/></svg>';
  /* the workout names, the front one first, and what there is to know about it */
  const front = c => Math.max(0, c.at);
  function choices(c) {
    const i = front(c), x = c.list[i], order = [...c.list.slice(i), ...c.list.slice(0, i)], [tone, say] = badge(c, i), lifts = [...new Set(x.routine.exercises.map(e => e.title.replace(/\s*\([^)]*\)$/, "")))];
    const sets = x.routine.exercises.reduce((a, e) => a + Math.max(1, e.sets.filter(q => q.type !== "warmup").length), 0);
    return `${c.own ? '<button type="button" class="bck" id="unpick"><i aria-hidden="true"></i>Back to suggestion</button>' : ""}<div class="nmz" role="group" aria-label="Today's workout" style="--n:${Math.max(4, [...x.day.name].length)}">${order.map((y, j) => `<button type="button" class="${j ? "" : "on"}" data-card="${c.list.indexOf(y)}" ${pressed(!j)}>${esc(y.day.name)}</button>`).join("")}</div>
      <p class="rdy" role="status"><span class="pill ${tone}">${say}</span></p><ul class="lfs" aria-label="Some of its exercises">${lifts.slice(0, 6).map(t => `<li>${BELL}${esc(t)}</li>`).join("")}</ul>
      <a class="big wb" href="#today" draggable="false"><span>See workout, ${Math.round(sets * E.pace(D.workouts))} min</span></a>`;
  }
  function home() {
    const c = deal(), now = Date.now(), todo = asks(), left = todo.filter(x => !x.said);
    const on = new Set(D.workouts.map(w => E.ymd(w.start_time))), mon = E.monday(now), td = E.ymd(now), n = E.streak(D.workouts, now);
    const week = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); return { d, k: E.ymd(d), name: d.toLocaleDateString("en-GB", { weekday: "long" }) }; }), did = week.filter(x => on.has(x.k));
    return `<div class="in home">${top()}${Recaps.tab()}<h1 tabindex="-1">${on.has(td) ? PRAISE[on.size % PRAISE.length] : hello()}${callMe() ? `, <span>${esc(callMe())}</span>` : ""}</h1>
      <a class="fires" href="#workouts" aria-label="${plural(n, "week")} in a row. ${did.length ? "Trained this week on " + E.join(did.map(x => x.name)) : "Not trained yet this week"}."><span class="wks"><b>${n}</b> ${n === 1 ? "week" : "weeks"}</span><span class="dys">${week.map(x => `<span class="${on.has(x.k) ? "did" : ""}${x.k === td ? " now" : ""}">${x.name[0]}</span>`).join("")}</span></a>
      ${todo.length ? `<a class="act${left.length ? "" : " ok"}" id="check" href="#checkin"><em aria-hidden="true">${left.length || TICK}</em><span>${left.length ? `Check in<small>${plural(left.length, "muscle")} to rate</small>` : "Checked in<small>Tap to change your answers</small>"}</span><i class="chev r" aria-hidden="true"></i></a>` : '<p class="act idle">No sore spots to check today</p>'}
      ${c.list.length ? `<section class="pick" id="pick" aria-label="Today's workout">${choices(c)}</section>`
        : `<section class="pick none"><h2>Nothing to go on yet</h2><p class="ups">${D.routines.length ? "Link a Hevy routine to one of your workouts." : "Save a routine for each workout in your split."}</p><a class="big wb" href="#split"><span>Go to my split</span></a></section>`}</div>`;
  }
  /* bring a workout to the front, which picks it for today; the suggested one clears the pick. way: the side it comes from */
  function bring(i, way = 1, focus) {
    const c = deal(), n = c.list.length; if (!n) return; i = ((i % n) + n) % n; if (i === front(c)) return;
    S.pick = i === c.first ? null : { d: E.ymd(Date.now()), id: c.list[i].day.id, t: Date.now() }; calm(); save();
    $("#pick").innerHTML = choices(deal()); Scene.nudge($("#pick"), way); if (focus) $(".nmz .on").focus({ preventScroll: true });
  }
  Scene.swipe(way => { if (here() === "home" && $("#pick")) bring(front(deal()) + way, way); });

  /* ---------- check-in ---------- */
  const SAY = ["", "No soreness", "A little sore", "Noticeably sore", "Sore", "Very sore"], TONE = ["", "#7ee0b0", "#cde58c", "#ffdf8a", "#ffb86b", "#ff9aa2"];
  const BACK = ["Back", "Triceps", "Glutes", "Hamstrings"], many = m => /s$/.test(m), lower = a => E.join(a.map(m => m.toLowerCase()));
  /* ci: the muscles being asked about, front of the body first, which one is up, and whether the map has zoomed in yet */
  let ci = null, zoomT = 0;
  function openCheck() { const l = asks(); ci = { list: [...l.filter(x => !BACK.includes(x.m)), ...l.filter(x => BACK.includes(x.m))], i: 0, near: false }; }
  const recNow = () => E.recovery(D.workouts, tpl, S.sore, Date.now(), S.hours);
  const saidOf = m => { const a = asks().find(x => x.m === m); return a ? a.said : null; };
  function outcome(m) {
    const v = saidOf(m), now = Date.now(), to = recNow()[m].ready, was = E.recovery(D.workouts, tpl, E.answer(S.sore, m, null), now, S.hours)[m].ready;
    return (!v ? "Not answered" : v === 2 || to === was ? "As planned" : v === 1 ? "Sped up" : "Pushed back") + ". Ready " + when(to);
  }
  function askPanel() {
    const { list, i } = ci, q = list[i], v = saidOf(q.m), last = i ? list[i - 1].m : null;
    const hint = last && saidOf(last) ? last + ": " + outcome(last).replace(/^./, c => c.toLowerCase()) + "." : q.prev ? `You said ${q.prev} ${q.prevAgo === 1 ? "yesterday" : q.prevAgo + " days ago"}.` : "Skip and it's ready " + when(recNow()[q.m].ready) + ".";
    return `<h2 tabindex="-1" id="ask">How ${many(q.m) ? "do" : "does"} your ${q.m.toLowerCase()} feel after ${esc(q.exercise.replace(/\s*\([^)]*\)$/, ""))} ${plural(q.ago, "day")} ago?</h2>
      <div class="stops" role="group" aria-labelledby="ask">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-sore="${n}" style="--t:${TONE[n]}" ${pressed(v === n)} aria-label="${n}, ${SAY[n].toLowerCase()}">${n}</button>`).join("")}</div><div class="ends" aria-hidden="true"><span>${SAY[1]}</span><span>${SAY[5]}</span></div>
      <p class="hint">${hint}</p><div class="ends">${i ? '<button type="button" class="txt" id="ci-back">Back</button>' : "<span></span>"}<button type="button" class="txt" id="ci-skip">${v ? "Next" : "Skip"}</button></div>`;
  }
  function donePanel() {
    const said = ci.list.map(x => [x.m, saidOf(x.m)]), sore = said.filter(x => x[1] > 1).map(x => x[0]);
    return `<h2 tabindex="-1" id="ask" class="sr">Check-in finished</h2><ul class="res">${said.map(([m, v]) => `<li><i style="--t:${TONE[v] || "rgba(255,255,255,.4)"}">${v || "–"}</i><span><b>${m}</b><small>${outcome(m)}</small></span></li>`).join("")}</ul>
      <p class="hint">${sore.length ? `Asking again tomorrow about your ${lower(sore)}.` : said.every(x => x[1] === 1) ? "Nothing sore, so there's nothing to ask tomorrow." : ""}</p><a class="big" href="#home">See today's workout</a>`;
  }
  function checkin() {
    if (!ci) openCheck();
    const rec = recNow();
    return `<div class="in ci"><div class="top cit"><h1 tabindex="-1">Check-in</h1><div><span id="step"></span>${helpButton()}<a class="gear" href="#home" aria-label="Close check-in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></div></div>
      ${ci.list.length ? `<div class="map" aria-hidden="true">${Body.draw("front", rec, { tier })}${Body.draw("back", rec, { tier })}</div><div id="panel"></div>` : '<p class="why">Nothing to check today. Gradatim+ asks the day after you train a muscle, until it stops being sore.</p><a class="big" href="#home">Back to Home</a>'}</div>`;
  }
  /* move the map to the muscle being asked about, or back out to both sides of the body at the end */
  function aim() {
    const map = $(".map"); if (!map || !ci) return;
    const q = ci.list[ci.i], rec = recNow(), H = map.clientHeight, k = H / 380, back = q ? BACK.includes(q.m) : false;
    [...map.children].forEach((svg, side) => {
      const mine = q ? !!side === back : true; let t = "none";
      if (!q) t = `translateX(${((side ? 1 : -1) * 80 * k).toFixed(1)}px)`;
      else if (ci.near) {
        /* the arms are far apart, so one is enough */
        const g = [...map.children][+back].querySelector(`[data-m="${q.m}"]`), b = (/ceps/.test(q.m) ? g.firstElementChild : g).getBBox(), z = Math.max(1.5, Math.min(3.3, map.clientWidth * 0.72 / (b.width * k), H * 0.62 / (b.height * k)));
        t = `translate(${(-(b.x + b.width / 2 - 100) * k * z).toFixed(1)}px,${(-(b.y + b.height / 2 - 196) * k * z).toFixed(1)}px) scale(${z.toFixed(2)})`;
      }
      svg.style.transform = t; svg.style.opacity = mine ? 1 : 0;
      svg.querySelectorAll(".mus").forEach(g => { const m = g.dataset.m, p = rec[m].pct; g.setAttribute("class", "mus " + tier(p) + (q && ci.near ? m === q.m ? " foc" : " dim" : "")); });
    });
  }
  function step(focus) {
    const p = $("#panel"); if (!p) return;
    const q = ci.list[ci.i]; $("#step").textContent = q ? ci.i + 1 + " of " + ci.list.length : "Done";
    p.innerHTML = q ? askPanel() : donePanel(); $(".ci").classList.toggle("fin", !q); aim();
    if (focus) $("#ask").focus({ preventScroll: true });
  }
  function startCheck() { step(); clearTimeout(zoomT); if (ci && !ci.near) zoomT = setTimeout(() => { if (ci && here() === "checkin") { ci.near = true; aim(); } }, 600); }

  /* ---------- phase and goal ---------- */
  const PH = T.PHASES, phaseSeg = () => `<div class="seg wide" role="group" aria-label="Phase">${Object.entries(PH).map(([k, [n]]) => `<button type="button" id="ph-${k}" data-phase="${k}" ${pressed(S.phase === k)}>${n}</button>`).join("")}</div>`;
  const weights = () => T.series(D.body, "weight_kg");
  /* where the weight is heading, against the phase and the goal */
  function pace() {
    const p = weights(), w = T.weekly(p), last = p.length ? p[p.length - 1].v : null;
    return { w, last, how: w && S.phase ? T.verdict(S.phase, w.pct) : null, weeks: w && S.goal ? T.weeksTo(S.goal, last, w.kg) : null };
  }
  const toGoal = kg => { const g = Math.abs(S.goal - kg); return g < 0.05 ? "At your goal" : mass(g) + (kg > S.goal ? " above" : " below") + " your goal"; };

  /* ---------- today ---------- */
  /* Two kinds of change. Weights wait in S.pend until Save. A swap is either a note for today that the person carries out in Hevy (S.swaps),
     or a replacement that goes into their routines straight away, with what was there kept for the day in S.undo.
     All are keyed by slot: routine | position | exercise. */
  const isToday = o => !!o && o.d === E.ymd(Date.now());
  const swapsNow = () => isToday(S.swaps) ? S.swaps.m : {}, pendNow = () => isToday(S.pend) ? S.pend.m : {}, undoNow = () => isToday(S.undo) ? S.undo.m : {};
  const put = (name, m, k, v) => { m = { ...m }; if (v) m[k] = v; else delete m[k]; S[name] = { d: E.ymd(Date.now()), m }; };
  /* armed: the slot asking "Accept?". tuning: the slot whose weight is being set by hand. rolling: the weight change to animate, once. closing: the slot sliding shut */
  let armed = null, tuning = null, rolling = null, closing = null, M = [], said = "", saidT;
  const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const calm = () => { armed = tuning = rolling = closing = null; };
  /* the session's exercises with today's swaps applied. k names the slot, was is what the routine has there. */
  /* the routine with the reps it's meant to have, which Hevy may have overwritten with what was lifted */
  function aimed(r) {
    if (r.repeat) return r;
    const now = E.remember(r, D.workouts, S.aims[r.id]);
    if (JSON.stringify(now) !== JSON.stringify(S.aims[r.id])) { S.aims[r.id] = now; save(); }
    return E.withAims(r, now);
  }
  const slots = ({ routine }) => slotsOf(aimed(routine));
  const slotsOf = r => r.exercises.map((e, i) => { const k = r.id + "|" + i + "|" + e.exercise_template_id, to = tpl[swapsNow()[k]]; return { k, i, r, was: e, e: to ? { ...e, title: to.title, exercise_template_id: to.id } : e, swapped: !!to }; });
  function pickDay(id) {
    const s = state(); calm();
    S.pick = s.auto && s.auto.day.id === id ? null : { d: E.ymd(Date.now()), id, t: Date.now() };
  }
  const reps = a => a.join(", ");
  function lastTime(t) {
    const l = t.last; if (!l) return "";
    return `Last: ${l.weight ? wt(l.weight) + (t.help ? " help" : "") : "bodyweight"} × ${reps(l.reps)}${l.all ? "" : " (top sets)"}${l.rpe == null ? "" : " at RPE " + num(l.rpe)}, ${ago(l.date)}`;
  }
  const ICO = (d, w = 2.4) => `<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke-width:${w}"><path d="${d}"/></svg>`;
  const BULB = ICO("M9 18h6M10 21h4M8.5 15c0-1.5-2.5-3-2.5-6a6 6 0 0112 0c0 3-2.5 4.5-2.5 6z", 1.8), UP = ICO("M12 19V5M6 11l6-6 6 6"), DOWN = ICO("M12 5v14M6 13l6 6 6-6"), UNDO = ICO("M8 5L4 9l4 4M4 9h10a5 5 0 010 10H9"), TICK = ICO("M5 12.5l5 5 9-11"), SWAP = ICO("M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4", 1.9);
  const pic = id => tpl[id] && tpl[id].pic ? `<img class="pic" src="${esc(tpl[id].pic)}" alt="" width="60" height="60">` : "";
  /* the top of an exercise on Today: Hevy's picture, over a close-up of the muscles it trains for when there isn't one or it won't load.
     Small beside the name unless tapped to be big. S.pics lists the big ones. */
  const RESTED = Object.fromEntries(E.MUSCLES.map(m => [m, { pct: 100 }]));
  const SIZE = `<i class="siz" aria-hidden="true">${ICO("M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7").replace("<svg", '<svg class="grow"')}${ICO("M20 10h-6V4M14 10l7-7M4 14h6v6M10 14l-7 7").replace("<svg", '<svg class="shrink"')}</i>`, isBig = id => S.pics.includes(id), sizeSays = id => `Make the picture of ${(tpl[id] || {}).title || "this exercise"} ${isBig(id) ? "smaller" : "bigger"}`;
  function art(id, i) {
    const box = inner => `<button type="button" class="art" id="pc-${i}" data-pics="${esc(id)}" aria-label="${esc(sizeSays(id))}">${inner}${SIZE}</button>`;
    const t = tpl[id] || {}, main = E.GROUP[t.primary_muscle_group], side = BACK.includes(main) ? "back" : "front"; if (!main) return pic(id) && box(pic(id));
    let h = Body.draw(side, RESTED, { focus: [main] }); (t.secondary_muscle_groups || []).map(g => E.GROUP[g]).forEach(m => { if (m && m !== main) h = h.replace(new RegExp(`class="mus [^"]*" data-m="${m}"`), `class="mus sec" data-m="${m}"`); });
    return box(`${h.replace(/viewBox="[^"]*"/, `viewBox="${main === "Calves" ? "20 216 160 160" : ["Quads", "Glutes", "Hamstrings"].includes(main) ? "10 160 180 180" : "10 34 180 180"}"`).replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"')}${pic(id)}`);
  }
  /* the picture that was tapped stays where it is on the screen, and the rest of the page moves around it */
  function bigger(b) {
    const y = b.getBoundingClientRect().top, id = b.dataset.pics, on = !isBig(id), l = S.pics.filter(q => q !== id); S.pics = on ? [...l, id].slice(-200) : l; save();
    view.querySelectorAll(".art").forEach(a => {
      if (a.dataset.pics !== id) return; a.closest(".ex").classList.toggle("xl", on); a.setAttribute("aria-label", sizeSays(id));
    });
    const to = b.getBoundingClientRect().top; if (!still()) b.animate([{ opacity: .3, transform: `scale(${on ? .82 : 1.15})` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.22,1,.36,1)" });
    Scene.reel(); scrollTo({ top: Math.max(Scene.start(), scrollY + to - y), behavior: "instant" });
  }
  /* Everything a tile needs. plan: what the routine has now. base: the weight to start from. offer: the suggestion differs from the routine.
     can: the weight can be saved, so there is a real routine and a weight in it. */
  function model(x, rec) {
    const t = E.target(x.e, D.workouts, tpl, rec, S.unit === "lb", x.role, S.style), plan = E.planned(x.was, t.help), can = !x.r.repeat && !x.swapped && !t.timed && (plan.top != null || t.weight > 0);
    const base = can ? plan.top != null ? plan.top : t.last.weight : t.weight || null, offer = can && t.weight > 0 && wt(base) !== wt(t.weight);
    return { ...x, t, plan, can, base, offer, step: can ? E.step(x.e.exercise_template_id, x.e.title, D.workouts, S.unit === "lb") : 0 };
  }
  /* an exercise's tiles: one, or its top set and its back-off sets, each with a weight of its own. slot stays the exercise's key. */
  const PART = { top: "Top set", back: "Back-off sets" };
  function models(x, rec) {
    const l = x.swapped || E.timed(tpl[x.e.exercise_template_id]) ? null : E.parts(x.r, x.i, topsIn(x.r), tpl);
    if (!l) return [{ ...model(x, rec), slot: x.k }];
    const [a, b] = l.map(q => ({ ...model({ ...x, k: x.k + "|" + q.part, was: q.ex, e: q.ex, role: q.role }, rec), slot: x.k, part: q.part, at: q.at }));
    /* back-off sets never pass the top set */
    if (b && !a.t.help && b.t.go > 0 && a.base > 0 && b.t.weight > (a.t.go < 0 ? a.t.weight : Math.max(a.base, a.t.weight || 0))) { b.t = { ...b.t, go: 0, weight: b.base, reps: Math.max(...b.t.last.reps), why: "Already as heavy as your top set, so raise that first" }; b.offer = false; }
    return b ? [a, b] : [a];
  }
  const named = m => m.e.title + (m.part ? ", " + PART[m.part].toLowerCase() : "");
  const unpend = slot => ["", "|top", "|back"].forEach(q => put("pend", pendNow(), slot + q, null));
  const GLYPH = a => `<svg class="gl" viewBox="0 0 20 20" aria-hidden="true">${[[1, 2], [7.7, 8], [14.4, 8]].map(([x, y], i) => `<rect x="${x}" y="${y}" width="4.6" height="${18 - y}" rx="1.4" opacity="${a === !i ? 1 : .3}"/>`).join("")}</svg>`, TOP = GLYPH(true), OFF = GLYPH(false);
  /* the two tabs. A small lightbulb marks a side with a suggestion waiting. side: which one each tile was left on */
  const side = {};
  const tabs = g => { const at = side[g[0].slot] || 0; return `<div class="tabs" role="group" aria-label="Sets of ${esc(g[0].e.title)}" data-tabs="${g[0].n}">${g.map((m, j) => { const w = m.offer && !pendNow()[m.k], up = m.t.weight > m.base; return `<button type="button" id="tb-${m.n}" data-side="${j}" ${pressed(at === j)}><span class="${m.part}1">${j ? OFF : TOP}</span>${j ? "Back-off" : "Top set"}${w ? `<span class="${up === !m.t.help ? "u" : "d"}">${BULB}</span><span class="sr">, has a suggestion</span>` : ""}</button>`; }).join("")}</div>`; };
  function slid(el) {
    const m = M[+el.dataset.sides], at = el.scrollLeft > el.scrollWidth / 4 ? 1 : 0; if (!m || (side[m.slot] || 0) === at) return;
    side[m.slot] = at; el.previousElementSibling.querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-pressed", j === at));
  }
  const slideTo = (el, j, soft) => el.scrollTo({ left: j * el.scrollWidth, behavior: soft && !still() ? "smooth" : "instant" });
  const slides = () => view.querySelectorAll("[data-sides]").forEach(el => { const m = M[+el.dataset.sides]; if (m && side[m.slot]) slideTo(el, 1); });
  const due = () => M.filter(m => m.offer && !pendNow()[m.k]);
  const waitingOn = () => M.filter(m => m.can && pendNow()[m.k]);
  /* pounds go to Hevy as exact pounds, or it would show 24.9 for 25 */
  const exact = kg => S.unit === "lb" ? Math.round(kg * LB * 2) / 2 * 0.45359237 : kg;
  const nb = t => t.replace(/ /g, "\u00a0");
  const span = r => r[0] === r[1] ? plural(r[0], "rep") : r[0] + "–" + r[1] + " reps";
  /* What each set at the changed weight will have in Hevy: what was typed in the save popup, or else the routine's own reps or range. Without any, a suggestion brings its own. */
  const repEdits = slot => Object.assign({}, ...["", "|top", "|back"].map(q => (pendNow()[slot + q] || {}).r));
  const placed = m => m.plan.at.map(j => m.at ? m.at[j] : j);
  function goals(m) { const r = repEdits(m.slot), p = pendNow()[m.k] || {}; return placed(m).map((j, n) => r[j] || m.plan.list[n] || (p.sug && m.t.reps) || null); }
  function lift(m) {
    const { t, plan, k, base } = m, p = m.can ? pendNow()[k] : null, kg = p ? p.kg : base, open = armed === k, n = m.n;
    const own = plan.reps ? span(plan.reps) : t.reps ? plural(t.reps, "rep") : "", aim = t.reps ? plural(t.reps, "rep") : "";
    const to = p ? goals(m).flat().filter(v => v != null) : [], count = p ? to.length ? span([Math.min(...to), Math.max(...to)]) : "" : !m.can || (!m.offer && !t.go) ? aim : own;
    const sets = m.can ? plan.sets : Math.max(1, m.e.sets.filter(q => q.type !== "warmup").length);
    const [v, u] = kg > 0 ? wt(kg).split(" ") : [], roll = rolling && rolling.k === k && !still() ? rolling : null;
    let reel = "";
    if (roll) { const a = Array.from({ length: 6 }, (_, j) => wt(roll.a + (roll.b - roll.a) * j / 5).split(" ")[0]); a[5] = v; if (roll.b < roll.a) a.reverse(); reel = `<i class="reel ${roll.b < roll.a ? "dn" : "up"}" aria-hidden="true">${a.map(q => `<i>${q}</i>`).join("")}</i>`; }
    const head = kg > 0 ? `<span class="nm${roll ? " on" : ""}"><span>${v}</span>${reel}</span><small>${u}${t.help ? " help" : ""}</small>` : t.timed ? "Match last time" : t.first ? "Start light" : "Bodyweight";
    const big = m.can ? `<button type="button" class="hw" id="w-${n}" data-tune="${esc(k)}" aria-expanded="${tuning === k}" aria-label="${v} ${u}${t.help ? " help" : ""}${m.part ? " for your " + PART[m.part].toLowerCase() : ""}. Set your own weight">${head}</button>` : `<div class="hw${kg > 0 ? "" : " wd"}">${head}</div>`;
    const up = t.weight > base, better = t.help ? !up : up, btn = (c, d, label, inner) => `<button type="button" class="${c}" id="r-${n}" ${d}="${esc(k)}" aria-label="${esc(label)}">${inner}</button>`;
    const act = m.swapped ? '<span class="amber">Swap<br>in Hevy</span>'
      : p ? p.sug ? btn("yes", "data-back", `Accepted ${wt(kg)}. Undo`, BULB + "<span>Undo</span>") : btn("own", "data-back", `Changed to ${wt(kg)}. Undo`, UNDO + "<span>Undo</span>")
      : m.offer ? open ? btn("ask " + (better ? "u" : "d"), "data-accept", `Accept recommendation ${wt(t.weight)} for ${named(m)}?`, `<span>Accept recommendation ${wt(t.weight)}?</span>`) : btn("tip " + (better ? "u" : "d"), "data-arm", `Recommendation for ${named(m)}: go ${up ? "up" : "down"} to ${wt(t.weight)}`, BULB + (up ? UP : DOWN))
      : m.can ? t.go ? `<span class="in">${TICK}In Hevy</span>` : "<span>Same<br>weight</span>"
      : t.first ? "<span>New<br>to you</span>" : t.timed ? "" : t.go ? `<span class="${t.go > 0 ? "good" : "amber"}">Go ${t.go > 0 ? "up" : "down"}</span>` : "<span>Stay</span>";
    return `<div class="lift${open ? " open" : closing === k ? " shut" : ""}" data-lift="${n}"><div class="lp"><div class="ln">${big}<span class="rx">${nb(plural(sets, "set"))}${count && !t.timed && !t.first ? " " + nb("× " + count) : ""}</span></div>${act ? `<div class="sg">${act}</div>` : ""}</div>
      ${m.can && tuning === k ? `<div class="tune"><button type="button" id="tl-${n}" data-nudge="${esc(k)}" data-by="-1">− ${wt(m.step)}</button><button type="button" id="tm-${n}" data-nudge="${esc(k)}" data-by="1">+ ${wt(m.step)}</button><button type="button" id="td-${n}" data-tune="${esc(k)}">Done</button></div>` : ""}</div>`;
  }
  const allBtn = () => { const n = due().length; return n > 1 ? `<button type="button" class="txt" id="all">Accept ${n === 2 ? "both" : "all " + n}</button>` : ""; };
  const bar = () => { const n = waitingOn().length; return n ? `<div class="svb"><span role="status">${said ? esc(said.replace(/\.?$/, ". ")) : ""}${plural(n, "unsaved weight change")}</span><button type="button" id="save-w">Save</button></div>` : said ? `<div class="svb ok"><span role="status">${esc(said)}</span></div>` : ""; };
  /* redraw only the parts that move, so the pictures don't blink */
  function patch() {
    if (here() !== "today" || !$("#svb")) return;
    const id = (document.activeElement || {}).id;
    view.querySelectorAll("[data-lift]").forEach(el => { const m = M[+el.dataset.lift], h = document.createElement("template"); h.innerHTML = lift(m); if (h.innerHTML !== el.outerHTML) el.replaceWith(h.content.firstElementChild); });
    view.querySelectorAll("[data-tabs]").forEach(el => { const n = +el.dataset.tabs; el.outerHTML = tabs([M[n], M[n + 1]]); });
    $("#all-w").innerHTML = allBtn(); $("#svb").innerHTML = bar(); rolling = closing = null; Scene.reel();
    const el = id && document.activeElement === document.body && document.getElementById(id); if (el) el.focus({ preventScroll: true });
  }
  function disarm() { if (armed == null) return; closing = armed; armed = null; patch(); }
  /* kg null puts the routine's own weight back */
  function setWeight(m, kg, sug) {
    const p = pendNow()[m.k], from = p ? p.kg : m.base, to = kg == null ? m.base : kg;
    put("pend", pendNow(), m.k, wt(to) === wt(m.base) ? null : { kg: to, sug: !!sug, ...(p && p.r ? { r: p.r } : {}) });
    rolling = wt(from) === wt(to) ? null : { k: m.k, a: from, b: to };
  }
  function tell(t) { said = t; clearTimeout(saidT); saidT = setTimeout(() => { said = ""; if ($("#svb")) $("#svb").innerHTML = bar(); }, t.length > 60 ? 12000 : 5000); }
  /* whether the workouts to change to are showing */
  let choosing = false;
  /* Once a workout is logged today, Today is two halves side by side until midnight: how it went ("done") and the next one ("next"). half: the open one. doneFor: the workout it's about, so a newer one opens on how it went. */
  let half = "done", doneFor = null;
  const nameOf = w => kind(w) === OTHER ? w.title || "Workout" : kind(w).name;
  const doneNow = s => { const w = s.kind !== "none" && s.done || null; if ((w && w.id) !== doneFor) { doneFor = w && w.id; half = "done"; } return w; };
  /* the big word behind the mountains */
  const bigName = () => { const s = state(), w = doneNow(s); return w && half === "done" ? nameOf(w) : s.at ? s.at.day.name : ""; };
  /* what changed since last time, for one exercise */
  function change(v) {
    const n = Math.abs(v.kg || v.reps || v.sets), more = (v.kg || v.reps || v.sets) > 0;
    return v.go == null ? "First time" : !n ? "Same as last time" : v.kg ? v.help ? `${wt(n)} ${more ? "more" : "less"} help` : `${more ? "Up" : "Down"} ${wt(n)}` : v.reps ? `${more ? "Up" : "Down"} ${plural(n, "rep")}` : `${n} ${more ? "more" : "fewer"} ${n === 1 ? "set" : "sets"}`;
  }
  const bestsOf = w => { const k = kind(w); return E.pbs(w, D.workouts, x => k !== OTHER && kind(x).id === k.id, bodyweight()); };
  /* the finished workout: its half of the first screen, and the details below */
  function went(w) {
    const k = kind(w), name = nameOf(w), V = E.versus(w, D.workouts, tpl, x => k !== OTHER && kind(x).id === k.id), P = bestsOf(w), up = V.filter(v => v.go > 0).length, on = counting();
    const said = up ? plural(up, "lift") + " went up" : P.length ? plural(P.length, "new personal best") : "Well done today";
    const tiles = V.map((v, i) => {
      const { e, s, last: l } = v, id = e.exercise_template_id;
      return `<section class="glass ex${isBig(id) ? " xl" : ""}"><div class="exr">${art(id, i)}<div class="exh"><div><h3>${titled(on, e.title, i)}</h3></div></div></div>
        <div class="how"><b>${v.top ? wt(v.top).replace(/ (kg|lb)$/, "<small> $1</small>") : "Bodyweight"}</b><span class="${v.go > 0 ? "good" : v.go < 0 ? "amber" : ""}">${change(v)}</span>${P.some(p => p.id === id) ? `<span class="pbp" role="img" aria-label="Personal best">${PLATE}PB</span>` : ""}</div>
        ${chipsOf(s)}${l ? `<p class="small">Last ${l.same ? esc(k.name) : "time"}: ${l.s.some(q => q.weight_kg) ? wt((v.help ? Math.min : Math.max)(...l.s.map(q => q.weight_kg || 0))) : "bodyweight"} × ${reps(l.s.map(q => q.reps))}, ${ago(l.w.start_time)}</p>` : ""}</section>`;
    }).join("");
    const sets = V.reduce((a, v) => a + v.s.length, 0);
    return { k, name, said, sub: `${mins(w)} min${sets ? ", " + plural(sets, "set") : ""}`, blocks: bestsTile(P, k) + (tiles || '<p class="why">No sets with reps in this one.</p>'), tail: `<p class="foot">Each lift is compared with the last time you did it${k === OTHER ? "" : ", in the same workout if you can"}. You'll find this one in <a href="#workout-${encodeURIComponent(w.id)}">your workouts</a> too.</p>` };
  }
  /* From one half to the other. The row slides by itself in CSS, so only what's below it and the words are redrawn. */
  function flip(to) {
    const row = $(".afw"); if (!row || half === to) return; half = to; showChoices(false);
    const t = document.createElement("template"); t.innerHTML = today(); row.dataset.on = to;
    [".blks", ".shd"].forEach(q => $(q, view).replaceWith(t.content.querySelector(q))); $("#cue span").replaceWith(t.content.querySelector("#cue span")); $("#svb").innerHTML = bar();
    slides(); Scene.reel(); Scene.page("today", bigName()); $("#cue").focus({ preventScroll: true });
  }
  /* the row of workouts behind Change. After a workout it slides open and shut. */
  const chgIcon = on => on ? ICO("M6 6l12 12M18 6L6 18", 2) : SWAP;
  function showChoices(on) {
    const p = $("#chgp"), b = $("#chg"); choosing = on; if (!p || !b || p.hidden === !on) return;
    b.setAttribute("aria-expanded", on); b.innerHTML = chgIcon(on); p.getAnimations().forEach(a => a.cancel());
    const glide = $(".afw") && !still(), move = () => { const h = p.offsetHeight; return p.animate([{ height: 0, marginTop: "-14px", opacity: 0 }, { height: h + "px", marginTop: 0, opacity: 1 }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)", direction: on ? "normal" : "reverse" }); };
    if (on) { p.hidden = false; loop(); midStrip(); if (glide) move(); } else if (glide) move().onfinish = () => p.hidden = true; else p.hidden = true;
  }
  function today() {
    const s = state();
    if (s.kind === "none") return D.routines.length
      ? page("Today", "Link at least one Hevy routine to a workout and today's session appears here.", '<a class="big" href="#split">Go to my split</a>')
      : page("Today", "Save a routine in Hevy, or log the same workout twice, then come back. Gradatim+ reads those to plan your session.", '<button type="button" class="big" id="sync">Check again</button>');
    const { at } = s, next = !!s.done && s.kind !== "pick", rec = next ? null : s.rec, L = days(), X = slots(at).map(x => models(x, rec)); M = X.flat(); M.forEach((m, n) => m.n = n);
    const title = s.kind === "rest" ? "Rest or go light" : esc(at.day.name), n = at.routine.exercises.reduce((a, e) => a + Math.max(1, e.sets.filter(q => q.type !== "warmup").length), 0);
    const pill = { go: ["", "Suggested"], pick: ["mid", "Your pick"], rest: ["low", "Recover"] }[s.kind] || ["", "Suggested"];
    const why = m => m.swapped ? `<p class="small amber"><b>Not changed in Hevy. Swap it there yourself when you train.</b></p>` : `<p class="small"><b>${esc(m.t.why.replace(/\.$/, ""))}.</b></p>`;
    const lifted = m => `${lift(m)}${why(m)}${m.t.last ? `<p class="small">${lastTime(m.t)}</p>` : ""}`;
    /* the weight on a tile is only for the sets it counts, so the routine's other sets are listed under it */
    const also = g => { const l = g.every(m => m.can) ? E.others(g[0].r.exercises[g[0].i], g.flatMap(placed)) : []; return l.length ? `<p class="small">Also in your routine: ${E.join(l.map(q => nb(plural(q.n, "set") + (q.reps ? " × " + span(q.reps) : "") + (q.kg ? " at " + wt(q.kg) : ""))))}.</p>` : ""; };
    const on = counting(), tiles = X.map(g => {
      const m = g[0], { slot: k, was, e, swapped, n: i } = m, undo = undoNow()[k];
      return `<section class="glass ex${isBig(e.exercise_template_id) ? " xl" : ""}"><div class="exr">${art(e.exercise_template_id, i)}<div class="exh"><div><h3>${titled(on, e.title, i)}</h3>${swapped ? `<p class="small">In place of ${esc(was.title)}</p>` : ""}</div></div></div>
        ${g[1] ? `${tabs(g)}<div class="sides" data-sides="${i}">${g.map(q => `<div>${lifted(q)}</div>`).join("")}</div>` : `${m.part ? `<p class="only top1">${TOP}Top set</p>` : ""}${lifted(m)}`}${also(g)}
        ${undo ? `<p class="small">Replaced ${esc(undo.was)} in ${esc(E.join(undo.list.map(q => q.title)))}.</p>` : ""}
        <div class="exf"><button type="button" class="sws" id="sw-${i}" data-swap="${i}" aria-haspopup="dialog">${SWAP}Machine busy? Swap</button>${swapped ? `<button type="button" class="txt" id="un-${i}" data-unswap="${esc(k)}">Undo swap</button>` : undo ? `<button type="button" class="txt" id="un-${i}" data-putback="${esc(k)}">Undo swap</button>` : ""}</div></section>`;
    }).join("");
    rolling = closing = null;
    const ended = doneNow(s), time = Math.round(n * E.pace(D.workouts)), own = s.kind === "pick", reason = s.why.replace(/^Your pick\. /, "");
    /* the workout just done is already on the left, so it isn't offered again, unless it was picked on Home */
    const L2 = s.list.filter(x => !ended || x === at || x.day.id !== kind(ended).id).sort((a, b) => L.indexOf(a.day) - L.indexOf(b.day));
    const changer = L2.length > 1 ? `<button type="button" class="chgb" id="chg" aria-expanded="${choosing}" aria-controls="chgp" aria-label="Change workout">${chgIcon(choosing)}</button>` : "";
    const strip = `<div class="wad" data-keep role="group" aria-label="Change workout">${L2.map(x => { const sug = s.auto === x || (!s.auto && s.kind === "rest" && x === at); return `<button type="button" class="wat${sug ? " rec" : ""}" id="d-${esc(x.day.id)}" data-day="${esc(x.day.id)}" ${pressed(x === at)}>${mark(x.day)}<span>${esc(x.day.name)}</span><small>${sug ? "Suggested" : x.ago == null ? "Not done yet" : x.ago === 0 ? "Today" : x.ago + (x.ago === 1 ? " day ago" : " days ago")}</small></button>`; }).join("")}</div>`;
    const tail = `<div class="exl sline"><span>Progression style: <b>${STYLE[S.style].name}</b></span><a class="txt" href="#settings-style">Change</a></div>
        <p class="foot">${at.routine.repeat ? `From your repeated workout ${esc(at.routine.title)}. <a href="#split">Save it as a routine</a> and Gradatim+ can put the weights in for you.` : `From your Hevy routine ${esc(at.routine.title)}. Tap a weight to set your own. Hevy only changes when you save or replace.`} ${next ? "Recovery isn't counted yet, so check again on the day. " : ""}These are rules of thumb, so trust how the warm-up feels.</p>`;
    if (ended) {
      const w = went(ended), showing = half === "done", /* a short name is sized to fit one line, a long one two */
        len = t => { const l = [...t].length; return `style="--n:${l > 16 ? Math.max(Math.ceil(l / 2) + 2, ...t.split(/\s+/).map(q => [...q].length)) : Math.max(4, l)}"`; }, done = `<span class="dnm">${mark(w.k)}<i aria-hidden="true">${TICK}</i></span>`, go = '<i class="nxa" aria-hidden="true"></i>';
      return rel({ cls: "exs", color: esc(showing ? w.k.color : at.day.color), cue: showing ? "See how it went" : "See your exercises", bar: showing ? `${mark(w.k)}<b>${esc(w.name)}</b>` : `${mark(at.day)}<b>${esc(at.day.name)}</b>`, right: `<span id="all-w">${showing ? "" : allBtn()}</span>`,
        blocks: showing ? w.blocks : `<p class="why">${esc(reason)} About ${time} min.</p>${tiles}`, tail: showing ? w.tail : tail,
        low: `<div class="afw" data-on="${half}">
          <section class="half" aria-label="Today's workout"><button type="button" class="nub" data-half="done" aria-label="Show how ${esc(w.name)} went">${done}<b>${esc(w.name)}</b><small>${go}Done</small></button>
            <div class="opn">${done}<div class="htx"><h1 tabindex="-1" ${len(w.name + " done")}>${esc(w.name)} done</h1><p><b class="tone">${w.said}</b> ${w.sub}</p></div></div></section>
          <section class="half" aria-label="Next workout"><button type="button" class="nub" data-half="next" aria-label="Show ${esc(at.day.name)}, your next workout">${mark(at.day)}<b>${esc(at.day.name)}</b><small>Next${go}</small></button>
            <div class="opn">${mark(at.day)}<div class="htx"><h1 tabindex="-1" ${len(at.day.name)}>${esc(at.day.name)}</h1><p><b class="tone${own ? " mid" : ""}">${own ? "Your pick" : "Next up"}</b> ${plural(X.length, "exercise")}</p></div>${changer}</div></section></div>
        ${changer ? `<div class="chgp" id="chgp"${choosing ? "" : " hidden"}>${strip}<p class="why" role="status">${esc(reason)}</p></div>` : ""}`,
        extra: `<div id="svb">${bar()}</div>` });
    }
    return rel({ cls: "exs", color: esc(at.day.color), cue: "Swipe up for your exercises", blocks: tiles, bar: `${mark(at.day)}<b>${esc(at.day.name)}</b>`, right: `<span id="all-w">${allBtn()}</span>`,
      low: `<div class="hrow">${mark(at.day)}<div class="htx"><h1 tabindex="-1">${title}</h1><p><b class="tone ${pill[0]}">${pill[1]}</b> ${s.kind === "rest" ? esc(at.day.name) + ", " : ""}${plural(X.length, "exercise")}, ${time} min</p></div>${changer}</div>
        ${changer ? `<div class="chgp" id="chgp"${choosing ? "" : " hidden"}>${strip}</div>` : ""}
        <p class="why">${esc(s.why)}</p>`,
      tail,
      extra: `<div id="svb">${bar()}</div>` });
  }

  /* ---------- the Save and Swap popups ---------- */
  /* sheet: null, {save: true}, or a swap: {m, q: search text, x: the chosen exercise, mode: "manual" or "swap", also: other routines to change} */
  const box = document.createElement("dialog"); box.id = "sheet"; document.body.append(box);
  let sheet = null, sending = false, wrong = "";
  const CLOSE = `<button type="button" class="shx" data-x aria-label="Close">${ICO("M6 6l12 12M18 6L6 18", 1.9)}</button>`, dot = on => `<i class="dot${on ? " on" : ""}"></i>`;
  const WRONG = { scope: "Hevy hasn't given Gradatim+ permission to change routines. Nothing was changed.", changed: "This routine has changed in Hevy since Gradatim+ last read it. Nothing was changed. Close this, check it and try again.", offline: "The connection dropped, so this may not have saved. Check the routine in Hevy when you're back online.", busy: "Hevy is busy. Wait a few minutes and try again.", hevy: "Hevy didn't confirm the change. Check the routine in Hevy before trying again." };
  const fault = () => wrong ? `<p class="alert" role="alert">${esc(WRONG[wrong] || WRONG.hevy)}${wrong === "scope" ? ' <a href="/oauth/login">Sign in again to allow it</a>' : ""}</p>` : "";
  const lastOf = (was, id) => E.target({ ...was, title: tpl[id].title, exercise_template_id: id }, D.workouts, tpl, null, S.unit === "lb").last || null;
  const before = (was, x) => { if (!x.last) return "New to you"; const l = lastOf(was, x.id); return (l && l.weight ? wt(l.weight) + " × " + Math.max(...l.reps) + ", " : "") + ago(x.last); };
  /* other routines with the same exercise in */
  const elsewhere = m => m.r.repeat ? [] : D.routines.filter(r => r.id !== m.r.id && !r.repeat && r.exercises.some(e => e.exercise_template_id === m.was.exercise_template_id));
  function options() {
    const { m, q } = sheet, skip = M.flatMap(x => [x.e.exercise_template_id, x.was.exercise_template_id]), words = q.trim(), a = words ? E.find(m.was, words, D.workouts, tpl, skip) : E.swaps(m.was, D.workouts, tpl, skip), show = a.slice(0, words ? 40 : 8);
    return `<h3 class="label" role="status">${words ? a.length ? plural(a.length, "match").replace("matchs", "matches") : "No matches. Try fewer words." : a.length ? "Good alternatives" : "Nothing else in your Hevy list trains the same muscle. Try a search."}</h3><ul class="opts">${show.map((x, i) => `<li><button type="button" id="o-${i}" data-choose="${esc(x.id)}">${pic(x.id)}<span><b>${esc(x.title)}</b><small>${before(m.was, x)}</small></span></button></li>`).join("")}</ul>`;
  }
  /* One exercise's working sets, for the save popup. j: its place in the routine. n: its place among the working sets. v: its reps or range. kg: its weight once saved.
     m: the weight change it belongs to, if any. raw: what Hevy has now. L: the exercise's one or two weight changes. */
  function setsOf(L) {
    const { r, i, slot } = L[0], e = r.exercises[i], own = repEdits(slot), top = topsIn(r)[E.topKey(r.exercises, i)], now = (D.routines.find(q => q.id === r.id) || r).exercises[i], to = {};
    L.forEach(m => { const g = goals(m); placed(m).forEach((j, n) => to[j] = { m, v: g[n] }); });
    return E.lifting(e).map(([q, j], n) => ({ j, n, raw: now && now.sets[j] || q, top: n === top, kg: to[j] ? pendNow()[to[j].m.k].kg : q.weight_kg, m: to[j] && to[j].m, v: to[j] ? to[j].v : own[j] || q.range || q.reps || null }));
  }
  const bySlot = W => [...new Set(W.map(m => m.slot))].map(k => W.filter(m => m.slot === k));
  function repBoxes(L) {
    const l = setsOf(L), a = L[0].n, runs = [];
    /* neighbouring sets at the same weight share a label; the top set always has its own */
    l.forEach(q => { const g = runs[runs.length - 1]; if (g && !g.top && !q.top && wt(g.kg || 0) === wt(q.kg || 0)) g.n++; else runs.push({ n: 1, at: q.n, top: q.top, kg: q.kg }); });
    return `<div class="rbs${l.length > 4 ? " many" : ""}" id="rb-${a}" role="group" aria-label="Reps for ${esc(L[0].e.title)}">${l.map(q => {
      const say = `Set ${q.n + 1}${q.top ? ", top set" : ""}`, off = sending || !(q.kg > 0) ? " disabled" : "";
      const inp = (v, side, name) => `<input id="rp-${a}-${q.j}-${side}" data-rp="${a}|${q.j}" inputmode="numeric" autocomplete="off" maxlength="3" value="${v || ""}" aria-label="${say}, ${name}"${off}>`;
      return `<div class="rb${q.top ? " is" : ""}"><i aria-hidden="true">${q.n + 1}</i><label class="rin">${Array.isArray(q.v) ? inp(q.v[0], 0, "fewest reps") + "–" + inp(q.v[1], 1, "most reps") : inp(q.v, 0, "reps")}</label></div>`;
    }).join("")}${runs.map(g => `<p class="rbl${g.top ? " is" : ""}" style="grid-column:${g.at + 1}/span ${g.n}"><span>${g.top ? "Top set" : g.n > 1 ? "Sets" : "Set"}${g.kg > 0 ? " at " + nb(wt(g.kg)) : ""}</span></p>`).join("")}</div>`;
  }
  /* keeps what's typed once it makes sense; until then the box is marked, and Save waits */
  function repType(el) {
    const [a, j] = el.dataset.rp.split("|").map(Number), m = M[a], p = pendNow()[m.k]; if (!p) return;
    const all = [...el.closest(".rb").querySelectorAll("input")], n = all.map(x => /^\d{1,3}$/.test(x.value.trim()) ? +x.value : 0), had = setsOf(bySlot(waitingOn()).find(l => l[0] === m)).find(q => q.j === j).raw;
    const empty = all.length === 1 && !all[0].value.trim() && !had.reps, ok = empty || n.every(v => v > 0) && (n.length < 2 || n[0] < n[1]);
    all.forEach(x => ok ? x.removeAttribute("aria-invalid") : x.setAttribute("aria-invalid", "true"));
    const r = repEdits(m.slot); ["", "|top", "|back"].forEach(q => { const o = pendNow()[m.slot + q]; if (o && o.r) put("pend", pendNow(), m.slot + q, { ...o, r: null }); });
    if (ok && !empty) r[j] = n.length > 1 ? n : n[0]; else delete r[j];
    put("pend", pendNow(), m.k, { ...p, r }); save(); patch(); if (!box.querySelector(".rb [aria-invalid]")) $("#rp-bad", box).textContent = "";
  }
  function sheetHtml() {
    if (sheet.rt) return editSheet();
    if (sheet.room) return roomSheet();
    if (sheet.pro) return proSheet();
    if (sheet.ask) return askSheet();
    if (sheet.make) return makeSheet();
    if (sheet.how) return howSheet();
    if (sheet.locked) return lockSheet();
    if (sheet.mark) return markSheet();
    if (sheet.full) return fullSheet();
    if (sheet.slot) return swapSheet();
    if (sheet.wipe) return `<div class="shh"><h2 id="sht">Reset every lift?</h2>${CLOSE}</div><p class="small">This removes all the values you typed in and goes back to ours.</p><button type="button" class="big" id="mk-wipe">Reset to default</button><button type="button" class="more2" data-x>Keep mine</button>`;
    if (sheet.save) {
      const W = waitingOn(), r = M[0].r;
      return `<div class="shh"><h2 id="sht">Confirm reps</h2>${CLOSE}</div><p class="small">Each box is the reps for one set, from your routine. Tap one to change it. The weights and reps are then saved to ${esc(r.title)} in Hevy.</p>
        <ul class="chg">${bySlot(W).map(L => `<li><span>${esc(L[0].e.title)}</span><b>${L.map(m => `<span class="${m.part || ""}">${L.length > 1 || m.part ? `<small>${PART[m.part]}</small> ` : ""}${m.plan.top == null ? "" : wt(m.plan.top) + " → "}${wt(pendNow()[m.k].kg)}</span>`).join("")}</b>${repBoxes(L)}</li>`).join("")}</ul><p class="small">Warm-ups stay as they are.</p><p class="small amber" id="rp-bad" role="alert"></p>${fault()}
        <button type="button" class="big" id="sh-go"${sending ? " disabled" : ""}>${sending ? "Updating Hevy" : "Save to Hevy"}</button><button type="button" class="more2" data-x>Keep editing</button>`;
    }
    const { m, x, mode, also } = sheet, manual = mode === "manual", others = elsewhere(m), top = `<div class="shh"><h2 id="sht">Swap exercise</h2>${CLOSE}</div><p class="small">In place of ${esc(m.was.title)}</p>`;
    if (!x) return `${top}<input id="find" type="search" aria-label="Search exercises" placeholder="Search exercises" autocomplete="off" value="${esc(sheet.q)}"><div id="opts">${options()}</div>`;
    const way = (k, name, note) => `<button type="button" class="way" id="m-${k}" data-mode="${k}" ${pressed(mode === k)}>${dot(mode === k)}<span><b>${name}</b><small>${note}</small></span></button>`;
    return `${top}<div class="cho">${pic(x)}<span><b>${esc(tpl[x].title)}</b><small>${before(m.was, { id: x, last: (lastOf(m.was, x) || {}).date })}</small></span><button type="button" class="txt" id="sh-again">Change</button></div>
      ${way("manual", "Manual change", "Just for today. Gradatim+ won't change Hevy, so you'll need to swap it there yourself.")}
      ${m.r.repeat ? "" : way("swap", "Replace in my routines…", `Gradatim+ changes ${esc(m.r.title)} in Hevy for good.`)}
      ${manual ? "" : others.map((r, i) => `<label class="tick"><input type="checkbox" id="a-${i}" data-also="${esc(r.id)}"${also.includes(r.id) ? " checked" : ""}>Also replace it in ${esc(r.title)}</label>`).join("")}${fault()}
      <button type="button" class="big" id="sh-go"${sending ? " disabled" : ""}>${sending ? "Updating Hevy" : manual ? "OK, I'll swap it in Hevy" : "Replace exercise"}</button>`;
  }
  function drawSheet() {
    /* it can be closed while Hevy is being updated, so say what went wrong on the page instead */
    if (!sheet) { if (wrong && !sending) { tell(WRONG[wrong] || WRONG.hevy); draw(true); } return; }
    const id = (document.activeElement || {}).id; box.className = sheet.save || sheet.pro || sheet.locked || sheet.ask || sheet.how || sheet.mark || sheet.wipe || sheet.full ? "mid" : ""; box.setAttribute("aria-labelledby", "sht"); box.innerHTML = `<div class="shi">${sheetHtml()}</div>`;
    if (!box.open) box.showModal();
    const el = id && box.querySelector("#" + CSS.escape(id)); if (el) el.focus();
  }
  function openSheet(o) { wrong = ""; sheet = o; armed = closing = null; drawSheet(); }
  function shutSheet() { if (sending || leaving()) return; if (sheet && sheet.ask) askOff = true; sheet = null; if (box.open) box.close(); }
  box.addEventListener("cancel", e => { if (sending || leaving()) e.preventDefault(); });
  /* this arrives a moment after closing, by when another may have opened */
  box.addEventListener("close", () => { if (box.open) return; if (sheet && sheet.ask) askOff = true; sheet = null; });
  /* One change at a time, and never while Hevy is being read, or the older copy would land on top. jobs: [{r: routine, changes}].
     Stops at the first that fails and reports it; the ones before it did go through. */
  async function send(jobs) {
    sending = true; wrong = ""; drawSheet();
    const done = [];
    while (running) await new Promise(r => setTimeout(r, 120));
    running = true;
    try {
      for (const j of jobs) {
        const o = await (j.whole ? Hevy.rewrite(j.r.id, j.whole) : Hevy.edit(j.r.id, j.changes));
        D = await Hevy.keep(D, o.routine);
        done.push({ ...j, before: o.before });
      }
    } catch (e) { wrong = e.code || "hevy"; }
    running = sending = false;
    if (wrong === "signed-out") { box.close(); await forget(); history.replaceState(null, "", "#connect-ended"); draw(); return null; }
    if (wrong === "changed") refresh(true);
    return done;
  }
  async function saveWeights() {
    const W = waitingOn(), r = M[0].r, P = pendNow(), all = bySlot(W).map(L => ({ L, sets: setsOf(L) }));
    if (!W.length) { shutSheet(); return draw(true); } /* changes last for the day, and it's now tomorrow */
    const bad = box.querySelector(".rb [aria-invalid]");
    if (bad) { $("#rp-bad", box).textContent = "Fill in the marked reps. A range goes from low to high."; return bad.focus(); }
    /* sets whose weight stays are only sent if their reps differ from what Hevy has */
    const rest = all.flatMap(({ L, sets }) => sets.filter(q => !q.m && q.v && q.raw.weight_kg > 0 && String(q.v) !== String(q.raw.range || q.raw.reps)).map(q => ({ i: L[0].i, id: L[0].was.exercise_template_id, kg: q.raw.weight_kg, sets: [q.j], aims: [q.v] })));
    const done = await send([{ r, changes: [...rest, ...W.map(m => ({ i: m.i, id: m.was.exercise_template_id, kg: exact(P[m.k].kg), help: !!m.t.help, ...(m.at ? { sets: m.at } : {}), aims: goals(m) }))] }]);
    if (!done) return;
    if (!done.length) return drawSheet();
    /* these are the routine's reps from now on */
    all.forEach(({ L, sets }) => { const l = (S.aims[r.id] || {})[E.topKey(r.exercises, L[0].i)]; if (l) sets.forEach(q => { if (typeof q.v === "number") l[q.n] = q.v; }); });
    W.forEach(m => put("pend", pendNow(), m.k, null)); calm(); save(); shutSheet(); tell("Saved to Hevy"); draw(true);
  }
  async function replaceIt() {
    const { m, x, also } = sheet, id = m.was.exercise_template_id, l = lastOf(m.was, x), kg = l && l.weight ? l.weight : null;
    const jobs = [m.r, ...elsewhere(m).filter(r => also.includes(r.id))].map(r => ({ r, changes: r.exercises.map((e, i) => ({ i, id, to: x, kg })).filter(c => r === m.r ? c.i === m.i : r.exercises[c.i].exercise_template_id === id) }));
    const done = await send(jobs);
    if (!done) return;
    if (!done.length) return drawSheet();
    unpend(m.slot); put("swaps", swapsNow(), m.slot, null);
    /* the new exercise keeps the top set the old one had */
    done.forEach(j => { const had = topsIn(j.r), now = D.routines.find(r => r.id === j.r.id); if (now) j.changes.forEach(c => { const n = had[E.topKey(j.r.exercises, c.i)]; if (n != null && now.exercises[c.i]) S.tops[j.r.id] = { ...had, ...S.tops[j.r.id], [E.topKey(now.exercises, c.i)]: n }; }); });
    done.forEach(j => { const a = S.aims[j.r.id], now = D.routines.find(r => r.id === j.r.id); if (a && now) j.changes.forEach(c => { const l = a[E.topKey(j.r.exercises, c.i)]; if (l && now.exercises[c.i]) a[E.topKey(now.exercises, c.i)] = [...l]; }); });
    put("undo", undoNow(), [m.r.id, m.i, x].join("|"), { was: m.was.title, list: done.map(j => ({ id: j.r.id, title: j.r.title, back: j.changes.map((c, n) => ({ i: c.i, id: x, restore: j.before[n] })) })) });
    const missed = jobs.slice(done.length).map(j => j.r.title); calm(); save(); shutSheet(); wrong = "";
    tell(missed.length ? `Replaced in ${E.join(done.map(j => j.r.title))}, but not in ${E.join(missed)}` : "Replaced in Hevy"); draw(true);
  }
  /* put the exercises back as they were, in every routine the swap changed */
  async function putBack(k) {
    const u = undoNow()[k]; if (!u || sending) return;
    const b = view.querySelector("[data-putback]"); if (b) { b.disabled = true; b.textContent = "Updating Hevy"; }
    sending = true; while (running) await new Promise(r => setTimeout(r, 120)); running = true;
    const left = [...u.list]; let bad = "";
    try { while (left.length) { const o = await Hevy.edit(left[0].id, left[0].back); D = await Hevy.keep(D, o.routine); left.shift(); } } catch (e) { bad = e.code || "hevy"; }
    running = sending = false;
    if (bad === "signed-out") { await forget(); history.replaceState(null, "", "#connect-ended"); return draw(); }
    /* the first in the list is the one on screen; once it's back its slot has gone, so what's left is only reported */
    put("undo", undoNow(), k, left.length === u.list.length ? u : null); unpend(k); calm(); save();
    tell(!bad ? "Put back in Hevy" : left.length === u.list.length ? WRONG[bad] || WRONG.hevy : "Not put back in " + E.join(left.map(q => q.title)) + ". Change it in Hevy."); draw(true);
    if (bad === "changed") refresh(true);
  }
  box.addEventListener("click", e => {
    if (e.target === box) return shutSheet();
    const b = e.target.closest("button"); if (!b || sending) return;
    const d = b.dataset;
    if ("x" in d) return shutSheet();
    if (sheet.rt) return editTap(b);
    if (d.lift) { choose(t => { t.picks[sheet.slot] = d.lift; }); const id = "ts-" + sheet.slot.replace(/ /g, "-"); shutSheet(); draw(true); return void ((document.getElementById(id) || view).focus({ preventScroll: true })); }
    if (d.choose) { wrong = ""; sheet.x = d.choose; drawSheet(); return $("#sh-again", box).focus(); }
    if (b.id === "sh-again") { wrong = ""; sheet.x = null; drawSheet(); return $("#find", box).focus(); }
    if (d.mode) { wrong = ""; sheet.mode = d.mode; return drawSheet(); }
    if (b.id === "mk-save") return saveMarks();
    if (b.id === "mk-default") { const m = { ...S.marks }; delete m[Standards.key(sheet.mark)]; return setMarks(m); }
    if (b.id === "mk-wipe") return setMarks({});
    if (d.nextx) { const r = sheet.rows[+d.nextx], inUse = sheet.rows.slice(0, sheet.n).map(q => q.ids[q.at]); for (let k = 1; k < r.ids.length; k++) { const at = (r.at + k) % r.ids.length; if (!inUse.includes(r.ids[at])) { r.at = at; break; } } wrong = ""; return drawSheet(); }
    if (d.count) { resize(sheet, +d.count); return drawSheet(); }
    if (b.id === "mr-new" || b.id === "mr-old") return openMake(sheet.make, b.id === "mr-new");
    if (b.id === "mr-room") { sheet = { room: true, next: sheet }; return drawSheet(); }
    if (b.id === "room-ok") { sheet = sheet.next; return drawSheet(); }
    if (b.id === "pro-yes") { S.pro = true; jammed = false; save(); const { next, then } = sheet; if (next) { sheet = next; return drawSheet(); } shutSheet(); return then(); }
    if (b.id === "ask-no") return shutSheet();
    if (b.id === "ask-make") return openMake(sheet.ask);
    if (b.id === "ask-link") { const id = sheet.ask; sheet = null; shutSheet(); history.pushState(null, "", "#split"); turn(); picking = id; draw(true); const el = $("#w-" + days().findIndex(q => q.id === id)); return void (el && el.scrollIntoView({ block: "center" })); }
    if (b.id === "ask-out") { setDays(days().filter(q => q.id !== sheet.ask)); delete S.lost[sheet.ask]; save(); standIn(); sheet = null; shutSheet(); draw(true); return askMissing(); }
    if (b.id !== "sh-go") return;
    if (sheet.make) return void saveRoutine(going()[0] || null);
    if (sheet.save) return void saveWeights();
    if (sheet.mode === "swap") return void replaceIt();
    const { m, x } = sheet; put("swaps", swapsNow(), m.slot, x); unpend(m.slot); calm(); save(); shutSheet(); draw(true);
  });
  box.addEventListener("input", e => {
    if (sheet && sheet.rt) return editType(e.target);
    if (e.target.dataset.rp) return repType(e.target);
    if (e.target.dataset.goes) { const id = e.target.dataset.goes, l = going().map(r => r.id); S.go = e.target.checked ? [...l, id] : l.filter(q => q !== id); save(); drawSheet(); draw(true); }
    else if (e.target.id.startsWith("mv-")) sheet.v[+e.target.id.slice(3)] = e.target.value;
    else if (e.target.id === "mr-name") sheet.title = e.target.value;
    else if (e.target.id === "find") { sheet.q = e.target.value; $("#opts", box).innerHTML = options(); }
    else if (e.target.dataset.also) { const id = e.target.dataset.also; sheet.also = e.target.checked ? [...sheet.also, id] : sheet.also.filter(q => q !== id); }
  });
  /* a picture that won't load leaves the plain numbered tile */
  [view, box].forEach(n => n.addEventListener("error", e => { if (e.target.className !== "pic") return; const h = e.target.closest(".exh"); if (h) h.classList.remove("p"); e.target.remove(); }, true));
  /* The workout strip goes round for ever when it's too wide to fit. The strip is made LOOPS turns long and its buttons are moved along to
     wherever it has been scrolled, because changing scrollLeft mid-swipe would stop the swipe dead on iPhones. Copies fill the turn out to
     three screens, so fast swipes don't outrun it; screen readers and the keyboard only get the originals. */
  const LOOPS = 60;
  let turnW = 0;
  function loop() {
    const s = $(".wad"); turnW = 0; if (!s) return;
    s.querySelectorAll("[aria-hidden=true].wat, .wae").forEach(x => x.remove());
    const own = [...s.children]; own.forEach(b => b.style.transform = "");
    if (s.scrollWidth <= s.clientWidth) return;
    const set = (own[1].offsetLeft - own[0].offsetLeft) * own.length, n = Math.ceil(3 * s.clientWidth / set);
    for (let i = 1; i < n; i++) own.forEach(b => { const c = b.cloneNode(true); c.removeAttribute("id"); c.setAttribute("aria-hidden", "true"); c.tabIndex = -1; s.append(c); });
    turnW = set * n;
    const end = document.createElement("i"); end.className = "wae"; end.style.left = turnW * LOOPS + "px"; s.append(end);
  }
  function spin() {
    const s = $(".wad"); if (!s || !turnW) return;
    const mid = s.scrollLeft + s.clientWidth / 2;
    s.querySelectorAll(".wat").forEach(b => { const x = Math.round((mid - b.offsetLeft - b.offsetWidth / 2) / turnW) * turnW + "px"; if (b.dataset.x !== x) { b.dataset.x = x; b.style.transform = `translateX(${x})`; } });
  }
  /* back to the middle turn, which looks the same */
  const recentre = () => { const s = $(".wad"); if (s && turnW) { s.scrollLeft = s.scrollLeft % turnW + turnW * LOOPS / 2; spin(); } };

  /* ---------- workouts, laid out like the health hub ---------- */
  const OTHER = { id: "other", name: "Other", icon: "db", color: "#b9c4dd" }, PLATE = '<svg class="pl" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/></svg>';
  /* the split day each workout was, by the split at the time. Worked out once until the split or the data changes. */
  let kinds = new Map(), kindsFor = [];
  function kind(w) {
    if (kindsFor[0] !== D || kindsFor[1] !== S.split) { kinds = new Map(); kindsFor = [D, S.split]; }
    if (!kinds.has(w.id)) kinds.set(w.id, E.dayOf(w, E.splitAt(S.split, E.ymd(w.start_time)), D.routines, tpl) || OTHER);
    return kinds.get(w.id);
  }
  const mins = w => Math.max(0, Math.round((new Date(w.end_time) - new Date(w.start_time)) / 6e4));
  const lifted = kg => Math.round(kg * (S.unit === "lb" ? LB : 1)).toLocaleString("en-GB") + " " + S.unit;
  const WEEKS = 5;
  /* the date slider: 35 days in pages of seven, ending with today on the far right */
  function slider() {
    const td = E.ymd(Date.now()), by = new Map();
    [...E.newestFirst(D.workouts)].reverse().forEach(w => by.set(E.ymd(w.start_time), w));
    return `<section class="wk"><div class="wkh"><button type="button" class="wkn" id="wk-b" data-week="-1" aria-label="Back one week">‹</button><h2 class="label" id="wkl">Last 7 days</h2><button type="button" class="wkn" id="wk-f" data-week="1" aria-label="Forward one week">›</button><span class="small" id="wkc"></span></div>
      <div class="wkd" id="wkd" data-keep tabindex="0" role="group" aria-label="Last five weeks">${[...Array(WEEKS * 7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i - WEEKS * 7 + 1); const k = E.ymd(d), w = by.get(k); return `<div class="wc${k === td ? ' now" aria-current="date' : ""}"><span>${"SMTWTFS"[d.getDay()]}</span><b>${d.getDate()}</b>${w ? `<a href="${wlink(w)}" aria-label="${esc(w.title)}, ${date(w.start_time)}">${mark(kind(w))}</a>` : `<span class="ti off${k === td ? " td" : ""}"></span>`}</div>`; }).join("")}</div></section>`;
  }
  const wlink = w => "#workout-" + encodeURIComponent(w.id);
  /* names the seven days in view and greys out the arrows at each end */
  function weekLabel() {
    const s = $("#wkd"); if (!s) return;
    const i = Math.round(s.scrollLeft / (s.scrollWidth / WEEKS)), end = new Date(); end.setDate(end.getDate() - (WEEKS - 1 - i) * 7);
    const from = new Date(end); from.setDate(from.getDate() - 6); const a = E.ymd(from), b = E.ymd(end), n = D.workouts.filter(w => { const k = E.ymd(w.start_time); return k >= a && k <= b; }).length;
    $("#wkl").textContent = i === WEEKS - 1 ? "Last 7 days" : day(a) + " to " + day(b); $("#wkc").textContent = plural(n, "session");
    $("#wk-b").disabled = i === 0; $("#wk-f").disabled = i === WEEKS - 1;
  }
  const HEAT = [["Chest"], ["Back", "Lats"], ["Shoulders"], ["Biceps"], ["Triceps"], ["Quads"], ["Hamstrings"], ["Glutes"]];
  function recoveryTile() {
    const now = Date.now(), rec = E.recovery(D.workouts, tpl, S.sore, now, S.hours), hrs = m => rec[m].last ? Math.max(0, (now - new Date(rec[m].last)) / 36e5) : null, low = a => E.join(a.map(m => m[0].toLowerCase()));
    const old = HEAT.filter(([m]) => hrs(m) >= 168), never = HEAT.filter(([m]) => hrs(m) == null), cap = t => t[0].toUpperCase() + t.slice(1);
    return `<section class="glass"><h2 class="label">Muscle recovery</h2><div class="heat2">${HEAT.map(([m, art]) => { const p = rec[m].pct, h = hrs(m), c = p >= E.READY ? "#7ee0b0" : p >= 45 ? "#ffb86b" : "#ff8a94";
        return `<div class="hr">${Art.muscle(art || m, c)}<div><b>${m}</b><small>${p}% recovered</small><div class="pips" aria-hidden="true">${[...Array(10)].map((_, i) => `<i${i < Math.round(p / 10) ? ` style="background:${c}"` : ""}></i>`).join("")}</div><small>${h == null ? "Not trained yet" : h < 24 ? Math.max(1, Math.round(h)) + "h ago" : Math.floor(h / 24) + "d ago"}</small></div></div>`; }).join("")}</div>
      <p class="nudge">${old.length ? cap(low(old)) + (old.length > 1 || /s$/.test(old[0][0]) ? " haven't" : " hasn't") + " been trained in the last week." : never.length ? cap(low(never)) + (never.length > 1 || /s$/.test(never[0][0]) ? " aren't" : " isn't") + " in your Hevy history yet." : "Every muscle here has been trained in the last week."}</p><p class="small">Estimated from the hours since you last trained each muscle and how many sets you did and your check-ins. <a href="#recovery-workouts">Change recovery time</a></p></section>`;
  }
  const AXES = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Quads", "Hamstrings", "Glutes"], REACH = [[7, "Week", "last 7 days"], [30, "Month", "last 30 days"], [91, "3 months", "last 3 months"], [365, "Year", "last year"]];
  let reach = 1;
  function radar() {
    const o = {}, from = Date.now() - REACH[reach][0] * 864e5;
    D.workouts.filter(w => new Date(w.start_time) > from).forEach(w => { const v = E.load(w.exercises, tpl); for (const m in v) o[m] = (o[m] || 0) + v[m]; });
    const d = AXES.map(a => Math.round((o[a] || 0) * 2) / 2), mx = Math.max(1, ...d), pt = (i, f) => { const a = -Math.PI / 2 + i * Math.PI / 4; return [160 + Math.cos(a) * 90 * f, 140 + Math.sin(a) * 90 * f].map(x => x.toFixed(1)); }, poly = f => AXES.map((_, i) => pt(i, f(i)).join(",")).join(" ");
    return `<svg class="radar" viewBox="0 0 320 280" role="img" aria-label="Sets per muscle: ${AXES.map((a, i) => a + " " + d[i]).join(", ")}">${[.25, .5, .75, 1].map(f => `<polygon points="${poly(() => f)}" fill="none" stroke="rgba(255,255,255,.18)"/>`).join("")}${AXES.map((_, i) => { const [x, y] = pt(i, 1); return `<line x1="160" y1="140" x2="${x}" y2="${y}" stroke="rgba(255,255,255,.12)"/>`; }).join("")}<polygon points="${poly(i => d[i] / mx)}" fill="rgba(124,196,255,.35)" stroke="#7cc4ff" stroke-width="2" stroke-linejoin="round"/>${AXES.map((n, i) => { const side = i === 2 ? "start" : i === 6 ? "end" : "middle", [x, y] = pt(i, side === "middle" ? 1.24 : 1.08); return `<text x="${x}" y="${y}" text-anchor="${side}">${n === "Hamstrings" ? "Hams" : n}<tspan x="${x}" dy="14">${d[i]}</tspan></text>`; }).join("")}</svg><p class="small">${d.some(Boolean) ? "Working sets per muscle, " + REACH[reach][2] + ". Helper muscles count as half a set." : "No working sets logged in the " + REACH[reach][2] + "."}</p>`;
  }
  /* the muscle the wheel is on, whether its lifts are showing, and the open lift */
  let onMuscle = "", liftsOpen = false, openLift = null, leagues = [];
  const short = t => t.replace(/ \((Smith Machine|Barbell|Dumbbell|Cable|Machine)\)/, (_, g) => ({ "Smith Machine": " (Smith)", Dumbbell: " (DB)" }[g] || ""));
  const muscleLeagues = () => E.leagues(E.history(D.workouts, bodyweight()), tpl, level);
  /* The badge after the name of an exercise that counts towards a muscle's level: the level that lift is at, or an unlit one until it has one.
     counting() works out every lift's level once per page; the badge opens the popup about levels. */
  const counting = () => { const o = new Map(); Standards.LEAGUES.forEach(g => g.lifts.forEach(q => q[1].forEach(t => { const x = o.get(t) || { groups: [], l: null }; x.groups.push(g.name); o.set(t, x); }))); muscleLeagues().forEach(g => g.counted.forEach(x => { o.get(x.L.title).l = x.l; })); return o; };
  const lvBadge = (on, t, id) => { const x = on.get(t); return x ? `<button type="button" class="lvb" id="lvb-${id}" data-lift-level="${esc(t)}" aria-haspopup="dialog" aria-label="Counts towards your ${esc(E.join(x.groups.flatMap(g => g.toLowerCase().split(" and "))))} level. ${x.l ? x.l.name : "No level yet"}.">${Art.badge(x.l ? x.l.i : null, 22).replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"')}</button>` : ""; };
  /* an exercise's name with its badge, which stays on the same line as the last word */
  const titled = (on, t, id) => { const b = lvBadge(on, t, id), n = t.lastIndexOf(" ") + 1; return b ? `${esc(t.slice(0, n))}<span class="lvw">${esc(t.slice(n))}${b}</span>` : esc(t); };
  function liftLevel(t) {
    const x = counting().get(t), l = x.l;
    return `<div class="lvh">${Art.badge(l ? l.i : null, 48).replace('role="img"', 'aria-hidden="true"')}<div><b>${esc(t)}</b><p class="small">${l ? `${l.name}${l.i > 3 ? ", the highest level" : `, ${Math.round(l.part * 100)}% of the way to ${E.LEVELS[l.i + 1]}`}.` : bodyweight() ? "No level yet. Log it to get one." : "No level yet. It needs your bodyweight."} Counts towards your ${esc(E.join(x.groups.flatMap(g => g.toLowerCase().split(" and "))))} level.</p></div></div>`;
  }
  const trend = (by, say, good, min) => Math.abs(by) <= min ? '<span aria-label="No change">→</span>' : moved(by, say, good, min);
  /* the lifts of the muscle on the wheel */
  function muscleLifts(g) {
    const inKg = x => num(Math.round(x * (S.unit === "lb" ? LB : 1)));
    const amount = (L, v) => L.bw ? plural(Math.round(v), "rep") : mass(v, 0), set = s => (s.weight_kg ? wt(s.weight_kg).replace(/ (kg|lb)$/, "") : "BW") + "×" + s.reps;
    const lift = ({ L, f, l }) => `<details class="ll" data-lift="${esc(L.id)}"${openLift === L.id ? " open" : ""}><summary><span class="li"><b>${esc(short(L.title))}${l && l.measured && !l.own ? ' <i class="pub" role="img" aria-label="Published standard">✓</i>' : ""}</b><small>${L.added ? "+" : ""}${amount(L, f.cur)}${L.added ? " added, est. max" : L.bw ? " best" : L.help ? " help" : (/dumbbell/i.test(L.title) ? " each" : "") + " est. max"}${l ? ", " + l.name : ""}${l && l.own ? ", your values" : ""}</small></span><span class="ls">${trend(f.by, x => L.bw ? Math.round(x) : inKg(x), L.help ? -1 : 1, 0.99)}</span><i class="chev" aria-hidden="true"></i></summary><div class="lbody">${L.points.length > 1 ? T.chart(L.points.slice(-20).map(p => ({ t: +new Date(p.t), v: p.v })), { say: x => amount(L, x), day: shortDay, label: L.title }) : ""}${L.points.slice(-5).reverse().map(p => `<div class="sl2"><span>${date(p.t)}</span><span>${p.sets.map(set).join(", ")}</span></div>`).join("")}</div></details>`;
    return `${g.counted.length ? `<h3 class="label">Counts towards your level</h3>${g.counted.map(lift).join("")}` : ""}${g.open && g.missing.length ? `<p class="small">${g.counted.length ? "Also counts" : "Any of these would count"}: ${esc(E.join(g.missing))}.</p>` : ""}${g.rest.length ? `<h3 class="label">${g.open ? "Other lifts" : "Lifts"}</h3>${g.rest.map(lift).join("")}` : ""}`;
  }
  function liftsTile() {
    leagues = muscleLeagues().filter(g => g.open || g.rest.length);
    const g = leagues.find(x => x.name === onMuscle) || leagues[0]; onMuscle = g.name;
    return `<section class="glass" id="leagues"><div class="lph"><h2 class="label">Lift progress</h2><button type="button" id="how" aria-haspopup="dialog" aria-label="How levels work">?</button></div>
      <div class="duo"><div class="whl"><i class="rim"></i><div id="wh" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Muscle group"></div></div>
        <div class="lvs"><div id="wlogo" aria-hidden="true">${Art.badge(0, 100)}</div><p id="wname"></p><div class="lvl"><i id="wbar"></i></div><div id="wby"></div><p id="wtext"></p></div></div>
      <details id="mlifts"${liftsOpen ? " open" : ""}><summary><span id="mname">${g.name} lifts</span><i class="chev" aria-hidden="true"></i></summary><div id="mlist">${muscleLifts(g)}</div></details></section>`;
  }
  /* starts the wheel after each redraw */
  function startWheel() {
    const box = $("#leagues"); if (!box) return;
    const bw = bodyweight(), title = g => g.i != null ? E.LEVELS[g.i] : g.open && bw ? "Not placed" : "No level";
    const text = g => g.i != null ? g.i > 3 ? "The highest level" : `${Math.round(g.part * 100)}% of the way to ${E.LEVELS[g.i + 1]}` : !g.open ? "There's no fair standard for this one" : bw ? `Log ${/^[aeiou]/.test(g.missing[0]) ? "an" : "a"} ${g.missing[0]} to place it` : 'Needs your bodyweight. <a href="#settings">Add it in Settings</a>';
    Wheel.mount(box, leagues.map(g => ({ name: g.name, html: muscleArt(g, g.i == null ? "#8f97ad" : Art.RUNGS.colors[g.i]), i: g.i, part: g.part, by: g.i == null ? "" : trend(g.by, x => Math.round(x), 1, 0.5), title: title(g), text: text(g) })), onMuscle, name => {
      onMuscle = name; $("#mname").textContent = name + " lifts"; $("#mlist").innerHTML = muscleLifts(leagues.find(g => g.name === name));
    });
  }
  /* the popup behind the tile's "?" */
  function howSheet() {
    const bw = bodyweight(), own = Object.keys(S.marks || {}).length, link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    return `<div class="shh"><h2 id="sht">How levels work</h2>${CLOSE}</div>${sheet.lift ? liftLevel(sheet.lift) : ""}
      <ul class="key">${E.LEVELS.map((n, i) => `<li>${Art.badge(i, 34).replace('role="img"', 'aria-hidden="true"')}<b>${n}</b><span>Stronger than ${[5, 20, 50, 80, 95][i]}%</span></li>`).join("")}</ul>
      <p class="small">Roughly how many students in weight training classes you'd be stronger than, at your size.${own ? " Lifts with your own values use those instead." : ""}</p>
      <h3>Your level</h3><p class="small">Each muscle averages your estimated one-rep maxes on its main lifts from the last 90 days${bw ? `, for your ${mass(bw)} bodyweight` : ""}. Lifts marked ✓ have published standards and count double. The rest are our estimates. Plain pull-ups, chin-ups and dips go by reps. For weighted ones, your bodyweight is added to the weight you add.</p>
      <p class="small">${S.sex ? `Using ${S.sex === "m" ? "male" : "female"} levels${S.born ? " for your age" : ""}. <a href="#settings">Change this in Settings</a>` : '<a href="#settings">Choose male or female in Settings</a> for levels that fit you better'}, or <a href="#values">use your own values</a>.</p>
      <h3>The badge on exercises</h3><p class="small">Exercises with a badge after their name count towards a muscle's level. It shows the level you're at on that lift, and stays unlit until you have one.</p>
      <h3>The arrow</h3><p class="small">Your last 30 days against the 30 before.</p>
      <h3>Where it comes from</h3><p class="small">Studies of ${link("https://journal.iusca.org/index.php/Journal/article/view/40", "1,095 men")} and ${link("https://doaj.org/article/56ef004b5f844864afbd4531896a62ba", "371 women")} (${link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")}, adapted), and ${link("https://www.openpowerlifting.org", "OpenPowerlifting")} contests for squat and deadlift.</p>`;
  }

  /* ---------- your own level values ---------- */
  let openMarks = null;
  const inUnits = kg => Math.round(kg * (S.unit === "lb" ? LB : 1) * 2) / 2;
  /* the five amounts in use for a lift, in the user's unit: reps for plain pull-ups, chin-ups and dips, and only the added weight for weighted lifts */
  const marksOf = (t, own = S.marks) => { const l = Standards.levels(t, bodyweight(), { ...me(), own }); return l && [l.from, ...l.at].map(v => l.count ? Math.round(v) : inUnits(l.plus ? v - bodyweight() : v)); };
  const perHand = t => /dumbbell/i.test(t) ? "Weight of each dumbbell" : /\(weighted\)/i.test(t) ? "" : "Total weight";
  function values() {
    const own = S.marks || {}, n = Object.keys(own).length, bw = bodyweight(), G = Standards.LEAGUES.filter(g => g.lifts.length);
    return page("Level values", "The one-rep max each level starts at, for the lifts that set your muscle levels. Plain pull-ups, chin-ups and dips go by reps, and weighted lifts by the weight you add. Change any you disagree with.", !bw ? `<section class="glass"><p>These depend on your bodyweight. <a href="#settings">Add it in Settings</a> or log it in Hevy first.</p></section>` : `
      <p class="small">Set for ${S.sex === "m" ? "a man" : S.sex === "f" ? "a woman" : "halfway between male and female"} at ${mass(bw)}${S.born ? ", adjusted for age" : ""}, in ${S.unit}. Ones you change stay as you typed them, even if your weight changes. For weighted lifts, that's the added weight, and your current bodyweight always goes on top.</p>
      ${G.map(g => { const T = Standards.titles(g), mine = t => own[Standards.key(t)], c = T.filter(mine).length; return `<details class="glass mk" data-marks="${g.name}"${openMarks === g.name ? " open" : ""}><summary><h2>${g.name}</h2><small>${c ? `${c} changed` : ""}</small><i class="chev" aria-hidden="true"></i></summary>${T.map(t => `<button type="button" class="mkr" id="mk-${t.replace(/\W+/g, "-")}" data-mark="${esc(t)}"><b>${esc(t)}</b><small${mine(t) ? ' class="mine"' : ""}>${mine(t) ? "Yours: " : ""}${marksOf(t).map(num).join(" · ")}${Standards.counts(t) ? " reps" : Standards.adds(t) ? ` ${S.unit} added` : ""}</small></button>`).join("")}</details>`; }).join("")}
      ${n ? `<button type="button" class="big alt" id="mk-reset">${n > 1 ? `Reset all ${n} lifts` : "Reset it"} to default</button>` : ""}
      <section class="glass"><h2>Share level values</h2><p class="small">${n ? `Export the ${plural(n, "lift")} you've changed for someone else to import. Nothing else about you is in the file.` : "Import someone else's values, or change a lift above to export your own."} They're fixed numbers, so they suit people of a similar size best.</p><div class="row">${n ? '<button type="button" class="big alt" id="mk-out">Export</button>' : ""}<button type="button" class="big alt" id="mk-in">Import</button></div>${mkUndo ? '<button type="button" class="big alt" id="mk-undo">Undo import</button>' : ""}<p class="note" id="mk-say" role="status">${esc(mkSay)}</p></section>`, '<a class="back" href="#settings">Settings</a>');
  }
  function markSheet() {
    const t = sheet.mark, n5 = Standards.counts(t), plus = Standards.adds(t), own = (S.marks || {})[Standards.key(t)], base = marksOf(t, null);
    return `<div class="shh"><h2 id="sht">${esc(t)}</h2>${CLOSE}</div><p class="small">${n5 ? "Reps in one set to start each level, with no added weight." : plus ? `The most you'd add for one rep to start each level, in ${S.unit}. Leave your bodyweight out: we add it for you (${mass(bodyweight())} now) and keep up as it changes.` : `One-rep max to start each level, in ${S.unit}. ${perHand(t)}.`}</p>
      ${E.LEVELS.map((n, i) => `<div class="mkf">${Art.badge(i, 32).replace('role="img"', 'aria-hidden="true"')}<label for="mv-${i}">${n}<small>Default ${num(base[i])}</small></label><input id="mv-${i}" type="number" ${n5 ? 'inputmode="numeric" min="1" step="1"' : 'inputmode="decimal" min="0" step="0.5"'} value="${esc(sheet.v[i])}"></div>`).join("")}
      ${sheet.bad ? `<p class="alert" role="alert">${sheet.bad}</p>` : ""}<button type="button" class="big" id="mk-save">Save</button>${own ? '<button type="button" class="big alt" id="mk-default">Reset to default</button>' : ""}`;
  }
  /* a change of values isn't a promotion, so the levels start afresh */
  function setMarks(m) { S.marks = Object.keys(m).length ? m : null; S.levels = null; mkSay = ""; mkUndo = null; save(); shutSheet(); draw(true); }
  function saveMarks() {
    const v = sheet.v.map(x => parseFloat(String(x).replace(",", "."))), t = sheet.mark, k = Standards.key(t), m = { ...S.marks }, count = Standards.counts(t), plus = Standards.adds(t);
    sheet.bad = count ? v.some(x => !(Number.isInteger(x) && x > 0 && x <= 200)) ? "Fill in all five with a whole number of reps, from 1 to 200." : v.some((x, i) => i && x <= v[i - 1]) ? "Each level needs more reps than the one before." : "" : v.some(x => !((plus ? x >= 0 : x > 0) && x <= 2000)) ? plus ? "Fill in all five with the weight you'd add, from 0 up." : "Fill in all five with a weight above 0." : v.some((x, i) => i && x <= v[i - 1]) ? "Each level needs to be heavier than the one before." : "";
    if (sheet.bad) return drawSheet();
    if (marksOf(t, null).every((x, i) => x === v[i])) delete m[k]; else m[k] = count ? v : v.map(x => x / (S.unit === "lb" ? LB : 1));
    setMarks(m);
  }
  let month = null, moreMonth = false;
  const months = () => [...new Set(D.workouts.map(w => E.ymd(w.start_time).slice(0, 7)))].sort();
  function sessionsTile() {
    const M = months(), m = M.includes(month) ? month : latest(M), i = M.indexOf(m), A = E.newestFirst(D.workouts).filter(w => E.ymd(w.start_time).startsWith(m));
    return `<section class="glass"><div class="rh"><h2 class="label">${new Date(m + "-15T12:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" })} <small>${plural(A.length, "session")}</small></h2><button type="button" class="arr" id="pm" data-month="${M[i - 1] || ""}" aria-label="Previous month"${i ? "" : " disabled"}>‹</button><button type="button" class="arr" id="nm" data-month="${M[i + 1] || ""}" aria-label="Next month"${i < M.length - 1 ? "" : " disabled"}>›</button></div>
      ${(moreMonth ? A : A.slice(0, 5)).map(w => `<a class="rw" href="${wlink(w)}">${mark(kind(w))}<span><b>${esc(w.title)}</b><small>${date(w.start_time)}</small></span><small>${mins(w)} min${E.volume(w) ? "<br>" + PLATE + lifted(E.volume(w)) : ""}</small></a>`).join("")}${A.length > 5 ? `<button type="button" class="more2" id="mrs">${moreMonth ? "Show less" : "Show " + (A.length - 5) + " more"}</button>` : ""}</section>`;
  }
  function workouts() {
    Art.defs();
    const n = E.streak(D.workouts), mon = +E.monday(Date.now()) - 432e5, wk = D.workouts.filter(w => new Date(w.start_time) >= mon).length;
    if (!D.workouts.length) return page("Workouts", "No workouts logged in Hevy yet. Your sessions, levels and recovery appear here once you've logged one.", '<button type="button" class="big" id="sync">Check again</button>');
    return rel({ bar: "<b>Workouts</b>", cue: "Swipe up for your muscles", hero: `<h1 tabindex="-1">Workouts</h1>${slider()}`,
      low: `<div class="two"><p><b>${n}</b> ${n === 1 ? "week" : "weeks"} in a row</p><p><b>${wk}</b> ${wk === 1 ? "workout" : "workouts"} this week</p></div>`,
      blocks: `${recoveryTile()}<section class="glass"><h2 class="label">Muscle balance</h2><div id="radar">${radar()}</div><div class="rng"><input id="rng" type="range" min="0" max="3" step="1" value="${reach}" aria-label="Time range" aria-valuetext="${REACH[reach][1]}"><div aria-hidden="true">${REACH.map(r => `<span>${r[1]}</span>`).join("")}</div></div></section>${liftsTile()}${sessionsTile()}`,
      tail: `<p class="foot">${plural(D.workouts.length, "session")} from Hevy. Recovery, balance and levels are estimates from your logged sets.</p>` });
  }
  /* one session, opened from the slider or a list */
  const PBN = { e1rm: "Est. one-rep max", weight: "Heaviest set", volume: "Exercise volume", reps: "Most reps", session: "Session volume" };
  const chipsOf = s => `<div class="sets">${s.map((q, i) => `<span class="st"><i>${i + 1}</i>${q.weight_kg ? wt(q.weight_kg) : "BW"} × ${q.reps}${q.rpe != null ? `<em>RPE ${num(q.rpe)}</em>` : ""}</span>`).join("")}</div>`;
  function bestsTile(P, k) {
    const by = new Map(), f = (p, v) => p.kind === "reps" ? plural(v, "rep") : /volume|session/.test(p.kind) ? lifted(v) : mass(v, 2); if (!P.length) return "";
    P.forEach(p => { const n = p.title || "Best " + k.name + " session yet"; by.has(n) || by.set(n, []); by.get(n).push(p); });
    return `<section class="glass pbt"><div class="pbh"><h2>New personal best${P.length > 1 ? "s" : ""}</h2><span class="pbn">${P.length}</span></div>${[...by].map(([n, a]) => `<div class="pbe"><b>${esc(n)}</b>${a.map(p => `<div class="pbr"><span>${p.title && Standards.adds(p.title) ? { e1rm: "Est. most you could add", weight: "Most weight added" }[p.kind] || PBN[p.kind] : PBN[p.kind]}</span><span>${f(p, p.was)} → <b>${f(p, p.v)}</b></span></div>`).join("")}</div>`).join("")}</section>`;
  }
  function workout() {
    let id = ""; try { id = decodeURIComponent(location.hash.slice(9)); } catch (e) {}
    const w = D.workouts.find(x => x.id === id), back = '<a class="back" href="#workouts">Workouts</a>';
    if (!w) return page("Workout not found", "It may have been deleted in Hevy.", "", back);
    const k = kind(w), P = bestsOf(w), done = w.exercises.map(e => ({ e, s: E.work(e) })).filter(x => x.s.length), vol = E.volume(w), on = counting();
    return page(esc(w.title), `${date(w.start_time)}, ${clock(w.start_time)}`, `<div class="t3">${[["Time", mins(w) + " min"], ["Volume", vol ? lifted(vol) : "None"], ["Sets", done.reduce((a, x) => a + x.s.length, 0)]].map(([a, b]) => `<section class="glass"><h2 class="label">${a}</h2><div class="val">${b}</div></section>`).join("")}</div>
      ${bestsTile(P, k)}
      ${done.length ? `<div class="exs" style="--c:${esc(k.color)}"><h2 class="label">${k === OTHER ? "Exercises" : esc(k.name) + " exercises"}</h2>${done.map(({ e, s }, i) => { const img = pic(e.exercise_template_id); return `<section class="glass ex"><div class="exh${img ? " p" : ""}">${img}<h3>${titled(on, e.title, i)}</h3>${P.some(p => p.id === e.exercise_template_id) ? `<span class="pbp" role="img" aria-label="Personal best">${PLATE}PB</span>` : ""}</div>${chipsOf(s)}</section>`; }).join("")}</div>` : '<p class="foot">No sets with reps in this one.</p>'}`, back, mark(k), P.length ? `<span class="pbw">${Art.medal("pbo", 66)}</span>` : "");
  }
  /* brings the tile into view and returns its logo, for the zoom; with a name, turns the wheel to that muscle */
  function seekLeague(name) {
    const tile = here() === "workouts" && $("#leagues"); if (!tile) return null;
    if (name) return Wheel.go(name);
    tile.scrollIntoView({ block: "center", behavior: "instant" }); Scene.turn();
    return $("#wlogo svg");
  }
  const muscleArt = (g, c) => Art.muscle(g.name === "Back" ? "Lats" : g.muscles[0], c);
  /* the wheel for the level change screens */
  const zoomWheel = L => ({ items: L.filter(g => g.open || g.rest.length).map(g => ({ name: g.name, i: g.i, fig: c => muscleArt(g, c) })), at: onMuscle || "Chest" });
  /* what to aim for: the next level up, or the one just lost */
  const nextUp = (i, part, up) => i > 3 ? "That's the highest level there is" : up ? `${Math.round(part * 100)}% of the way to ${E.LEVELS[i + 1]}` : `${Math.max(1, Math.round((1 - part) * 100))}% to go to win ${E.LEVELS[i + 1]} back`;
  /* Level changes since Workouts was last opened, for the promotion screens. The first look only remembers where things stand.
     A drop that comes from different lifts counting, such as trying a new one, isn't shown. */
  function levelUps() {
    if (!who || !D || !D.synced || inSetup() || !bodyweight() || here() !== "workouts" || document.hidden) return;
    if (document.querySelector(".intro, dialog[open]")) return void setTimeout(levelUps, 500);
    const old = S.std === STD && S.levels || {}, mix = S.mix || {}, list = [];
    S.levels = { ...old }; S.mix = { ...mix };
    const now = muscleLeagues();
    now.filter(g => g.i != null).forEach(g => {
      const was = old[g.name], ids = g.counted.map(x => x.L.id).sort().join();
      if (was != null && was !== g.i && (g.i > was || mix[g.name] === ids)) list.push({ id: g.name, name: g.name, from: was, to: g.i, part: g.part, note: nextUp(g.i, g.part, g.i > was) });
      S.levels[g.name] = g.i; S.mix[g.name] = ids;
    });
    S.std = STD; save(); League.play(list, zoomWheel(now), seekLeague);
  }

  /* ---------- progress ---------- */
  const SPANS = [[7, "Week"], [30, "Month"], [91, "3 months"], [365, "Year"]], spans = {};
  /* opens on the shortest period with enough readings to be worth drawing */
  const spanOf = (k, pts) => spans[k] || (SPANS.slice(1).find(([d]) => T.within(pts, d).length >= 4) || [365])[0];
  const spanSeg = (k, on, list = SPANS) => `<div class="seg wide" role="group" aria-label="Period">${list.map(([d, n]) => `<button type="button" id="s-${k}-${d}" data-span="${k}" data-v="${d}" ${pressed(d === on)}>${n}</button>`).join("")}</div>`;
  /* A row in a list that opens in place. lines holds the names of the open ones. side: what it says on the right. */
  const lines = new Set(["Weight"]);
  const line = (name, left, side, body, id = "") => `<details class="lrw" data-tile="${name}"${id && ` id="${id}"`}${lines.has(name) ? " open" : ""}><summary><span class="lnn">${left}</span>${side}<i class="chev" aria-hidden="true"></i></summary><div class="lnb">${body}</div></details>`;
  const says = t => `<span class="lnv">${t}</span>`;
  /* good: 1 when up is good, -1 when down is, 0 when neither */
  const moved = (by, text, good = 0, flat = 0.05) => { const d = by > flat ? 1 : by < -flat ? -1 : 0; return `<span class="mv ${!d || !good ? "" : d === good ? "u" : "d"}">${d > 0 ? "↑" : d < 0 ? "↓" : "→"} ${d ? text(Math.abs(by)) : "No change"}</span>`; };
  /* ---------- what needs Hevy Pro ---------- */
  /* Hevy says who has Pro if it's allowed to. If not, go by what they've said, or by having more than the free plan holds. asFree: the beta's preview of the app without it. */
  let asFree = false;
  const hasPro = () => !asFree && (typeof D.pro === "boolean" ? D.pro : !!D.bodyOff || S.pro || T.usesPro(D.body) || real().length > FREE);
  const measures = () => hasPro() ? D.body : T.free(D.body);
  const LOCK = '<svg class="plk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.500V7.500a4 4 0 018 0v3M12 14.500v2"/></svg>';
  /* what each locked tile would show: name, what it's for, what to log, and the shape and colour of the example behind the frost */
  const PROS = {
    fat: ["Body fat", "your body fat % over time, and how much fat that is", "body fat %", "M0 14C40 20 60 40 100 38S170 66 210 62 270 84 320 82", "#d7a8ff"],
    lean: ["Lean mass", "whether you're keeping or building lean mass, and how much of your weight change was fat", "body fat %", "M0 82C50 80 70 60 110 64S180 40 220 44 280 22 320 20", "#7ee0b0"],
    tape: ["More tape measurements", "your chest, shoulders, arms, hips and legs over time", "them", "M0 74C40 70 80 72 120 52S200 48 240 30 290 28 320 18", "#ffb86b"]
  };
  /* a locked row: the example behind frost, a padlock, and a "?" that says what it needs */
  const proLine = k => { const [name, , , d, c] = PROS[k]; return `<button type="button" class="lrw lkd" id="pf-${k}" data-locked="${k}" aria-haspopup="dialog"><span class="lnn">${name}<small>Hevy Pro feature</small></span><span class="frost"><svg class="eg" viewBox="0 0 320 96" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round"/></svg>${LOCK}</span><b class="qm" aria-hidden="true">?</b></button>`; };
  function lockSheet() {
    const [name, does, log] = PROS[sheet.locked];
    return `<div class="shh"><h2 id="sht">${name} needs Hevy Pro</h2>${CLOSE}</div><p class="small">This tile shows ${does}. Hevy's free plan only records your weight and waist.</p>
      <p class="small" style="margin-top:12px">With Hevy Pro, log ${log} under Measures in Hevy and it appears here.</p>${upgrade(true)}
      ${D.pro === false ? '<p class="small" style="margin-top:14px;text-align:center">Just upgraded? Refresh from the top of the page.</p>' : '<button type="button" class="big alt" id="pro-yes">I already have Pro</button>'}<button type="button" class="more2" data-x>Not now</button>`;
  }
  const shortDay = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const latest = p => p[p.length - 1], pc = v => num(Math.round(v * 10) / 10) + "%";
  /* a small line of the period, with no labels */
  function spark(p, color) {
    if (p.length < 2) return "";
    const v = p.map(q => q.v), lo = Math.min(...v), hi = Math.max(...v), a = T.at(p[0].d), b = T.at(latest(p).d);
    return `<svg class="spk" viewBox="0 0 62 30" aria-hidden="true"><path d="M${p.map(q => `${(3 + (T.at(q.d) - a) / ((b - a) || 1) * 56).toFixed(1)} ${(hi === lo ? 15 : 27 - (q.v - lo) / (hi - lo) * 24).toFixed(1)}`).join("L")}" stroke="${color}"/></svg>`;
  }
  /* One measurement in the list on Progress. d: the period in days. row: what T.overview says about it for the phase. none: what to log when there's nothing. */
  function bodyLine(name, pts, { d, say, gap = say, color = "#7cc4ff", row, judged = "", ref, refText, none, key = name, top = "", notes = [], after = "" }) {
    if (!pts.length) return line(key, name, says("<small>No readings</small>"), `<p class="small">${none}</p>`);
    const p = T.within(pts, d), last = latest(pts), when = shortDay(T.at(last.d)), n = SPANS.find(q => q[0] === d)[1].toLowerCase(), change = p.length > 1 ? moved(latest(p).v - p[0].v, gap) : "";
    return line(key, `${name}${row ? `<small class="${row.tone || "ok"}">${row.word}</small>` : ""}`, `${spark(p, color)}${says(`<b>${say(last.v)}</b><small>${change || "on " + when}</small>`)}`, `${top}<p class="small">${change ? `${change} over the last ${n}, from ${p.length} readings. Latest on ${when}.` : "Not enough readings in this period."}</p>
      ${p.length > 1 ? T.chart(p.map(q => ({ t: T.at(q.d), v: q.v })), { color, say, day: shortDay, label: name, ref, refText }) : ""}${[judged, ...notes].filter(Boolean).map(t => `<p class="small">${t}</p>`).join("")}${after}`);
  }
  /* what the numbers say about the chosen phase, for the top of the page and the words beside each one */
  function verdict(fat, lean) {
    if (!S.phase) return null;
    const name = PH[S.phase][0].toLowerCase(), o = T.overview({ phase: S.phase, weight: weights(), fat, lean, strength: T.strength(strength().lifts, level).change, workouts: D.workouts }), sign = v => v > 0 ? "+" : v < 0 ? "−" : "";
    const list = a => { const t = E.join(a.map(r => r.name.toLowerCase())); return t[0].toUpperCase() + t.slice(1); }, are = a => a.length > 1 ? "are" : "is";
    const head = { "On track": `Your ${name} is on track`, "Mostly on track": `Your ${name} is mostly on track`, Mixed: "Some good signs, some to watch", "Off track": `Your weight is going the wrong way for a ${name}`, "Not enough data yet": "Not enough data yet" };
    if (S.phase === "maintain") Object.assign(head, { "On track": "You're holding steady", "Mostly on track": "You're mostly holding steady" });
    const row = k => o.rows.find(r => r.key === k), miss = o.missing.filter(m => hasPro() || !/fat|lean/.test(m)), said = { fat: v => sign(v) + num(Math.abs(Math.round(v * 10) / 10)) + " points", lean: v => sign(v) + mass(Math.abs(v)) };
    return { row, head: head[o.sum[1]], why: [o.good.length && `${list(o.good)} ${are(o.good)} going well.`, o.off.length && `${list(o.off)} ${are(o.off)} worth watching.`].filter(Boolean).join(" "),
      judged: k => { const r = row(k); return !r ? "" : k === "weight" ? `You're ${Math.abs(r.by) < 0.05 ? "holding steady" : `${r.by > 0 ? "gaining" : "losing"} about ${mass(Math.abs(r.by), 2)} a week`}. ${PH[S.phase][1]}` : `${r.word}: ${said[k](r.by)} along the trend of the last ${plural(r.weeks, "week")}.`; },
      miss: miss.length ? `${miss.join().replace(/^./, c => c.toUpperCase()).replace(/,(?=[^,]*$)/, " and ").replace(/,/g, ", ")} ${miss.length > 1 ? "need" : "needs"} more recent readings in Hevy before ${miss.length > 1 ? "they" : "it"} can be judged.` : "" };
  }
  /* how much of a change in weight was fat, and how much lean */
  function madeOf(d) {
    const n = Math.max(30, d), m = T.split(D.body, n), name = SPANS.find(q => q[0] === n)[1].toLowerCase(), top = `<h3 class="label">Fat and lean change, last ${name}</h3>`;
    if (m.fat == null) return `${top}<p class="small">Needs at least three body fat readings, each within three days of a weigh-in, covering half of this period. Found ${m.n}${m.n > 1 ? ", covering " + plural(m.span, "day") : ""}.</p>`;
    const mx = Math.max(Math.abs(m.fat), Math.abs(m.lean), 0.1), row = (t, v, good, c) => `<div class="mix"><span>${t}</span><span class="bar"><i style="width:${Math.abs(v) / mx * 100}%;background:${c}"></i></span><b>${moved(v, x => mass(x), good)}</b></div>`;
    return `${top}<div class="val">${m.share == null ? (m.fat < -0.05 && m.lean > 0.05 ? "Fat down, lean up" : m.fat > 0.05 && m.lean < -0.05 ? "Fat up, lean down" : "Little overall change") : m.total < 0 ? m.share + "% of the loss was fat" : 100 - m.share + "% of the gain was lean"}</div>${row("Fat", m.fat, -1, "#d7a8ff")}${row("Lean", m.lean, 1, "#7ee0b0")}
      <p class="small">Worked out from your weight and body fat % over ${plural(m.span, "day")}. Lean includes water, and body fat readings are rough, so trust longer periods more.</p>`;
  }
  const wordOf = r => r ? `<span class="wrd ${r.tone || "ok"}">${r.word}</span>` : "";
  function strengthTile(row) {
    const { lifts, bests } = strength(), s = T.strength(lifts, level), seen = new Set(), pbs = bests.filter(b => Date.now() - new Date(b.t) < 90 * 864e5 && !seen.has(b.id) && seen.add(b.id)).slice(0, 4);
    return `<section class="glass list" id="strength"><div class="score">${s.score != null ? `<b>${s.score}</b>` : ""}<div><div class="hdr"><h2>Strength</h2>${wordOf(row)}</div>${s.score != null ? `<p class="small">${s.change != null ? moved(s.change, x => num(Math.round(x * 10) / 10) + " points", 1, 0.5) + " on the month before. " : ""}Out of 100, across your ${s.main.length === 1 ? "main lift" : s.main.length + " main lifts"} for your bodyweight.</p>` : bodyweight() ? '<p class="small">A score appears once you\'ve logged a main lift such as bench, squat, deadlift or row.</p>' : '<p class="small">Log your weight in Hevy, or <a href="#settings-you">add it in Settings</a>, to get a strength score.</p>'}</div></div>
      ${s.movers.length ? `<h3 class="label">Biggest movers, 30 days</h3>${s.movers.map(m => `<div class="rm"><span>${esc(m.title)}</span><b>${moved(m.by, x => m.reps1 ? plural(x, "rep") : mass(x), 1, m.reps1 ? 0 : 1)}</b></div>`).join("")}` : ""}
      ${line("Recent bests", "Recent bests", says(`<small>${pbs.length ? shortDay(pbs[0].t) : "None yet"}</small>`), `<p class="small">Estimated one-rep max, last 90 days.</p>${pbs.map(b => `<div class="rm"><span>${esc(b.title)}<small>${date(b.t)}${b.weight ? `, ${wt(b.weight)} × ${b.reps}` : ""}</small></span><b>${b.reps1 ? plural(b.v, "rep") : (Standards.adds(b.title) ? "+" : "") + mass(b.v)}</b></div>`).join("") || '<p class="small">None in the last 90 days.</p>'}`)}${testOffer()}</section>`;
  }
  function consistencyTile(row) {
    const now = Date.now(), m = E.monday(now), key = t => E.ymd(E.monday(t)), weeks = [...Array(12)].map((_, i) => { const d = new Date(m); d.setDate(d.getDate() - 7 * (11 - i)); return E.ymd(d); });
    const L = days(), recent = D.workouts.filter(w => key(w.start_time) >= weeks[0]).map(w => ({ k: key(w.start_time), day: E.dayOf(w, L, D.routines, tpl) })), n = weeks.map(k => recent.filter(w => w.k === k).length), mx = Math.max(5, ...n), n0 = E.streak(D.workouts, now);
    const say = i => (i === 11 ? "This week" : "Week of " + day(weeks[i])) + ": " + plural(n[i], "session"), top = E.newestFirst(D.workouts), avg = Math.round(n.reduce((a, b) => a + b, 0) / 12 * 10) / 10;
    const by = L.map(d => { const last = top.find(w => E.dayOf(w, L, D.routines, tpl) === d), a = last ? E.daysAgo(last.start_time, now) : null; return { d, last, st: a == null ? ["none", "Not done yet"] : a > 21 ? ["low", "Neglected"] : a > 7 ? ["mid", "Slipping"] : ["", "On track"] }; }), off = by.filter(x => x.st[0]).length;
    return `<section class="glass list" id="consistency"><div class="hdr"><h2>${num(avg)} ${avg === 1 ? "session" : "sessions"} a week</h2>${wordOf(row)}</div><p class="small">Last 12 weeks${n0 ? `, ${plural(n0, "week")} in a row` : ""}</p>
      <svg class="line" viewBox="0 0 320 118" role="img" aria-label="Sessions a week, oldest first: ${n.join(", ")}" data-pts="${esc(JSON.stringify(n.map((c, i) => [22.5 + i * 25, 92 - c / mx * 74, say(i)])))}">${n.map((c, i) => `<rect x="${14 + i * 25}" y="${92 - Math.max(2, c / mx * 74)}" width="17" height="${Math.max(2, c / mx * 74)}" rx="4" fill="${i === 11 ? "#d7a8ff" : "#7cc4ff"}"/><text x="${22.5 + i * 25}" y="${86 - c / mx * 74}" text-anchor="middle">${c}</text>`).join("")}<text x="14" y="112">${day(weeks[0])}</text><text x="306" y="112" text-anchor="end">This week</text></svg>
      ${L.length ? line("By workout", "By workout", says(`<small>${off ? `${off} to catch up on` : "All on track"}</small>`), by.map(({ d, last, st }) => `<div class="cr">${mark(d)}<div><b>${esc(d.name)}</b><small>${plural(recent.filter(w => w.day === d).length, "session")}${last ? ", last " + ago(last.start_time) : ""}</small></div><span class="pill ${st[0]}">${st[1]}</span><span class="cw" aria-hidden="true">${weeks.map(k => `<i${recent.some(w => w.k === k && w.day === d) ? ` style="background:${d.color}"` : ""}></i>`).join("")}</span></div>`).join("")) : ""}</section>`;
  }
  let tape = null, rtm = null;
  /* how long each muscle really takes, whether that's changing, and the workouts behind it */
  function recoveryTrends() {
    const L = E.LEARN, got = E.learned(D.workouts, tpl, S.sore, Date.now(), S.hours), all = Object.fromEntries(E.MUSCLES.map(m => [m, E.recoveryTrend(got[m])]));
    const m = rtm || E.MUSCLES.find(k => all[k].way != null) || E.MUSCLES[0], x = got[m], t = all[m], low = m.toLowerCase();
    const said = (r, i) => `${r.hours} hours ${i ? "after" : "after your"} ${esc(kind(r.w).name)}${i ? "" : " workout"} on ${shortDay(r.w.start_time)}`, late = t.way == null ? "" : E.join(t.late.map(said));
    const more = !t.sets || t.sets !== t.way ? "" : t.sets > 0 ? " You also did more sets, which takes longer." : " You also did fewer sets, which takes less time.";
    const why = t.way == null ? (x.idle == null ? `You haven't trained your ${low} yet.` : (t.rest ? `You haven't trained your ${low} for ${x.idle} days. ` : "") + (x.n < L.need ? `${x.n} of ${L.need} check-ins so far in ${L.days} days. Answer the check-in after you train your ${low} to see this.` : `It needs check-ins from at least 2 workouts that you've recovered from.`))
      : t.rest ? `You haven't trained your ${low} for ${x.idle} days, so expect it to take longer next time. Before the break, you recovered ${late}.`
      : t.way < 0 ? `You recovered only ${late}. Before that, it took ${t.before} hours on average.${more}`
      : t.way > 0 ? `You recovered ${late}. Before that, it took only ${t.before} hours on average.${more}`
      : `You recovered ${late}. That's close to the ${t.before} hours it took before.`;
    /* the line under it: the dot is the default, and 36 hours away from it reaches the end */
    const far = Math.abs(t.off), dir = t.off < 0 ? "u" : "d", from = t.way == null ? "" : `${t.rest ? "Next time" : "Lately"}, ${far ? `${plural(far, "hour")} ${t.off < 0 ? "quicker" : "slower"} than` : "the same as"} your default${t.rest ? "" : ` for ${plural(t.lateSets, "set")}`}`;
    const go = t.way == null ? "" : `<b class="${t.way < 0 ? "u" : t.way ? "d" : ""}">${t.way > 0 ? "Going up" : t.way ? "Going down" : "Staying the same"}.</b> `;
    return `<div class="chips" role="group" aria-label="Muscle">${E.MUSCLES.map(k => `<button type="button" class="chip" id="rt-${k}" data-rtm="${k}" ${pressed(k === m)}>${k}${all[k].way == null ? "" : ` <span aria-hidden="true">${all[k].way > 0 ? "↑" : all[k].way ? "↓" : "→"}</span>`}</button>`).join("")}</div>
      ${t.way == null ? `<div class="val">Still calculating…</div><p class="small">${why}</p>` : `<div class="rtt"><div><b>${t.avg}<abbr title="hours">h</abbr></b><small>average of ${x.rows.length} workouts</small></div><p>${go}${why}</p></div>
      <div class="rtl" aria-hidden="true">${far ? `<i class="${dir}" style="width:${Math.max(4, Math.min(50, far / 36 * 50))}%"></i>` : ""}</div><p class="rtc">${from}</p>`}
      <p class="small"><a href="#recovery-progress">Recovery time</a></p>`;
  }
  function progress() {
    const pro = hasPro(), B = measures(), W = weights(), F = T.series(B, "fat_percent"), G = T.series(B, "lean_mass_kg"), P = T.parts(B), est = !G.length, lean = est ? P.map(p => ({ d: p.d, v: p.lean })) : G;
    const tapes = Object.keys(PARTS).filter(k => !/fat|lean/.test(k) && T.series(B, k).length), k = tapes.includes(tape) ? tape : tapes[0], M = k ? T.series(B, k) : []; /* waist comes first */
    const d = spanOf("all", W.length > 1 ? W : F), v = verdict(F, lean), row = k => v && v.row(k), judged = k => v ? v.judged(k) : "", weeks = pace().weeks, kg = W.length && latest(W).v;
    const goal = S.goal && kg ? `${toGoal(kg)}${weeks ? ", about " + plural(weeks, "week") + " away at this pace" : ""}.` : "", none = !W.length && !F.length && !G.length && !k;
    const off = D.bodyOff && none;
    return rel({ bar: "<b>Progress</b>", cue: "Swipe up for the details", hero: `<h1 tabindex="-1">Progress</h1>${v ? `<p class="phl up">Your phase: <b>${PH[S.phase][0]}</b><a href="#settings-phase" aria-label="Change your phase">Change</a></p>` : ""}`,
      low: v ? `<h2 class="says">${v.head}</h2>${v.why ? `<p class="why">${v.why}</p>` : ""}${goal || v.miss ? `<div class="phl goal">${goal ? `<p class="small">${goal}</p>` : ""}${v.miss ? `<p class="small">${v.miss}</p>` : ""}</div>` : ""}`
        : `<h2 class="says">No phase set yet</h2><p class="why">Tell Gradatim+ whether you're cutting, maintaining or bulking, and this will show what your ${pro ? "weight, body fat, lean mass" : "weight"} and strength say about it.</p><a class="big alt" href="#settings-phase">Choose a phase in Settings</a>`,
      blocks: `${off ? '<section class="glass" id="body"><h2>Body measurements</h2><p class="small">Hevy isn\'t sharing your measurements yet. <a href="/oauth/login">Sign in again to allow it</a>.</p></section>' : `<section class="glass list" id="body"><h2>Body</h2>${none ? "" : spanSeg("all", d)}
      ${bodyLine("Weight", W, { d, say: v => mass(v, 2), gap: v => mass(v), row: row("weight"), judged: judged("weight"), ref: S.goal, refText: S.goal ? "Goal " + mass(S.goal) : "", none: "Log your weight under Measures in Hevy and it will be charted here.", notes: [!v && goal] })}
      ${!pro ? proLine("fat") : bodyLine("Body fat", F, { d, say: pc, gap: v => num(Math.round(v * 10) / 10) + " points", color: "#d7a8ff", row: row("fat"), judged: judged("fat"), none: "Log your body fat % under Measures in Hevy and it will be charted here.", notes: [P.length && `About ${mass(latest(P).fat)} of fat, from your weight and body fat %.`] })}
      ${!pro ? proLine("lean") : bodyLine("Lean mass", lean, { d, say: v => mass(v), color: "#7ee0b0", row: row("lean"), judged: judged("lean"), none: "Needs lean mass, or a weight and body fat % close together, in Hevy.", notes: [est ? "Estimated from your weight and body fat %. Log lean mass in Hevy to use that instead." : "As logged in Hevy. It includes water and bone as well as muscle."], after: W.length && F.length ? madeOf(d) : "" })}
      ${k ? bodyLine(PARTS[k][0], M, { key: "Tape", d, say: length, color: "#ffb86b", top: tapes.length > 1 ? `<div class="chips" role="group" aria-label="Measurement">${tapes.map(q => `<button type="button" class="chip" id="q-${q}" data-tape="${q}" ${pressed(q === k)}>${PARTS[q][0]}</button>`).join("")}</div>` : "" }) : ""}${pro ? "" : proLine("tape")}</section>`}
      ${strengthTile(row("strength"))}${consistencyTile(row("training"))}
      <section class="glass list" id="rtimes"><h2>Recovery times</h2>${recoveryTrends()}</section>
      <section class="glass list"><h2>Recaps</h2>${line("Past recaps", "Past recaps", says(`<small>${Recaps.newest() || "None yet"}</small>`), Recaps.past())}</section>`,
      tail: '<p class="foot">Tap or slide along a chart to read a value. These are training estimates, not medical advice.</p>' });
  }

  /* ---------- the strength test ---------- */
  const testPlan = () => Strength.plan({ workouts: D.workouts, tpl, bw: bodyweight(), me: me(), lb: S.unit === "lb", test: S.test });
  const testResult = () => Strength.result({ workouts: D.workouts, tpl, bw: bodyweight(), me: me() });
  /* names of muscle groups, for the middle of a sentence */
  const lowList = l => E.join(l.map(g => g.toLowerCase()));
  /* on Progress: a suggestion while some muscle groups lack recent lifts, and the results of the last one */
  function testOffer() {
    const { gaps, rows } = testPlan(), r = testResult(), on = rows.filter(x => !x.off), ready = Strength.same(on, D.test) && on.length;
    return `${gaps.length ? `<div class="gap" id="gap"><p class="small">${ready ? "Your strength test is in Hevy, ready to go." : gaps.length > 4 ? "Most of your muscle groups don't have enough recent lifts to judge them well." : `Not enough recent lifts to judge your ${lowList(gaps)} well.`}</p><a class="big alt" href="#test">${ready ? "See your strength test" : "Fill the gaps with a strength test"}</a></div>` : ""}
      ${r ? `<a class="lrw" href="#test"><span class="lnn">Last strength test</span>${says(`<small>${shortDay(r.w.start_time)}</small>`)}<i class="chev r" aria-hidden="true"></i></a>` : ""}`;
  }
  /* "80 kg × 5", or only the part that's known */
  const setSays = s => s.weight_kg ? `${wt(s.weight_kg)} × ${s.reps}` : s.reps ? plural(s.reps, "rep") : "As many as you can";
  function testRow(x) {
    const warm = x.sets.filter(s => s.type === "warmup"), [top, ...back] = x.sets.filter(s => s.type !== "warmup"), id = x.slot.replace(/ /g, "-"), plus = Standards.adds(x.title), each = /dumbbell/i.test(x.title) && top.weight_kg;
    const from = x.est == null ? "New to you. Work up to a weight that's hard for the reps." : x.own ? `Last done ${ago(x.last)}.` : "New to you, so the weights are an estimate. Change them if they feel wrong.";
    return `<section class="glass tst${x.off ? " skp" : ""}" id="t-${id}"><div class="tsh">${muscleArt({ name: x.g, muscles: Standards.LEAGUES.find(g => g.name === x.g).muscles }, x.off ? "#8f97ad" : "var(--blue,#7cc4ff)")}<div><p class="small">${x.g}</p><h2>${esc(x.title)}</h2></div></div>
      ${x.off ? "" : `<dl class="tss">${warm.length ? `<div><dt>Warm up</dt><dd>${warm.map(setSays).join(", ")}</dd></div>` : ""}<div class="tp"><dt>Top set</dt><dd>${setSays(top)}</dd></div><div><dt>Then ${back.length} lighter</dt><dd>${back[0].reps ? setSays(back[0]) : "A few reps short of that"}</dd></div></dl><p class="small">${plus && top.weight_kg ? "Weight you add. " : each ? "Weight of each dumbbell. " : ""}${from}</p>`}
      <div class="tsb">${x.off ? "" : `<button type="button" class="txt" id="ts-${id}" data-slot="${x.slot}" aria-haspopup="dialog">Swap<span class="sr"> ${esc(x.title)}</span></button>`}<button type="button" class="txt" id="tl-${id}" data-leave="${x.slot}">${x.off ? "Put back" : "Leave out"}<span class="sr"> ${esc(x.title)}</span></button></div></section>`;
  }
  function testDone(r) {
    const place = g => g && g.i != null ? E.LEVELS[g.i] : "", amount = l => l.count ? plural(l.v, "rep") : `${l.added ? "+" : ""}${mass(l.v, 0)}`;
    return `<section class="glass list" id="t-done"><h2>Your last test, ${shortDay(r.w.start_time)}</h2>${r.rows.map(x => {
      const was = place(x.was), now = place(x.now), by = was && now ? x.now.pct - x.was.pct : 0;
      return `<div class="tsr">${Art.badge(x.now.i, 40).replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"')}<div><b>${x.g}</b><small>${x.lifts.map(l => `${esc(l.title)}, ${amount(l)}`).join("<br>")}</small></div><span>${!now ? "No level" : !was ? `<b>${now}</b><small>First level</small>` : was !== now ? `<b>${now}</b><small>Was ${was}</small>` : `<b>${now}</b><small>${by ? moved(by, v => Math.abs(v) + " points", 1, 0.5) : "No change"}</small>`}</span></div>`;
    }).join("")}<p class="small">Weights are estimated one-rep maxes. ${bodyweight() ? "Your levels on Workouts already include them." : ""}</p><a class="lrw" href="${wlink(r.w)}"><span class="lnn">See the workout</span><i class="chev r" aria-hidden="true"></i></a></section>`;
  }
  const NOWEIGHT = '<p class="alert">Your levels need your bodyweight. <a href="#settings-you">Add it in Settings</a> or log it in Hevy.</p>';
  function test() {
    const { gaps, covered, add, rows } = testPlan(), on = rows.filter(x => !x.off), r = testResult(), rec = recNow(), saved = on.length && Strength.same(on, D.test), back = '<a class="back" href="#progress">Progress</a>';
    const sets = on.reduce((a, x) => a + x.sets.reduce((n, s) => n + (s.type === "warmup" ? 0.4 : 1), 0), 0), tired = [...new Set(on.map(x => E.GROUP[(tpl[x.id] || {}).primary_muscle_group]).filter(m => rec[m] && rec[m].pct < E.READY))];
    const spare = covered.length ? `<section class="glass" id="t-more"><h2>Already covered</h2><p class="small">You've done enough of these lately. Add one if you want to test it anyway.</p><div class="chips wrap">${covered.map(g => `<button type="button" class="chip" id="ta-${g.replace(/ /g, "-")}" data-also="${g}" ${pressed(add.includes(g))}>${g}</button>`).join("")}</div></section>` : "";
    const why = rows.length ? gaps.length ? `One workout to fill the gaps in your levels. It only tests what you haven't done enough of in the last 90 days.` : "One workout to check the muscle groups you picked." : "You have enough recent lifts for every muscle group, so there's nothing you need to test.";
    if (!rows.length && !covered.length) return page("Strength test", "", '<section class="glass"><p>Your Hevy exercise list hasn\'t loaded. Try again in a moment.</p></section>', back);
    return page("Strength test", why, `${bodyweight() ? "" : NOWEIGHT}${r ? testDone(r) : ""}${rows.length ? `${r ? '<h2 class="tsn">Your next test</h2>' : ""}
      ${tired.length ? `<p class="tir" id="t-tired">Your ${lowList(tired)} ${tired.length > 1 || /s$/.test(tired[0]) ? "aren't" : "isn't"} fully recovered, so wait a day or two for a fair result.</p>` : ""}
      ${rows.map(testRow).join("")}${spare}
      <section class="glass" id="t-how"><h2>How to do it</h2><ul class="tips"><li>Rest about three minutes before each top set.</li><li>On the top set, keep going past the target if you can. Stop when you have about one good rep left.</li><li>Use safety bars or a spotter for heavy barbell lifts.</li><li>Log the weight and reps you really did. That's what counts.</li></ul></section>
      <section class="glass" id="t-save"><p class="small" role="status">${!on.length ? "Put back at least one exercise to save it." : saved ? `It's in Hevy. Look for <b>${E.TEST}</b> in your routines, and come back here afterwards for the results.` : D.test ? `Updates the <b>${E.TEST}</b> routine you already have in Hevy.` : `Adds a routine called <b>${E.TEST}</b> to Hevy. The next test will update it, so there's only ever one.`}</p>${fault()}
        ${saved ? "" : `<button type="button" class="big wb" id="ts-go"${sending || !on.length ? " disabled" : ""}><span>${sending ? "Saving to Hevy" : `${D.test ? "Update it in" : "Save to"} Hevy${on.length ? `, about ${Math.round(sets * E.pace(D.workouts) / 5) * 5 || 5} min` : ""}`}</span></button>`}${D.test ? '<p class="small">Finished with it? Hevy only lets you delete routines in its own app.</p>' : ""}</section>` : spare}`, back);
  }
  function swapSheet() {
    const x = testPlan().rows.find(q => q.slot === sheet.slot); if (!x) return `<div class="shh"><h2 id="sht">Swap exercise</h2>${CLOSE}</div><p>This has changed. Close it and try again.</p>`;
    const list = (name, l) => l.length ? `<h3 class="label">${name}</h3><ul class="opts">${l.map(o => { const top = o.sets.find(s => s.type !== "warmup"); return `<li><button type="button" id="tq-${esc(o.id)}" data-lift="${esc(o.id)}">${pic(o.id)}<span><b>${esc(o.title)}${o.measured ? ' <i class="pub" role="img" aria-label="Published standard">✓</i>' : ""}</b><small>${o.last ? `${ago(o.last).replace(/^./, c => c.toUpperCase())}. ` : ""}Top set ${setSays(top).toLowerCase()}</small></span></button></li>`; }).join("")}</ul>` : "", rest = x.options.filter(o => o.id !== x.id);
    return `<div class="shh"><h2 id="sht">Swap exercise</h2>${CLOSE}</div><p class="small">In place of ${esc(x.title)}. These all count towards your ${x.g.toLowerCase()} level${rest.some(o => o.measured) ? ", and ones marked ✓ count double" : ""}.</p>${list("You've done these", rest.filter(o => o.last))}${list("New to you", rest.filter(o => !o.last))}${rest.length ? "" : '<p class="small">Nothing else in your Hevy list counts towards it.</p>'}`;
  }
  /* no room for the routine on Hevy's free plan */
  const fullSheet = () => `<div class="shh"><h2 id="sht">Your Hevy is full</h2>${CLOSE}</div><p class="small">Hevy's free plan only allows up to ${FREE} routines, and you have ${held()}. Delete one in Hevy, then come back and save again.</p>
      <p class="small">Or start an empty workout in Hevy, name it <b>${E.TEST}</b> and do these exercises. It counts just the same.</p>${upgrade(false)}<button type="button" class="more2" id="pro-yes">I already have Pro</button>`;
  function choose(f) { const t = Strength.choices(S.test, D.workouts); f(t); t.at = Date.now(); S.test = t; wrong = ""; save(); }
  /* Edits the test's routine if Hevy has one, and adds it if not. If it was changed or deleted in Hevy, read it again first. */
  let unsureTest = false;
  async function sendTest() {
    const list = testPlan().rows.filter(x => !x.off).map(({ id, sets }) => ({ id, sets })); if (sending || !list.length) return;
    if (!D.test && isFull()) return openSheet({ full: true, then: sendTest });
    const idle = async () => { while (running) await new Promise(r => setTimeout(r, 120)); }, again = async () => { await idle(); await refresh(true); if (trouble) wrong = "offline"; return !!who && !trouble; };
    const show = () => { if (here() === "test") draw(true); };
    sending = true; wrong = ""; show();
    /* the last try may have reached Hevy without its answer getting back */
    if (unsureTest && !await again()) { sending = false; return show(); }
    for (let i = 0; i < 2; i++) {
      await idle(); running = true; wrong = "";
      try { D = await Hevy.keep(D, await Hevy.create(E.TEST, list, D.test)); } catch (e) { wrong = e.code || "hevy"; }
      running = false;
      if (wrong !== "changed" || i || !await again()) break;
    }
    sending = false; unsureTest = wrong === "offline" || wrong === "hevy";
    if (wrong === "signed-out") { await forget(); history.replaceState(null, "", "#connect-ended"); return draw(); }
    if (!who) return;
    if (wrong === "limit") { wrong = ""; jammed = true; S.pro = false; save(); show(); return here() === "test" ? openSheet({ full: true, then: sendTest }) : undefined; }
    if (!wrong) standIn(); else if (here() !== "test") tell(WRONG[wrong] || WRONG.hevy);
    draw(true);
  }

  /* ---------- split ---------- */
  let msg = "", picking = null, ed = null;
  /* setup works on a draft; My split changes the real thing */
  const editing = () => S.draft ? S.draft.days : days();
  const setEditing = l => { if (S.draft) { S.draft.days = l; save(); } else setDays(l); };
  const used = r => D.workouts.filter(w => w.routine_id === r.id || (!w.routine_id && w.title.trim().toLowerCase() === r.title.trim().toLowerCase())).length;
  const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 013 0l.5.5a2.1 2.1 0 010 3L8.5 19 4 20zM14.5 6l3.5 3.5"/></svg>';
  const CHAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>';
  /* one tile per workout: the workout on the left, a chain link, and its Hevy routines on the right */
  /* A workout without a Hevy routine is offered one: a recent workout by that name, or else a suggestion. Null if it doesn't need one. */
  function offer(d) {
    const mine = E.linked(d, D.routines), stand = mine.find(r => r.repeat);
    if (stand) return { w: E.newestFirst(D.workouts).find(w => "t:" + w.title.trim().toLowerCase() === stand.id), stand };
    if (!mine.length && S.lost[d.id]) return { w: S.lost[d.id], lost: true };
    if (mine.length || D.routines.some(r => !r.repeat && Split.named(r.title) === d.id && !editing().some(q => q.routines.includes(r.id)))) return null;
    return { w: Split.recent(d, D.workouts, D.routines, editing().filter(q => q !== d).map(q => q.name)) };
  }
  let madeFor = null;
  /* every workout in the split needs a routine saved in Hevy; these don't have one yet */
  const bare = l => l.filter(d => !E.linked(d, D.routines).some(r => !r.repeat));
  const needs = l => `${esc(E.join(l.map(d => d.name)))} still ${l.length === 1 ? "needs" : "need"} a routine.`;
  function offerRow(d, i) {
    const o = offer(d), name = esc(d.name);
    if (!o) return madeFor === d.id ? '<p class="ofr ok" role="status">Saved to Hevy as a new routine.</p>' : "";
    return `<div class="ofr"><p>${o.stand ? `This is a workout you repeat, not a saved routine.` : o.lost ? `${esc(o.w.title)} isn't in Hevy any more.` : `You don't have a ${name} routine yet.${o.w ? ` You did ${esc(o.w.title)} on ${date(o.w.start_time)}.` : ""}`}</p><button type="button" class="mini" id="mr-${i}" data-make="${i}" aria-haspopup="dialog">${o.lost ? "Recreate it" : o.w ? "Save it as a routine" : "Make one for me"}<span class="sr"> for ${name}</span></button></div>`;
  }
  /* the popup's contents. fresh: a suggestion, even if there's a recent workout to save */
  function making(id, fresh) {
    const d = editing().find(q => q.id === id), o = offer(d) || {}, w = fresh ? null : o.w;
    if (w) return { make: id, w, stand: o.stand, lost: o.lost, title: w.title.trim().slice(0, 60) };
    const s = Split.suggest(d, D.workouts, tpl), few = s.key === "cardio";
    return { make: id, old: o.w, oldLost: o.lost, title: d.name, known: s.known, rows: s.list.map(ids => ({ ids, at: 0 })), min: Math.min(few ? 1 : Split.COUNT.min, s.list.length), n: Math.min(few ? 1 : Split.COUNT.usual, s.list.length) };
  }
  /* One exercise more or fewer. The next in line may already be there, from a swap, so another that does its job comes in, or it's passed over. */
  function resize(m, by) {
    if (by < 0) return void (m.n = Math.max(m.min, m.n - 1));
    const has = m.rows.slice(0, m.n).map(q => q.ids[q.at]);
    while (m.n < m.rows.length) {
      const q = m.rows[m.n]; if (has.includes(q.ids[q.at])) q.at = q.ids.findIndex(id => !has.includes(id));
      if (q.at >= 0) return void m.n++;
      m.rows.splice(m.n, 1);
    }
  }
  const chosen = () => sheet.w ? Split.fromWorkout(sheet.w) : sheet.rows.slice(0, sheet.n).map((r, i) => { const id = r.ids[r.at]; return { id, title: tpl[id].title, sets: Split.setsFor(id, i, D.workouts, tpl) }; });
  function setText(sets) {
    const l = sets.filter(s => s.type !== "warmup"), a = l.length ? l : sets, kg = a.map(s => s.weight_kg).filter(v => v > 0), n = a.map(s => s.reps).filter(v => v > 0), lo = Math.min(...n), hi = Math.max(...n), t = a[0].duration_seconds;
    return plural(a.length, "set") + (t ? ` of ${t < 60 ? t + " seconds" : plural(t / 60, "minute")}` : n.length ? ` of ${lo === hi ? lo : lo + " to " + hi}` : "") + (kg.length ? ", " + wt(Math.max(...kg)) : "");
  }
  /* Hevy's free plan holds FREE routines. Hevy says who has Pro if it's allowed to (D.pro). If not, the app goes by having more than that, or being told (S.pro).
     jammed: Hevy itself has said there's no room, which beats both. */
  const FREE = 4, PLANS = "https://hevy.com/plans", real = () => D.routines.filter(r => !r.repeat), held = () => real().length + (D.test ? 1 : 0); /* the strength test takes up a place too */
  let jammed = false;
  const isPro = () => !jammed && (D.pro === true || S.pro || held() > FREE), isFull = () => !isPro() && (jammed || held() >= FREE);
  const upgrade = main => `<a class="big${main ? "" : " alt"}" href="${PLANS}" target="_blank" rel="noopener">Upgrade to Hevy Pro</a>`;
  /* asked before a split grows past the free plan. then: what they were doing, to carry on with if they have Pro */
  const proSheet = () => `<div class="shh"><h2 id="sht">More than ${FREE} needs Hevy Pro</h2>${CLOSE}</div><p class="small">Each workout needs its own routine in Hevy, and the free plan only allows up to ${FREE}.</p>
      ${upgrade(true)}<button type="button" class="big alt" id="pro-yes">I already have Pro</button><button type="button" class="more2" data-x>Keep to ${FREE} workouts</button>`;
  const spare = () => { const l = editing(); return D.routines.filter(r => !r.repeat && !l.some(d => d.routines.includes(r.id))); };
  /* the strength test's routine can make room too, since it's made again when it's next needed */
  const canGo = () => [...spare(), ...(D.test ? [D.test] : [])];
  const lastUsed = r => { const w = E.newestFirst(D.workouts).find(w => w.routine_id === r.id || (!w.routine_id && w.title.trim().toLowerCase() === r.title.trim().toLowerCase())); return w ? w.start_time : null; };
  /* The old routines ticked to go (S.go), while there's no room. Hevy won't let an app delete a routine, so each stays until a new one is saved in its place. */
  const going = () => { if (!isFull()) return []; const l = canGo(), n = bare(editing()).length; return S.go.map(id => l.find(r => r.id === id)).filter(Boolean).slice(0, n); };
  const byUse = () => canGo().map(r => [r, lastUsed(r)]).sort((a, b) => (a[1] ? +new Date(a[1]) : 0) - (b[1] ? +new Date(b[1]) : 0));
  const aboutOld = (r, t) => `${plural(r.exercises.length, "exercise")}, ${t ? "last done " + ago(t) : "not done yet"}`;
  /* a new routine, once there's room for it */
  function openMake(id, fresh) {
    const next = making(id, fresh); madeFor = null;
    openSheet(isFull() && !going().length ? { room: true, next } : next);
  }
  function roomSheet() {
    const max = bare(editing()).length, l = byUse(), on = going().map(r => r.id), n = held();
    return `<div class="shh"><h2 id="sht">Your Hevy is full</h2>${CLOSE}</div><p class="small">You already have ${plural(n, "routine")} saved in Hevy, and the free plan only allows up to ${FREE}. ${l.length ? "Choose which to remove, or upgrade to Hevy Pro for more." : "They're all in your split, so upgrade to Hevy Pro for more, or take a workout out."}</p>
      ${l.length ? `<ul class="pickl">${l.map(([r, t], i) => `<li><label><input type="checkbox" id="rg-${i}" data-goes="${esc(r.id)}"${on.includes(r.id) ? " checked" : on.length >= max ? " disabled" : ""}><span><b>${esc(r.title)}</b><small>${aboutOld(r, t)}</small></span></label></li>`).join("")}</ul>
      <p class="small">Each one goes for good when you save a new routine in its place. Workouts you've logged stay.</p>
      <button type="button" class="big" id="room-ok"${on.length ? "" : " disabled"}>Carry on</button>` : ""}${upgrade(!l.length)}<button type="button" class="more2" id="pro-yes">I already have Pro</button>`;
  }
  /* A workout whose routine has gone from Hevy, or never had one. Asked when the app opens, one workout at a time. */
  let askOff = false;
  function askSheet() {
    const d = days().find(q => q.id === sheet.ask), name = esc(d.name), o = offer(d) || {};
    return `<div class="shh"><h2 id="sht">${name} has no routine</h2>${CLOSE}</div><p class="small">${o.lost ? esc(o.w.title) + " isn't in Hevy any more. " : ""}Each workout in your split needs a routine: the list of exercises you do, saved in Hevy.</p>
      <button type="button" class="big" id="ask-make">${o.lost ? "Recreate it" : o.w ? "Save my recent workout" : "Make one for me"}</button>${spare().length ? '<button type="button" class="big alt" id="ask-link">Choose another routine</button>' : ""}${days().length > 1 ? `<button type="button" class="big alt" id="ask-out">Take ${name} out of my split</button>` : ""}<button type="button" class="more2" id="ask-no">Not now</button>`;
  }
  function askMissing() {
    if (askOff || !who || !D || !D.synced || inSetup() || ed || sending || here() === "split" || document.hidden) return;
    const [d] = bare(days()); if (!d) return;
    if (typing() || document.querySelector(".intro, dialog[open]")) return void setTimeout(askMissing, 500);
    openSheet({ ask: d.id });
  }
  /* keep a copy of a linked routine that has just gone from Hevy, so it can be made again. was: the routines before this check */
  function noteLost(was) {
    const l = bare(days()), out = {};
    l.forEach(d => { const r = was.find(q => !q.repeat && d.routines.includes(q.id)); if (r) out[d.id] = { id: r.id, title: r.title, exercises: r.exercises }; else if (S.lost[d.id]) out[d.id] = S.lost[d.id]; });
    S.lost = out;
  }
  function makeSheet() {
    const d = editing().find(q => q.id === sheet.make), l = chosen(), name = esc(d.name), done = id => D.workouts.some(w => w.exercises.some(e => e.exercise_template_id === id)), gone = going()[0];
    return `<div class="shh"><h2 id="sht">${sheet.lost ? "Recreate this routine" : sheet.w ? "Save as a routine" : `Suggested ${name} routine`}</h2>${CLOSE}</div>
      <p class="small">${sheet.lost ? "As it was before it went from Hevy, without its rest timers and notes." : sheet.w ? `What you did on ${date(sheet.w.start_time)}.` : !sheet.known ? `Gradatim+ can't tell what ${name} trains, so this is a full body one. Swap anything that doesn't fit.` : !l.some(e => done(e.id)) ? "A simple one to start with. Swap anything you don't like, and add your weights as you go." : "Uses exercises and weights you've logged where it can."}</p>
      ${l.length ? `<label class="f" style="margin-top:14px">Routine name<input id="mr-name" maxlength="60" autocomplete="off" value="${esc(sheet.title)}"></label>
      ${sheet.w ? "" : `<div class="stp"><span><b>Exercises</b></span><button type="button" id="mr-less" data-count="-1" aria-label="Fewer exercises"${sheet.n <= sheet.min ? " disabled" : ""}>&minus;</button><b class="stv" role="status">${sheet.n}</b><button type="button" id="mr-more" data-count="1" aria-label="More exercises"${sheet.n >= sheet.rows.length ? " disabled" : ""}>+</button></div>`}
      <ul class="mkl">${l.map((e, i) => `<li>${pic(e.id)}<span><b>${esc(e.title)}</b><small>${setText(e.sets)}${sheet.w || done(e.id) || !l.some(x => done(x.id)) ? "" : ". New to you"}</small></span>${!sheet.w && sheet.rows[i].ids.length > 1 ? `<button type="button" class="txt" id="nx-${i}" data-nextx="${i}">Swap<span class="sr"> ${esc(e.title)}</span></button>` : ""}</li>`).join("")}</ul>
      ${sheet.bad ? `<p class="alert" role="alert">${sheet.bad}</p>` : ""}${gone ? `<p class="small">This takes the place of <b>${esc(gone.title)}</b>, which goes from Hevy for good.</p>` : ""}${fault()}
      <div class="mkgo"><button type="button" class="big" id="sh-go"${sending ? " disabled" : ""}>${sending ? "Saving to Hevy" : gone ? "Save and remove " + esc(gone.title) : "Save to Hevy"}</button></div>` : '<p class="alert">Your Hevy exercise list hasn\'t loaded. Close this and try again in a moment.</p>'}
      ${sheet.stand ? "" : sheet.w ? '<button type="button" class="more2" id="mr-new">Make a new one instead</button>' : sheet.old ? `<button type="button" class="more2" id="mr-old">${sheet.oldLost ? "Recreate the old one" : "Use my recent workout"} instead</button>` : ""}${gone ? '<button type="button" class="more2" id="mr-room">Change which one goes</button>' : ""}`;
  }
  async function saveRoutine(over = null) {
    const { make, stand, lost, w } = sheet, old = stand || (lost ? w : null), title = sheet.title.trim(), list = chosen().map(({ id, sets }) => ({ id, sets }));
    /* The last try may have reached Hevy without its answer getting back, so look before making it twice */
    let made = null;
    if (sheet.unsure && title) {
      sending = true; wrong = ""; drawSheet();
      while (running) await new Promise(r => setTimeout(r, 120));
      await refresh(true); sending = false;
      if (!who) return;
      if (trouble) { wrong = "offline"; return drawSheet(); }
      made = D.routines.find(r => !r.repeat && r.title.trim().toLowerCase() === title.toLowerCase() && r.exercises.map(e => e.exercise_template_id).join() === list.map(e => e.id).join()) || null;
    }
    if (sheet) sheet.bad = !title ? "Give it a name first." : !made && D.routines.some(r => !r.repeat && !(over && r.id === over.id) && r.title.trim().toLowerCase() === title.toLowerCase()) ? "You already have a routine with that name in Hevy. Change the name first." : "";
    if (sheet && sheet.bad) return drawSheet();
    sending = true; wrong = ""; drawSheet();
    while (running) await new Promise(r => setTimeout(r, 120));
    running = true;
    if (!made) try { made = await Hevy.create(title, list, over); D = await Hevy.keep(D, made); } catch (e) { made = null; wrong = e.code || "hevy"; }
    running = sending = false; if (sheet) sheet.unsure = wrong === "offline" || wrong === "hevy";
    if (wrong === "signed-out") { box.close(); await forget(); history.replaceState(null, "", "#connect-ended"); return draw(); }
    if (wrong === "changed") refresh(true);
    if (wrong === "limit") { wrong = ""; jammed = true; S.pro = false; save(); sheet = { room: true, next: sheet }; }
    if (!made) return drawSheet();
    /* the old routine's top sets and its past workouts aren't the new one's */
    if (over && D.test && over.id === D.test.id) D = { ...D, test: null };
    if (over) { S.reused = { ...S.reused, [made.id]: Date.now() }; [S.tops, S.aims, S.draft && S.draft.tops].forEach(o => o && delete o[made.id]); }
    /* top sets carry over from a stand-in, or a routine being made again, because the exercises are the same */
    if (old && topsAll()[old.id]) topsAll()[made.id] = topsAll()[old.id];
    setEditing(editing().map(d => d.id === make ? { ...d, routines: [...d.routines.filter(id => !old || id !== old.id), made.id] } : d));
    if (over) jammed = false;
    delete S.lost[make]; save(); standIn(); madeFor = make; picking = null; shutSheet(); draw(true); askMissing();
  }
  function cards() {
    const L = editing(), all = D.routines.map(r => ({ r, n: used(r), own: L.find(d => d.routines.includes(r.id)) }));
    const free = all.filter(x => !x.own).map(x => x.r.title);
    return L.map((d, i) => {
      const mine = E.linked(d, D.routines), on = picking === d.id;
      const order = on ? [...all].sort((a, b) => (Split.guess(b.r, tpl) === d.id) - (Split.guess(a.r, tpl) === d.id) || b.n - a.n) : [];
      const half = mine.length ? `<span class="lk">${mine.map(r => `<span><b>${esc(r.title)}</b><small>${plural(r.exercises.length, "exercise")}</small></span>`).join("")}</span>` : `<span class="lk"><span><b>No routine yet</b></span></span>`;
      return `<section class="glass wo" id="w-${i}" style="--c:${d.color}"><div class="pair${mine.length ? " on" : ""}">
        ${pencil(mine, d.name)}<div class="day">${mark(d)}<h2>${esc(d.name)}</h2><button type="button" class="pen" id="e-${i}" data-edit="${i}" aria-label="Change the name and icon of ${esc(d.name)}">${PEN}</button></div>
        <span class="chain">${CHAIN}</span>
        ${D.routines.length ? `<button type="button" class="rtn" id="p-${i}" data-pick="${i}" aria-expanded="${on}"><span class="sr">Hevy routine for ${esc(d.name)}: </span>${half}<span class="rtm">${on ? "Done" : mine.length ? "Change" : "Choose one"}</span></button>` : `<div class="rtn">${half}</div>`}</div>
      ${on ? `<ul class="pickl">${order.map(x => `<li><label><input type="checkbox" id="l-${i}-${all.indexOf(x)}" data-link="${esc(x.r.id)}" data-to="${i}"${x.own === d ? " checked" : ""}><span><b>${esc(x.r.title)}</b><small>${x.own && x.own !== d ? "Linked to " + esc(x.own.name) + ". Ticking it moves it here." : x.n ? "Done " + plural(x.n, "time") : "Not done yet"}</small></span></label></li>`).join("")}</ul>` : ""}${mine.some(q => q.id === savedFor) ? SAVED : ""}${offerRow(d, i)}${!S.draft && mine.length ? topRow(d, i) : ""}</section>`;
    }).join("") + (free.length && L.length ? `<p class="foot">${free.length > 6 ? free.length + " routines aren't linked." : "Not linked: " + esc(E.join(free)) + "."} You can leave them, or link them later.</p>` : "");
  }

  /* ---------- editing a whole routine ---------- */
  /* sheet.rt: {list: routine ids to choose from, id, was: the routine as Hevy sent it, q: the copy being edited (routine.js),
     at: which, load, list, one (an exercise), find (add or swap), check (before saving) or leave (unsaved changes), one: that exercise's u, find: "add" or "swap", words: the search} */
  let savedFor = null;
  const SAVED = '<p class="ofr ok" role="status">Saved to Hevy.</p>', PREV = ICO("M15 5l-7 7 7 7", 2), ONEMORE = ICO("M12 5v14M5 12h14", 2);
  const pencil = (mine, name) => { const l = mine.filter(r => !r.repeat); return l.length ? `<button type="button" class="pen r" id="rt-${esc(l[0].id)}" data-routine="${esc(l.map(r => r.id).join(" "))}" aria-haspopup="dialog" aria-label="Edit the ${esc(l.length === 1 ? l[0].title : name)} ${l.length === 1 ? "routine" : "routines"}">${PEN}</button>` : ""; };
  const kindOf = id => (tpl[id] || {}).type, inLb = () => S.unit === "lb", edits = () => Routine.changes(sheet.rt.was, sheet.rt.q, tpl, inLb()), exNow = () => sheet.rt.q.ex.find(e => e.u === sheet.rt.one);
  /* true, and asks, if closing now would lose changes */
  function leaving() {
    const t = sheet && sheet.rt;
    if (!t || t.drop || !t.q || !edits().length) return false;
    if (t.at !== "leave") { t.back = t.at === "find" ? "list" : t.at; editGo("leave"); } return true;
  }
  function editGo(at) { sheet.rt.at = at; wrong = ""; drawSheet(); box.scrollTop = 0; const h = $("#sht", box); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  /* at: the exercise whose pencil was tapped, by position */
  async function editRoutine(list, at) {
    savedFor = null;
    if (list.length > 1) return openSheet({ rt: { list, at: "which" } });
    const id = list[0], r = D.routines.find(q => q.id === id), t = { id, at: "load" }; if (!r) return;
    openSheet({ rt: t }); /* read afresh, because the saved copy leaves out rest timers and more */
    let o = null, bad = "";
    try { o = await Hevy.one(id); if (!o) bad = "gone"; } catch (e) { bad = e.code || "hevy"; }
    if (!sheet || sheet.rt !== t) return;
    if (bad === "signed-out") { sheet = null; box.close(); return void refresh(true); }
    if (bad) { t.bad = bad; return drawSheet(); }
    t.was = o; t.q = Routine.open(o, tpl);
    const tops = topsIn(r);
    t.q.ex.forEach((e, i) => { const j = tops[E.topKey(o.exercises, i)], w = e.sets.filter(s => s.v.type !== "warmup"); if (j != null && w[j]) e.top = w[j].u; });
    const e = at == null ? null : t.q.ex[at];
    if (e && r.exercises[at] && e.id === r.exercises[at].exercise_template_id) t.one = e.u;
    editGo(t.one ? "one" : "list");
  }
  const editFoot = () => { const n = edits().length, ok = Routine.ready(sheet.rt.q); return `<button type="button" class="big" id="rt-check"${n && ok ? "" : " disabled"}>${!ok ? sheet.rt.q.title.trim() ? sheet.rt.q.ex.length ? "Check the sets in red" : "Add an exercise to save" : "Give it a name to save" : n ? "Save to Hevy" : "No changes yet"}</button>`; };
  const editHead = (t, back) => `<div class="shh">${back ? `<button type="button" class="bk" id="rt-back" data-at="${back}" aria-label="Back">${PREV}</button>` : ""}<h2 id="sht">${t}</h2>${CLOSE}</div>`;
  function editSheet() {
    const t = sheet.rt, q = t.q;
    if (t.at === "which") return `${editHead("Which routine?")}<ul class="opts">${t.list.map(id => D.routines.find(r => r.id === id)).filter(Boolean).map(r => `<li><button type="button" data-which="${esc(r.id)}"><span><b>${esc(r.title)}</b><small>${plural(r.exercises.length, "exercise")}</small></span></button></li>`).join("")}</ul>`;
    if (t.at === "load") return `${editHead("Edit routine")}${t.bad ? `<p class="alert" role="alert">${t.bad === "gone" ? "This routine isn't in Hevy any more." : (TROUBLE[t.bad] || TROUBLE.hevy) + " Close this and try again."}</p>` : '<p class="small" role="status">Reading it from Hevy</p>'}`;
    if (t.at === "leave") return `<div class="shh"><h2 id="sht">Leave without saving?</h2></div><p class="small">Your changes to ${esc(t.was.title)} haven't gone to Hevy yet.</p><button type="button" class="big" id="rt-stay">Keep editing</button><button type="button" class="big alt" id="rt-drop">Discard changes</button>`;
    if (t.at === "check") return `${editHead("Save these changes?")}<p class="small">They go into your ${esc(t.was.title)} routine in Hevy.</p><ul class="chg edc">${edits().map(([a, l]) => `<li><b>${esc(a)}</b>${l.map(x => `<small>${esc(x)}</small>`).join("")}</li>`).join("")}</ul>${fault()}
      <div class="mkgo"><button type="button" class="big" id="rt-save"${sending ? " disabled" : ""}>${sending ? "Saving to Hevy" : "Save to Hevy"}</button><button type="button" class="big alt" id="rt-keep" data-at="list"${sending ? " disabled" : ""}>Keep editing</button></div>`;
    if (t.at === "find") return `${editHead(t.find === "swap" ? "Swap exercise" : "Add exercise", t.find === "swap" ? "one" : "list")}${t.find === "swap" ? `<p class="small">In place of ${esc(exNow().title)}. Your sets and reps stay.</p>` : ""}<input id="find" type="search" aria-label="Search exercises" placeholder="Search exercises" autocomplete="off" value="${esc(t.words)}"><div id="opts">${editOptions()}</div>`;
    if (t.at === "one") {
      const e = exNow(), type = kindOf(e.id), C = Routine.cols(type); let k = 0;
      return `${editHead(esc(e.title), "list")}
        <div class="srs c${C.length}"><div class="srw srh" aria-hidden="true"><span>Set</span>${C.map(c => `<span>${Routine.head(c, type, inLb())}</span>`).join("")}<span></span></div>
        ${e.sets.map((s, j) => {
          const w = s.v.type === "warmup", top = !w && s.u === e.top, mark = { dropset: "D", failure: "F" }[s.v.type]; if (!w) k++;
          const input = b => `<input id="sv-${s.u}-${b}" data-set="${j}" data-box="${b}" inputmode="${["kg", "km", "min"].includes(b) ? "decimal" : "numeric"}" autocomplete="off" maxlength="7" value="${esc(s.text && b in s.text ? s.text[b] : Routine.show(s.v, b, inLb()))}" aria-label="Set ${j + 1}, ${{ lo: "fewest reps", hi: "most reps" }[b] || Routine.head(b, type, inLb())}"${Routine.wrong(s) && (!s.bad || !s.bad.length || s.bad.includes(b)) ? ' aria-invalid="true"' : ""}>`;
          return `<div class="srw"><button type="button" class="no${w ? " w" : ""}" id="sw-${s.u}" data-warm="${j}" ${pressed(w)} aria-label="Set ${j + 1}${top ? ", top set" : ""}. Warm-up">${w ? "W" : top ? `<span class="top1">${TOP}</span>` : mark || k}</button>${C.map(c => c === "reps" && Routine.boxes(s.v, type).includes("lo") ? `<span class="rng2">${input("lo")}<i>to</i>${input("hi")}</span>` : input(c)).join("")}<button type="button" class="del" id="sd-${s.u}" data-del="${j}"${e.sets.length < 2 ? " disabled" : ""} aria-label="Remove set ${j + 1}">${ICO("M6 6l12 12M18 6L6 18", 1.9)}</button></div>`;
        }).join("")}</div>
        <button type="button" class="addb" id="rt-set"${e.sets.length >= 30 ? " disabled" : ""}>${ONEMORE}Add set</button><p class="small">Tap a set's number to make it a warm-up.</p>
        <div class="stp rst"><b>Rest timer</b><button type="button" id="rs-less" data-rest="-15" aria-label="Shorter rest"${e.rest ? "" : " disabled"}>&minus;</button><b class="stv" role="status">${e.rest ? Routine.clock(e.rest) : "Off"}</b><button type="button" id="rs-more" data-rest="15" aria-label="Longer rest"${e.rest >= 300 ? " disabled" : ""}>+</button></div>
        <div class="row"><button type="button" class="big alt" id="rt-swap">Swap exercise</button><button type="button" class="big alt rmv" id="rt-remove">Remove</button></div>
        <div class="mkgo"><button type="button" class="big" id="rt-done" data-at="list">Done</button></div>`;
    }
    return `${editHead("Edit routine")}<label class="f" style="margin-top:8px">Name in Hevy<input id="rt-name" maxlength="60" autocomplete="off" value="${esc(q.title)}"></label>${t.bad ? `<p class="alert" role="alert">${t.bad}</p>` : ""}
      <ul class="rl">${q.ex.map(e => `<li><button type="button" class="go1" id="ro-${e.u}" data-one="${e.u}">${pic(e.id)}<span><b>${esc(e.title)}</b><small${e.sets.some(Routine.wrong) ? ' class="amber">Check its sets' : ">" + (e.sets.length ? setText(e.sets.map(s => ({ ...s.v, reps: s.v.reps || (s.v.rep_range || {}).start }))) : "No sets")}</small></span></button><button type="button" class="grip" id="rg-${e.u}" data-grip="${e.u}" aria-label="Move ${esc(e.title)}. Use the up and down arrow keys">${ICO("M5 9h14M5 15h14", 2)}</button></li>`).join("")}</ul>
      <button type="button" class="addb" id="rt-add"${q.ex.length >= 40 ? " disabled" : ""}>${ONEMORE}Add exercise</button><div class="mkgo" id="rt-foot">${editFoot()}</div>`;
  }
  /* what can be added, or put in place of the open exercise */
  function editOptions() {
    const t = sheet.rt, e = t.find === "swap" ? exNow() : null, was = e ? { title: e.title, exercise_template_id: e.id, sets: e.sets.map(s => s.v) } : { title: "", exercise_template_id: "", sets: [] }, skip = t.q.ex.map(x => x.id), words = t.words.trim();
    const done = () => { const l = new Map(); E.newestFirst(D.workouts).forEach(w => w.exercises.forEach(x => { const id = x.exercise_template_id; if (tpl[id] && !skip.includes(id) && !l.has(id)) l.set(id, { id, title: tpl[id].title, last: w.start_time }); })); return [...l.values()]; };
    const a = words ? E.find(was, words, D.workouts, tpl, skip) : e ? E.swaps(was, D.workouts, tpl, skip) : done();
    return `<h3 class="label" role="status">${words ? a.length ? a.length === 1 ? "1 match" : a.length + " matches" : "No matches. Try fewer words." : !a.length ? "Search for an exercise by name" : e ? "Good alternatives" : "Exercises you've done"}</h3><ul class="opts">${a.slice(0, words ? 40 : 12).map((x, i) => `<li><button type="button" id="o-${i}" data-choose="${esc(x.id)}">${pic(x.id)}<span><b>${esc(x.title)}</b><small>${before({ ...was, sets: [] }, x)}</small></span></button></li>`).join("")}</ul>`;
  }
  function editTap(b) {
    const t = sheet.rt, d = b.dataset, e = t.q && exNow();
    if (d.which) return void editRoutine([d.which], null);
    if (d.at) { t.bad = ""; return editGo(d.at); }
    if (b.id === "rt-stay") return editGo(t.back || "list");
    if (b.id === "rt-drop") { t.drop = true; return shutSheet(); }
    if (d.one) { t.one = +d.one; return editGo("one"); }
    if (b.id === "rt-add" || b.id === "rt-swap") { t.find = b.id === "rt-add" ? "add" : "swap"; t.words = ""; editGo("find"); return; }
    if (d.choose) {
      const x = tpl[d.choose];
      if (t.find === "swap") { const l = lastOf({ title: e.title, exercise_template_id: e.id, sets: e.sets.map(s => s.v) }, x.id); Routine.swap(e, x.id, x.title, x.type, l && l.weight ? l.weight : null); }
      else { const n = Routine.newEx(x.id, x.title, Split.setsFor(x.id, t.q.ex.length, D.workouts, tpl)); t.q.ex.push(n); t.one = n.u; }
      return editGo("one");
    }
    if (d.warm) { const s = e.sets[+d.warm]; if (s.v.type === "warmup") s.v.type = s.usual || "normal"; else { s.usual = s.v.type; s.v.type = "warmup"; } }
    else if (d.del) { e.sets.splice(+d.del, 1); drawSheet(); return $("#rt-set", box).focus({ preventScroll: true }); }
    else if (b.id === "rt-set") { const l = e.sets, s = l[l.length - 1]; l.push(Routine.newSet(s ? { ...s.v, type: "normal" } : { type: "normal" })); }
    else if (d.rest) e.rest = Math.max(0, +d.rest > 0 ? Math.min(300, e.rest + 15) : e.rest - 15);
    else if (b.id === "rt-remove") { t.q.ex = t.q.ex.filter(x => x !== e); return editGo("list"); }
    else if (b.id === "rt-check") {
      const name = t.q.title.trim().toLowerCase();
      t.bad = name !== String(t.was.title).trim().toLowerCase() && D.routines.some(r => !r.repeat && r.id !== t.id && r.title.trim().toLowerCase() === name) ? "You already have a routine with that name in Hevy. Change the name first." : "";
      return editGo(t.bad ? "list" : "check");
    }
    else if (b.id === "rt-save") return void saveEdits();
    else return;
    drawSheet();
  }
  function editType(el) {
    const t = sheet.rt;
    if (el.id === "find") { t.words = el.value; $("#opts", box).innerHTML = editOptions(); }
    else if (el.id === "rt-name") { t.q.title = el.value; $("#rt-foot", box).innerHTML = editFoot(); }
    else if (el.dataset.box) {
      const k = el.dataset.box, s = exNow().sets[+el.dataset.set], ok = Routine.type(s.v, k, el.value, inLb());
      /* the text stays as typed until the popup closes, so 62. isn't tidied to 62 half way through */
      s.text = { ...s.text, [k]: el.value }; s.bad = (s.bad || []).filter(q => q !== k); if (!ok) s.bad.push(k);
      el.closest(".srw").querySelectorAll("input").forEach(i => { const bad = Routine.wrong(s) && (!s.bad.length || s.bad.includes(i.dataset.box)); bad ? i.setAttribute("aria-invalid", "true") : i.removeAttribute("aria-invalid"); });
    }
  }
  async function saveEdits() {
    const t = sheet.rt, r = D.routines.find(q => q.id === t.id) || { id: t.id };
    const done = await send([{ r, whole: Routine.pack(t.was, t.q) }]);
    if (!done) return;
    if (!done.length) return drawSheet();
    /* top sets follow their set. Weights waiting on Today, and swaps that could be undone, belonged to the routine as it was. */
    [S.tops, S.draft && S.draft.tops].forEach(o => { if (o && o[t.id]) o[t.id] = Routine.moveTops(o[t.id], t.was, t.q, E.topKey); });
    /* reps changed here are the ones to aim for, even if they match the last session */
    const now = D.routines.find(q => q.id === t.id), a = S.aims[t.id];
    if (now && a && r.exercises) now.exercises.forEach((e, i) => { const k = E.topKey(now.exercises, i), j = r.exercises.findIndex((q, n) => E.topKey(r.exercises, n) === k), l = q => E.lifting(q).map(x => x[0].reps).join(); if (j < 0 || l(e) !== l(r.exercises[j])) delete a[k]; });
    Object.keys(pendNow()).forEach(k => { if (k.startsWith(t.id + "|")) put("pend", pendNow(), k, null); });
    Object.entries(undoNow()).forEach(([k, u]) => { if (u.list.some(q => q.id === t.id)) put("undo", undoNow(), k, null); });
    calm(); save(); t.drop = true; savedFor = t.id; shutSheet(); draw(true);
  }
  /* hold the two lines and drag to move an exercise, or use the arrow keys */
  const shift = (u, by) => { const l = sheet.rt.q.ex, a = l.findIndex(e => e.u === u), z = a + by; if (z < 0 || z >= l.length) return false; l.splice(z, 0, ...l.splice(a, 1)); return true; };
  box.addEventListener("keydown", e => { const g = e.target.closest("[data-grip]"), by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (g && by) { e.preventDefault(); if (shift(+g.dataset.grip, by)) drawSheet(); } });
  box.addEventListener("pointerdown", e => {
    const g = e.target.closest("[data-grip]"); if (!g || e.button) return; e.preventDefault();
    const u = +g.dataset.grip, li = g.closest("li"), id = e.pointerId, mid = n => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; }; li.classList.add("up");
    let y = e.clientY, on = true;
    const place = () => {
      for (let p; (p = li.previousElementSibling) && y < mid(p) && shift(u, -1);) li.after(p);
      for (let n; (n = li.nextElementSibling) && y > mid(n) && shift(u, 1);) li.before(n);
    };
    /* near the top or bottom of the popup, scroll it along */
    const roll = () => { if (!on || !box.open || !li.isConnected) return; const r = box.getBoundingClientRect(), by = y < r.top + 70 ? -7 : y > Math.min(r.bottom, innerHeight) - 130 ? 7 : 0; if (by) { box.scrollTop += by; place(); } requestAnimationFrame(roll); };
    const move = q => { if (q.pointerId === id) { y = q.clientY; if (sheet && sheet.rt) place(); } };
    const end = q => { if (q.pointerId !== id) return; on = false; removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); if (sheet && sheet.rt && sheet.rt.at === "list") drawSheet(); };
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end); requestAnimationFrame(roll);
  });

  /* ---------- top sets ---------- */
  /* One workout at a time, in setup (S.draft.day) or from My split. tp: null, or {i: which workout, walk: carry on to the next one}. */
  let tp = null;
  /* topsIn: the saved picks, or the heavier first sets for a routine nobody has gone through. Every screen reads it, so they can't disagree. */
  const topDays = () => editing().filter(d => E.linked(d, D.routines).length), topsAll = () => S.draft ? S.draft.tops : S.tops, topsIn = r => topsAll()[r.id] || E.guessTops(r, tpl);
  /* a workout counts as gone through once its page is left, even with nothing picked */
  const settle = d => d && E.linked(d, D.routines).forEach(r => topsAll()[r.id] = topsIn(r));
  const topCount = (d, from) => E.linked(d, D.routines).reduce((n, r) => n + r.exercises.filter((e, i) => { const k = (from(r) || {})[E.topKey(r.exercises, i)]; return k != null && E.lifting(e)[k]; }).length, 0);
  function topRow(d, i) {
    const n = topCount(d, topsIn);
    return `<button type="button" class="tprow" id="tp-${i}" data-tops="${esc(d.id)}"><span class="${n ? "top1" : ""}">${TOP}</span><b>${n ? plural(n, "top set") : "No top sets"}</b><span class="rtm">${n ? "Change" : "Choose"}</span><span class="sr"> for ${esc(d.name)}</span></button>`;
  }
  function setPicker(d) {
    const L = E.linked(d, D.routines), n = topCount(d, topsIn);
    return `<section class="glass"><div class="lwr" style="margin:0">${mark(d)}<div class="val">${esc(d.name)}</div><span class="small" style="margin:0" role="status">${n ? plural(n, "top set") : "None picked"}</span></div>${L.some(q => q.id === savedFor) ? SAVED : ""}</section>
      ${L.map((r, a) => `<div class="exs" style="--c:${esc(d.color)};margin-top:0">${L.length > 1 ? `<h2 class="label">${esc(r.title)}</h2>` : ""}${r.exercises.map((e, i) => {
        if (E.timed(tpl[e.exercise_template_id])) return "";
        const key = E.topKey(r.exercises, i), at = topsIn(r)[key], img = pic(e.exercise_template_id);
        return `<section class="glass ex${r.repeat ? "" : " hp"}"><div class="exh${img ? " p" : ""}">${img}<div><h3>${esc(e.title)}</h3></div></div>${r.repeat ? "" : `<button type="button" class="pen r" id="re-${a}-${i}" data-routine="${esc(r.id)}" data-ex="${i}" aria-haspopup="dialog" aria-label="Edit ${esc(e.title)}">${PEN}</button>`}<div class="tsets" role="group" aria-label="Sets of ${esc(e.title)}">${E.lifting(e).map(([s], j) => { const top = at === j, back = at != null && E.lifting(e)[at] && j > at;
          return `<button type="button" class="tset${top ? " is" : ""}" id="ts-${a}-${i}-${j}" data-top="${a}|${i}|${j}" ${pressed(top)}>${top ? `<span class="top1">${TOP}</span>` : back ? `<span class="back1">${OFF}</span>` : ""}<small class="${top ? "top1" : back ? "back1" : ""}">${top ? "Top set" : back ? "Back-off" : "Set " + (j + 1)}</small>${s.weight_kg > 0 ? `<b>${wt(s.weight_kg)}</b>` : ""}${s.reps ? `<span>× ${s.reps}</span>` : ""}</button>`; }).join("")}</div></section>`; }).join("")}</div>`).join("")}`;
  }
  const TOPWHY = "Some people start an exercise with one heavy set, called a top set, then do lighter ones. If you do, tap the heavy one. If not, just carry on. The pencil changes the sets.";
  function topSets() {
    const L = topDays(), d = L[tp.i], next = tp.walk && L[tp.i + 1];
    return page(tp.walk ? "Pick your top sets" : esc(d.name) + " top sets", TOPWHY, `${tp.walk ? walked(tp.i, L.length) : ""}${setPicker(d)}
      <button type="button" class="big" id="tp-next">${next ? "Next: " + esc(next.name) : "Done"}</button>${tp.walk && tp.i ? `<button type="button" class="big alt" id="tp-prev">Back to ${esc(L[tp.i - 1].name)}</button>` : ""}`, tp.walk ? "" : '<button type="button" class="back" id="tp-out">My split</button>');
  }
  const walked = (i, n) => `<p class="step">Day ${i + 1} of ${n}</p><div class="walk" aria-hidden="true">${Array.from({ length: n }, (_, j) => `<i${j <= i ? ' class="on"' : ""}></i>`).join("")}</div>`;

  /* ---------- setup: three questions about the person (S.draft.ask), then 1. pick workouts, 2. link routines, 3. pick top sets (S.draft.step) ---------- */
  /* The questions are only for someone new. Answers go straight into S, as in Settings; the draft only remembers "Rather not say" (nosex) and a style picked by hand (own). */
  const AIM = { weight: "M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM8 10a4 4 0 018 0zM12 10l1.5-2", hold: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12", fat: "M12 3c3 4 6 6.5 6 10.5a6 6 0 01-12 0C6 9.5 9 7 12 3z", rise: "M4 17l6-6 4 4 6-8M15 7h5v5" };
  /* what a phase asks of the scales each week, in the person's own weight when it's known. The percentages are the ones in T.PHASES. */
  const weekly = (word, a, b) => { const bw = bodyweight(), pc = (b ? a + " to " + b : a) + "% of your bodyweight", v = q => (bw * q / 100 * (S.unit === "lb" ? LB : 1)).toFixed(1); return bw ? [`${word} ${v(a)}${b ? " to " + v(b) : ""} ${S.unit} a week`, pc] : [`${word} ${pc}`, "Each week"]; };
  const GOALS = {
    cut: ["Lose fat, keep your muscle", "You eat a little less than you burn, so your body uses fat for energy.", () => [["weight", ...weekly("Lose", 0.5, 1)], ["hold", "Hold on to your strength", "It shows you're keeping your muscle"], ["fat", "Bring your body fat down", "Most of the weight you lose should be fat"]]],
    maintain: ["Stay the same weight, get stronger", "You eat about as much as you burn, so your weight holds steady while you train.", () => [["weight", ...weekly("Stay within", 0.25)], ["rise", "Build your strength slowly", "Small increases when a session goes well"], ["fat", "Keep your body fat level", "Small ups and downs are normal"]]],
    bulk: ["Gain weight to build muscle", "You eat a little more than you burn, so your body has extra to build with.", () => [["weight", ...weekly("Gain", 0.25, 0.5)], ["rise", "Push your strength up", "The best time to add weight to your lifts"], ["fat", "Limit the fat you gain", "Gaining slowly keeps more of it muscle"]]]
  };
  /* STYLE in brief: a heading, when weights go up, and when they go down */
  const BRIEF = {
    steady: ["Prove it, then go up", ["Goes up after two good sessions", "Every set reaches your routine's reps at RPE 8 or less"], ["Goes down after a hard set", "Fewer than 6 reps at RPE 9 or more"]],
    balanced: ["Go up when it goes well", ["Goes up after one good session", "Every set reaches your routine's reps at RPE 8 or less"], ["Goes down when you're close to failing", "Fewer than 6 reps at RPE 9.5 or more"]],
    bold: ["Go up as soon as you can", ["Goes up after one good session", "Every set reaches your routine's reps at RPE 8.5 or less"], ["Goes down after two tough sessions", "Fewer than 6 reps at RPE 9.5 or more"]]
  };
  const aims = l => `<ul class="aims">${l.map(([icon, t, why]) => `<li><i>${icon}</i><span><b>${t}</b><small>${why}</small></span></li>`).join("")}</ul>`;
  /* three choices on a track. The white pill can be tapped or dragged along. */
  const choices3 = (name, key, list, on, tip) => `<div class="swp" id="sl" data-key="${key}" style="--at:${list.findIndex(([k]) => k === on)}" role="group" aria-label="${name}">${list.map(([k, n]) => `<button type="button" id="sl-${k}" data-${key}="${k}" ${pressed(on === k)}>${tip === k ? BULB : ""}${n}${tip === k ? '<span class="sr">, suggested</span>' : ""}</button>`).join("")}</div>`;
  const YEARS = () => { const y = new Date().getFullYear(); return [y - 100, y - 13]; }, HEAVY = [30, 300];
  /* the way on from About you, or what's still missing. typed: what's in the boxes, to explain an answer that can't be right. */
  function askGo(typed = {}) {
    const [a, b] = YEARS(), lim = HEAVY.map(kg => Math.round(kg * (S.unit === "lb" ? LB : 1))), lack = [S.sex || S.draft.nosex ? "" : "Choose who to compare with", S.born ? "" : "Add your year of birth", bodyweight() ? "" : "Add your bodyweight"].filter(Boolean);
    const hint = !lack.length ? "" : !S.born && String(typed.born || "").length > 3 ? `Your year of birth needs to be between ${a} and ${b}.` : !bodyweight() && typed.bw && S.born ? `Your bodyweight needs to be between ${lim[0]} and ${lim[1]} ${S.unit}.` : `${lack[0]} to carry on.`;
    return onward("Next: your goal", hint);
  }
  /* Every step of setup: how far along it is, the step itself, and the way on, which stays in view at the bottom.
     hint: what's missing, which greys the button out. */
  const onward = (label, hint = "", id = "next") => `${hint ? `<p class="nxh" role="status">${hint}</p>` : ""}<button type="button" class="big" id="${id}"${hint ? " disabled" : ""}>${label}</button>`;
  const stage = (i, n, title, why, body, foot, { back = "", cls = "", id = "" } = {}) => `<div class="in stg ${cls}"><div class="prog">${back ? `<button type="button" class="prv" id="prev" aria-label="Back to ${back}">${ICO("M15 5l-7 7 7 7", 2)}</button>` : ""}<div class="walk" aria-hidden="true">${Array.from({ length: n }, (_, j) => `<i${j < i ? ' class="on"' : ""}></i>`).join("")}</div><span class="step"><span class="sr">Step </span>${i} of ${n}</span>${D.synced ? helpButton() : ""}</div>${alertBar()}
    <header class="hd"><h1 tabindex="-1">${title}</h1>${why ? `<p class="why">${why}</p>` : ""}</header>${body}<div class="nx"${id && ` id="${id}"`}>${foot}</div></div>`;
  function ask() {
    const q = S.draft;
    if (q.ask === 1) {
      const kg = weighed(), sex = S.sex || (q.nosex ? "x" : null);
      return stage(1, 6, "About you", "This sets your strength levels, so your lifts are compared with people like you.", `<section class="glass list you">
        <div class="lrw col"><h2>Compare me with</h2><div class="seg wide" role="group" aria-label="Compare me with">${[["m", "Men"], ["f", "Women"], ["x", "Rather not say"]].map(([k, n]) => `<button type="button" id="sex-${k}" data-sex="${k}" ${pressed(sex === k)}>${n}</button>`).join("")}</div>${sex === "x" ? '<p class="small">Your levels will sit halfway between the two.</p>' : ""}</div>
        <div class="lrw"><label class="lnn" for="born">Year you were born<small>Four digits, like 1990</small></label><input id="born" type="number" inputmode="numeric" step="1" value="${S.born || ""}"></div>
        <div class="lrw"><span class="lnn">Units</span><div class="seg" role="group" aria-label="Units">${["kg", "lb"].map(u => `<button type="button" id="u-${u}" data-unit="${u}" ${pressed(S.unit === u)}>${u}</button>`).join("")}</div></div>
        <div class="lrw">${kg ? `<span class="lnn">Bodyweight<small>Your latest in Hevy</small></span>${says(`<b>${mass(kg)}</b>`)}` : `<label class="lnn" for="bw">Bodyweight, ${S.unit}<small>Used until you log it in Hevy</small></label><input id="bw" type="number" inputmode="decimal" step="0.1" value="${inUnit(S.bw)}">`}</div></section>
        <p class="foot">Kept in this browser only. Change it any time in Settings.</p>
        <div class="alts"><button type="button" class="plain" id="bk-in">Import settings from a file</button><button type="button" class="plain" id="leave">Sign out</button></div>${bkSay ? `<p class="alert" id="bk-say" role="alert">${esc(bkSay)}</p>` : ""}`, askGo(), { id: "ask-go" });
    }
    if (q.ask === 2) {
      const ph = S.phase || "maintain", [head, lead, list] = GOALS[ph];
      return stage(2, 6, "Your goal", "", `${choices3("Phase", "phase", Object.entries(PH).map(([k, [n]]) => [k, n]), ph)}
        <div class="say"><div role="status"><h2>${head}</h2><p class="lead">${lead}</p></div>${aims(list().map(([i, ...t]) => [ICO(AIM[i], 2), ...t]))}
        ${ph === "maintain" ? "" : `<div class="bw"><label for="goal">Goal weight, ${S.unit}<small>Optional</small></label><input id="goal" type="number" inputmode="decimal" step="0.1" value="${inUnit(S.goal)}" placeholder="None"></div>`}</div>
`, `${onward("Next: progression style")}<button type="button" class="plain" id="unsure">Not sure? Choose later</button>`, { back: "About you", cls: "full" });
    }
    const fit = FITS[S.phase], [head, up, down] = BRIEF[S.style];
    return stage(3, 6, "Progression style", "", `${choices3("Progression style", "style", Object.entries(STYLE).map(([k, x]) => [k, x.name]), S.style, fit && fit[0])}
      <div class="say"><div role="status"><h2>${head}</h2><p class="lead">${STYLE[S.style].say}</p></div>${aims([[UP, ...up], [DOWN, ...down]])}
      ${fit ? `<p class="sug">${BULB}<span><b>${STYLE[fit[0]].name} is suggested while you're ${fit[1]}.</b> ${fit[2]}</span></p>` : ""}</div>`, onward("Next: choose workouts"), { back: "your goal", cls: "full" });
  }
  /* until someone picks a style by hand, it follows the phase */
  const fitStyle = () => { if (!S.draft.own) S.style = S.phase ? FITS[S.phase][0] : "balanced"; };
  /* a tap on one of the questions' buttons. True if it was one. */
  function answer(d, id) {
    const q = S.draft;
    if (d.sex) { S.sex = d.sex === "x" ? null : d.sex; q.nosex = d.sex === "x"; S.levels = null; }
    else if (d.phase) { S.phase = d.phase; fitStyle(); }
    else if (d.style) { S.style = d.style; q.own = true; }
    else if (id === "unsure" || id === "next" && q.ask === 2) {
      if (id === "unsure") S.phase = null; else S.phase = S.phase || "maintain";
      if (!S.phase || S.phase === "maintain") S.goal = null; /* the box for it is hidden */
      fitStyle(); q.ask = 3;
    }
    else if (id === "next") q.ask = q.ask === 3 ? 0 : q.ask + 1;
    else if (id === "prev") q.ask--;
    else return false;
    S.phases = []; /* trying each phase in setup isn't a change of phase */
    save(); return true;
  }
  /* what each ready-made workout trains, for someone new to the names */
  const ABOUT = { push: "Chest, shoulders, triceps", pull: "Back and biceps", legs: "All of your legs", quads: "Front of your thighs", hams: "Back of your thighs", upper: "Chest, back and arms", lower: "Legs and glutes", full: "A bit of everything", arms: "Biceps and triceps", core: "Abs", cardio: "Running, cycling" };
  function setup() {
    if (!S.draft) S.draft = { step: 1, days: Split.start(D.workouts, D.routines, tpl), off: [], again: false, day: 0, tops: {}, ask: 1, nosex: false, own: false };
    if (S.draft.ask) return ask();
    const q = S.draft, at = q.again ? [q.step, 3] : [q.step + 3, 6], n = q.days.length, extra = `<button type="button" class="plain" id="${q.again ? "stop" : "leave"}">${q.again ? "Cancel" : "Sign out"}</button>`;
    if (q.step === 1) {
      const own = [...q.days, ...q.off].filter(d => !Split.READY_MADE.some(p => p.id === d.id)).sort((a, b) => a.id < b.id ? -1 : 1);
      const tiles = [...Split.READY_MADE.map(p => q.days.find(d => d.id === p.id) || q.off.find(d => d.id === p.id) || p), ...own];
      return stage(...at, "Which workouts do you do?", `Your split is the set of workouts you rotate through. Tap each one you do.${n && !q.again && D.routines.length ? " We've ticked the ones you already have in Hevy." : ""}`, `${n ? "" : '<button type="button" class="big alt" style="margin-top:0" id="starter">Not sure? Start with Push, Pull and Legs</button>'}
        <div class="grid">${tiles.map(d => { const on = q.days.some(x => x.id === d.id); return `<button type="button" class="pk" id="k-${esc(d.id)}" data-toggle="${esc(d.id)}" style="--c:${d.color}" ${pressed(on)}${!on && n >= Split.MAX ? " disabled" : ""}>${mark(d)}<span>${esc(d.name)}${ABOUT[d.id] ? `<small>${ABOUT[d.id]}</small>` : ""}</span></button>`; }).join("")}
        <button type="button" class="pk new" id="new"${n >= Split.MAX ? " disabled" : ""}><span class="ti" style="--c:#fff"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span>Make your own</span></button></div>
        ${n ? `<p class="foot" role="status">${n >= Split.MAX ? Split.MAX + " workouts is the most a split can have." : plural(n, "workout") + " picked"}</p>` : ""}${extra}`, onward("Next: choose routines", n ? "" : "Pick at least one to carry on."), { back: q.again ? "" : "progression style" });
    }
    const L = topDays(), lack = bare(q.days), ready = L.length > 0 && !lack.length;
    if (q.step === 3 && !ready) { q.step = 2; q.day = 0; } /* a routine has gone from Hevy since */
    if (q.step === 3) {
      q.day = Math.min(q.day, L.length - 1);
      const next = L[q.day + 1];
      return stage(...at, "Pick your top sets", TOPWHY, `${L.length > 1 ? `<p class="step">Day ${q.day + 1} of ${L.length}</p>` : ""}${setPicker(L[q.day])}${extra}`, onward(next ? "Next: " + esc(next.name) : "Finish setup", "", next ? "next" : "finish"), { back: q.day ? esc(L[q.day - 1].name) : "routines" });
    }
    return stage(...at, "Choose your routines", `A routine is the list of exercises you do in a workout, saved in Hevy. Each workout needs one.${lack.length ? " We can make any that are missing." : " Yours are all set. Tap the pencil on the right to change what's in one."}`, `${cards()}${extra}`, onward("Next: pick your top sets", ready ? "" : (lack.length ? needs(lack) + " " : "") + "Make or choose one to carry on."), { back: "workouts" });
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
      ${topDays().length ? '<button type="button" class="big alt" style="margin-top:0" id="tp-walk">Go through top sets day by day</button>' : ""}<button type="button" class="big alt" style="margin-top:0" id="redo">Add or remove workouts</button>
      <section class="glass"><h2>Move it to another device</h2><small>Copy your split here, then paste it in on the other device.</small>
      <label class="f" style="margin-top:12px">Split backup<textarea id="backup" rows="3" spellcheck="false">${esc(JSON.stringify(S.split))}</textarea></label>
      <div class="row"><button type="button" class="big alt" id="copy">Copy</button><button type="button" class="big alt" id="restore">Restore</button></div><p class="note" role="status">${esc(msg)}</p></section>`, '<a class="back" href="#settings">Settings</a>');
  }

  /* ---------- settings ---------- */
  const inUnit = kg => kg ? num(S.unit === "lb" ? Math.round(kg * LB * 10) / 10 : kg) : "";
  /* what has been read from Hevy, and what to do about anything missing. Repeated workouts stand in for routines when none are saved. */
  const loaded = () => [["Workouts", D.workouts.length], ["Routines", D.routines.filter(r => !r.repeat).length, D.repeats ? "None saved, so Gradatim+ uses workouts you repeat" : ""],
    D.bodyOff ? ["Body measurements", "Not shared", '<a href="/oauth/login">Sign in again to allow it</a>'] : ["Body measurements", (D.body || []).length, (D.body || []).length ? "Newest from " + day(D.body[0].date) : "Add them under Measures in Hevy"], ...(typeof D.pro === "boolean" ? [["Hevy Pro", D.pro ? "Yes" : "No"]] : [])];
  /* how long muscles take to be ready: one time for all, and any muscle can have its own */
  let openHours = false;
  const dayText = h => { const d = Math.floor(h / 24), r = h % 24; return plural(d, "day") + (r ? " " + plural(r, "hour") : ""); };
  const stepper = (k, name, h, note) => `<div class="stp"><span><b>${name}</b><small>${note}</small></span><button type="button" id="h-${k}-less" data-hours="${k}" data-by="-1" aria-label="${name}, ${h} hours. Shorter">&minus;</button><b class="stv">${h}h</b><button type="button" id="h-${k}-more" data-hours="${k}" data-by="1" aria-label="${name}, ${h} hours. Longer">+</button></div>`;
  function setHours(k, by) {
    const H = E.HOURS, was = k === "all" ? S.hours.all : E.hoursFor(k, S.hours), v = Math.max(H.min, Math.min(H.max, was + by * H.step));
    if (k === "all") S.hours.all = v; else if (v === S.hours.all) delete S.hours.by[k]; else S.hours.by[k] = v;
  }
  /* what the check-ins have taught it about one muscle, in a line */
  function lesson(x) {
    const L = E.LEARN;
    if (x.n < L.need) return `${x.n} of ${L.need} check-ins so far. Using your default`;
    if (x.idle >= L.idle && x.hours < x.base) return `Not trained for ${x.idle} days, so it's going back up to ${x.base}h`;
    if (x.idle >= L.gone && x.hours === x.base) return `Not trained for ${x.idle} days, so it's back to your default`;
    return x.hours === x.base ? "Your check-ins match your default" : `${Math.abs(x.hours - x.base)}h ${x.hours < x.base ? "shorter" : "longer"} than your default`;
  }
  function recovery() {
    const { all, by, learn } = S.hours, own = Object.keys(by).length, L = E.LEARN, got = learn ? E.learned(D.workouts, tpl, S.sore, Date.now(), S.hours) : null;
    return page("Recovery time", "How long until a muscle is ready to train again, after about 10 sets. More sets take longer and fewer take less.", `<section class="glass" id="rt-default"><h2>Your default</h2>
        ${stepper("all", "All muscles", all, dayText(all))}
        <details class="hrs"${openHours ? " open" : ""}><summary>Set each muscle${own ? ` (${own} changed)` : ""}</summary>${E.MUSCLES.map(m => stepper(m, m, E.hoursFor(m, S.hours), by[m] ? "Your own time" : "Same as all muscles")).join("")}</details>
        ${own || all !== E.HOURS.usual ? `<button type="button" class="big alt" id="h-reset">Back to ${E.HOURS.usual} hours for all</button>` : ""}</section>
      <section class="glass" id="rt-learn"><div class="swr"><h2 id="learn-t">Learn from my check-ins</h2><button type="button" class="switch" id="learn" role="switch" aria-checked="${learn}" aria-labelledby="learn-t"></button></div>
        <p class="small">${learn ? "On. Each muscle's time adjusts to how sore you say it gets." : "Off. Every muscle uses your default. A check-in still moves the time for that session."}</p>
        <ul class="reads"><li><b>It needs ${L.need} check-ins</b><small>A muscle needs at least ${L.need} answers in the last ${L.days} days. Until then, it uses your default.</small></li>
        <li><b>Your answers move the time</b><small>No soreness makes it shorter. Being sore for longer makes it longer.</small></li>
        <li><b>It resets after a break</b><small>If you don't train a muscle for ${L.idle} days, a shorter time starts going back up to your default. It's fully back after ${L.gone} days. A longer time stays until you check in again.</small></li></ul></section>
      ${got ? `<section class="glass" id="rt-now"><h2>Your times now</h2><p class="small">Used from your next session.</p>${E.MUSCLES.map(m => `<div class="rm"><span>${m}<small>${lesson(got[m])}</small></span><b>${got[m].hours}h</b></div>`).join("")}</section>` : ""}`,
      location.hash === "#recovery-workouts" ? '<a class="back" href="#workouts">Workouts</a>' : location.hash === "#recovery-progress" ? '<a class="back" href="#progress">Progress</a>' : '<a class="back" href="#settings">Settings</a>');
  }
  /* ---------- export and import ---------- */
  /* On a phone the share sheet can save the file to Files, which a download from a Home Screen app may not. undoTo: what an import replaced, until the page closes. */
  let bkSay = "", undoTo = null, mkSay = "", mkUndo = null; /* the mk ones are for level values, on their own page */
  function exportFile() {
    sendOut(Backup.pack(S, bg, hinted), "settings", t => { bkSay = t; draw(true); });
  }
  function sendOut(text, name, done) {
    const f = new File([text], `gradatim-${name}-${E.ymd(Date.now())}.json`, { type: "application/json" });
    if (PHONE && navigator.canShare && navigator.canShare({ files: [f] })) return void navigator.share({ files: [f] }).then(() => done("Exported."), e => { if (e.name !== "AbortError") download(f, done); });
    download(f, done);
  }
  function download(f, done) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4); done("Exported to your downloads.");
  }
  const wear = (k, l) => { paint(k); try { localStorage.setItem(BG, bg); } catch (e) {} setHinted(l); };
  const picker = id => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json"; i.id = id; i.hidden = true; document.body.append(i); return i; };
  const file = picker("bk-file"), mkFile = picker("mk-file");
  /* someone else's level values: their lifts replace ours, and any other lift stays as it was */
  mkFile.addEventListener("change", async () => {
    const f = mkFile.files[0]; if (!f) return;
    const o = f.size < 1e6 ? Backup.levels(await f.text().catch(() => "")) : null; mkFile.value = "";
    if (!who || !D) return;
    if (!o || !o.marks) mkSay = `${o ? "There are no level values in that file." : "That isn't a Gradatim+ file."} Nothing has changed.`;
    else {
      const was = S.marks; setMarks({ ...was, ...o.marks }); mkUndo = { was };
      mkSay = `Imported values for ${plural(Object.keys(o.marks).length, "lift")}. Your other lifts haven't changed.`;
    }
    draw(true); const el = $("#mk-say"); if (el) el.scrollIntoView({ block: "center" });
  });
  file.addEventListener("change", async () => {
    const f = file.files[0]; if (!f) return;
    const text = f.size < 1e6 ? await f.text().catch(() => "") : "", o = Backup.unpack(text), lv = Backup.levels(text); file.value = "";
    if (!who || !D) return;
    if (!o) { bkSay = lv && lv.only ? "That file only has level values. Import it on the Level values page in Settings. Nothing has changed." : "That isn't a Gradatim+ settings file. Nothing has changed."; return draw(true); }
    undoTo = { S: JSON.stringify(S), bg, hinted }; mkUndo = null;
    /* levels start afresh, so new values don't look like a promotion */
    if (!o.settings.split.some(q => q.days.length)) delete o.settings.split; /* exported before choosing one, so keep what's here */
    if (!Object.keys(o.settings.aims).length) delete o.settings.aims;
    if (!Object.keys(o.settings.tops).length) delete o.settings.tops; /* the same for top sets, which older files don't have */
    S = { ...S, ...o.settings, levels: null, mix: null }; if (days().length) { S.set = true; S.draft = null; }
    wear(o.bg || bg, o.hints); save(); standIn();
    const L = days(), lost = L.length && !L.some(d => E.linked(d, D.routines).length);
    bkSay = `Imported your settings${o.made ? " from " + date(o.made) : ""}.${lost ? " The routines in it aren't in this Hevy account, so link yours in My split." : ""}`;
    if (!inSetup()) history.replaceState(null, "", "#settings");
    draw(true); const el = $("#bk-say"); if (el) el.scrollIntoView({ block: "center" });
  });
  /* which version this is. On the beta, the Worker writes its own number and date into the page; the live app shows VERSION. */
  const VERSION = "2.1", isBeta = () => "version" in document.documentElement.dataset;
  const versionText = () => isBeta() ? `Version ${esc(document.documentElement.dataset.version)} beta` : `Version ${VERSION}`;
  const version = () => { const { version: v, updated } = document.documentElement.dataset, d = new Date(updated || NaN); return isBeta() ? `<p class="foot" id="ver">Version ${esc(v)} beta${isNaN(d) ? "" : ", last updated " + [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100].map(n => String(n).padStart(2, "0")).join("/")}</p>` : `<p class="foot" id="ver">Version ${VERSION}</p>`; };
  /* ---------- progression style ---------- */
  /* The rules are STYLES in engine.js. up and down explain them, and the second of each is for people who don't log RPE. */
  const STYLE = {
    steady: { name: "Steady", say: "Prove it twice before adding weight, and ease off early when a lift gets too hard.",
      up: ["Every set reaches your routine's reps at RPE 8 or less, two sessions in a row", "Every set reaches your routine's reps, two sessions in a row"], down: ["Fewer than 6 reps on a set at RPE 9 or more", "Reps drop below 6, and below last time"] },
    balanced: { name: "Balanced", say: "Add weight after one good session, and drop it when you're close to failing.",
      up: ["Every set reaches your routine's reps at RPE 8 or less", "Every set beats your routine's reps by 2, or reaches them two sessions in a row"], down: ["Fewer than 6 reps on a set at RPE 9.5 or more", "Reps drop below 5, and below last time"] },
    bold: { name: "Bold", say: "Add weight sooner, and give a hard weight a second try before dropping it. Expect tougher sets.",
      up: ["Every set reaches your routine's reps at RPE 8.5 or less", "Every set reaches your routine's reps"], down: ["Fewer than 6 reps on a set at RPE 9.5 or more, two sessions in a row", "Reps drop below 5 two sessions in a row, and are still falling"] }
  };
  const FITS = {
    cut: ["steady", "cutting", "Eating less makes recovery slower, so weights go up once you've shown you're ready."],
    maintain: ["balanced", "maintaining", "You're eating enough to recover, so weights can go up when a session goes well."],
    bulk: ["bold", "bulking", "Extra food helps you recover and build, so it's the best time to add weight."]
  };
  let noRpe = false;
  /* what the chosen style does to the next workout */
  function styleNext() {
    const s = state(); if (s.kind === "none") return "";
    const rec = s.done && s.kind !== "pick" ? null : s.rec, l = slots(s.at).flatMap(x => models(x, rec)).filter(m => m.t.last);
    if (!l.length) return "";
    const move = t => { const v = t.weight > 0 ? wt(t.weight) + (t.help ? " help" : "") : ""; return t.go ? `<b class="go ${t.go > 0 ? "u" : "d"}">${v ? (t.weight > t.last.weight ? "Up to " : "Down to ") + v : t.go > 0 ? "Add reps" : "Fewer reps"}</b>` : `<b class="go">${v ? "Same weight" : "Same"}</b>`; };
    return `<h3 class="label">Next up: ${esc(s.at.day.name)}, on ${STYLE[S.style].name}</h3><div class="snx">${l.map(m => `<div class="rm"><span>${esc(m.e.title)}<small>${m.part ? PART[m.part] + ": " : ""}${esc(m.t.tired ? m.t.why : `${m.t.last.weight ? wt(m.t.last.weight) + (m.t.help ? " help" : "") : "Bodyweight"} × ${reps(m.t.last.reps)}${m.t.last.rpe == null ? "" : " at RPE " + num(m.t.last.rpe)}`)}</small></span>${move(m.t)}</div>`).join("")}</div>`;
  }
  function styleTile() {
    const q = STYLE[S.style], fit = FITS[S.phase], n = noRpe ? 1 : 0;
    return `<p class="small">How quickly Gradatim+ suggests adding or dropping weight.</p>
        <div class="seg wide sty" role="group" aria-label="Progression style">${Object.entries(STYLE).map(([k, x]) => { const f = !!fit && fit[0] === k; return `<button type="button" id="st-${k}" data-style="${k}" ${pressed(S.style === k)}>${f ? BULB : ""}${x.name}${f ? '<span class="sr">, suggested</span>' : ""}</button>`; }).join("")}</div>
        <p class="sug">${BULB}<span>${fit ? `<b>${STYLE[fit[0]].name} is suggested while you're ${fit[1]}.</b> ${fit[2]}` : "Choose a phase and one of these will be suggested."}</span></p>
        <div class="exp"><div role="status"><div class="val">${q.name}</div><p class="small">${q.say}</p></div>
          <ul class="ud"><li><span class="u">${UP}</span><span><b>Goes up after</b>${q.up[n]}</span></li><li><span class="d">${DOWN}</span><span><b>Goes down after</b>${q.down[n]}</span></li></ul>
          <button type="button" class="txt" id="no-rpe">${noRpe ? "Show the rules with RPE" : "Don't log RPE?"}</button></div>
        ${styleNext()}
        <p class="note">On every style, weights change by one small step, a rep range set in Hevy is used instead of these reps, a routine that aims for fewer than 6 only counts going below its own reps, a top set keeps its weight at 4 or more reps, and a muscle that hasn't recovered holds the weight or brings it down.</p>`;
  }
  /* the rows in Settings start shut each visit, apart from one that a link elsewhere asks for */
  const ROWS = { phase: "Phase", style: "Progression style", you: "Compared with" }, asked = () => location.hash.startsWith("#settings-") ? location.hash.slice(10) : "";
  function shutRows() { ["Phase", "Goal weight", "Progression style", "Compared with", "Name", "Background", "Hevy account", "Back up or restore"].forEach(k => lines.delete(k)); if (Object.hasOwn(ROWS, asked())) lines.add(ROWS[asked()]); }
  shutRows();
  function settings() {
    const L = days();
    const val = t => says(`<em>${t}</em>`), goes = (href, name, side) => `<a class="lrw" href="${href}"><span class="lnn">${name}</span>${side}<i class="chev r" aria-hidden="true"></i></a>`, group = (name, rows) => `<section class="grp"><h2>${name}</h2><div class="glass list">${rows}</div></section>`;
    const marks = Object.keys(S.marks || {}).length, who4 = [S.sex ? S.sex === "m" ? "Men" : "Women" : "", S.born ? "born in " + S.born : ""].filter(Boolean).join(" ").replace(/^b/, "B"), swatch = `<span class="bgs one" data-bg="${bg}" aria-hidden="true"><i></i></span>`;
    return page("Settings", "", `${group("Training", `${goes("#split", "My split", says(L.length ? `<span class="marks">${L.slice(0, 5).map(mark).join("")}${L.length > 5 ? `<em>+${L.length - 5}</em>` : ""}</span><span class="sr">${esc(E.join(L.map(d => d.name)))}</span>` : "<em>No workouts yet</em>"))}
      ${line("Phase", "Phase", val(S.phase ? PH[S.phase][0] : "Not set"), `${phaseSeg()}<p class="small">${S.phase ? PH[S.phase][1] : "Pick one to see how you're getting on in Progress."}</p>`, "phase")}
      ${line("Goal weight", "Goal weight", val(S.goal ? mass(S.goal) : "None"), `<div class="bw"><label for="goal">Goal weight, ${S.unit}<small>Leave it empty for none</small></label><input id="goal" type="number" inputmode="decimal" step="0.1" value="${inUnit(S.goal)}" placeholder="None"></div>`)}
      ${line("Progression style", "Progression style", val(STYLE[S.style].name), styleTile(), "style")}
      ${goes("#recovery", "Recovery time", val(`${S.hours.all} hours${S.hours.learn ? ", learning" : ""}`))}`)}
      ${group("Strength levels", `${line("Compared with", "Compared with", val(who4 || "Not set"), `<p class="small">${S.sex ? "Your lifts are compared with " + (S.sex === "m" ? "men" : "women") + " at your bodyweight." : "Until you choose, levels sit halfway between men and women."}</p><div class="seg wide" role="group" aria-label="Compare me with">${[["m", "Men"], ["f", "Women"]].map(([k, n]) => `<button type="button" id="sex-${k}" data-sex="${k}" ${pressed(S.sex === k)}>${n}</button>`).join("")}</div>
        <div class="bw"><label for="born">Year you were born<small>Optional. Adjusts levels for age</small></label><input id="born" type="number" inputmode="numeric" step="1" value="${S.born || ""}" placeholder="None"></div>
        ${weighed() ? "" : `<div class="bw"><label for="bw">Bodyweight, ${S.unit}<small>Until you log it in Hevy</small></label><input id="bw" type="number" inputmode="decimal" step="0.1" value="${inUnit(S.bw)}" placeholder="None"></div>`}`, "you")}
      ${goes("#values", "Level values", val(marks ? plural(marks, "lift") + " changed" : "Standard"))}`)}
      ${group("App", `${line("Name", "Name", val(esc(callMe() || "Not set")), `<label class="f">What should Gradatim+ call you?<input id="call" maxlength="30" autocomplete="given-name" placeholder="${esc(who.name || "Your name")}" value="${esc(S.call || "")}"></label>`)}
      <div class="lrw"><span class="lnn">Units</span><div class="seg" role="group" aria-label="Units">${["kg", "lb"].map(u => `<button type="button" id="u-${u}" data-unit="${u}" ${pressed(S.unit === u)}>${u}</button>`).join("")}</div></div>
      ${line("Background", "Background", val(BGS[bg]) + swatch, `<div class="bgs" role="group" aria-label="Background">${Object.entries(BGS).map(([k, n]) => `<button type="button" id="bg-${k}" data-bg="${k}" ${pressed(bg === k)}><i></i>${n}</button>`).join("")}</div>`)}
      <button type="button" class="lrw" id="hints"><span class="lnn">Help suggestions<small role="status">${esc(msg)}</small></span>${val("Show again")}<i class="chev r" aria-hidden="true"></i></button>
      ${isBeta() ? `<button type="button" class="lrw" id="levels"><span class="lnn">Level up screens<small>Beta only. Doesn't change your levels</small></span>${val("Preview")}<i class="chev r" aria-hidden="true"></i></button>
      <div class="lrw"><span class="lnn"><span id="as-free-t">See it without Hevy Pro</span><small>Beta only, until you close the app</small></span><button type="button" class="switch" id="as-free" role="switch" aria-checked="${asFree}" aria-labelledby="as-free-t"></button></div>` : ""}`)}
      ${group("More", `${line("Hevy account", `Hevy account<small>Last checked ${clock(D.synced)}</small>`, val(plural(D.workouts.length, "workout")), `<p class="small">Signed in as ${esc(who.name || "you")}. What's read is kept in this browser only.</p>
        ${loaded().map(([t, n, why]) => `<div class="rm"><span>${t}${why ? `<small>${why}</small>` : ""}</span><b>${n}</b></div>`).join("")}<button type="button" class="big alt" id="sync">Check for new workouts</button>`)}
      ${line("Back up or restore", "Back up or restore", "", `<p class="small">Save your split and settings to a file, then import it on another device or if you ever need to set up again. Your workouts aren't in it, as they come from Hevy.</p><div class="row"><button type="button" class="big alt" id="bk-out">Export</button><button type="button" class="big alt" id="bk-in">Import</button></div>${undoTo ? '<button type="button" class="big alt" id="bk-undo">Undo import</button>' : ""}<p class="note" id="bk-say" role="status">${esc(bkSay)}</p>`)}
      <button type="button" class="lrw" id="news" aria-haspopup="dialog"><span class="lnn">${HELP[NEWS_FILE]}</span><i class="chev r" aria-hidden="true"></i></button>
      ${goes("#feedback", "Leave feedback", "")}
      ${goes("#about", "About and privacy", val(versionText()))}`)}
      <button type="button" class="quiet out" id="leave">Sign out and delete my data</button>
      <p class="foot">Signing out removes your workouts and choices from this browser, so export your settings first if you want to keep them. To withdraw Gradatim+'s permission as well, open your Hevy profile settings and go to Apps and AI plugins.</p>
      <p class="foot">Gradatim+ is an independent companion for Hevy, not made or endorsed by Hevy. <a href="privacy.html">Privacy</a></p>${version()}`, /^#settings-(phase|you)$/.test(location.hash) ? '<a class="back" href="#progress">Progress</a>' : location.hash === "#settings-style" ? '<a class="back" href="#today">Today</a>' : '<a class="back" href="#home">Home</a>');
  }

  const about = () => page("About Gradatim+", "Lift a little more, step by step.", `<section class="glass"><h2>What it's for</h2>
        <p class="why">You already have a split you like. Gradatim+ helps you get stronger on it, whether you train 2 days a week or 6.</p>
        <p class="why">You build strength and muscle by asking a little more of your body over time. That's called progressive overload. The hard part is knowing when to add weight and when to wait, so Gradatim+ works it out from the workouts you log in Hevy.</p></section>
      <section class="glass"><h2>How it helps</h2><ul class="reads"><li><b>Picks your next workout</b><small>The one in your split that's due, with muscles that have recovered</small></li><li><b>Suggests each weight</b><small>Go up, stay or go down, based on how your last sets went</small></li><li><b>Shows your progress</b><small>Whether your body and strength are heading where you want</small></li></ul>
        <p class="note">Suggestions are a guide, not medical or coaching advice. You decide what to lift.</p></section>
      <section class="glass"><h2>The name</h2><p class="why">Gradatim is Latin for "step by step". Small steps, repeated, add up.</p></section>
      <p class="foot">Gradatim+ is an independent companion for Hevy, not made or endorsed by Hevy. <a href="privacy.html">Privacy</a></p>`, '<a class="back" href="#settings">Settings</a>');

  /* the form's three choices, in the same words as the form */
  const FORM = "https://form.jotform.com/263594708418064";
  const feedback = () => page("Leave feedback", "", `${Scaffold.HTML}
      <section class="fbk"><h2>Thank you for helping</h2><p class="why">Gradatim+ is still being built, a step at a time. Telling me what's broken, what's clumsy and what's missing is how it gets better, so thank you for taking the time.</p></section>
      <section class="fbk"><h2>What would you like to send?</h2><ul class="reads"><li><b>Bug</b><small>Something isn't working</small></li><li><b>Feedback</b><small>Something works, but could be better, smoother or clearer</small></li><li><b>Suggestion</b><small>Something that doesn't exist yet, but would be good</small></li></ul>
        <a class="big" id="form" href="${FORM}" target="_blank" rel="noopener">Open the form</a>
        <p class="note">The form opens on Jotform, outside Gradatim+. Only what you put in it is sent, nothing from your Hevy account. <a href="privacy.html">Privacy</a></p></section>`, '<a class="back" href="#settings">Settings</a>');

  /* ---------- add to the Home Screen ---------- */
  /* Comes after signing in and before setup. An iPhone's Home Screen app can't see a sign-in or a setup done in Safari, and signing in from inside it
     ends up back in Safari. So there the sign-in waits in the address (k), which the Home Screen app opens with, until the app or the browser takes it. */
  const PHONE = /Android/.test(navigator.userAgent) ? "android" : /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "ios" : "";
  const SKIP = BASE + "-browser", skipped = () => { try { return !!localStorage.getItem(SKIP); } catch (e) { return false; } };
  const inApp = () => !!navigator.standalone || matchMedia("(display-mode:standalone)").matches;
  const offerAdd = () => !!PHONE && !inApp() && !skipped();
  const carriedIn = s => { const m = /[?&]k=([\w-]+\.[\w-]+)&t=(\d+)/.exec(s); return m ? { k: m[1], t: m[2], link: `/?k=${m[1]}&t=${m[2]}`, old: +m[2] < Date.now() } : null; };
  let carry = carriedIn(location.search);
  { const l = document.createElement("link"); l.rel = "manifest"; l.href = carry && !carry.old ? "/api/manifest" + carry.link.slice(1) : "manifest.webmanifest"; document.head.append(l); }
  /* the Home Screen app opens with the same address every time, so remember which sign-in it has used. Signing out doesn't clear this. */
  const USED = "gradatim-used", taken = c => { try { return localStorage.getItem(USED) === c.k.slice(-24); } catch (e) { return false; } };
  async function take(c) {
    try { await Hevy.claim(c.k); } catch (e) { adding = false; gate = "ready"; if (e.code === "expired") { carry = null; history.replaceState(null, "", "/#connect-expired"); } else trouble = TROUBLE[e.code] || TROUBLE.offline; return false; }
    try { localStorage.setItem(USED, c.k.slice(-24)); } catch (e) {}
    adding = false; carry = null; history.replaceState(null, "", "/#home"); return true;
  }
  let adding = false, install = null;
  /* Android can open its own install box from a button */
  addEventListener("beforeinstallprompt", e => { if (!PHONE) return; e.preventDefault(); install = e; if (adding) draw(true); });
  addEventListener("appinstalled", () => { install = null; if (adding) { adding = "done"; turn(); } });
  const DOTS = "M5 12h.01M12 12h.01M19 12h.01", SHARE = "M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2", PLUS = "M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zM12 8v8M8 12h8", CHECK = "M5 12.5l5 5 9-11";
  function addStep() {
    const li = (d, b, small) => `<li><span class="ai">${ICO(d, d.includes("h.01") ? 4 : 2)}</span><span><b>${b}</b>${small ? `<small>${small}</small>` : ""}</span></li>`;
    const last = '<img src="icon-180.png?v=2" alt="" width="44" height="44">', open = `<li>${last}<span><b>Open Gradatim+ from your Home Screen</b><small>${PHONE === "ios" ? "You'll already be signed in. Do this within an hour." : "You'll already be signed in."}</small></span></li>`;
    const steps = adding === "done" ? open : PHONE === "ios"
      ? li(DOTS, "Tap the three dots, then Share", `They're next to the address bar. If you can already see the Share button ${ICO(SHARE, 2)}, tap that instead.`) + li(PLUS, "Tap Add to Home Screen", "You may need to scroll down to find it.") + li(CHECK, "Tap Add", "If you see Open as Web App, leave it on.") + open
      : install ? open : li("M12 5h.01M12 12h.01M12 19h.01", "Open your browser's menu", "In Chrome, it's the three dots at the top.") + li(PLUS, "Tap Add to Home screen", "If it asks, choose Install.") + open;
    return `<div class="in addh"><div class="top"><span class="wm">${Intro.NAME}</span></div><header class="hd"><h1 tabindex="-1">${adding === "done" ? "Added" : "Save it to your Home Screen"}</h1><p class="why">${adding === "done" ? "Gradatim+ is on your phone now." : "You're signed in. Add Gradatim+ now and it opens full screen, like any other app, ready to set up."}</p></header>
      <section class="glass">${install && adding !== "done" ? '<button type="button" class="big" id="add-now" style="margin-top:0">Add to Home Screen</button>' : ""}<ol class="adds">${steps}</ol></section>
      ${PHONE === "ios" && adding !== "done" ? '<p class="foot">Can\'t see Add to Home Screen? Open this page in Safari and try again.</p><p class="foot">If the app opens signed out, copy your sign-in link here, then tap Paste sign-in link in the app.</p><button type="button" class="big alt" id="add-copy">Copy sign-in link</button>' : ""}
      <button type="button" class="plain" id="add-skip">Carry on in the browser</button></div>`;
  }

  /* ---------- sign in ---------- */
  const WHY = { declined: "You chose not to connect, so nothing was shared.", expired: "That sign-in took too long or started in another tab. Please try again.", failed: "Hevy didn't finish the sign-in. Please try again in a minute.", ended: "Your Hevy connection has ended, so your workouts were deleted from this browser." };
  function splash() {
    const why = trouble || bye || WHY[location.hash.split("-")[1]];
    return `<div class="in splash"><div class="brand">${Intro.LOCKUP}</div>
      <section class="sgn"><h1>Lift a little more, step by step</h1><p class="why">Gradatim+ reads your Hevy workouts and measurements to pick your next session, tell you when to add weight, and show how your body and strength are changing.</p>
      ${why ? `<p class="alert" role="status" style="margin-top:14px">${esc(why)}</p>` : ""}
      ${{ checking: '<p class="wait" role="status">Checking your sign-in</p>', ready: `<a class="big" id="signin" href="/oauth/login${PHONE === "ios" && offerAdd() ? "?add=1" : ""}">Sign in with Hevy</a>${PHONE === "ios" && inApp() ? '<p class="note">If Hevy sends you to Safari, sign in there instead, then copy the sign-in link it shows and paste it here.</p><button type="button" class="big alt" id="add-paste">Paste sign-in link</button>' : ""}`, retry: '<button type="button" class="big" id="again">Try again</button>', closed: '<p class="note">Sign-in isn\'t available here yet.</p>' }[gate]}
      <p class="ro">It only changes a routine when you tap to save or replace. It never changes your workouts.</p>
      <details><summary>What Gradatim+ reads and where it goes</summary><ul class="reads"><li><b>Workouts</b><small>For your next session, strength, personal bests and streaks</small></li><li><b>Routines</b><small>To match your workouts to your split, and to put in the weights and exercises you choose to save</small></li><li><b>Exercises</b><small>To know which muscles each one trains</small></li><li><b>Body measurements</b><small>To chart your weight, body fat and measurements, and work out strength levels</small></li><li><b>Username</b><small>To show whose account is signed in. Hevy also sends a profile picture, which isn't used or kept.</small></li><li><b>Hevy Pro</b><small>Whether you have it, to know which measurements you can log</small></li></ul>
      <p class="note">Your workouts pass through Gradatim+'s server on Cloudflare and are kept only in this browser. There's no database, no adverts and no AI. You can sign out and delete everything from Settings.</p></details>
      <p class="foot">An independent companion for Hevy, not made or endorsed by Hevy. For ages 16 and over. <a href="privacy.html">Privacy notice</a></p></section></div>`;
  }
  /* signed in, but nothing has been read yet */
  const waiting = () => page("Getting to know your training", "Reading your workouts from Hevy. The first time takes a little longer.", trouble ? '<button type="button" class="big alt" id="leave">Sign out</button>' : `<section class="glass"><p class="wait" style="margin:0" role="status" id="busy">${esc(busy || "This page fills in by itself")}</p></section>`);

  /* ---------- drawing and events ---------- */
  const VIEWS = { home, today, workouts, workout, test, progress, split, settings, recovery, values, about, feedback, checkin }, here = () => { const h = location.hash.slice(1).split("-")[0]; return Object.hasOwn(VIEWS, h) ? h : "home"; };
  const inSetup = () => !S.set || !!S.draft;
  /* a new step: start at the top, and tell screen readers where they are */
  const turn = () => { picking = savedFor = null; msg = ""; draw(); const h = $("h1"); if (h) h.focus({ preventScroll: true }); };
  const pageKey = () => adding ? "setup" : !who ? "splash" : !D.synced || inSetup() ? "setup" : ed ? "split" : here();
  /* centre the workout strip on the chosen one */
  const midStrip = () => { const p = $(".wad [aria-pressed=true]"); if (p) p.parentNode.scrollLeft = p.offsetLeft - (p.parentNode.clientWidth - p.offsetWidth) / 2 + turnW * LOOPS / 2; spin(); };
  function draw(keep) {
    const key = pageKey();
    const id = document.activeElement && document.activeElement.id, scr = [...view.querySelectorAll(".chips, [data-keep]")].map(c => c.scrollLeft), y = scrollY;
    /* on the sign-in page only what's under the name changes, because the opening animation is flying to the name */
    const tile = !who && !adding && $(".splash .sgn");
    Scene.leave(key);
    if (tile) { const t = document.createElement("template"); t.innerHTML = splash(); tile.replaceWith(t.content.querySelector(".sgn")); }
    else view.innerHTML = adding ? addStep() : !who ? splash() : !D.synced ? waiting() : ed ? editor() : inSetup() ? setup() : tp && here() === "split" && topDays()[tp.i] ? topSets() : VIEWS[here()]();
    if (who && !adding) greet();
    unlit();
    const nav = $("nav"); nav.hidden = !who || !!adding || (!!D.synced && (inSetup() || !!ed || here() === "checkin"));
    nav.classList.toggle("off", ["settings", "split", "recovery", "values", "about", "feedback"].includes(here()));
    const tab = { workout: "workouts", test: "progress" }[here()] || here();
    [...nav.children].forEach((a, i) => { if (a.hash.slice(1) !== tab) return a.removeAttribute("aria-current"); a.setAttribute("aria-current", "page"); nav.style.setProperty("--i", i); });
    loop(); slides(); startWheel(); Scaffold.start(!keep); if (D && here() === "checkin") startCheck(); else ci = null;
    const strip = $("#wkd"), seen = () => Scene.page(key, key === "today" && M.length ? bigName() : "");
    if (!keep) {
      scrollTo(0, 0);
      if (strip) { strip.scrollLeft = strip.scrollWidth; weekLabel(); }
      midStrip(); seen();
      return void (here() === "workouts" && setTimeout(levelUps, 60));
    }
    view.querySelectorAll(".chips, [data-keep]").forEach((c, i) => c.scrollLeft = scr[i] || 0);
    recentre(); weekLabel(); scrollTo(0, y); seen();
    const el = id && document.getElementById(id); if (el) el.focus({ preventScroll: true });
  }
  const setDays = l => { S.split = E.changeSplit(S.split, l); save(); };
  /* leaving a top sets page keeps what it shows */
  const settleOpen = () => { if (tp && D && !S.draft) { settle(topDays()[tp.i]); save(); } };
  /* opening a session and coming back returns to the same place on Workouts */
  let spot = null;
  addEventListener("hashchange", e => { const from = new URL(e.oldURL).hash, strip = $("#wkd"); if (from === "#workouts" && here() === "workout") spot = [scrollY, strip ? strip.scrollLeft : 0];
    msg = bkSay = mkSay = ""; settleOpen(); ed = picking = tp = madeFor = null; savedFor = null; choosing = false; if (here() !== "today") half = "done"; calm(); if (sheet) { if (sheet.rt) sheet.rt.drop = true; shutSheet(); } if (film.open) film.close(); shutRows(); draw(); if (here() === "workouts" && from.startsWith("#workout-") && spot) { if ($("#wkd")) { $("#wkd").scrollLeft = spot[1]; weekLabel(); } scrollTo(0, spot[0]); } if (who && asked() && $("#" + asked())) $("#" + asked()).scrollIntoView({ block: asked() === "style" ? "start" : "center" }); });
  /* coming back with the Back button can show a page from before signing in or out */
  addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
  /* dragging the pill in setup's sliders. It follows the finger, then settles on the nearest choice. */
  let pull = null, pulled = false;
  const settlePill = from => { const e = $("#sl"); if (!e) return; const to = e.style.getPropertyValue("--at"); e.classList.add("dr"); e.style.setProperty("--at", from); e.offsetWidth; e.classList.remove("dr"); e.style.setProperty("--at", to); };
  view.addEventListener("pointerdown", e => { const el = e.target.closest(".swp"); pulled = false; pull = el && e.isPrimary ? { x: e.clientX, at: +el.style.getPropertyValue("--at"), w: (el.clientWidth - 8) / 3 } : null; });
  addEventListener("pointermove", e => {
    const el = $("#sl"); if (!pull || !el || !e.isPrimary) return;
    const by = e.clientX - pull.x; if (!pulled && Math.abs(by) < 6) return;
    pulled = true; el.classList.add("dr"); pull.now = Math.max(0, Math.min(2, pull.at + by / pull.w)); el.style.setProperty("--at", pull.now);
  });
  const letGo = e => {
    const q = pull, el = $("#sl"); pull = null; if (!q || !pulled || !el) return;
    setTimeout(() => pulled = false); /* after the click that follows a drag */
    if (e.type === "pointerup") answer(el.children[Math.round(q.now)].dataset);
    draw(true); settlePill(q.now);
  };
  addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);
  /* Home's button is about the next workout, so Today opens on that half */
  view.addEventListener("click", e => { if (e.target.closest(".pick a.wb[href='#today']")) half = "next"; });
  view.addEventListener("click", e => {
    if (pulled) return;
    /* a tap anywhere else closes the question without accepting */
    if (!e.target.closest("[data-accept], [data-arm]")) disarm();
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (b.id === "again") return void start();
    if (b.id === "add-copy") return void navigator.clipboard.writeText(location.origin + carry.link).then(() => b.textContent = "Copied", () => b.textContent = "Couldn't copy");
    if (b.id === "add-paste") return void navigator.clipboard.readText().then(async s => { const c = carriedIn(s); if (!c) { trouble = "That isn't a sign-in link. Copy it from the Home Screen step in Safari."; return draw(true); } if (await take(c)) start(); else draw(true); }, () => {});
    if (b.id === "add-now") { const p = install; install = null; p.prompt(); return void p.userChoice.finally(() => { if (adding) draw(true); }); }
    if (b.id === "add-skip") { const done = () => { try { localStorage.setItem(SKIP, "1"); } catch (x) {} }; if (carry) return void take(carry).then(ok => { if (!ok) return draw(); done(); return start(); }); adding = false; done(); return turn(); }
    if (d.help) { unhint(); return openHelp(d.help); }
    if (b.id === "hint-x") { unhint(); return $("#help-b").focus({ preventScroll: true }); }
    if (b.id === "chg") return showChoices(!choosing);
    if (d.half) return flip(d.half);
    if (d.card) return bring(+d.card, 1, e.detail === 0);
    if (b.id === "unpick") return bring(deal().first, -1, true);
    if (d.sore) { S.sore = E.answer(S.sore, ci.list[ci.i].m, +d.sore); save(); ci.i++; ci.near = true; return step(true); }
    if (b.id === "ci-skip" || b.id === "ci-back") { ci.i += b.id === "ci-skip" ? 1 : -1; ci.near = true; return step(true); }
    if (inSetup() && S.draft && S.draft.ask) {
      const was = $("#sl") && $("#sl").style.getPropertyValue("--at");
      if (answer(d, b.id)) { if (!d.sex && !d.phase && !d.style) return turn(); draw(true); return was && settlePill(was); }
    }
    if (d.day) { pickDay(d.day); save(); return draw(true); }
    if (d.side) { const t = b.closest(".tabs").parentNode, el = t && t.querySelector(".sides"); return void (el && slideTo(el, +d.side, true)); }
    if (d.tops) { tp = { i: topDays().findIndex(q => q.id === d.tops), walk: false }; return turn(); }
    if (b.id === "tp-walk") { tp = { i: 0, walk: true }; return turn(); }
    if (b.id === "tp-next" || b.id === "tp-prev" || b.id === "tp-out") { settleOpen(); const i = tp.i + (b.id === "tp-next" ? 1 : -1); tp = tp.walk && topDays()[i] ? { i, walk: true } : null; return turn(); }
    if (d.top) {
      const [a, i, j] = d.top.split("|").map(Number), w = topDays()[S.draft ? S.draft.day : tp.i], r = E.linked(w, D.routines)[a], k = E.topKey(r.exercises, i), was = { ...topsIn(r) };
      settle(w); if (was[k] === j) delete was[k]; else was[k] = j;
      topsAll()[r.id] = was; save(); return draw(true);
    }
    if (d.pics != null) return bigger(b);
    if (d.arm || d.accept || d.back || d.tune || d.nudge || b.id === "all") {
      const m = M.find(q => q.k === (d.arm || d.accept || d.back || d.tune || d.nudge));
      if (d.arm) { closing = armed; armed = m.k; }
      else if (d.accept) { armed = null; closing = m.k; setWeight(m, m.t.weight, true); }
      else if (d.back) setWeight(m, null);
      else if (d.tune) tuning = tuning === m.k ? null : m.k;
      else if (d.nudge) { const p = pendNow()[m.k], v = Math.max(m.step, Math.round(((p ? p.kg : m.base) + d.by * m.step) * 100) / 100); setWeight(m, v, wt(v) === wt(m.t.weight)); }
      else due().forEach(q => setWeight(q, q.t.weight, true));
      save(); return patch();
    }
    if (d.liftLevel) return openSheet({ how: true, lift: d.liftLevel });
    if (b.id === "how") return openSheet({ how: true });
    if (b.id === "ts-go") return void sendTest();
    if (d.slot) return openSheet({ slot: d.slot });
    if (d.leave) { choose(t => { t.off = t.off.includes(d.leave) ? t.off.filter(k => k !== d.leave) : [...t.off, d.leave]; }); return draw(true); }
    if (d.also) { choose(t => { t.add = t.add.includes(d.also) ? t.add.filter(k => k !== d.also) : [...t.add, d.also]; }); return draw(true); }
    if (d.locked) return openSheet({ locked: d.locked, then: () => { asFree = false; draw(true); } });
    if (b.id === "news") return openHelp(NEWS_FILE);
    if (b.id === "as-free") { asFree = !asFree; return draw(true); }
    if (d.mark) return openSheet({ mark: d.mark, v: marksOf(d.mark).map(num) });
    if (b.id === "mk-reset") return openSheet({ wipe: true });
    if (b.id === "save-w") return openSheet({ save: true });
    if (d.routine) return void editRoutine(d.routine.split(" "), d.ex == null ? null : +d.ex);
    if (d.make) return openMake(editing()[+d.make].id);
    if (d.swap) return openSheet({ m: M[+d.swap], q: "", x: null, mode: "manual", also: [] });
    if (d.putback) return void putBack(d.putback);
    if (d.unswap) { const id = b.id.replace("un-", "sw-"); put("swaps", swapsNow(), d.unswap, null); save(); draw(true); const to = document.getElementById(id); if (to) to.focus({ preventScroll: true }); return; }
    if (d.week) { const s = $("#wkd"); return s.scrollBy({ left: +d.week * s.scrollWidth / WEEKS, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
    else if (b.id === "mrs") moreMonth = !moreMonth;
    else if (d.month) { month = d.month; moreMonth = false; }
    else if (b.id === "levels") { return League.play([{ name: "Chest", from: 1, to: 2, part: .05, note: nextUp(2, .05, true) }, { name: "Quads", from: 2, to: 1, part: .95, note: nextUp(1, .95, false) }], { ...zoomWheel(muscleLeagues()), at: "Biceps" }); }
    else if (d.phase) S.phase = S.phase === d.phase ? null : d.phase;
    else if (d.style) {
      /* suggestions accepted but not saved came from the old style, so they go. Weights set by hand stay. */
      if (S.style !== d.style) Object.entries(pendNow()).forEach(([k, p]) => { if (p.sug) put("pend", pendNow(), k, null); });
      S.style = d.style;
    }
    else if (b.id === "no-rpe") noRpe = !noRpe;
    else if (d.span) spans[d.span] = +d.v;
    else if (d.tape) tape = d.tape;
    else if (d.rtm) rtm = d.rtm;
    else if (d.unit) S.unit = d.unit;
    else if (d.sex) { S.sex = S.sex === d.sex ? null : d.sex; S.levels = null; }
    else if (d.hours) setHours(d.hours, +d.by);
    else if (b.id === "h-reset") S.hours = E.cleanHours({ learn: S.hours.learn });
    else if (b.id === "learn") S.hours.learn = !S.hours.learn;
    else if (b.id === "hints") { setHinted([]); msg = "Done. You'll see them again on each page."; }
    else if (d.bg) { paint(d.bg); try { localStorage.setItem(BG, bg); } catch (x) {} }
    else if (b.id === "bk-out") return exportFile();
    else if (b.id === "bk-in") return file.click();
    else if (b.id === "mk-out") return sendOut(Backup.packLevels(S.marks), "level-values", t => { mkSay = t; draw(true); });
    else if (b.id === "mk-in") return mkFile.click();
    else if (b.id === "mk-undo") { setMarks(mkUndo.was || {}); mkSay = "Import undone."; return draw(true); }
    else if (b.id === "bk-undo") { S = JSON.parse(undoTo.S); wear(undoTo.bg, undoTo.hinted); undoTo = mkUndo = null; bkSay = "Import undone."; save(); return draw(true); }
    else if (b.id === "sync" || b.id === "retry" || b.id === "resync") return void refresh(true);
    else if (b.id === "leave") return void leave();
    else if (d.toggle) {
      const go = () => { toggle(d.toggle); save(); draw(true); }, q = S.draft.days;
      if (q.length >= FREE && !isPro() && !q.some(x => x.id === d.toggle)) return openSheet({ pro: true, then: go });
      return go();
    }
    else if (d.pick) { const id = editing()[+d.pick].id; picking = picking === id ? null : id; }
    else if (d.edit) { ed = { ...editing()[+d.edit], i: +d.edit }; return turn(); }
    else if (b.id === "starter") ["push", "pull", "legs"].forEach(toggle);
    else if (b.id === "new") {
      const go = () => { ed = { i: null, name: "", icon: "db", color: "#7cc4ff" }; turn(); };
      return S.draft.days.length >= FREE && !isPro() ? openSheet({ pro: true, then: go }) : go();
    }
    else if (d.icon) ed.icon = d.icon;
    else if (d.color) ed.color = d.color;
    else if (b.id === "ed-stop") { ed = null; return turn(); }
    else if (b.id === "ed-save") return saveEd();
    else if (b.id === "ed-del") { const l = [...editing()], [gone] = l.splice(ed.i, 1); if (S.draft) S.draft.off.push(gone); setEditing(l); ed = null; return turn(); }
    else if (b.id === "next" || b.id === "prev") {
      const q = S.draft, by = b.id === "next" ? 1 : -1;
      if (q.step === 1 && by < 0) { q.ask = 3; save(); return turn(); }
      if (q.step === 1 && q.days.length > FREE && !isPro()) return openSheet({ pro: true, then: () => { S.draft.step = 2; S.draft.day = 0; save(); turn(); } }); /* not q: a refresh behind the popup loads the choices afresh */
      if (q.step === 3) { settle(topDays()[q.day]); if (q.day + by < 0) q.step = 2; else q.day += by; }
      else { q.step += by; q.day = 0; }
      save(); return turn();
    }
    else if (b.id === "redo") { S.draft = { step: 1, days: days(), off: [], again: true, day: 0, tops: { ...S.tops } }; save(); return turn(); }
    else if (b.id === "stop") { S.draft = null; save(); return turn(); }
    else if (b.id === "finish") {
      if (S.draft.step === 3) settle(topDays()[S.draft.day]);
      S.tops = S.draft.tops;
      const again = S.draft.again; S.split = again ? E.changeSplit(S.split, S.draft.days) : [{ d: "2000-01-01", days: S.draft.days }];
      S.set = true; S.draft = null; save(); history.replaceState(null, "", again ? "#split" : "#home"); return turn();
    }
    else if (b.id === "copy") { const done = t => { msg = t; draw(true); }; navigator.clipboard ? navigator.clipboard.writeText(JSON.stringify(S.split)).then(() => done("Copied."), () => done("Couldn't copy. Select the text and copy it yourself.")) : done("Couldn't copy. Select the text and copy it yourself."); return; }
    else if (b.id === "restore") { let l = []; try { l = cleanLog(JSON.parse($("#backup").value)); } catch (x) {} if (l.some(q => q.days.length)) { S.split = l; standIn(); msg = "Split restored."; } else msg = "That isn't a split backup. Paste the whole text you copied."; }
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
  view.addEventListener("input", e => { if (e.target.id === "rng") { reach = +e.target.value; e.target.setAttribute("aria-valuetext", REACH[reach][1]); $("#radar").innerHTML = radar(); } if (e.target.id === "ed-name" && ed) ed.name = e.target.value; if (asking()) typed(e.target); });
  /* Setup's boxes are read as they're typed, and only the button below them is redrawn. Redrawing the page when a box loses focus would swallow the tap on Next that took it. */
  const asking = () => who && D && inSetup() && S.draft && S.draft.ask;
  function typed(el) {
    if (el.id === "born") { const y = Math.round(+el.value), [a, b] = YEARS(); S.born = y >= a && y <= b ? y : null; S.levels = null; }
    else if (el.id === "bw" || el.id === "goal") { const v = +el.value / (S.unit === "lb" ? LB : 1); S[el.id] = v >= HEAVY[0] && v <= HEAVY[1] ? v : null; }
    else return;
    S.phases = []; save();
    const go = $("#ask-go"), html = go && askGo({ born: $("#born").value, bw: $("#bw") && $("#bw").value }); if (go && go.innerHTML !== html) go.innerHTML = html;
  }
  view.addEventListener("change", e => {
    const d = e.target.dataset;
    if (asking()) { if (e.target.id === "goal") e.target.value = inUnit(S.goal); return; }
    if (d.link) { setEditing(Split.link(editing(), editing()[+d.to].id, d.link)); draw(true); }
    else if (e.target.id === "bw" || e.target.id === "goal") { const v = +e.target.value / (S.unit === "lb" ? LB : 1); S[e.target.id] = v >= 30 && v <= 300 ? v : null; save(); draw(true); }
    else if (e.target.id === "born") { const y = Math.round(+e.target.value), a = new Date().getFullYear() - y; S.born = a >= 13 && a <= 100 ? y : null; S.levels = null; save(); draw(true); }
    else if (e.target.id === "call") { S.call = e.target.value.trim(); save(); }
  });
  view.addEventListener("toggle", e => { const q = e.target.dataset || {}, k = q.marks; if (q.lift) openLift = e.target.open ? q.lift : openLift === q.lift ? null : openLift; else if (q.tile) lines[e.target.open ? "add" : "delete"](q.tile); else if (e.target.id === "mlifts") liftsOpen = e.target.open; else if (k) openMarks = e.target.open ? k : openMarks === k ? null : openMarks; else if (e.target.className === "hrs") openHours = e.target.open; }, true);
  view.addEventListener("scroll", e => { if (e.target.id === "wkd") weekLabel(); else if (e.target.className === "wad") spin(); else if (e.target.className === "sides") slid(e.target); }, { capture: true, passive: true });
  addEventListener("keydown", e => { if (e.key === "Escape") disarm(); });
  let wide = innerWidth;
  addEventListener("resize", () => { if (innerWidth === wide) return; wide = innerWidth; loop(); recentre(); aim(); slides(); });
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

  /* ---------- recaps ---------- */
  /* recaps.js decides which are out and plays them; this hands it what it needs */
  let trained = [], trainedFor = null;
  Recaps.start({
    dates: () => { if (!who || !D) return []; if (trainedFor !== D) { trainedFor = D; trained = D.workouts.map(w => E.ymd(w.start_time)); } return trained; },
    data: () => ({ workouts: D.workouts, tpl, body: measures(), pro: hasPro(), ...strength(), bw: bodyweight(), kind, splitAt: d => E.splitAt(S.split, d), phases: S.phases, goal: S.goal, lb: S.unit === "lb", name: callMe(),
      source: D, sig: JSON.stringify([S.split, S.phases, S.goal, S.unit, callMe(), hasPro()]) }),
    gone: () => S.recaps, remove: id => { S.recaps = Backup.recaps([...S.recaps, id]); save(); draw(true); const h = $("h1"); if (h) h.focus({ preventScroll: true }); },
    sync: () => refresh(), quiet: () => !running && !sheet && !film.open && !tour.open, draw: () => draw(true), say: t => { trouble = t; draw(true); }
  });

  /* ---------- live data ---------- */
  const TROUBLE = { offline: "You're offline.", busy: "Hevy is busy. Wait a few minutes.", hevy: "Couldn't reach Hevy." };
  const mine = () => BASE + ":" + who.user;
  /* back to the sign-in page, leaving nothing of theirs behind */
  function forget() {
    who = null; D = null; undoTo = mkUndo = null; bkSay = mkSay = ""; ed = picking = null; calm(); M = []; sheet = null; if (box.open) box.close(); busy = trouble = ""; gate = "ready"; Recaps.forget();
    try { Object.keys(localStorage).filter(k => k.startsWith(BASE)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    paint();
    return Hevy.wipe();
  }
  async function leave() {
    try { await Hevy.logout(); } catch (e) { trouble = "Couldn't sign out. Check your connection."; return draw(true); }
    await forget(); bye = "You're signed out, and your data has been deleted from this browser."; history.replaceState(null, "", "#home"); draw();
  }
  /* don't redraw under someone who is typing; the next tap or tab shows the new numbers */
  const typing = () => (document.activeElement || {}).type !== "range" && /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
  const redraw = () => { if (!typing() && !sheet && armed == null) draw(true); };
  let running = false;
  async function refresh(force) {
    if (running || !who || (!force && D.synced && Date.now() - D.synced < 3e5)) return;
    running = true; trouble = "";
    const say = t => { busy = t; const el = $("#busy"), b = $("#resync"); if (el) el.textContent = t; if (b) { b.classList.add("on"); b.lastChild.textContent = "Updating"; } };
    try {
      const me = await Hevy.session();
      if (!me.connected) throw Object.assign(new Error(), { code: "signed-out" });
      if (me.user !== who.user) return location.reload();
      who.name = me.name; /* not known yet if the page was opened offline */
      const old = await Hevy.load(), first = !old || old.user !== who.user;
      const d = await Hevy.sync(who.user, old, say);
      const was = D.routines; busy = ""; jammed = false; use(d, mine()); noteLost(was); save(); first ? draw() : redraw(); Recaps.update(); setTimeout(askMissing, 60);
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
    if (me.connected && carry) { carry = null; history.replaceState(null, "", "/" + location.hash); }
    if (!me.connected && carry && !me.setup && !taken(carry)) {
      if (!inApp() && !carry.old) { await forget(); adding = true; return draw(); }
      if (await take(carry)) return start();
      return void (gate = "ready", draw(true));
    }
    if (!me.connected) { await forget(); if (me.setup) gate = "closed"; if (me.ended) history.replaceState(null, "", "#connect-ended"); return draw(true); }
    old = await Hevy.load(); who = { user: me.user, name: me.name }; /* together with use(), so a tap in between has something to draw */
    use(old && old.user === who.user ? old : { workouts: [], routines: [], exercise_templates: [] }, mine());
    if (location.hash.startsWith("#connect")) history.replaceState(null, "", "#home");
    if (!D.synced) busy = "Reading your workouts";
    if (PHONE === "android" && !S.set && offerAdd()) adding = true;
    draw(); refresh(true);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && who) { if (here() !== "split" && !running) redraw(); refresh(); } });
  start().finally(Intro.ready);
}
