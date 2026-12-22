/* The name with its logo, and the opening animation: a plus takes a step up, then slides aside to uncover the name.
   It plays once each time the app is opened, not on a refresh or on the way back from signing in to Hevy. A tap or a key skips it. */
const Intro = (() => {
  const NAME = `<span class="logotype" role="img" aria-label="Gradatim+"><span class="w">Gradatim</span><svg viewBox="0 0 100 100" aria-hidden="true"><path class="up" fill="#7ee0b0" d="M57 31h31a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H57z"/><path fill="#fff" d="M43 47H12a6 6 0 0 0-6 6v10a6 6 0 0 0 6 6h31z"/><path class="stem" fill="#fff" d="M45 8h10a6 6 0 0 1 6 6v72a6 6 0 0 1-6 6H45a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z"/></svg></span>`;
  const LOCKUP = `<span class="wm">${NAME}</span><p>step by step</p>`;
  const KEY = "primed-v1-intro", root = document.documentElement, wait = ms => new Promise(r => setTimeout(r, ms));
  let ready; const decided = new Promise(r => ready = r);

  function first() {
    try { if (sessionStorage.getItem(KEY)) return false; sessionStorage.setItem(KEY, "1"); } catch (e) { return false; }
    return !location.hash.startsWith("#connect") && !!Element.prototype.animate;
  }

  async function play() {
    const el = document.createElement("div"), runs = [];
    el.className = "intro"; el.setAttribute("aria-hidden", "true"); el.innerHTML = `<i></i><div class="lock">${LOCKUP}</div>`;
    document.body.append(el); root.dataset.intro = "play";
    const $ = s => el.querySelector(s), lock = $(".lock"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const move = (at, frames, delay, duration, easing = "ease-out") => { const a = at.animate(frames, { delay, duration, easing, fill: "both" }); runs.push(a); return a.finished; };
    let skip; const skipped = new Promise(r => skip = r), key = e => { if (!e.metaKey && !e.ctrlKey && !e.altKey) skip(); };
    el.addEventListener("click", skip); addEventListener("keydown", key);
    try {
      lock.style.visibility = "hidden";
      await Promise.race([document.fonts.load("600 48px Sora", "Gradatim"), wait(1000)]).catch(() => {});
      const w = $(".w"), logo = $("svg"), W = w.getBoundingClientRect(), L = logo.getBoundingClientRect(), all = L.right - W.left, seen = L.left + L.width / 2 - W.right;
      if (still) move(lock, [{ opacity: 0 }, { opacity: 1 }], 0, 300);
      else {
        const slide = "cubic-bezier(.65,0,.2,1)", spring = "cubic-bezier(.34,1.5,.64,1)", edge = o => `drop-shadow(0 0 1.5px rgba(8,16,38,${o})) drop-shadow(0 0 1.5px rgba(8,16,38,${o})) drop-shadow(0 0 5px rgba(8,16,38,${o}))`;
        /* a plain plus, whose right arm turns green and climbs while the upright rises with it */
        move(logo, [{ opacity: 0 }, { opacity: 1 }], 100, 350);
        move($(".up"), [{ fill: "#ffffff" }, { fill: "#7ee0b0" }], 850, 300);
        move($(".up"), [{ transform: "translateY(16px)" }, { transform: "none" }], 1000, 550, spring);
        move($(".stem"), [{ transform: "translateY(8px)" }, { transform: "none" }], 1000, 550, spring);
        /* the plus and the name share one curve, so the name's cut edge stays hidden behind the upright */
        move(logo, [{ transform: `translateX(${(L.width - all) / 2}px) scale(3)` }, { transform: "translateX(0px) scale(1)" }], 1850, 950, slide);
        move(w, [{ transform: `translateX(${all / 2}px)`, clipPath: `inset(-20% ${W.width}px -20% 0px)` }, { transform: "translateX(0px)", clipPath: `inset(-20% ${-seen}px -20% 0px)` }], 1850, 950, slide);
        /* a dark edge keeps the plus clear of the white letters it passes over */
        move(logo, [{ filter: edge(0) }, { filter: edge(1), offset: .12 }, { filter: edge(1), offset: .7 }, { filter: edge(0) }], 1850, 1000, "linear");
        move($("p"), [{ opacity: 0 }, { opacity: 1 }], 2900, 600);
      }
      lock.style.visibility = "";
      await Promise.race([Promise.all(runs.map(a => a.finished)).then(() => wait(still ? 900 : 350)), skipped]);
      runs.forEach(a => a.finish());
      /* don't show the sign-in page to someone who's about to turn out to be signed in */
      await Promise.race([decided, wait(1500)]);
      root.dataset.intro = "out";
      /* on the sign-in page the name flies to its place there; anywhere else it fades away */
      const to = document.querySelector(".brand .logotype"), out = [move($("i"), [{ opacity: 1 }, { opacity: 0 }], 0, 500)];
      if (to && !still) {
        const a = $(".logotype").getBoundingClientRect(), b = to.getBoundingClientRect();
        lock.style.transformOrigin = `${a.left + a.width / 2 - lock.getBoundingClientRect().left}px 0`;
        out.push(move(lock, [{ transform: "none" }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top - a.top - (a.top - lock.getBoundingClientRect().top) * (b.width / a.width - 1)}px) scale(${b.width / a.width})` }], 0, 600, "cubic-bezier(.5,0,.2,1)"));
      } else out.push(move(lock, [{ opacity: 1 }, { opacity: 0 }], 0, 350));
      await Promise.race([Promise.all(out), wait(1200)]);
    } catch (e) { /* never leave the cover up */ }
    removeEventListener("keydown", key); delete root.dataset.intro; el.remove();
  }
  if (first()) play();
  return { NAME, LOCKUP, ready };
})();
