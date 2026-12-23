/* Plays when a lift changes level: the list zooms in on the lift, the step on its badge climbs or drops, then it zooms back out.
   play([{id, name, from, to, note, part}], seek) shows them one at a time. seek(id) scrolls to the lift and returns its badge, or null when it isn't on screen.
   Moves on by itself; a tap, Enter or Escape is quicker. With Reduce Motion it's a still screen that waits for a tap. */
const League = (() => {
  const LN = Engine.LEVELS, esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const R = (a, b) => a + Math.random() * (b - a), OUT = "cubic-bezier(.15,.8,.3,1)", IO = "cubic-bezier(.65,0,.3,1)";
  /* zoom in, land on the new level, start zooming out: seconds */
  const ZOOM = .75, IN = .35, LAND = 1.8, HOLD = 4.6;
  let q = [], el = null, back = null, seek = null, from = null, timer = 0, leaving = false;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const A = (e, frames, at, len, easing = "linear") => e.animate(frames, { delay: at * 1e3, duration: len * 1e3, easing, fill: "both" });

  /* the badge and the list tile between their places in the page and the zoomed-in view */
  function zoom(out) {
    const at = out ? 0 : IN, way = f => out ? f.reverse() : f, ic = el.querySelector(".lgi>div"), on = from && from.isConnected;
    A(el.querySelector(".fld"), out ? [{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: .65 }, { opacity: 1 }], at, ZOOM);
    if (!on) { A(ic, way([{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }]), at, ZOOM, IO); return; }
    const a = from.getBoundingClientRect(), b = el.querySelector(".lgi").getBoundingClientRect(), x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
    A(ic, way([{ transform: `translate(${x}px,${y}px) scale(${a.width / b.width})` }, { transform: "none" }]), at, ZOOM, IO);
    const tile = from.closest(".glass"), t = tile.getBoundingClientRect();
    tile.style.transformOrigin = `${a.left + a.width / 2 - t.left}px ${a.top + a.height / 2 - t.top}px`;
    const z = A(tile, way([{ transform: "none" }, { transform: `translate(${-x}px,${-y}px) scale(2.4)` }]), at, ZOOM, IO);
    if (out) z.onfinish = () => z.cancel(); else tile.lgz = z;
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
    from = seek && it.id ? seek(it.id) : null; leaving = false;
    el = document.createElement("div"); el.className = "lg" + (still ? " still" : ""); el.tabIndex = -1; el.style.setProperty("--k", Art.RUNGS.colors[it.to]);
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `${it.name}: ${up ? "promoted" : "demoted"} to ${LN[it.to]}`);
    el.innerHTML = `<i class="fld"></i><h2>${esc(it.name)}</h2><div class="lgi">${still ? "" : `<i class="lgg"></i>${up ? '<i class="lgr"></i><i class="lgr"></i>' + '<i class="lgd"></i>'.repeat(18) : ""}`}<div>${Art.badge(still ? it.to : it.from, 150)}</div></div><div class="lgb"><i style="transform:scaleX(${end})"></i></div>
      <div class="lgt">${still ? "" : `<p class="was" style="color:${Art.RUNGS.colors[it.from]}" aria-hidden="true">${LN[it.from]}</p>`}<div class="now"><p>${LN[it.to]}</p><small>${up ? "Promoted" : "Demoted"} from ${LN[it.from]}</small><small>${esc(it.note)}</small></div></div>
      <button type="button" class="lgh">Tap to continue${q.length ? `, ${q.length} more` : ""}</button>${q.length ? '<button class="lgx" type="button">Skip all</button>' : ""}`;
    el.addEventListener("click", e => { if (e.target.closest(".lgx")) q = []; leave(); });
    document.body.append(el); el.focus({ preventScroll: true });
    if (still) return;
    if (from) from.style.visibility = "hidden";
    zoom(); step(it, up);
    const $ = s => el.querySelector(s), rise = (e, at) => A(e, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], at, .35, OUT), S = v => `scaleX(${v})`, full = up ? 1 : 0;
    rise($("h2"), IN + .45); rise($(".lgb"), IN + .5); rise($(".was"), IN + .5); $(".was").animate({ opacity: [1, 0] }, { delay: LAND * 1e3 - 50, duration: 250, fill: "forwards" });
    rise($(".now"), LAND + .25); rise($(".lgh"), LAND + .7);
    A($(".lgb i"), [{ transform: S(up ? .85 : .15) }, { transform: S(full), offset: .4 }, { transform: S(full), offset: .6 }, { transform: S(end) }], 1.1, 1.6, IO);
    timer = setTimeout(leave, HOLD * 1e3);
  }
  function leave() {
    if (!el) return;
    clearTimeout(timer);
    if (leaving || calm()) return done();
    leaving = true;
    /* a tap part way through jumps to the end before zooming out */
    el.getAnimations({ subtree: true }).forEach(a => a.finish());
    const tile = from && from.closest(".glass"); if (tile && tile.lgz) { tile.lgz.cancel(); tile.lgz = null; }
    el.querySelectorAll("h2,.lgb,.lgt,.lgh,.lgx,.lgg").forEach(e => e.animate({ opacity: [getComputedStyle(e).opacity, 0] }, { duration: 200, fill: "forwards" }));
    zoom(true); timer = setTimeout(done, ZOOM * 1e3);
  }
  function done() {
    clearTimeout(timer);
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
  const play = (list, find) => { if (el || !list.length) return; back = document.activeElement; seek = find; q = [...list].sort((a, b) => (b.to > b.from) - (a.to > a.from)); done(); };
  return { play };
})();
