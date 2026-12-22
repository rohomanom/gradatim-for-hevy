/* Plays the promotion or demotion screen when a lift changes level. play([{name, from, to}]) shows them one at a time; tap, Enter or Escape moves on. */
const League = (() => {
  const LN = Engine.LEVELS, esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const BAR = '<svg class="lgb" viewBox="0 0 200 14" aria-hidden="true"><defs><linearGradient id="lgst" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f5"/><stop offset=".5" stop-color="#7d8592"/><stop offset="1" stop-color="#c6ccd5"/></linearGradient></defs><rect x="6" y="5.5" width="188" height="3" rx="1.5" fill="url(#lgst)"/><rect x="22" y="0" width="7" height="14" rx="1.5" fill="url(#lgst)"/><rect x="31" y="2" width="5" height="10" rx="1" fill="url(#lgst)"/><rect x="171" y="0" width="7" height="14" rx="1.5" fill="url(#lgst)"/><rect x="164" y="2" width="5" height="10" rx="1" fill="url(#lgst)"/></svg>';
  const R = (a, b) => a + Math.random() * (b - a);
  let q = [], el = null, back = null;
  function show(it) {
    const up = it.t > it.f, B = Art.badge, rm = matchMedia("(prefers-reduced-motion: reduce)").matches, el4 = up && it.t === 4;
    el = document.createElement("div"); el.className = "lg" + (up ? "" : " dn") + (el4 ? " el" : ""); el.tabIndex = -1;
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `${it.name}: ${up ? "promoted" : "demoted"} to ${LN[it.t]}`);
    const stage=rm?`<div class="lgm">${B(it.f,80)}<span>${up?"\u25b6":"\u25bc"}</span>${B(it.t,130)}</div>`:up?`<div class="lgs"><div class="lgh2"></div><div class="lgw"></div><div class="lgo">${B(it.f,140)}</div><div class="lgn">${B(it.t,160)}</div><div class="lgp">${[...Array(28)].map(()=>`<i style="--a:${R(0,360).toFixed(0)}deg;--r:${R(110,190).toFixed(0)}px;--l:${R(10,22).toFixed(0)}px;--d:${R(0,.08).toFixed(2)}s"></i>`).join("")}</div></div>`:`<div class="lgs"><div class="lgo">${B(it.f,150)}</div><svg class="lgcr" viewBox="0 0 40 40" aria-hidden="true"><path d="M21 2l-3 9 5 5-6 7 4 6-3 9M23 16l7 3M17 23l-8 2"/><path d="M21.6 2.4l-3 9 5 5-6 7 4 6-3 9"/></svg><div class="lgn">${B(it.t,140)}</div></div>`;
    const sub = up ? (el4 ? "Elite. Top of the rack. Nobody's lifting it for you." : `Up from ${LN[it.f]}. Heavier iron earned. Now hold it.`) : `Down from ${LN[it.f]}. Your best set in 30 days slipped. Load the bar and take it back.`;
    el.innerHTML = `${up && !rm ? `<div class="lge" aria-hidden="true">${[...Array(18)].map(() => `<i style="--x:${R(0, 100).toFixed(0)}%;--s:${R(2, 4.5).toFixed(1)}px;--t:${R(3, 6).toFixed(1)}s;--d:${R(1, 4).toFixed(1)}s;--dx:${R(-60, 60).toFixed(0)}px"></i>`).join("")}</div>` : ""}<div class="lgk">${up ? "Promoted" : "Demoted"}</div>${BAR}${stage}<div class="lgt">${esc(it.name)} <em>${up ? "\u25b2" : "\u25bc"} ${LN[it.t]}</em><small>${sub}</small></div><button type="button" class="lgh">Tap to continue${q.length ? ` \u00b7 ${q.length} more` : ""}</button>${q.length ? '<button class="lgx" type="button">Skip all</button>' : ""}`;
    el.addEventListener("click", e => { if (e.target.closest(".lgx")) q = []; next(); });
    document.body.append(el); el.focus({ preventScroll: true });
  }
  function next() {
    if (el) { el.remove(); el = null; }
    if (q.length) return show(q.shift());
    if (back && back.isConnected) back.focus({ preventScroll: true }); back = null;
  }
  document.addEventListener("keydown", e => {
    if (!el) return;
    if (e.key === "Escape") { e.preventDefault(); next(); }
    else if (e.key === "Tab") { const b = [...el.querySelectorAll("button")]; e.preventDefault(); b[(b.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
  });
  /* promotions first */
  const play = list => { if (el || !list.length) return; back = document.activeElement; q = list.map(x => ({ name: x.name, f: x.from, t: x.to })).sort((a, b) => (b.t > b.f) - (a.t > a.f)); Art.defs(); next(); };
  return { play };
})();
