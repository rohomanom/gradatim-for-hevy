/* The wheel of muscle groups on Workouts. Spinning it moves the big level logo and the bar beside it.
   mount(box, items, start, onRest) runs it inside box, which holds #wh, #wlogo, #wbar and the words #wname, #wby and #wtext.
   items: [{ name, html (the figure), i (level 0 to 4, or null), part (0 to 1), by (html), title, text (html) }]. onRest(name) is called once it settles on another muscle.
   go(name) jumps straight to one. */
const Wheel = (() => {
  /* the same wheel several turns long, so it never runs out; it's moved back to the middle turn whenever it rests */
  const TURNS = 5, GREY = "#8f97ad", { y: Y, colors: C } = Art.RUNGS;
  let box = null, G = [], el = null, figs = [], shown = -1, rested = "", timer = 0, busy = false, onRest = null;
  const $ = s => box.querySelector(s), pitch = () => el.firstElementChild.offsetHeight, at = () => Math.round(el.scrollTop / pitch()), calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t))})`;
  const look = g => g.i == null ? { y: Y[0], c: GREY, o: 0, b: 0 } : { y: Y[g.i], c: C[g.i], o: 1, b: g.i > 3 ? 1 : g.part };

  function words(k) {
    const g = G[k]; shown = k;
    $("#wname").textContent = g.title; $("#wby").innerHTML = g.by; $("#wtext").innerHTML = g.text;
    el.setAttribute("aria-valuenow", k + 1); el.setAttribute("aria-valuetext", `${g.name}, ${g.title}`);
  }
  /* where a figure d places from the middle sits, for a wheel with p pixels between figures. league.js uses it too. */
  function place(d, p) {
    const R = p * 1.31, q = Math.abs(d), a = d * .62;
    return { opacity: Math.max(0, 1 - q * .36), transform: `translate(${-R * (1 - Math.cos(a))}px,${R * Math.sin(a) - d * p}px) rotate(${a * 22}deg) scale(${1 - Math.min(q, 1.6) * .3})` };
  }
  function paint() {
    const p = pitch(); if (!p) return;
    const pos = el.scrollTop / p, lo = Math.floor(pos), t = pos - lo, n = G.length;
    figs.forEach((e, i) => {
      const d = i - pos, q = Math.abs(d);
      if (q > 2.2) { e.style.visibility = "hidden"; return; }
      e.style.visibility = ""; Object.assign(e.style, place(d, p));
      e.lastElementChild.style.opacity = Math.max(0, 1 - q * 2.4);
    });
    /* the logo and bar follow the finger, easing so each level holds for a moment */
    const A = look(G[lo % n]), B = look(G[(lo + 1) % n]), k = t * t * (3 - 2 * t), m = (a, b) => a + (b - a) * k, sp = $("#wlogo .sp"), c = mix(A.c, B.c, k);
    sp.firstElementChild.setAttribute("transform", `translate(0 ${m(A.y, B.y)})`); sp.setAttribute("fill", c); sp.style.color = c; sp.style.opacity = m(A.o, B.o);
    $("#wbar").style.transform = `scaleX(${m(A.b, B.b)})`;
    const near = Math.round(pos) % n; if (near !== shown) words(near);
    const f = .15 + .85 * Math.max(0, 1 - Math.abs(pos - Math.round(pos)) * 1.7); for (const s of ["#wname", "#wby", "#wtext"]) $(s).style.opacity = f;
  }
  function settle() {
    if (!el || !el.isConnected) return;
    const p = pitch(), now = at(), mid = (TURNS >> 1) * G.length + now % G.length;
    if (Math.abs(el.scrollTop - now * p) > 1.5) return;
    if (mid !== now) { el.scrollTop = mid * p; paint(); }
    const name = G[now % G.length].name; if (name !== rested) { rested = name; onRest(name); }
  }
  const spin = i => el.scrollTo({ top: i * pitch(), behavior: calm() ? "auto" : "smooth" });

  function go(name) {
    if (!el || !el.isConnected) return null;
    const k = Math.max(0, G.findIndex(g => g.name === name));
    el.scrollTop = ((TURNS >> 1) * G.length + k) * pitch(); paint();
    const was = rested; rested = G[k].name; if (was !== rested) onRest(rested);
    return $("#wlogo svg");
  }
  function mount(b, items, start, rest) {
    box = b; G = items; onRest = rest; shown = -1; el = $("#wh");
    el.setAttribute("aria-valuemin", 1); el.setAttribute("aria-valuemax", G.length);
    el.innerHTML = Array(TURNS).fill(G).flat().map((g, i) => `<div data-i="${i}"><span>${g.html}<em>${g.name}</em></span></div>`).join("");
    figs = [...el.children].map(d => d.firstElementChild);
    el.addEventListener("scroll", () => {
      if (!busy) { busy = true; requestAnimationFrame(() => { busy = false; if (el && el.isConnected) paint(); }); }
      clearTimeout(timer); timer = setTimeout(settle, 160);
    }, { passive: true });
    el.addEventListener("click", e => { const d = e.target.closest("[data-i]"); if (d) spin(+d.dataset.i); });
    el.addEventListener("keydown", e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); spin(at() + d); } });
    rested = (G.find(g => g.name === start) || G[0]).name; go(rested);
  }
  addEventListener("resize", () => { if (el && el.isConnected) go(rested); });
  return { mount, go, place };
})();
