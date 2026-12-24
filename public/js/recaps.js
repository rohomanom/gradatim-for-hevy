/* Weekly, monthly and annual recaps, carried over from Ben's health hub: which ones exist, the tab hanging from the top of Home, and Past recaps on Progress.
   Which recaps exist is worked out from the calendar, like the hub:
   - weekly: Sunday 8pm, covering Monday to Sunday
   - monthly: last day of the month, 8pm. It replaces a weekly due within 2 days of it
   - annual: 20 December, 8pm. It replaces December's monthly and that week's weekly, and leaves Home when the new year starts
   A period with no workouts has no recap. Home offers one at a time: the newest monthly or annual until it's removed, otherwise the newest weekly.
   The numbers (recap-data.js) and slides (recap-slides.js) are loaded the first time they're needed, or quietly beforehand when one is waiting on Home.
   app.js passes in, through start(): data() what the slides need, gone() the removed ids, remove(id), sync() to check Hevy again, and quiet() whether nothing else is going on. */
const Recaps = (() => {
  const HOUR = 20, MOST = { week: 12, month: 12, year: 10 };
  const dt = (y, m, d) => new Date(y, m, d), add = (d, n) => dt(d.getFullYear(), d.getMonth(), d.getDate() + n), pad = n => String(n).padStart(2, "0"), ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()), mon = (d, s) => d.toLocaleDateString("en-GB", { month: s ? "short" : "long" });
  const isYear = d => d.getMonth() === 11 && d.getDate() === 20, isMonth = d => d.getMonth() !== 11 && add(d, 1).getDate() === 1;
  const skipWeek = s => [-2, -1, 0, 1, 2].some(n => isMonth(add(s, n))) || [-6, -5, -4, -3, -2, -1, 0].some(n => isYear(add(s, n)));
  const span = (a, b) => a.getMonth() === b.getMonth() ? a.getDate() + " to " + b.getDate() + " " + mon(b) : a.getDate() + " " + mon(a) + " to " + b.getDate() + " " + mon(b);
  /* the recap that comes out on a day, if any */
  function on(d) {
    const y = d.getFullYear();
    if (isYear(d)) return { id: "y-" + y, type: "year", from: ymd(dt(y, 0, 1)), to: ymd(dt(y, 11, 31)), icon: "'" + String(y).slice(2), title: `Your ${y} is ready!`, sub: "Your year in review", name: String(y), kind: "Year" };
    if (isMonth(d)) return { id: "m-" + ymd(d).slice(0, 7), type: "month", from: ymd(dt(y, d.getMonth(), 1)), to: ymd(d), icon: mon(d, 1).slice(0, 3), title: mon(d) + " is ready!", sub: "Your month in review", name: mon(d) + " " + y, kind: "Month" };
    if (d.getDay() === 0 && !skipWeek(d)) { const a = add(d, -6); return { id: "w-" + ymd(d), type: "week", from: ymd(a), to: ymd(d), icon: "7d", title: "Your week is ready!", sub: span(a, d), name: span(a, d), kind: "Week" }; }
    return null;
  }
  /* newest first. dates: the day of every workout */
  let kept = null;
  function list(dates, now = new Date()) {
    now = new Date(now);
    let d = dt(now.getFullYear(), now.getMonth(), now.getDate()); if (now.getHours() < HOUR) d = add(d, -1);
    const key = ymd(d); if (kept && kept.dates === dates && kept.key === key) return kept.out;
    const s = [...new Set(dates)].sort(), out = [], n = { week: 0, month: 0, year: 0 };
    /* the first workout day on or after a date */
    const after = q => { let a = 0, b = s.length; while (a < b) { const m = (a + b) >> 1; if (s[m] < q) a = m + 1; else b = m; } return s[a]; };
    if (s.length) for (; ymd(d) >= s[0]; d = add(d, -1)) {
      const r = on(d); if (!r || n[r.type] >= MOST[r.type] || !(after(r.from) <= r.to)) continue;
      n[r.type]++; out.push(r);
    }
    kept = { dates, key, out }; return out;
  }
  /* the one Home offers */
  function pick(dates, gone, now = new Date()) {
    const L = list(dates, now), big = L.find(r => r.type !== "week"), over = big && big.type === "year" && +big.from.slice(0, 4) < new Date(now).getFullYear();
    /* after a long break from training, an old one isn't news */
    const fresh = (r, n) => r.to >= ymd(add(new Date(now), -n));
    if (big && !over && !gone.includes(big.id) && fresh(big, 35)) return big;
    return L[0] && L[0].type === "week" && !gone.includes(L[0].id) && fresh(L[0], 13) ? L[0] : null;
  }
  if (typeof document === "undefined") return { list, pick };

  /* ---------- drawing ---------- */
  let app = null, opened = false, shown = "", all = false;
  const cl = r => "rc-" + r.type[0], ic = r => `<span class="rci" aria-hidden="true">${r.icon}</span>`;
  const cur = () => app ? pick(app.dates(), app.gone()) : null;
  function tab() {
    const r = cur(); if (!r) { shown = ""; return ""; }
    /* it drops in once, not each time the page is redrawn */
    const fresh = shown !== r.id; if (fresh) { shown = r.id; opened = false; }
    warm(r);
    return `<div class="rct ${cl(r)}${fresh ? " new" : ""}"><div class="rcb${opened ? " op" : ""}"><div class="rcr">${ic(r)}<div class="rcx"><b>${r.title}</b><small>${r.sub}</small></div><button class="rcgo" type="button" id="rc-go" data-recap="${r.id}">View</button><button class="rccl" type="button" id="rc-off" aria-label="Remove from Home">×</button></div><button class="rch" type="button" id="rc-tab" aria-expanded="${opened}" aria-label="${opened ? "Tuck away" : r.title + " Show"}"><span>${r.title}</span><i aria-hidden="true"></i></button></div></div>`;
  }
  /* slide Home down only as far as the tab needs */
  function room() {
    const home = document.querySelector(".home"), t = home && home.querySelector(".rcb"); if (!home) return;
    home.style.paddingTop = ""; if (!t) return;
    const p = parseFloat(getComputedStyle(home).paddingTop) || 0, need = t.offsetHeight + (innerHeight > 500 ? 8 : 2); if (need > p) home.style.paddingTop = need + "px";
  }
  function setOpen(v) {
    const b = document.querySelector(".rcb"), r = cur(); opened = v; if (!b || !r) return;
    b.classList.toggle("op", v); const h = b.querySelector(".rch"); h.setAttribute("aria-expanded", v); h.setAttribute("aria-label", v ? "Tuck away" : r.title + " Show"); room();
  }
  /* the newest one's name, for its row on Progress */
  const newest = () => { const L = app ? list(app.dates()) : []; return L.length ? L[0].name : ""; };
  /* Progress: every recap so far, newest first */
  function past() {
    const L = app ? list(app.dates()) : [];
    return L.length ? (all ? L : L.slice(0, 5)).map(r => `<button class="rcl ${cl(r)}" type="button" id="rc-${r.id}" data-recap="${r.id}">${ic(r)}<span class="rcx"><b>${r.name}</b><small>${r.kind}</small></span><i aria-hidden="true">›</i></button>`).join("") + (!all && L.length > 5 ? `<button class="rcl rcall" type="button" id="rc-all">Show all ${L.length}</button>` : "")
      : '<p class="small">Your first recap will appear here, on a Sunday evening after you\'ve trained that week.</p>';
  }

  /* ---------- loading and playing ---------- */
  const got = {};
  const js = f => got[f] || (got[f] = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "js/" + f; s.onload = ok; s.onerror = () => { s.remove(); delete got[f]; no(new Error("Couldn't load " + f)); }; document.head.append(s); }));
  const load = () => js("recap-data.js").then(() => js("recap-slides.js"));
  /* the numbers for one recap, kept until the workouts or settings behind them change */
  let made = {};
  function gather(r) {
    const x = app.data(), old = made[r.id];
    if (old && old.D === x.source && old.sig === x.sig && old.day === ymd(new Date())) return old.G;
    const G = RecapData.gather(r, x); made = { ...made, [r.id]: { D: x.source, sig: x.sig, day: ymd(new Date()), G } }; return G;
  }
  /* A recap waiting on Home is made ready while nothing else is going on, so View opens it at once. Older ones wait until they're asked for. */
  let warming = 0;
  function warm(r) {
    if (warming || made[r.id]) return;
    warming = setTimeout(() => {
      const go = () => { warming = 0; if (document.hidden || !app.quiet()) return; load().then(() => { if (app.dates().length) gather(r); }).catch(() => {}); };
      window.requestIdleCallback ? requestIdleCallback(go, { timeout: 15e3 }) : go();
    }, 4000);
  }
  let at = null, opening = false;
  async function open(id) {
    const r = list(app.dates()).find(x => x.id === id); if (!r || at || opening) return;
    opening = true;
    try { await load(); if (!app.dates().length) return; at = r; RecapSlides.play(r, gather(r), () => { at = null; const b = document.getElementById("rc-" + id) || document.getElementById("rc-go"); if (b) b.focus({ preventScroll: true }); }); }
    catch (e) { at = null; console.warn("recap", e); app.say("Couldn't open this recap. Check your connection and try again."); return; }
    finally { opening = false; }
    /* still filling up: check Hevy quietly. update() then swaps in any new numbers */
    if (recent(r)) app.sync();
  }
  const recent = r => r.to >= ymd(add(new Date(), -3));
  /* new data has arrived. The slide on screen is left alone; the ones after it change */
  function update() {
    if (!at || !recent(at)) return;
    const was = made[at.id], G = gather(at); if (was && JSON.stringify(was.G) !== JSON.stringify(G)) RecapSlides.swap(G);
  }
  const close = () => { if (at) RecapSlides.close(); };
  /* signing out: forget everything worked out from their data */
  const forget = () => { close(); made = {}; kept = null; shown = ""; opened = all = false; clearTimeout(warming); warming = 0; };

  function start(o) {
    app = o;
    let y0 = null, drag = false;
    /* the tab can be pulled down or pushed up as well as tapped */
    document.addEventListener("pointerdown", e => { drag = false; y0 = e.target.closest && e.target.closest(".rcb") ? e.clientY : null; });
    addEventListener("pointermove", e => { if (y0 == null || drag) return; const d = e.clientY - y0; if (Math.abs(d) > 14) { drag = true; setOpen(d > 0); } });
    ["pointerup", "pointercancel"].forEach(t => addEventListener(t, () => { y0 = null; setTimeout(() => { drag = false; }, 0); }));
    document.addEventListener("click", e => {
      const b = e.target.closest && e.target.closest("[data-recap], #rc-tab, #rc-off, #rc-all"); if (!b || drag) return;
      if (b.dataset.recap) open(b.dataset.recap);
      else if (b.id === "rc-tab") setOpen(!opened);
      else if (b.id === "rc-off") app.remove(cur().id);
      else { const n = 5; all = true; app.draw(); const f = document.querySelectorAll(".rcl")[n]; if (f) f.focus({ preventScroll: true }); }
    });
    addEventListener("resize", room); addEventListener("hashchange", close);
    /* 8pm can come round while the page is open */
    setInterval(() => { if (document.hidden || at || !document.querySelector(".home")) return; const r = cur(); if ((r ? r.id : "") !== shown) app.draw(); }, 60000);
  }
  return { list, pick, start, tab, room, past, newest, update, close, forget };
})();
if (typeof module !== "undefined") module.exports = Recaps;
