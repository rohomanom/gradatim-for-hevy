/* The logo under maintenance, at the top of Leave feedback: its step drops off, scaffolding goes up, and it's winched back a notch at a time and hammered home.
   at(t) draws any moment of the 13-second loop. The logo sits on its usual 100 x 100 box, with the ground at y = 92. */
const Scaffold = (() => {
  const LOOP = 13, STILL = 7.3, GREEN = "#7ee0b0", AMBER = "#ffb03b", STEEL = "#c3cee0", DARK = "#31415f";
  const clamp = x => Math.min(1, Math.max(0, x)), lerp = (a, b, u) => a + (b - a) * u, rnd = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); };
  const io = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, out = u => 1 - Math.pow(1 - u, 3), quad = u => u * u, back = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);
  /* how far through a to b the time is, eased; and there only between a and b, with soft ends */
  const p = (t, a, b, ease = io) => ease(clamp((t - a) / (b - a))), show = (t, a, b, f = .2) => clamp((t - a) / f) * clamp((b - t) / f);
  /* how far something has fallen since t0, of a drop of h, with two small bounces */
  const drop = (t, t0, h, d = .42) => { let u = (t - t0) / d; if (u <= 0) return 0; if (u < 1) return h * u * u; u -= 1; if (u < .8) return h * (1 - .6 * u * (.8 - u)); u -= .8; return u < .4 ? h * (1 - .5 * u * (.4 - u)) : h; };
  const jolt = (t, t0, a = 1.6) => t < t0 ? 0 : a * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 60);
  const move = (e, x = 0, y = 0, r = 0, cx = 0, cy = 0) => e.setAttribute("transform", `translate(${x} ${y})` + (r ? ` rotate(${r} ${cx} ${cy})` : "")), fade = (e, o) => e.setAttribute("opacity", o);
  const line = (e, a, b, c, d) => { e.setAttribute("x1", a); e.setAttribute("y1", b); e.setAttribute("x2", c); e.setAttribute("y2", d); };
  const STEP = "M57 31h31a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H57z";
  const LOGO = `<g data-p="step"><path fill="${GREEN}" d="${STEP}"/><path data-p="lit" fill="#fff" opacity="0" d="${STEP}"/></g><path fill="#fff" d="M43 47H12a6 6 0 0 0-6 6v10a6 6 0 0 0 6 6h31z"/><path fill="#fff" d="M45 8h10a6 6 0 0 1 6 6v72a6 6 0 0 1-6 6H45a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z"/>`;
  const bits = (k, n, tag) => `<g data-p="${k}">${tag.repeat(n)}</g>`;

  function puff(g, t, t0, x, y, w) {
    const a = t - t0;
    [...g.children].forEach((c, i) => { const u = clamp(a / .8); c.setAttribute("cx", x + (i / 11 * 2 - 1) * w * (.75 + .5 * out(u))); c.setAttribute("cy", y - 1 - rnd(i) * 6 * out(u)); c.setAttribute("r", 1.2 + 3 * rnd(i + 9) * out(u)); fade(c, a < 0 || a > .8 ? 0 : .6 * (1 - u)); });
  }
  function burst(g, t, t0, x, y, v, life) {
    const a = t - t0;
    [...g.children].forEach((c, i, l) => {
      if (a < 0 || a > life) return fade(c, 0);
      const d = i / l.length * 6.283 + rnd(i), s = v * (.5 + rnd(i + 5)), X = k => x + Math.cos(d) * s * k, Y = k => y + Math.sin(d) * s * k + 90 * k * k, b = Math.max(0, a - .04);
      line(c, X(b), Y(b), X(a), Y(a)); fade(c, 1 - a / life);
    });
  }

  const HTML = `<svg class="scaf" viewBox="-36 -20 178 116" role="img" aria-label="The Gradatim+ logo being repaired, with scaffolding around its step">
 <clipPath id="scaf-g"><rect x="-80" y="-80" width="300" height="172"/></clipPath><rect x="-36" y="92" width="178" height=".7" fill="#fff" opacity=".28"/><g data-p="all">${LOGO}
 <g data-p="hat"><path fill="${AMBER}" d="M36.5 5.5a13.5 13 0 0 1 27 0z"/><path fill="#ffd083" d="M47.5-8.6a2 2 0 0 1 2-1.6h1a2 2 0 0 1 2 1.6L53.5 5.500h-7z"/><rect x="32" y="4.5" width="36" height="4" rx="2" fill="#f0962a"/></g>
 <g clip-path="url(#scaf-g)"><g data-p="p1"><rect x="64.5" y="14" width="3" height="80" rx="1" fill="${STEEL}"/></g><g data-p="p2"><rect x="101.5" y="14" width="3" height="80" rx="1" fill="${STEEL}"/><g data-p="lamp"><circle data-p="glow" cx="103" cy="9" r="11" fill="${AMBER}" opacity=".3"/><path fill="${AMBER}" d="M99.5 13V9.500a3.5 3.5 0 0 1 7 0V13z"/><rect x="98.5" y="12.5" width="9" height="2.5" rx="1" fill="${DARK}"/></g></g></g>
 <g fill="none" stroke="${STEEL}" stroke-width="1.7" stroke-linecap="round">${["M66 90 103 56","M103 90 66 56","M61 20H108","M61 56.500H108"].map(d=>`<path data-p="br" pathLength="1" stroke-dasharray="1 2" d="${d}"/>`).join("")}</g>
 <line data-p="rope" stroke="#f3e3c2" stroke-width="1.3"/><g data-p="wheel"><circle cx="82" cy="20" r="4" fill="${DARK}" stroke="${STEEL}" stroke-width="1.5"/><path data-p="spin" stroke="${STEEL}" stroke-width="1.2" d="M79 20h6M82 17v6"/></g>
 <g data-p="plank"><rect x="60" y="53" width="49" height="4" rx="1" fill="#d79a5b"/><path stroke="#a86f38" stroke-width=".7" d="M65 55h14M84 55h19"/></g>
 <g data-p="hammer"><rect x="-1.5" y="0" width="3" height="27" rx="1.5" fill="#d79a5b"/><path fill="${STEEL}" d="M-7-4.500H5l4 2v4l-4 2H-7a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z"/></g>
 ${bits("d1", 12, '<circle r="1" fill="#dfe7f5" opacity="0"/>')}${bits("s1", 14, '<line stroke="#ffd98a" stroke-width="1" stroke-linecap="round" opacity="0"/>')}</g></svg>`;

  const LIFTS = [4.2, 4.95, 5.7], HITS = [7.5, 8.05, 8.6];
  function at(t, q, br) {
    const lift = LIFTS.reduce((s, k) => s + 13 * p(t, k, k + .55, back), 0), fell = drop(t, .9, 39), down = p(t, 10.4, 11.3), hit = [...HITS].reverse().find(h => t >= h) ?? 99;
    /* the step hangs 5 to the right until the hammer knocks it in */
    let push = 5 * p(t, 3.9, 4.2); HITS.forEach(h => push -= 5 / 3 * p(t, h, h + .07, out));
    move(q.step, push + (t < .9 ? jolt(t, .45, .9) : 0), fell - lift, t > .9 && t < 1.32 ? 9 * Math.sin((t - .9) / .42 * 3.14) : 0, 76, 42);
    puff(q.d1, t, 1.32, 76, 92, 22);
    move(q.p1, 0, 82 * (1 - p(t, 1.9, 2.5, back) + down)); move(q.p2, 0, 96 * (1 - p(t, 2.1, 2.75, back) + down));
    [2.6, 2.75, 2.9, 3.05].forEach((k, i) => { const u = p(t, k, k + .35) * (1 - p(t, 9.9 + i * .08, 10.25 + i * .08)); br[i].setAttribute("stroke-dashoffset", 1 - u); fade(br[i], u > 0 ? 1 : 0); });
    const r = show(t, 3.4, 9.7); fade(q.wheel, r); fade(q.rope, r); q.spin.setAttribute("transform", `rotate(${lift * 14} 82 20)`); line(q.rope, 82, 20, 82 + push, lerp(20, 31 + fell - lift, p(t, 3.5, 3.95)));
    move(q.plank, 60 * (1 - p(t, 6.4, 6.85, out)) + 60 * p(t, 9.5, 9.9, quad)); fade(q.plank, show(t, 6.4, 9.9));
    fade(q.glow, .42 * Math.pow(Math.max(0, Math.sin(t * 5)), 2));
    let swing = 0; HITS.forEach(h => swing = Math.max(swing, p(t, h - .4, h - .12) * (1 - p(t, h - .12, h, quad))));
    move(q.hammer, lerp(126, 106 + push, p(t, 6.8, 7.1, out)) + 16 * p(t, 8.8, 9.2, quad), 42, 42 * swing, 0, 27); fade(q.hammer, show(t, 6.8, 9.2));
    burst(q.s1, t, hit, 97, 42, 45, .35);
    move(q.hat, 0, drop(t, 3.1, 24) - 24 - 24 * p(t, 11.2, 11.6, quad), -20 * p(t, 11.2, 11.6), 50, 5); fade(q.hat, show(t, 3.1, 11.6));
    fade(q.lit, t < 8.6 ? 0 : .85 * Math.exp(-(t - 8.6) * 4)); move(q.all, 0, jolt(t, 1.32) + jolt(t, hit, .7));
  }

  /* called after every redraw: runs while the drawing is on the page, and carries on from the same moment if the page is redrawn */
  let run = 0, t0 = 0;
  function start(fresh) {
    cancelAnimationFrame(run); const el = document.querySelector("#view .scaf"); if (!el) return;
    const q = {}, br = []; el.querySelectorAll("[data-p]").forEach(e => { q[e.dataset.p] ??= e; if (e.dataset.p === "br") br.push(e); });
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return at(STILL, q, br);
    if (fresh || !t0) t0 = performance.now();
    const tick = now => { if (!el.isConnected) return; at(Math.max(0, now - t0) / 1000 % LOOP, q, br); run = requestAnimationFrame(tick); };
    tick(t0 > performance.now() ? t0 : performance.now());
  }
  return { HTML, start };
})();
