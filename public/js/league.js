/* Plays when a muscle group changes level: the tile zooms in, the wheel of muscles spins and lands on it, the logo appears and its step climbs or drops,
   the bar and words follow, then it zooms back out.
   play([{id, name, from, to, note, part}], wheel, seek) shows them one at a time. wheel: { items: [{ name, i, fig(colour) }], at: the muscle it starts on }.
   seek() scrolls to the tile and returns its logo, or null when it isn't on screen; seek(id) also turns the tile's own wheel to that muscle.
   Moves on by itself; a tap, Enter or Escape is quicker. With Reduce Motion it's a still screen that waits for a tap. */
const League = (() => {
  const LN = Engine.LEVELS, esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const R = (a, b) => a + Math.random() * (b - a), OUT = "cubic-bezier(.15,.8,.3,1)", IO = "cubic-bezier(.65,0,.3,1)";
  /* zoom in, start and length of the spin, the logo appears, land on the new level, start zooming out: seconds */
  const ZOOM = .75, IN = .35, SPIN = .6, TURN = 2.2, LOGO = 2.75, LAND = 4.1, HOLD = 7.4;
  let wheel = null, turned = 0, q = [], el = null, back = null, seek = null, from = null, timer = 0, leaving = false;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const A = (e, frames, at, len, easing = "linear") => e.animate(frames, { delay: at * 1e3, duration: len * 1e3, easing, fill: "both" });

  /* The tile grows as the screen covers it. The logo only shows once the wheel has stopped, and on the way out it flies back to its place in the tile. */
  function zoom(out) {
    const at = out ? 0 : IN, way = f => out ? f.reverse() : f, ic = el.querySelector(".lgi>div"), on = from && from.isConnected;
    A(el.querySelector(".fld"), out ? [{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: .65 }, { opacity: 1 }], at, ZOOM);
    if (!out) A(ic, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.06)", offset: .7 }, { opacity: 1, transform: "none" }], LOGO, .45, OUT);
    else if (!on) A(ic, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.5)" }], 0, ZOOM, IO);
    if (!on) return;
    const a = from.getBoundingClientRect(), b = el.querySelector(".lgi").getBoundingClientRect(), x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
    if (out) A(ic, way([{ transform: `translate(${x}px,${y}px) scale(${a.width / b.width})` }, { transform: "none" }]), at, ZOOM, IO);
    const tile = from.closest(".glass"), t = tile.getBoundingClientRect();
    tile.style.transformOrigin = `${a.left + a.width / 2 - t.left}px ${a.top + a.height / 2 - t.top}px`;
    const z = A(tile, way([{ transform: "none" }, { transform: `translate(${-x}px,${-y}px) scale(2.4)` }]), at, ZOOM, IO);
    if (out) z.onfinish = () => z.cancel(); else tile.lgz = z;
  }
  /* The wheel hangs from above the screen: its hub is out of sight, centred, and the muscles swing along its lower edge.
     They run from the muscle it starts on, once round and on to this one. Each path is worked out up front, so it stays smooth. */
  const index = n => Math.max(0, wheel.items.findIndex(x => x.name === n)), tint = i => i == null ? "#8f97ad" : Art.RUNGS.colors[i];
  function strip(it, still) {
    const n = wheel.items.length, a = index(wheel.at), end = still ? 0 : n + (index(it.name) - a + n) % n, first = still ? index(it.name) : a;
    return { end, html: Array.from({ length: end + 5 }, (_, k) => { const j = k - 2, x = wheel.items[((first + j) % n + n) % n]; return `<span data-j="${j}">${j !== end ? x.fig(tint(x.i)) : still ? x.fig(tint(it.to)) : `${x.fig(tint(it.from))}<i>${x.fig(tint(it.to))}</i>`}</span>`; }).join("") };
  }
  function spin(end, still) {
    const box = el.querySelector(".lgw"), R = Math.min(box.offsetWidth, 460) * .86, N = 90, at = u => end * (1 - (1 - u) ** 3);
    /* where a muscle d places from the bottom sits: only the one at the bottom is full strength */
    const put = d => { const c = Math.max(-2.8, Math.min(2.8, d)), q = Math.abs(c), a = c * .54; return { opacity: q < 1 ? 1 - q * .72 : Math.max(0, .28 - (q - 1) * .3), transform: `translate(${R * Math.sin(a)}px,${R * Math.cos(a) - R}px) rotate(${-a}rad) scale(${1 - Math.min(q, 1.6) * .28})` }; };
    box.querySelectorAll("span").forEach(e => {
      const j = +e.dataset.j;
      if (still) return void Object.assign(e.style, put(j - end));
      A(e, Array.from({ length: N + 1 }, (_, k) => put(j - at(k / N))), SPIN, TURN);
    });
  }
  function step(it, up) {
    const { y, h, colors } = Art.RUNGS, sp = el.querySelector(".sp"), box = el.querySelector(".lgi svg"), d = y[it.to] - y[it.from], a = colors[it.from], b = colors[it.to], p = v => `translateY(${v}px)`;
    if (up) {
      A(sp, [{ transform: "none", fill: a }, { transform: p(5), fill: a, offset: .24, easing: "cubic-bezier(.5,0,.2,1)" }, { transform: p(d - 5), fill: b, offset: .7, easing: "ease-out" }, { transform: p(d + 1.5), fill: b, offset: .87 }, { transform: p(d), fill: b }], LAND - .65, .95);
      const tr = el.querySelector(".tr"); tr.innerHTML = `<rect x="60" y="${y[it.to] + h / 2}" width="32" height="${h / 2 - d}" rx="4" fill="${b}"/>`; A(tr, { opacity: [0, .55, 0] }, LAND - .4, .75);
      A(box, [{ transform: "none" }, { transform: "scale(1.04,.94)", offset: .25 }, { transform: "translateY(-9px) scale(.97,1.05)", offset: .6 }, { transform: "none" }], LAND - .65, 1, "ease-in-out");
      A(el.querySelector(".lgg"), { opacity: [0, .85, .5] }, LAND, .7);
      el.querySelectorAll(".lgr").forEach((e, i) => A(e, [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "scale(.8)", offset: .01 }, { opacity: 0, transform: "scale(2.4)" }], LAND + i * .16, .9, OUT));
      el.querySelectorAll(".lgd").forEach((e, i, all) => { const g = i / all.length * 6.283, x = Math.cos(g), z = Math.sin(g), r = R(130, 200), s = `translate(${x * 60}px,${z * 60}px)`; A(e, [{ opacity: 0, transform: s }, { opacity: 1, transform: s, offset: .01 }, { opacity: 0, transform: `translate(${x * r}px,${z * r}px) scale(.2)` }], LAND, R(.7, 1), OUT); });
    } else {
      A(sp, [{ transform: "none", fill: a }, { transform: p(-2), offset: .14 }, { transform: p(3), offset: .28 }, { transform: p(1), fill: a, offset: .42, easing: "cubic-bezier(.6,0,1,.6)" }, { transform: p(d + 1.5), fill: b, offset: .7, easing: "ease-out" }, { transform: p(d - 4), fill: b, offset: .84, easing: "ease-in" }, { transform: p(d), fill: b }], LAND - .5, 1.1);
      A(box, [{ transform: "none" }, { transform: "translateY(5px)", offset: .3 }, { transform: "none" }], LAND + .27, .35);
    }
  }
  function show(it) {
    const up = it.to > it.from, still = calm(), end = it.to > 3 ? 1 : it.part;
    from = seek && it.id ? seek() : null; leaving = false;
    const W = strip(it, still);
    el = document.createElement("div"); el.className = "lg" + (still ? " still" : ""); el.tabIndex = -1; el.style.setProperty("--k", Art.RUNGS.colors[it.to]);
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `${it.name}: ${up ? "promoted" : "demoted"} to ${LN[it.to]}`);
    el.innerHTML = `<i class="fld"></i><div class="lgw" aria-hidden="true">${W.html}</div><h2>${esc(it.name)}</h2><div class="lgi">${still ? "" : `<i class="lgg"></i>${up ? '<i class="lgr"></i><i class="lgr"></i>' + '<i class="lgd"></i>'.repeat(18) : ""}`}<div>${Art.badge(still ? it.to : it.from, 150)}</div></div><div class="lgb"><i style="transform:scaleX(${end})"></i></div>
      <div class="lgt"><div class="now"><p>${LN[it.to]}</p><small>${up ? "Promoted" : "Demoted"} from ${LN[it.from]}</small><small>${esc(it.note)}</small></div></div>
      <button type="button" class="lgh">Tap to continue${q.length ? `, ${q.length} more` : ""}</button>${q.length ? '<button class="lgx" type="button">Skip all</button>' : ""}`;
    el.addEventListener("click", e => { if (e.target.closest(".lgx")) q = []; leave(); });
    document.body.append(el); el.focus({ preventScroll: true }); spin(W.end, still); wheel.at = it.name;
    if (still) return void (from && seek(it.id));
    /* the tile's own wheel turns while it's covered, so zooming out lands on this muscle */
    turned = from ? setTimeout(cover, (IN + ZOOM) * 1e3) : 0;
    zoom(); step(it, up);
    const $ = s => el.querySelector(s), rise = (e, at) => A(e, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], at, .35, OUT), S = v => `scaleX(${v})`, full = up ? 0 : 1;
    A($(".lgw"), [{ opacity: 0, transform: "translateY(-60%)" }, { opacity: 1, transform: "none" }], IN + .1, .6, OUT); rise($("h2"), LOGO); A($(".lgw i"), { opacity: [0, 1] }, LAND - .1, .4);
    /* the rest, once the step has landed */
    rise($(".now"), LAND + .35); rise($(".lgb"), LAND + .55); A($(".lgb i"), [{ transform: S(full) }, { transform: S(end) }], LAND + .75, .9, IO);
    rise($(".lgh"), LAND + 1.3);
    if ($(".lgx")) A($(".lgx"), { opacity: [0, 1] }, IN + ZOOM, .3);
    timer = setTimeout(leave, HOLD * 1e3);
  }
  /* once the tile is out of sight: its wheel turns to this muscle, and its logo hides until the big one is back in its place */
  function cover() { if (from) { seek(wheel.at); from.style.visibility = "hidden"; } }
  function leave() {
    if (!el) return;
    clearTimeout(timer); clearTimeout(turned);
    if (leaving || calm()) return done();
    leaving = true; cover();
    /* a tap part way through jumps to the end before zooming out */
    el.getAnimations({ subtree: true }).forEach(a => a.finish());
    const tile = from && from.closest(".glass"); if (tile && tile.lgz) { tile.lgz.cancel(); tile.lgz = null; }
    el.querySelectorAll(".lgw,h2,.lgb,.lgt,.lgh,.lgx,.lgg").forEach(e => e.animate({ opacity: [getComputedStyle(e).opacity, 0] }, { duration: 200, fill: "forwards" }));
    zoom(true); timer = setTimeout(done, ZOOM * 1e3);
  }
  function done() {
    clearTimeout(timer); clearTimeout(turned);
    if (from) { from.style.visibility = ""; const tile = from.closest(".glass"); if (tile) { tile.getAnimations().forEach(a => a.cancel()); tile.style.transformOrigin = ""; } }
    if (el) { el.remove(); el = null; } from = null;
    if (q.length) return show(q.shift());
    if (back && back.isConnected) back.focus({ preventScroll: true }); back = null;
  }
  document.addEventListener("keydown", e => {
    if (!el) return;
    if (e.key === "Escape" || e.key === "Enter" && e.target === el) { e.preventDefault(); leave(); }
    else if (e.key === "Tab") { const b = [...el.querySelectorAll("button")]; e.preventDefault(); b[(b.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
  });
  /* promotions first */
  const play = (list, turn, find) => { if (el || !list.length) return; back = document.activeElement; seek = find; wheel = { ...turn }; q = [...list].sort((a, b) => (b.to > b.from) - (a.to > a.from)); done(); };
  return { play };
})();
