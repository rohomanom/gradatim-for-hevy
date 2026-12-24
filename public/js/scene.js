/* The scene behind the app (mountains or one of five others, chosen in Settings) and the way pages move over it: the camera, the big word behind the skyline, pages sliding in and out,
   swiping between tabs, and the first screen plus one-at-a-time blocks on Today, Workouts and Progress (class .rel).
   app.js draws the pages. Around each draw it calls leave() with where it's going, then page() with where it is. */
const Scene = (() => {
  const root = document.documentElement, $ = s => document.querySelector(s), view = $("#view"), cv = $("#scene"), ghost = $("#ghost"), plain = $("#bigw");
  const still = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

  /* ---------- where the camera looks on each page ---------- */
  /* x: which way you face, left to right across the tabs. z: picture height in screens. top: where the picture starts, in screens.
     home: 1 keeps the peaks bright, 0 fades to dark by ph. blur and dim are for pages with a lot to read. */
  const HERE = { x: 0, z: 1.16, top: .088, ph: .52, home: 1, blur: 0, dim: 1 }, SKY = { ...HERE, x: .06, top: .46, ph: .46, home: 0 }, FOREST = { z: 1.26, top: -.38, ph: 1.25, home: 0, blur: 1.6, dim: .55 };
  const CAM = { home: { ...HERE, x: -.115 }, today: { ...HERE, x: -.038 }, workouts: { ...HERE, x: .038 }, progress: { ...HERE, x: .115 }, settings: SKY, split: SKY, recovery: SKY, values: SKY, about: SKY, workout: { ...HERE, ...FOREST, x: .038 }, test: { ...HERE, ...FOREST, x: .115 }, setup: { ...HERE, ph: 1.1, home: 0, blur: 1.6, dim: .5 }, splash: { ...HERE, x: 0 } };
  const TABS = ["home", "today", "workouts", "progress"], REEL = TABS.slice(1), ORDER = [...TABS, "workout", "test", "settings", "split", "recovery", "values", "about"], LIVE = [...ORDER, "checkin"];
  let cur = "", cam = { ...CAM.home }, from = null, to = null, t0 = 0, scr = 0, seen = null, dragX = 0, name = "";

  /* ---------- drawing it ---------- */
  const FS = `#version 300 es
precision highp float;uniform sampler2D S,M,K,W,V;uniform vec4 N;uniform vec2 R,J;uniform vec3 G,I;uniform float O,C,X,T,Z,P,F,H,B,D,Q;out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fog(vec2 p){return n(p)*.55+n(p*2.1+7.3)*.3+n(p*4.3+3.1)*.15;}
float ramp(float y){return y<.22?mix(.30,.05,y/.22):y<.52?mix(.05,.45,(y-.22)/.3):y<.76?mix(.45,.86,(y-.52)/.24):mix(.86,1.,min(1.,(y-.76)/.24));}
float word(sampler2D t,vec2 p,float g){vec2 q=(p*g+vec2(20.,400.))/vec2(2048.,512.);return texture(t,q).a*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);}
void main(){vec2 f0=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),s=f0/R;float a=R.x/R.y/.5625,z=max(Z,a*1.16);
vec2 u=vec2(0.,(s.y-P+(z-Z)*.2)/z);float e=.5-.5*a/z-.004,near=smoothstep(.3,.95,u.y);u.x=.5+(s.x-.5)*a/z+clamp(.012+X*(.72+.5*near),-e,e);
vec3 c=textureLod(S,clamp(u,vec2(.002),vec2(.998)),max(B,6.*(1.-smoothstep(0.,.12,u.y)))).rgb;
float m=texture(M,clamp(u,0.,1.)).r*step(0.,u.y),f=fog(vec2(u.x*6.+T*.075,u.y*34.+T*.01))*.6+fog(vec2(u.x*10.-T*.05,u.y*52.))*.4;
c+=m*clamp((f-.5)*.62+.03,-.06,.19)*I;c*=D;
float k=ramp(s.y/max(F-Q,.1)),b=smoothstep(.52,.84,s.y)*.84,t=max(0.,(.22-s.y)/.22)*.38;
c=mix(c,G,max(mix(k,1.-(1.-b)*(1.-t),H),smoothstep(.9,.975,s.y)));
if(N.w>.002){vec2 p=(f0-N.xy)/N.z;float y=u.y<0.?1.:texture(K,clamp(u,0.,1.)).r;c=mix(c,vec3(1),mix(word(W,p,J.x),word(V,p,J.y),C)*N.w*mix(1.,y,O));}
c+=(h(gl_FragCoord.xy)-.5)/255.;o=vec4(c,1);}`;
  const U = {}, tex = [];
  /* How each scene tints its mist. Its dark tone is --night in app.css, and its pictures are img/<name>.jpg, <name>-mist.jpg (where mist drifts) and <name>-sky.png (white is sky, so the big word goes behind the rest). */
  const TINT = { mountain: [.92, 1, 1.1], coast: [.95, 1, 1.06], forest: [.96, 1.02, .98], desert: [1.12, .94, .9], arctic: [.86, 1.04, 1.06], autumn: [1.1, .95, .92] };
  let gl = null, prog = null, ready = false, stale = true, last = 0, place = "", asked = 0, ticking = false;
  const bend = () => { for (const [k, v] of [["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["MIN_FILTER", "LINEAR_MIPMAP_LINEAR"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]); };
  const put = (unit, src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[unit] = tex[unit] || gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); bend(); };
  const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  /* The styles show a still of the same picture until this has loaded, and for good if it can't. Only the chosen scene is loaded.
     Setup shows no scene, so nothing loads until it's over. */
  function begin() {
    gl = cv.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!gl) throw 0;
    prog = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}"], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(prog, x); }
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw 0;
    gl.useProgram(prog); for (const k of "SMKWVNRJOCXTZPFHBDQGI") U[k] = gl.getUniformLocation(prog, k);
    "SMKWV".split("").forEach((q, i) => gl.uniform1i(U[q], i));
  }
  async function wake() {
    const k = root.dataset.bg, me = ++asked; if (gl === false || cur === "setup" || !TINT[k]) return; if (place === k && ready) return;
    const from = performance.now(), swap = ready; ready = false; show();
    try {
      const get = ["", "-mist", "-sky"].map((x, i) => picture(`img/${k}${x}.${i === 2 ? "png" : "jpg"}`)); if (!gl) begin();
      const got = await Promise.all(get); await document.fonts.load("600 400px Sora").catch(() => {});
      /* the old scene fades out before its pictures are replaced */
      if (swap) await new Promise(r => setTimeout(r, Math.max(0, 420 - performance.now() + from)));
      if (me !== asked || !gl || gl.isContextLost()) return;
      got.forEach((x, i) => put(i, x)); place = k;
      const n = getComputedStyle(root).getPropertyValue("--night").trim(); gl.uniform3f(U.G, ...[1, 3, 5].map(i => parseInt(n.slice(i, i + 2), 16) / 255)); gl.uniform3f(U.I, ...TINT[k]);
      spelt = ""; spell(name); if (!wt) word = cur === "today" && name && !deep() ? big() : { ...word, a: 0 }; ready = stale = true; if (rising) dawn(); draw(performance.now()); show(); if (!ticking) { ticking = true; requestAnimationFrame(tick); }
    } catch (e) { if (me === asked) { ready = false; if (!prog || !gl) gl = false; show(); } }
  }
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); ready = false; show(); });
  cv.addEventListener("webglcontextrestored", () => { gl = prog = null; tex.length = 0; place = ""; wake(); });
  const live = () => ready && cur !== "setup";
  const show = () => { cv.classList.toggle("on", live()); plain.classList.toggle("on", !live() && cur === "today" && !!name); plain.textContent = name; };

  /* ---------- the big word ---------- */
  /* Drawn into two pictures the scene can put behind the peaks: the whole name for when it's small, and its first letters sharply for when it's big.
     x and y: where it starts and the line it stands on. f: letter size. a: how solid. o: 1 is behind the mountains. c: 1 is the sharp picture. */
  const wc = document.createElement("canvas"), wx = wc.getContext("2d"); wc.width = 2048; wc.height = 512;
  let spelt = "", wide = 1, sizes = [400, 400], word = { x: 0, y: 0, f: 60, a: 0, o: 0, c: 0 }, wt = null;
  function spell(t) {
    if (!gl || !t || t === spelt) return; spelt = t;
    const font = f => { wx.font = `600 ${f}px Sora, sans-serif`; if ("letterSpacing" in wx) wx.letterSpacing = -.02 * f + "px"; };
    font(400); wide = wx.measureText(t).width / 400; sizes = [Math.min(400, 1980 / wide), 400];
    sizes.forEach((f, i) => { wx.clearRect(0, 0, 2048, 512); font(f); wx.fillStyle = "#fff"; wx.fillText(t, 20, 400); put(3 + i, wc); });
  }
  const big = () => { const f = Math.min(innerWidth * .84, innerHeight * .41, 560); return { x: Math.max(0, innerWidth / 2 - 420) - f * .045, y: innerHeight * .418, f, a: .27, o: 1, c: 1 }; };
  const off = (b, way) => ({ ...b, x: way > 0 ? innerWidth * 1.05 : -wide * b.f - 20 });
  const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2, out = x => 1 - (1 - x) ** 3, step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const move = (b, ms, then, ez = ease) => { wt = { a: { ...word }, b, t: performance.now(), ms: still() ? 1 : ms, then, ez }; };
  const enter = way => { spell(name); const b = big(); word = off(b, way); move(b, 900, null, out); }, exit = (way, then) => move(off({ ...word }, -way), 380, then, x => x * x);
  /* where today's workout stands on Home, so the word can leave from there and come back to it */
  function spot(b) {
    if (!b) return null;
    const m = document.createElement("i"); m.style.cssText = "display:inline-block;width:0;height:0"; b.prepend(m); const y = m.getBoundingClientRect().bottom; m.remove();
    return { x: b.getBoundingClientRect().left, y, f: parseFloat(getComputedStyle(b).fontSize), a: 1, o: 0, c: 0 };
  }

  const mix = (a, b, x) => { const r = {}; for (const k in a) r[k] = a[k] + (b[k] - a[k]) * x; return r; };
  function draw(now) {
    const d = Math.min(devicePixelRatio || 1, 1.75), w = Math.round(innerWidth * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    if (to) { const x = Math.min(1, (now - t0) / 1100); cam = mix(from, to, ease(Math.max(0, x))); if (x === 1) to = null; }
    if (wt) {
      const x = Math.max(0, Math.min(1, (now - wt.t) / wt.ms)), e = wt.ez(x), A = wt.a, B = wt.b; for (const k in B) word[k] = A[k] + (B[k] - A[k]) * e;
      if (A.o !== B.o) { word.o = B.o > A.o ? step(.5, .92, x) : 1 - step(.1, .5, x); word.a = B.a < A.a ? A.a + (B.a - A.a) * step(.1, .95, x) : A.a + (B.a - A.a) * step(.4, 1, x); }
      if (x === 1) { const f = wt.then; wt = null; if (f) f(); }
    }
    const quiet = still(), t = quiet ? 0 : now / 1000 % 3600, br = quiet ? 0 : .5 - .5 * Math.cos(t * Math.PI / 9), rel = REEL.includes(cur);
    scr += (scrollY / innerHeight - scr) * (quiet ? 1 : .35); if (Math.abs(scrollY / innerHeight - scr) < .0004) scr = scrollY / innerHeight;
    const s = rel ? step(0, 1, scr * innerHeight / span) : 0, par = rel ? 0 : Math.min(scr, 1.5), q = s ? mix(cam, { ...FOREST, x: cam.x }, s) : { ...cam }; q.x -= dragX / innerWidth * .077; seen = q;
    const z = q.z * (1 + .035 * br); gl.viewport(0, 0, w, h); gl.uniform2f(U.R, w, h); gl.uniform2f(U.J, ...sizes);
    for (const [k, v] of [["T", t], ["Z", z], ["P", q.top - (z - q.z) * .35 - par * .18], ["F", q.ph], ["X", q.x], ["H", q.home], ["B", q.blur], ["D", q.dim], ["Q", par * .7 * (1 - q.home)], ["O", word.o], ["C", word.c]]) gl.uniform1f(U[k], v);
    gl.uniform4f(U.N, (word.x + dragX * .5) * d, (word.y + (q.top - cam.top) * innerHeight * 1.15) * d, word.f * d, word.a * (1 - step(.2, .9, s))); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /* Drifting mist needs 25 frames a second; a glide or a swipe gets every frame. Nothing is drawn while the app is hidden or something covers it. */
  function tick(now) {
    if (!ready) return void (ticking = false); requestAnimationFrame(tick); if (document.hidden || !live()) return;
    if (!(stale || to || wt || dragX || Math.abs(scrollY / innerHeight - scr) >= .0004)) { if (now - last < 40 || still() || $("dialog[open],.lg,.intro")) return; }
    last = now; stale = false; draw(now);
  }

  /* ---------- the first screen, then blocks that snap past one at a time ---------- */
  /* stops: where the page may rest, as [from, to]. Only something taller than the screen has any distance between them. */
  let items = [], mids = [], stops = [], mid = 0, room = 1, span = 1;
  const RO = new ResizeObserver(() => measure());
  function reel() { const l = [...view.querySelectorAll(".blks>.glass")]; if (l.length !== items.length || l.some((x, i) => x !== items[i])) { RO.disconnect(); items = l; items.forEach(x => RO.observe(x)); } measure(); }
  /* loose: the block a finger is pulling away from. The phone would pull it back, so it stops snapping until the page is at rest again. */
  let loose = -1;
  const snaps = () => items.forEach((x, i) => x.style.scrollSnapAlign = i && i !== loose && x.offsetHeight <= room ? "center" : "none");
  function measure() {
    if (!items.length) { span = 1; return; }
    const c = getComputedStyle(root), a = parseFloat(c.scrollPaddingTop) || 0, b = parseFloat(c.scrollPaddingBottom) || 0; mid = (a + innerHeight - b) / 2; room = innerHeight - a - b;
    const over = view.querySelector(".hero").offsetHeight - innerHeight;
    snaps();
    mids = items.map(x => { let y = 0, e = x; while (e) { y += e.offsetTop; e = e.offsetParent; } return y + x.offsetHeight / 2; });
    const most = root.scrollHeight - innerHeight;
    stops = [[0, over > 4 ? over : 0], ...items.map((x, i) => { const g = Math.max(0, x.offsetHeight - room) / 2; return [mids[i] - mid - g, mids[i] - mid + g].map(y => Math.min(y, most)); })];
    span = Math.max(1, items[0].offsetHeight > room ? mids[0] - items[0].offsetHeight / 2 - a : mids[0] - mid); turn();
  }
  function turn() {
    root.classList.toggle("down", scrollY > 8); if (!items.length) return;
    let k = 0, best = 1e9; const flat = still();
    items.forEach((x, i) => {
      const g = mids[i] - scrollY - mid, d = Math.sign(g) * Math.max(0, Math.abs(g) - Math.max(0, (x.offsetHeight - room) / 2)) / x.offsetHeight, a = Math.abs(d); if (a < best) { best = a; k = i; }
      x.style.transform = flat || a < .002 ? "" : `perspective(900px) rotateX(${(-Math.max(-1, Math.min(1, d)) * 14).toFixed(2)}deg) scale(${(1 - .1 * Math.min(1, a)).toFixed(3)})`; x.style.opacity = (1 - .62 * Math.min(1, a)).toFixed(2);
    });
    const s = Math.min(1, scrollY / span), bar = view.querySelector(".shd"), hero = view.querySelector(".hero"), nth = view.querySelector("#nth"); if (!bar) return;
    bar.style.opacity = step(.6, 1, s); bar.inert = s < .6; const t = `${k + 1} of ${items.length}`; if (nth.textContent !== t) nth.textContent = t;
    hero.style.opacity = (1 - step(.15, .75, s)).toFixed(2); plain.style.opacity = 1 - step(.2, .9, s);
  }
  const deep = () => scrollY > 40;
  addEventListener("scroll", turn, { passive: true });
  addEventListener("resize", () => { stale = true; measure(); if (cur === "today" && !wt && word.a) word = big(); });

  /* ---------- pages sliding in and out ---------- */
  /* The header is drawn in the same place on every page and never animates, and neither does the white button (.wb), only its words. */
  const LEAD = "h1,.fires,.hd,.phl.up";
  const parts = n => { const l = n.matches(".rel") ? [...n.querySelectorAll(".hero>:not(.top,.low),.low>*,.blks>*"), ...n.querySelectorAll(".shd")] : [...n.children].flatMap(x => x.matches(".pick") ? [...x.children] : [x]); return l.filter(x => !x.matches(".top,.wb") && x.getBoundingClientRect().top < innerHeight && x.getBoundingClientRect().bottom > 0); };
  const slide = (x, far, up, into, wait = 0) => { const m = up ? `translateY(${-up * Math.abs(far) * .6}px)` : `translateX(${far}px)`, o = getComputedStyle(x).opacity, a = { opacity: 0, transform: m }, b = { opacity: o, transform: "none" }, lead = x.matches(LEAD); return x.animate(into ? [a, b] : [b, a], { duration: into ? lead ? 700 : 620 : 200, delay: into && !lead ? 60 + wait : 0, fill: into ? "backwards" : "forwards", easing: into ? "cubic-bezier(.22,1,.36,1)" : "cubic-bezier(.5,0,.9,.6)" }); };
  let gone = null, goneT = 0, stepK = "", stepN = 0, rising = false;
  /* setup is over: the scene appears for the first time, and the camera comes down out of the sky to it */
  function dawn() { rising = false; root.classList.add("dawn"); setTimeout(() => root.classList.remove("dawn"), 1800); if (still()) return; to = { ...(CAM[cur] || CAM.home) }; cam = from = { ...to, top: to.top + .3 }; t0 = performance.now(); }
  /* one step of setup to the next */
  function steps(now) {
    const n = now.querySelectorAll(".walk .on").length, k = [n, ...[...now.querySelectorAll("h1,p.step")].map(x => x.textContent)].join(), way = n < stepN ? -1 : 1, was = stepK; stepK = k; stepN = n;
    if (was && was !== k && !still()) [...now.children].filter(x => !x.matches(".top,.prog,.nx")).forEach(x => slide(x, way * (x.matches(LEAD) ? innerWidth * .4 : 46), 0, true));
  }
  /* the page on screen is about to be replaced: keep it for a moment so it can slide away */
  function leave(next) {
    const old = view.firstElementChild; gone = null; clear(); if (!old || next === cur || !LIVE.includes(cur) || !LIVE.includes(next)) return;
    const b = old.querySelector(".wb"); gone = { deep: deep(), spot: cur === "home" && spot(old.querySelector(".nmz .on")), flat: !!b && scrollY < 4 };
    if (still() || document.hidden) return;
    const sl = [...old.querySelectorAll(".wkd,.wad,.chips,.sides,#wh")].map(e => [e, e.scrollLeft, e.scrollTop]); gone.old = old; old.inert = true; old.style.top = -scrollY + "px"; ghost.append(old); sl.forEach(([e, x, y]) => { e.scrollLeft = x; e.scrollTop = y; });
  }
  function clear() { clearTimeout(goneT); ghost.replaceChildren(); }
  function page(key, called = "") {
    const was = cur, now = view.firstElementChild, before = name; cur = key; reel(); if (key === "setup" && now) steps(now); else stepK = "";
    if (key === was) {
      if (key === "today" && called !== name) { const way = 1; name = called; if (live() && !deep() && before) exit(way, () => name ? enter(way) : word.a = 0); else { spell(name); if (name) word = big(); } show(); }
      return;
    }
    root.dataset.pg = key; base = scrollY; name = key === "today" ? called : name; scr = scrollY / innerHeight; dragX = 0; stale = true;
    const g = gone || {}, quick = !gone || still(), up = key === "settings" && TABS.includes(was) ? 1 : was === "settings" && TABS.includes(key) ? -1 : 0, way = Math.sign(ORDER.indexOf(key) - ORDER.indexOf(was)) || 1, dark = key === "checkin" || was === "checkin";
    from = { ...(seen || cam) }; to = { ...(key === "checkin" ? { ...(CAM[was] && LIVE.includes(was) ? CAM[was] : CAM.home), dim: .44 } : CAM[key] || CAM.setup) }; t0 = performance.now(); if (quick) { cam = { ...to }; to = null; }
    if (live()) {
      if (g.deep) { word.a = 0; wt = null; }
      if (key === "today" && !name) word.a = 0;
      else if (key === "today" && quick) { spell(name); word = big(); wt = null; }
      else if (key === "today" && g.spot) { spell(name); word = g.spot; move(big(), 1250); }
      else if (key === "today") enter(way);
      else if (was === "today" && key === "home" && !g.deep && !quick && word.a) {
        const b = now.querySelector(".nmz .on"), to = spot(b), back = () => { if (b) b.style.opacity = ""; };
        if (to && b.textContent === name) { b.style.opacity = 0; setTimeout(back, 1100); move(to, 950, () => { back(); word.a = 0; }); } else exit(way, () => word.a = 0);
      } else if (was === "today" && word.a && !quick) exit(way, () => word.a = 0);
      else { word.a = 0; wt = null; }
    }
    if (was === "setup") { rising = true; if (ready && place === root.dataset.bg) dawn(); else wake(); }
    show(); if (was === "setup" && !still() && now) parts(now).forEach(x => slide(x, 46, 0, true, 250)); if (quick || !now) return;
    /* the growing word starts where Today's name goes, so that waits for it to clear */
    const grow = key === "today" && !!g.spot && live();
    const old = g.old, wb = now.querySelector(".wb"), wo = old && old.querySelector(".wb");
    if (dark) now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" }); else parts(now).forEach(x => slide(x, way * (x.matches(LEAD) && !x.closest(".low") ? innerWidth * .55 : 46), up, true, grow ? 380 : 0));
    if (wb && !dark) (g.flat && wo ? wb.firstElementChild : wb).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, fill: "backwards" });
    if (!old) return;
    const t = old.querySelector(".top"); if (t && !dark && !g.deep) t.style.visibility = "hidden";
    if (g.spot && live()) old.querySelector(".nmz .on").style.opacity = 0;
    if (dark) old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
    else { parts(old).forEach(x => slide(x, -way * (x.matches(LEAD) ? innerWidth * .35 : 26), -up, false)); if (wo) wb && g.flat ? wo.style.visibility = "hidden" : wo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }); }
    goneT = setTimeout(clear, 210);
  }
  /* a choice made on the page slides in from the side it came from */
  const nudge = (el, way) => { if (el && !still()) [...el.children].filter(x => !x.matches(".wb")).forEach(x => x.animate([{ transform: `translateX(${(x.matches(".nmz") ? 60 : 16) * way}px)`, opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" })); };

  /* ---------- swiping ---------- */
  /* Across the workout names on Home changes the workout. Anywhere else on a tab's first screen turns to the next tab. */
  let grab = null, moved = false, choose = () => {}, backT = 0;
  const pull = x => { dragX = x; const n = view.firstElementChild; if (n) (n.matches(".rel") ? [...n.querySelectorAll(".hero>:not(.top,.low),.low>:not(.wb)")] : [...n.querySelectorAll(":scope>:not(.top,.pick),.pick>:not(.wb)")]).forEach(e => e.style.translate = x ? `${(x * (e.matches(LEAD) ? .5 : .32)).toFixed(1)}px` : ""); };
  const slides = e => { for (; e && e !== view; e = e.parentElement) if (e.scrollWidth > e.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true; return false; };
  const settle = () => { const x0 = dragX, t = performance.now(), id = ++backT; if (x0) (function f(n) { if (id !== backT) return; const k = Math.min(1, Math.max(0, (n - t) / 320)); pull(k < 1 ? x0 * (1 - k) ** 3 : 0); if (k < 1) requestAnimationFrame(f); })(t); };
  const next = dx => TABS[TABS.indexOf(cur) + (dx < 0 ? 1 : -1)];
  document.addEventListener("pointerdown", e => {
    moved = false; grab = null; if (!e.isPrimary || e.button || !TABS.includes(cur) || scrollY > 8 || $("dialog[open]") || e.target.closest("nav,.rcb,.svb,.bub,.lg,.intro") || e.clientX < 20 || e.clientX > innerWidth - 20) return;
    const names = !!e.target.closest(".nmz"); if (!names && slides(e.target)) return;
    backT++; grab = { x: e.clientX, y: e.clientY, t: e.timeStamp, names, on: false };
  });
  addEventListener("pointermove", e => {
    if (!grab || !e.isPrimary) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { grab = null; return settle(); } if (Math.abs(dx) < 8) return; grab.on = moved = true; }
    if (!grab.names && !still()) pull(next(dx) ? dx : dx * .25);
  });
  addEventListener("pointerup", e => {
    const g = grab; grab = null; if (!g || !e.isPrimary) return; if (!g.on) return settle(); setTimeout(() => moved = false, 60);
    const dx = e.clientX - g.x, quick = Math.abs(dx) / Math.max(1, e.timeStamp - g.t) > .45 && Math.abs(dx) > 24;
    if (g.names) { if (Math.abs(dx) > 36) choose(dx < 0 ? 1 : -1); return; }
    const n = next(dx); if (n && (quick || Math.abs(dx) > innerWidth * .24)) { word.x += dragX * .5; location.hash = "#" + n; } else settle();
  });
  addEventListener("pointercancel", () => { if (grab) { grab = null; settle(); } });
  document.addEventListener("dragstart", e => { if (e.target.closest && e.target.closest(".home,.hero")) e.preventDefault(); });
  /* letting go of a swipe over a link or button isn't a tap */
  document.addEventListener("click", e => { if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener("click", e => {
    const soft = { behavior: still() ? "auto" : "smooth" }; if (!e.target.closest) return;
    if (e.target.closest("#cue")) scrollTo({ top: span, ...soft });
    else { const a = e.target.closest("nav a[aria-current]"); if (a && a.hash === location.hash && scrollY) scrollTo({ top: 0, ...soft }); }
  });
  /* Coming to rest. Phones snap short blocks into place themselves. The first screen, the first block and any block taller than the screen are left to
     settle(): the first two are too far apart for the phone's own snapping, which always fell back, and a tall block has to scroll freely. */
  let held = false, base = 0, idle = 0;
  const wait = () => { clearTimeout(idle); if (!held && items.length) idle = setTimeout(rest, 130); };
  function rest() {
    const y = scrollY, S = stops, i = S.findIndex(s => y <= s[1] + 2), hi = S[i], lo = S[i - 1], from = base; base = y;
    if (held || !items.length) return;
    if (!hi || !lo || y >= hi[0] - 2) { loose = -1; return snaps(); }
    if ($("dialog[open]")) return;
    /* a clear move goes on to the next stop. Someone who was part way through a tall block has to go further, so running past its last line isn't leaving it. */
    const need = (s, edge) => s[1] > s[0] && Math.abs(from - edge) > 8 ? Math.min(160, (hi[0] - lo[1]) / 2) : 50, on = y > from ? y - lo[1] > need(lo, lo[1]) : hi[0] - y <= need(hi, hi[0]);
    base = on ? hi[0] : lo[1]; scrollTo({ top: base, behavior: still() ? "auto" : "smooth" });
  }
  addEventListener("scroll", wait, { passive: true });
  addEventListener("touchstart", () => { held = true; clearTimeout(idle); base = scrollY; loose = stops.findIndex(s => base >= s[0] - 2 && base <= s[1] + 2) - 1; if (loose > 0) snaps(); }, { passive: true });
  for (const k of ["touchend", "touchcancel"]) addEventListener(k, e => { held = e.touches.length > 0; wait(); }, { passive: true });
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  return { leave, page, reel, turn, nudge, wake: () => { wake(); stale = true; show(); }, swipe: f => { choose = f; } };
})();
