/* The recaps themselves: full-screen animated slides, carried over from Ben's health hub, less the slides that need food, sleep or steps, which Hevy doesn't have.
   Loaded by recaps.js the first time one is needed. play(r, G, closed) shows recap r from the numbers in G (recap-data.js); swap(G) changes the numbers while it's open; slides(G) only draws.
   A slide is {c: [glow, glow, background], h: html}. Anything a person typed goes through esc(). */
const RecapSlides = (() => {
  const CSS = `:host{all:initial;position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:#05080f;color:#fff;font:400 16px/1.45 "DM Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow:hidden}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
#story{position:relative;width:100%;max-width:430px;height:100%;max-height:900px;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:none;background:var(--night)}
@media(min-width:480px){#story{border-radius:36px}}
/* the scene chosen in Settings, turning a little with every slide, darkened under a wash of the slide's own colour */
.scn{position:absolute;left:0;top:0;height:125%;min-width:122%;aspect-ratio:9/16;background:var(--pic) 50% 0/cover;transform:translateX(calc(var(--at)*-17%));transition:transform 1.2s cubic-bezier(.3,.1,.2,1)}
.glow{position:absolute;inset:0;background:radial-gradient(110% 46% at 88% -4%,color-mix(in srgb,var(--a) 50%,transparent),transparent 76%),radial-gradient(80% 40% at 0 78%,color-mix(in srgb,var(--b) 26%,transparent),transparent 74%),linear-gradient(color-mix(in srgb,var(--night) 66%,transparent),color-mix(in srgb,var(--night) 84%,transparent) 46%,color-mix(in srgb,var(--night) 95%,transparent) 78%)}
.open .glow{background:radial-gradient(110% 40% at 88% -4%,color-mix(in srgb,var(--a) 34%,transparent),transparent 76%),linear-gradient(color-mix(in srgb,var(--night) 34%,transparent),color-mix(in srgb,var(--night) 26%,transparent) 40%,color-mix(in srgb,var(--night) 90%,transparent) 76%)}
.pg{position:absolute;z-index:4;top:calc(14px + env(safe-area-inset-top));left:16px;right:16px;display:flex;gap:4px}
.pg i{flex:1;height:3px;border-radius:9px;background:rgba(255,255,255,.32);overflow:hidden}
.pg i:after{content:"";display:block;height:100%;background:#fff;transform:scaleX(0);transform-origin:left}
.pg i.done:after{transform:none}.pg i.now:after{animation:fill var(--dur) linear forwards}
@keyframes fill{to{transform:none}}
.hold *,.hold *:after,.hold *:before{animation-play-state:paused!important}
#x{position:absolute;z-index:5;top:calc(22px + env(safe-area-inset-top));right:8px;width:44px;height:44px;border:0;background:none;color:#fff;font-size:28px;line-height:1;cursor:pointer}
.sl{position:absolute;inset:0;display:flex;flex-direction:column;padding:calc(36px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom))}
.hd{display:flex;align-items:center;gap:12px;height:56px;margin-bottom:12px}
.ic{width:48px;height:48px;border-radius:50%;background:color-mix(in srgb,var(--a) 30%,var(--night));border:1.5px solid var(--a);display:grid;place-items:center;animation:pop .6s cubic-bezier(.2,1.6,.4,1) both}
.ic svg{width:30px;height:30px}
svg.i{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.hd b{font:600 17px "DM Sans",system-ui}
@keyframes pop{from{transform:scale(0) rotate(-25deg)}}
h1{font:700 clamp(32px,10vw,42px)/1.08 Sora,system-ui;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance;animation:up .55s .1s both}
@keyframes up{from{opacity:0;transform:translateY(22px)}}
.u{animation:up .55s var(--d,.25s) both}
.sub{font-size:16.5px;opacity:.94;margin:0}
.tr{display:inline-flex;align-items:center;gap:7px;align-self:flex-start;border-radius:99px;padding:6px 13px 6px 7px;font:600 14.5px "DM Sans",system-ui;background:rgba(5,10,30,.62);margin:0 0 12px;animation:pop2 .5s .45s cubic-bezier(.2,1.5,.4,1) both}
@keyframes pop2{from{opacity:0;transform:scale(.4)}}
.m{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#071226}.m svg{width:15px;height:15px;stroke-width:3}
.up{--k:#5ff0ae}.ok{--k:#8fd0ff}.dn{--k:#ffb35c}.m{background:var(--k)}
.up .m svg{animation:nu 1.3s ease-in-out infinite}.dn .m svg{animation:nd 1.3s ease-in-out infinite}
@keyframes nu{50%{transform:translateY(-2.5px)}}@keyframes nd{50%{transform:translateY(2.5px)}}
.fill{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;gap:12px;padding-top:10px}
.box{border-top:1px solid rgba(255,255,255,.22);padding:13px 0 3px}
.box>p{margin:0 0 6px;font:600 14px "DM Sans",system-ui}
.ln{display:block;width:100%;height:auto;overflow:visible}
.ln text{fill:#fff;font:600 13px "DM Sans",system-ui}.ln text{paint-order:stroke;stroke:rgba(5,10,30,.55);stroke-width:3px;stroke-linejoin:round}.ln .ax{stroke:none;font-weight:500;opacity:.8;font-size:12px}
.ln .p{fill:none;stroke:#fff;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;animation:draw 1.5s .5s ease-out both}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.ln .ar{animation:fade .8s 1.4s both}@keyframes fade{from{opacity:0}}
.ln .dot{transform-box:fill-box;transform-origin:center;animation:pop2 .5s 1.8s cubic-bezier(.2,1.8,.4,1) both}
.ln .ping{transform-box:fill-box;transform-origin:center;animation:ping 1.6s 2.2s ease-out infinite both}
@keyframes ping{from{opacity:.7;transform:scale(1)}to{opacity:0;transform:scale(3.2)}}
.wk{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;font:500 13px "DM Sans",system-ui}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes wide{from{transform:scaleX(0)}}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.st{border-top:1px solid rgba(255,255,255,.22);padding:11px 0 2px;display:grid;gap:2px;align-content:start;animation:up .5s calc(.7s + var(--n,0)*.12s) both}
.st b{font:700 18px Sora,system-ui;white-space:nowrap}.st>span{font-size:13px;line-height:1.25}.st .m{width:20px;height:20px;margin-bottom:4px}.st .m svg{width:12px;height:12px}
.foot{margin:0;font-size:13px;opacity:.75;text-align:center}
.ti{display:grid;place-items:center;border-radius:50%;width:100%;max-width:44px;aspect-ratio:1;margin:0 auto 4px;color:var(--w);border:2px solid var(--w);background:rgba(8,14,38,.78);animation:pop .5s calc(.35s + var(--n)*.1s) cubic-bezier(.2,1.7,.4,1) both}.ti svg{width:76%;height:76%;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ti.off{border:2px dashed rgba(255,255,255,.4);background:none;animation:none}
.sp{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;text-align:center;font:500 13px "DM Sans",system-ui}.wr{position:relative;display:block;width:44px;margin:0 auto}.wr .m{position:absolute;right:-5px;bottom:-1px;width:19px;height:19px;font:700 13px Sora,system-ui;animation:pop2 .4s calc(.8s + var(--n)*.12s) both}.wr .m svg{width:11px;height:11px}
.ti.mi{color:#fff;border:2px dashed var(--k);animation:pop .5s .6s both,nudge 1.8s 1.6s ease-in-out infinite}@keyframes nudge{0%,60%,100%{transform:none}70%{transform:rotate(-11deg)}80%{transform:rotate(10deg)}90%{transform:rotate(-5deg)}}
.ms{margin-top:8px;font:600 14.5px "DM Sans",system-ui;color:#ffd09a}
@media(max-height:740px){#s .gp{padding:8px 0}#s .gp h2{margin-bottom:6px}#s .gp li{font-size:13px;padding:4px 8px 4px 6px;gap:4px}#s .gp li svg{width:14px;height:14px}.hd+h1.one{font-size:26px!important}}
.pbs{display:grid}.pbs .box{display:flex;align-items:center;gap:12px;padding:10px 0}.pbs .box>div{flex:1}.pbs b{display:block;font:600 16px Sora,system-ui}.pbs .box div>span{font-size:14px;opacity:.9}.pbs em{font:700 18px Sora,system-ui;white-space:nowrap}.mm{width:38px;flex:none}
.pb{height:9px;border-radius:9px;overflow:hidden;background:rgba(255,255,255,.24)}.pb i{display:block;height:100%;width:var(--w);border-radius:9px;background:#fff;transform-origin:left;animation:wide 1s calc(var(--d,.3s) + .4s) cubic-bezier(.3,.8,.4,1) both}
.sk{display:grid;justify-items:center;text-align:center;gap:3px;padding:12px 0}.crd{border:0;border-radius:22px;padding:14px}.fw{height:72px;display:grid;align-items:end;justify-items:center}.fw svg{display:block;overflow:visible;filter:drop-shadow(0 0 10px var(--f))}
.fl{transform-box:fill-box;transform-origin:50% 100%;animation:flick 1.1s ease-in-out infinite alternate}.fl.in{animation-duration:.7s}@keyframes flick{0%{transform:scale(1,.94) skewX(-3deg)}50%{transform:scale(.95,1.05) skewX(3deg)}100%{transform:scale(1.03,.98) skewX(-1deg)}}
.nb{font:700 26px/1.15 Sora,system-ui}.nb small{font:600 14px Sora,system-ui}.nm{display:flex;align-items:center;gap:5px;font:600 14px "DM Sans",system-ui}.nm svg{width:16px;height:16px}.sk .pb{width:100%;margin:6px 0 2px}.sk .nt{font-size:13px;opacity:.9}
.fly{position:relative;flex:1;min-height:0}.fly div{position:absolute;left:var(--l);top:var(--t);width:var(--s);aspect-ratio:1;border-radius:30%;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.34);display:grid;place-items:center;animation:pop .7s var(--d) cubic-bezier(.2,1.5,.4,1) both}
.fly svg{width:56%;height:56%;animation:bob 2.6s var(--d) ease-in-out infinite alternate}@keyframes bob{from{transform:translateY(-5px) rotate(-7deg)}to{transform:translateY(5px) rotate(7deg)}}
.medal{align-self:center;margin:auto;width:min(76%,34vh)}.medal svg{display:block;width:100%;overflow:visible}
.medal .stem{stroke-dasharray:1;animation:draw 1.1s .1s ease-out both}.medal .leaf{animation:leaf .5s calc(.25s + var(--n)*.12s) cubic-bezier(.2,1.7,.4,1) both}@keyframes leaf{from{transform:scale(0)}}
.lp,.ls{transform-box:fill-box;transform-origin:center;animation:pop2 .6s 1.1s cubic-bezier(.2,1.8,.4,1) both}.ls{animation:lstar .8s 1.4s cubic-bezier(.2,1.6,.4,1) both,bob 2.4s 2.2s ease-in-out infinite alternate}@keyframes lstar{from{transform:scale(0) rotate(-180deg)}}
.sway{transform-origin:100px 180px;animation:sway 3.5s 1.8s ease-in-out infinite}@keyframes sway{25%{transform:rotate(1.6deg)}75%{transform:rotate(-1.6deg)}}
.tw{transform-box:fill-box;transform-origin:center;animation:twk 2.2s var(--d) ease-in-out infinite both}@keyframes twk{0%,100%{transform:scale(0);opacity:0}50%{transform:none;opacity:1}}
.cf{position:absolute;inset:0;pointer-events:none;overflow:hidden}.cf i{position:absolute;top:-20px;left:var(--l);width:9px;height:15px;border-radius:2px;background:var(--k);animation:fall var(--t) var(--d) linear both}
@keyframes fall{to{transform:translate(var(--dx),105vh) rotate(var(--r))}}
.lift{display:flex;align-items:baseline;justify-content:center;gap:10px;font:800 clamp(54px,18vw,76px)/1 Sora,system-ui;letter-spacing:-.04em}.lift small{font:600 21px Sora,system-ui;letter-spacing:0}
.step{display:flex;align-items:center;justify-content:space-between;gap:10px}.step b{font:700 22px Sora,system-ui}.step div>span{font-size:13px;display:block}.step .arw{flex:1;height:4px;border-radius:9px;background:linear-gradient(90deg,rgba(255,255,255,.3),#fff);transform-origin:left;animation:wide .8s 1.3s both}
.bd{display:grid;gap:9px}.gp{border-top:1px solid rgba(255,255,255,.22);padding:11px 0 2px;animation:up .5s var(--d) both}
.gp h2{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:600 16px Sora,system-ui;color:var(--k)}.gp h2 em{font-style:normal;margin-left:auto}
.gp ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}.gp li{display:flex;align-items:center;gap:6px;border-radius:99px;background:rgba(255,255,255,.14);padding:5px 11px 5px 8px;font:500 14px "DM Sans",system-ui;animation:pop2 .4s calc(var(--d) + .25s + var(--n)*.1s) both}.gp li svg{width:16px;height:16px}
.nx{display:flex;gap:12px;align-items:center}.nx .ic{flex:none;width:44px;height:44px}.nx .ic svg{width:26px;height:26px}.nx b{display:block;font:600 15px Sora,system-ui}.nx span{font-size:14.5px;line-height:1.35;display:block}
.bt{display:flex;gap:8px}.bt button{flex:1;height:48px;border-radius:99px;border:0;background:#fff;color:#0d1a30;font:600 16px "DM Sans",system-ui;cursor:pointer}.bt button+button{flex:none;width:112px;background:rgba(255,255,255,.18);color:#fff}
.bt.lo button{background:rgba(255,255,255,.18);color:#fff}.go{display:grid;place-items:center;flex:none;height:48px;border-radius:99px;background:#fff;color:#1c0b38;font:600 16px "DM Sans",system-ui;text-decoration:none}
.frz{position:relative;overflow:hidden;border-radius:14px}.frz>div{filter:blur(5px);opacity:.75}.frz>span{position:absolute;inset:0;margin:auto;width:max-content;height:max-content;display:flex;align-items:center;gap:6px;border-radius:99px;padding:6px 13px;background:rgba(5,10,30,.62);font:600 14px "DM Sans",system-ui}.frz .i{width:17px;height:17px}
a:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.out .fl{animation:none}.out .fw svg{filter:grayscale(1) opacity(.55)}.pbs b{overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.nu{--k:#fff}
@media(max-height:700px){.pbs b{-webkit-line-clamp:1}.pbs .box{padding:7px 0}.medal{width:min(60%,27vh)}.hd{height:46px;margin-bottom:6px}.ic{width:44px;height:44px}.fill{gap:8px}.box{padding:10px 0 2px}h1{font-size:31px;margin-bottom:8px}}
@media(prefers-reduced-motion:reduce){#story *,#story *:after{animation:none!important;transition:none!important}.pg i.now:after{transform:none}}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;text-align:center;font:500 12.5px "DM Sans",system-ui}
.cal span{opacity:.8}.cal i{position:relative;display:grid;place-items:center;height:clamp(28px,4.9vh,38px);border-radius:11px;background:rgba(255,255,255,.12);font:500 12.5px "DM Sans",system-ui;font-style:normal;animation:pop2 .35s calc(.3s + var(--n)*.028s) both}
.cal i.w{color:var(--w);background:rgba(8,14,38,.8);border:1.5px solid var(--w)}.cal i.w .ti{border:0;background:none;margin:0;max-width:none;animation:none}.cal i.w .ti svg{width:24px;height:24px}
.nn1{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hb{display:grid;grid-template-columns:78px 1fr 34px;gap:10px;align-items:center;font:500 14px "DM Sans",system-ui}.hb+.hb{margin-top:clamp(5px,1.1vh,10px)}.hb b{font:600 14px Sora,system-ui;text-align:right}
.hb div{position:relative;height:clamp(13px,2.2vh,18px)}.hb i{position:absolute;left:0;top:0;bottom:0;width:var(--w);border-radius:7px;background:#fff;transform-origin:left;animation:wide .8s calc(.4s + var(--n)*.09s) cubic-bezier(.2,1.1,.4,1) both}.hb.dn i{background:#ffb35c}
.sil{display:flex;height:34px;border-radius:12px;overflow:hidden;gap:3px;margin:4px 0 8px}.sil i{display:grid;place-items:center;font:600 13px "DM Sans",system-ui;font-style:normal;transform-origin:left;animation:wide 1s .6s cubic-bezier(.3,.8,.4,1) both;color:#071226}
.aw{display:flex;align-items:center;gap:14px;border:0;border-radius:22px;padding:14px;animation:pop2 .6s .3s cubic-bezier(.2,1.5,.4,1) both;background:linear-gradient(120deg,rgba(255,216,87,.38),rgba(255,255,255,.12))}.aw svg.rs{flex:none;width:62px;height:62px;animation:spin 26s linear infinite}.aw .em{position:relative;flex:none;display:grid;place-items:center}.aw .em .i{position:absolute;width:30px;height:30px;color:#6b3d00}.aw b{display:block;font:700 18px/1.2 Sora,system-ui}.aw span{font-size:14px;line-height:1.3;display:block}
.bw{flex:1;min-height:0;margin:6px 0}.bub{display:block;width:100%;height:100%;overflow:visible}.bub text{font:600 13.5px "DM Sans",system-ui;fill:#071226}.nn{font-family:Sora,system-ui;font-weight:700}
.bb{animation:size 2.1s calc(.15s + var(--n)*.08s) ease-out both}@keyframes size{0%{transform:scale(0);animation-timing-function:cubic-bezier(.2,1.5,.4,1)}28%,48%{transform:scale(var(--o));animation-timing-function:cubic-bezier(.3,1.7,.4,1)}100%{transform:none}}
.br{animation:bre 2.4s calc(2.4s + var(--n)*.2s) ease-in-out infinite alternate}@keyframes bre{to{transform:scale(1.06)}}
.flo{animation:flo var(--t) 1.2s ease-in-out infinite}@keyframes flo{0%,100%{transform:none}25%{transform:translate(var(--x),var(--y)) rotate(1.5deg)}50%{transform:translate(calc(var(--x)*-.6),calc(var(--y)*.3)) rotate(0)}75%{transform:translate(calc(var(--x)*.5),calc(var(--y)*-1)) rotate(-1.5deg)}}
.was{opacity:.55;animation:fade6 .5s 1.5s both}@keyframes fade6{from{opacity:0}}.bl{animation:fade .4s calc(.7s + var(--n)*.08s) both}
.lg{display:flex;justify-content:center;gap:18px;font:600 14px "DM Sans",system-ui}.lg span{display:flex;align-items:center;gap:6px}.lg .m{width:20px;height:20px}.lg .m svg{width:12px;height:12px}
.mo{font:800 clamp(56px,19vw,84px)/1 Sora,system-ui;letter-spacing:-.05em}
.big{position:relative;flex:1;min-height:0;display:grid;align-content:center}.big .cal i{height:clamp(30px,5.8vh,46px)}
@keyframes spin{to{transform:rotate(360deg)}}@media(max-height:740px){.tot .bt button{height:42px}.tot .nx .ic{width:36px;height:36px}}
.yr{font:800 clamp(84px,29vw,124px)/.86 Sora,system-ui;letter-spacing:-.07em;margin:0 0 10px -4px;animation:up .6s .5s both}
.fx{flex:1;min-height:0;margin:8px 0}.fx svg{display:block;width:100%;height:100%;overflow:visible}.fx text,.box svg text{font:600 12px "DM Sans",system-ui;fill:#fff}
.po{transform-box:fill-box;transform-origin:center;animation:pop2 .4s calc(.25s + var(--n)*var(--g,.004s)) cubic-bezier(.2,1.7,.4,1) both}
.dp{transform-box:fill-box;animation:dp .5s calc(.3s + var(--n)*var(--g,.012s)) cubic-bezier(.3,1.3,.5,1) both}@keyframes dp{from{opacity:0;transform:translateY(-120px)}}
.ri{transform-box:fill-box;transform-origin:50% 100%;animation:grow .8s calc(.4s + var(--n)*.25s) cubic-bezier(.2,1.3,.4,1) both}
.hop{transform-box:fill-box;transform-origin:50% 100%;animation:pop2 .5s calc(1s + var(--n)*.25s) cubic-bezier(.2,1.8,.4,1) both,bob 2.2s calc(1.6s + var(--n)*.3s) ease-in-out infinite alternate}
.fd{animation:fade .5s var(--d,1s) both}
.hrd{display:grid;grid-template-columns:repeat(var(--c),1fr);gap:6px 4px;align-content:center;flex:1;min-height:0;margin:8px 0}.hrd svg{width:100%;height:auto;max-height:7vh;animation:walk .6s calc(.3s + var(--n)*.05s) cubic-bezier(.2,1.3,.4,1) both}@keyframes walk{from{opacity:0;transform:translateX(60px) rotate(8deg)}}
.tk{grid-column:1/-1;position:relative;height:14px;border-radius:9px;background:rgba(255,255,255,.16)}.tk i{position:absolute;left:0;top:0;bottom:0;border-radius:9px;transform-origin:left;animation:wide .8s calc(.3s + var(--n)*.12s) cubic-bezier(.3,.8,.4,1) both}.tk i+i{border-radius:0 9px 9px 0;animation-delay:calc(1.1s + var(--n)*.12s)}
.mr{color:#fff;display:grid;grid-template-columns:38px 1fr;gap:10px;align-items:center}.mr+.mr{margin-top:clamp(5px,1vh,10px)}.mr>svg{width:38px;height:38px;animation:pop2 .5s calc(.3s + var(--n)*.12s) cubic-bezier(.2,1.7,.4,1) both}.mr>div{display:grid;grid-template-columns:1fr auto;gap:3px 8px;align-items:baseline;min-width:0}.mr b{font:600 15px Sora,system-ui}.mr em{font:700 15px Sora,system-ui;font-style:normal;color:var(--k)}.mr .tk{height:9px}.mr b,.mr small{color:#fff}.mr small{grid-column:1/-1;font:500 12.5px "DM Sans",system-ui;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pbn{position:relative;align-self:center;margin:auto;width:min(66%,28vh)}.pbn svg{display:block;width:100%;overflow:visible}.pbn>div{position:absolute;inset:0;display:grid;place-content:center;text-align:center;font:800 clamp(48px,17vw,72px)/.95 Sora,system-ui;letter-spacing:-.04em}.pbn small{display:block;font:700 12.5px Sora,system-ui;letter-spacing:.06em;color:#ffe28a}
.tl{display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;text-align:center;font:600 12px "DM Sans",system-ui}.tl i{display:block;border-radius:6px;background:linear-gradient(#ffe28a,#f0a020);height:var(--h);transform-origin:bottom;animation:grow .6s calc(.8s + var(--n)*.06s) cubic-bezier(.2,1.4,.4,1) both;margin-bottom:4px}.tl i.z{background:rgba(255,255,255,.22)}
.gd{display:grid;grid-template-columns:66px repeat(12,1fr);gap:clamp(4px,1.7vh,14px) 3px;align-items:center;font:600 12px "DM Sans",system-ui}.gd span{text-align:center}.gd b{font:500 13px "DM Sans",system-ui;white-space:nowrap}.gd i{justify-self:center;width:min(100%,18px);aspect-ratio:1;border-radius:6px;background:var(--b);animation:pop2 .35s calc(.3s + var(--n)*.05s) both}.gd i.z{background:none;border:1.5px dashed rgba(255,255,255,.35)}.gd .w{color:#ffd84d;font-weight:700}
.crd{position:relative;overflow:hidden;text-align:center;padding:16px 14px;background:linear-gradient(135deg,rgba(255,216,87,.42),rgba(255,120,190,.3) 55%,rgba(120,150,255,.34));animation:pop2 .6s .2s cubic-bezier(.2,1.4,.4,1) both}.crd:after{content:"";position:absolute;inset:-40% auto -40% -60%;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.4),transparent);transform:rotate(18deg);animation:gl 4s 1.4s ease-in-out infinite}@keyframes gl{0%{left:-60%}45%,100%{left:130%}}
.crd p{margin:0;font:600 13.5px "DM Sans",system-ui}.crd h2{margin:4px 0 6px;font:800 clamp(24px,7.5vw,31px)/1.05 Sora,system-ui;letter-spacing:-.03em}.crd span{font-size:14.5px;line-height:1.35;display:block}
.g3 .st b{font-size:clamp(14px,3.9vw,15px);letter-spacing:-.02em}
.lg2{display:flex;flex-wrap:wrap;gap:4px 14px;font:500 13px "DM Sans",system-ui;margin-top:8px}.lg2 span{display:flex;align-items:center;gap:6px}.lg2 i{width:13px;height:13px;border-radius:4px;background:var(--b)}.lg2 i.z{background:none;border:1.5px dashed rgba(255,255,255,.4)}
@media(max-height:620px){.sk{padding:8px 8px;gap:1px}.fw{height:46px}.fw svg{height:42px}.nb{font-size:22px}.sk .nt{font-size:12px}}
@media(max-height:700px){.mr small,.bn{display:none}.mr>svg{width:30px;height:30px}.mr{grid-template-columns:30px 1fr}.crd{padding:10px 12px}.crd h2{font-size:25px;margin:2px 0 4px}.yr{font-size:88px}.tl i{max-height:54px}.lg2{margin-top:5px}}
.lg2 i{flex:none}.ms.many .mr+.mr{margin-top:5px}.ms.many .mr>svg{width:32px;height:32px}.ms.many .mr small{font-size:11.5px}.mr>svg{flex:none}`;
  const RM = matchMedia("(prefers-reduced-motion:reduce)").matches, DUR = 8000, LB = 2.20462;
  const I = Object.fromEntries(Object.entries({
    gym: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
    scale: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7.500 9.500a6.500 6.500 0 019 0M12 12l1.800-3"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 5H4c0 3 1 5 3.500 5M17 5h3c0 3-1 5-3.500 5M12 14v4M8 21h8M9.500 18h5"/>',
    arm: '<path d="M12.4 13A5 5 0 0122 15c0 3.9-4 7-9 7-4.1 0-8.2-.8-10.4-2.5-.4-.3-.6-.8-.6-1.3C2.1 12.7 2.6 2 10 2a3 3 0 013 3 2 2 0 01-2 2c-1.1 0-1.6-.4-2-1M15 14a5 5 0 00-7.6 2M10 6.8C8 8 9.5 13 8 15"/>',
    flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1-3-1-6 2-9.500z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5v-3a4 4 0 018 0v3"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>', ok: '<path d="M5 13l5 5 9-11"/>', dn: '<path d="M12 5v14M6 13l6 6 6-6"/>'
  }).map(([k, v]) => [k, `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));
  const T = { up: "Getting better", ok: "On track", dn: "Slipping" }, D = ["M", "T", "W", "T", "F", "S", "S"], DL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], UP = "#5ff0ae", OK = "#8fd0ff", DN = "#ffb35c", COL = { up: UP, ok: OK, dn: DN };
  const MS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], ML = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), sum = a => a.reduce((x, y) => x + y, 0);
  const sd = s => new Date(s + "T12:00:00"), dl = s => sd(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), MN = (s, o) => sd(s).toLocaleDateString("en-GB", { month: o || "long" }), wday = s => (sd(s).getDay() + 6) % 7, plus = (s, n) => { const d = sd(s); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const gb = x => Math.round(x).toLocaleString("en-GB"), hm = x => Math.floor(Math.round(x) / 60) + "h " + String(Math.round(x) % 60).padStart(2, "0") + "m", jn = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], pl = (x, u) => x + " " + u + (x === 1 ? "" : "s"), R = (a, b) => a + Math.random() * (b - a), low = t => t.toLowerCase();
  const m = k => `<i class="m">${I[k] || I.target}</i>`, chip = (k, t) => k ? `<div class="tr ${k}">${m(k)}${T[k]}${t ? ": " + t : ""}</div>` : "";
  /* numbers count up as a slide opens */
  const F = { "": x => String(Math.round(x)), 1: x => x.toFixed(1).replace(/\.0$/, ""), k: gb, hm }, n = (v, f = "") => `<span data-n="${v}" data-f="${f}">${F[f](v)}</span>`;
  const hd = (i, t) => `<div class="hd"><div class="ic">${I[i]}</div><b>${t}</b></div>`, st = (k, b, t, i) => `<div class="st ${k || "nu"}" style="--n:${i}">${m(k)}<b>${b}</b><span>${t}</span></div>`, row = b => b.length ? `<div class="g${b.length > 2 ? 3 : 2}">${b.join("")}</div>` : "";
  const cmp = RecapData.cmp, pct = (c, b) => Math.round(Math.abs(c - b) / b * 100), LEVEL = { up: "Up", ok: "Same", dn: "Down" };
  /* weights are kept in kg and shown in the person's unit; set by slides() */
  let lb = false, U = "kg";
  const kg = v => v * (lb ? LB : 1), one = v => F[1](Math.round(kg(v) * 10) / 10), body = v => kg(v).toFixed(1) + " " + U, bar = v => lb ? Math.round(kg(v) * 2) / 2 : Math.round(v * 100) / 100, bulk = v => lb ? F[1](kg(v) / 1000) + "k" : F[1](v / 1000) + "t", sg = v => (v <= -0.05 ? "-" : v >= 0.05 ? "+" : "") + kg(Math.abs(v)).toFixed(1) + " " + U;
  const icon = (k, c = "") => `<span class="ti ${c}" style="--w:${k.color}"><svg viewBox="0 0 24 24" aria-hidden="true">${Split.ICONS[k.icon][1]}</svg></span>`;
  /* a trend line that draws itself, then the last dot lands and pulses. Gaps are skipped */
  function line(v, f, ht, ax) {
    const W = 330, z = v.map((x, i) => [i, x]).filter(q => q[1] != null); if (!z.length) return "";
    const a = Math.min(...z.map(q => q[1])), b = Math.max(...z.map(q => q[1])), y = x => b === a ? ht / 2 : ht - 30 - (x - a) / (b - a) * (ht - 62), X = i => 14 + i * (W - 28) / (v.length - 1), P = z.map(q => X(q[0]).toFixed(1) + " " + y(q[1]).toFixed(1)), A = z[0], L = z[z.length - 1], x1 = X(L[0]), end = x1 > W - 60;
    return `<svg class="ln" viewBox="0 0 ${W} ${ht}" role="img" aria-label="Oldest first: ${z.map(q => f(q[1])).join(", ")}">${z.length < 2 ? "" : `<path class="ar" d="M${P.join("L")}L${x1} ${ht - 20}L${X(A[0])} ${ht - 20}z" fill="rgba(255,255,255,.16)"/><path class="p" pathLength="1" d="M${P.join("L")}"/>${x1 - X(A[0]) > 110 ? `<text x="${X(A[0])}" y="${y(A[1]) - 13}">${f(A[1])}</text>` : ""}`}<circle class="ping" cx="${x1}" cy="${y(L[1])}" r="7" fill="#fff"/><circle class="dot" cx="${x1}" cy="${y(L[1])}" r="8" fill="#fff"/><text class="dot" x="${end ? W - 6 : x1}" y="${y(L[1]) - 15}" text-anchor="${end ? "end" : x1 < 60 ? "start" : "middle"}">${f(L[1])}</text><text class="ax" x="14" y="${ht - 3}">${ax[0]}</text><text class="ax" x="${W - 14}" y="${ht - 3}" text-anchor="end">${ax[1]}</text></svg>`;
  }
  const wreath = (a, inner) => `<svg viewBox="0 0 200 200" ${a}><defs><linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff6c4"/><stop offset=".5" stop-color="#ffcb3d"/><stop offset="1" stop-color="#d98200"/></linearGradient></defs><g class="sway">${Art.laurel(8, 27, 3.5, "url(#gd)")}</g>${inner}</svg>`;
  const medal = `<div class="medal">${wreath('role="img" aria-label="Gold laurel, new personal best"', `<g class="lp"><text x="100" y="119" text-anchor="middle" style="font:800 64px Sora,system-ui;letter-spacing:-1px" fill="#fff">PB</text><text x="100" y="140" text-anchor="middle" style="font:800 12.5px Sora,system-ui;letter-spacing:1.5px" fill="#ffe28a">NEW RECORD</text></g><path class="ls" d="${Art.star5(100, 50, 13)}" fill="url(#gd)"/>${[[164, 32, 1.2, 0], [30, 58, 1, .7], [178, 128, .8, 1.3]].map(([x, y, s, d]) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="tw" style="--d:${d + 2}s" d="M0-10Q1.2-1.2 10 0 1.2 1.2 0 10-1.2 1.2-10 0-1.2-1.2 0-10Z" fill="#fff"/></g>`).join("")}`)}</div>`;
  const mini = `<svg class="mm" viewBox="0 0 200 200" aria-hidden="true">${Art.laurel(5, 46, 9)}<path d="${Art.star5(100, 98, 46)}" fill="#ffcb3d"/></svg>`;
  const confetti = () => `<div class="cf">${[...Array(RM ? 0 : 34)].map(() => `<i style="--l:${R(0, 100)}%;--k:${["#fff", "#ffd84d", "#ff5a70", "#7cc4ff", "#5ff0ae"][Math.floor(R(0, 5))]};--t:${R(2.4, 4.6)}s;--d:${R(.7, 2)}s;--dx:${R(-60, 60)}px;--r:${R(300, 1100)}deg"></i>`).join("")}</div>`;
  /* Gradatim+'s own muscle figure, placed inside another drawing or on its own */
  const mus = (k, c, at = "") => Art.muscle(k === "Back" ? "Lats" : k, c).replace("<svg ", `<svg ${at} `), nick = k => k === "Hamstrings" ? "Hams" : k;
  const leg = a => `<div class="lg2">${a.map(([t, c]) => `<span><i ${c ? `style="--b:${c}"` : 'class="z"'}></i>${esc(t)}</span>`).join("")}</div>`;

  /* ---------- slides that more than one recap has ---------- */
  const FT = [[3, "#ff8a3d", "#ffd9a0"], [7, "#ff6a13", "#ffb43d"], [14, "#ff2e3a", "#ffb23d"], [30, "#2f6bff", "#8fe3ff"], [1e9, "#8a3dff", "#ff7ae0"]];
  /* a flame grows and changes colour as a streak gets longer; one that has ended is grey */
  function flame({ name, icon, c, was }, i, past) {
    const out = !c, v = c || was, q = v * 4.3 / 2, j = FT.findIndex(f => q < f[0]), f = FT[j], top = j === FT.length - 1, lo = j ? FT[j - 1][0] : 0, left = top ? 0 : Math.max(1, Math.ceil(f[0] * 2 / 4.3) - v), p = out ? 0 : top ? 100 : Math.max(6, (q - lo) / (f[0] - lo) * 100);
    return `<div class="box sk u ${out ? "out" : ""}" style="--d:${.3 + i * .18}s;--f:${out ? "transparent" : f[1]}"><div class="fw"><svg viewBox="0 0 24 24" style="width:${out ? 46 : 46 + j * 6}px" aria-hidden="true"><defs><linearGradient id="f${i}" x1="0" y1="1" x2="0" y2="0"><stop stop-color="${f[1]}"/><stop offset="1" stop-color="${f[2]}"/></linearGradient></defs><path class="fl" d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-2.4 1.2-3.8 2.4-5 .2 1.6.9 2.4 1.8 2.8C10 8 10.6 5 12 2z" fill="url(#f${i})"/><path class="fl in" d="M12 11c.5 2 3 3 3 5.5a3 3 0 01-6 0c0-1.5.8-2.3 1.5-3 .2.8.5 1 .8 1.2 0-1.5.2-2.7.7-3.7z" fill="#fff" opacity=".75"/></svg></div><b class="nb">${n(v)} <small>week${v === 1 ? "" : "s"}</small></b><span class="nm">${I[icon]}${name}</span>${past ? "" : `<div class="pb"><i style="--w:${p}%"></i></div><span class="nt">${out ? "Ended" : top ? "Top flame reached" : pl(left, "week") + " to next flame"}</span>`}</div>`;
  }
  const FIRE = ["#ff5a3c", "#b52ad0", "#2a0a2e"];
  function streaks(S, sk, lead) {
    if (!sk.length) return;
    const on = sk.filter(q => q.c), L = [...on].sort((a, b) => b.c - a.c)[0];
    S.push({ c: FIRE, h: `${hd("flame", "Streaks")}<h1>${on.length ? n(on.length) + (on.length === 1 ? " streak alive" : " streaks alive") : "Time for new streaks"}</h1><p class="sub u">${L ? `${lead} ${low(L.name)}, ${pl(L.c, "week")} in a row.` : "Train this week to light the first flame."}</p><div class="fill"><div class="g2">${sk.map((q, i) => flame(q, i)).join("")}</div></div>` });
  }
  const GOLD = ["#ffb52e", "#f0602b", "#43190a"], unitOf = p => p.reps1 ? "reps" : U, val = (p, v) => p.reps1 ? v : Math.round(kg(v) * 10) / 10, setText = p => p.weight ? bar(p.weight) + ` ${U} × ` + p.reps : p.reps + " reps";
  function records(tr, S, put, per) {
    const P = tr.list, p = P[0], b = tr.best;
    if (p) put("up", "trophy", P.length > 1 ? P.length + " new PBs" : "New PB");
    if (P.length > 1) S.push({ c: GOLD, h: confetti() + medal + `<h1 style="text-align:center;margin-bottom:14px">${P.length} new personal bests!</h1><div class="pbs">${P.slice(0, 3).map((q, i) => `<div class="box u" style="--d:${.7 + i * .3}s">${mini}<div><b>${esc(q.title)}</b><span>${setText(q)}</span></div><em>+${n(val(q, q.now - q.old), 1)} ${unitOf(q)}</em></div>`).join("")}</div><p class="foot u" style="--d:1.6s;margin-top:10px">${P.length > 3 ? "And " + (P.length - 3) + " more. " : ""}${P.slice(0, 3).every(q => q.reps1) ? "Extra reps in one set" : "Gain in estimated 1-rep max"}</p>` });
    else if (p) S.push({ c: GOLD, h: confetti() + medal + `<h1 style="text-align:center;margin-bottom:4px">New personal best!</h1><p class="sub u" style="text-align:center;font-weight:600">${esc(p.title)}</p><div class="lift u" style="--d:.5s;margin:12px 0 16px">${p.weight ? n(bar(p.weight), 1) + `<small>${U} × ${p.reps}</small>` : n(p.reps) + "<small>reps</small>"}</div><div class="box step u" style="--d:.8s"><div><span>Old best</span><b>${val(p, p.old)} ${unitOf(p)}</b></div><i class="arw"></i><div style="text-align:right"><span>${p.reps1 ? "New best" : "Estimated 1-rep max"}</span><b>${n(val(p, p.now), 1)} ${unitOf(p)}</b></div></div>` });
    else if (b) S.push({ c: GOLD, h: `${hd("trophy", "Best lift")}<h1>${esc(b.title)}</h1><p class="sub u">Your strongest set of the ${per} against your own record.</p><div class="lift u" style="--d:.4s;margin:auto 0">${b.weight ? n(bar(b.weight), 1) + `<small>${U} × ${b.reps}</small>` : n(b.reps) + "<small>reps</small>"}</div><div class="box u" style="--d:.7s"><p>${Math.min(100, Math.round(b.q * 100))}% of your best estimated 1-rep max</p><div class="pb"><i style="--w:${Math.min(100, b.q * 100)}%"></i></div></div>` });
  }
  /* the scoreboard at the end, sorted into three groups as the slides are made */
  const board = () => { const a = { up: [], ok: [], dn: [] }; return { a, put: (k, i, t) => { if (a[k]) a[k].push([i, t]); } }; };
  const ENDS = '<div class="bt"><button type="button" data-b="done">Done</button><button type="button" data-b="again">Replay</button></div>';
  const END = ["#8a4df5", "#e0528f", "#260c40"];
  function last(head, top, a, G, focus) {
    const cut = l => l.length > 6 ? [...l.slice(0, 5), ["ok", `${l.length - 5} more`]] : l;
    return { last: !G.free, c: END, h: `${head}<div class="fill ${sum(Object.values(a).map(l => l.length)) > 9 ? "tot" : ""}">${top}<div class="bd">${["up", "ok", "dn"].filter(k => a[k].length).map((k, i) => `<section class="gp ${k}" style="--d:${.3 + i * .4}s"><h2>${m(k)}${T[k]}<em>${a[k].length}</em></h2><ul>${cut(a[k]).map(([ic, t], j) => `<li style="--n:${j}">${I[ic]}${esc(t)}</li>`).join("")}</ul></section>`).join("")}</div><div class="box nx u" style="--d:1.5s"><div class="ic">${I.target}</div><div><b>Focus for ${focus}</b><span>${esc(G.focus)}</span></div></div>${G.miss.length ? `<p class="foot">Not enough ${jn(G.miss)} data in Hevy this time.</p>` : ""}${G.free ? "" : ENDS}</div>` };
  }
  /* The last slide for someone without Hevy Pro: what body fat % would have added to this month or year */
  function withPro(G) {
    const dx = G.wt && G.wt.dx, x = Math.abs(dx || 0), moved = x >= .2, when = G.type === "year" ? "this year" : "in " + MN(G.r.from), eg = up => [...Array(9)].map((_, i) => [i, (up ? .13 : -.3) * i + (i % 2 ? .12 : 0)]);
    return { last: 1, c: ["#ffb52e", "#7a4df5", "#1d1040"], h: `${hd("lock", "What you'd also see")}<h1>Included with Hevy Pro</h1><p class="sub u">With Hevy Pro and your body fat % logged, this recap would also have shown:</p><div class="fill"><div class="box u" style="--d:.4s"><p>${moved ? `What the ${one(x)} ${U} you ${dx < 0 ? "lost" : "gained"} ${when} was made of` : `How your fat and lean mass changed ${when}`}</p><div class="sil"><i style="flex:1;background:${FC}">? ${U} fat</i><i style="flex:1;background:${LC}">? ${U} lean</i></div></div>
      <div class="box u opt" style="--d:.6s"><p>Your fat and lean mass over time</p><div class="frz"><div aria-hidden="true">${comp(eg(false), eg(true), 9, [])}</div><span>${I.lock}Example</span></div></div>
      <a class="go u" style="--d:.8s" href="https://hevy.com/plans" target="_blank" rel="noopener">Upgrade to Hevy Pro</a>${ENDS.replace('"bt"', '"bt lo"')}</div>` };
  }
  /* what a month or year of weight change was made of: words for each phase, from the hub */
  function madeOf(p, dx, f, fk, lk) {
    if (p === "cut") return lk === "dn" ? "More of the loss was lean than you'd want. Keep your weights up." : dx < 0 && f < 0 ? "Most of the loss was fat, so your muscle is holding." : "Fat hasn't dropped yet.";
    if (p === "maintain") return fk === "ok" && lk === "ok" ? "Fat and lean both held, which is the aim." : fk === "dn" ? `Fat moved ${f > 0 ? "up" : "down"} more than you'd expect while maintaining.` : "Lean mass dipped a little.";
    if (p === "bulk") return lk === "dn" ? "No lean gain yet." : f <= 0 ? "You gained lean without adding fat." : f / dx <= .5 ? "Most of the gain was lean, which is the aim." : "More of the gain was fat than you'd want.";
    return "";
  }
  /* how far the goal is, unless it's already been passed for this phase */
  const toGoal = (G, at) => { if (!G.goal || G.phase === "maintain") return ""; const go = G.goal - at; return Math.abs(go) < .1 || (G.phase && go * (G.phase === "cut" ? -1 : 1) <= 0) ? "at your goal" : `${one(Math.abs(go))} ${U} to your goal`; };
  /* fat and lean mass as change from the first reading, on one scale. F and L are [[position, kg]] on a run of `size` places */
  const FC = "#ffd84d", LC = "#ff9ec7";
  function comp(Fa, La, size, ticks) {
    const W = 330, H = 104, rel = a => a.map(q => [q[0], q[1] - a[0][1]]), S = [[rel(Fa), "Fat", FC], [rel(La), "Lean mass", LC]], all = S.flatMap(x => x[0].map(q => q[1])), hi = Math.max(...all, .5), lo = Math.min(...all, -.5), X = i => 8 + i * (W - 84) / Math.max(1, size - 1), Y = v => 10 + (hi - v) / (hi - lo) * 62, end = a => a[a.length - 1];
    let ys = S.map(x => Y(end(x[0])[1])); if (Math.abs(ys[0] - ys[1]) < 15) { const c = (ys[0] + ys[1]) / 2, s = ys[0] < ys[1] ? -7.5 : 7.5; ys = [c + s, c - s]; }
    return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;overflow:visible" role="img" aria-label="${S.map(x => x[1] + " " + sg(end(x[0])[1])).join(", ")}"><path d="M0 ${Y(0).toFixed(1)}H${W - 74}" stroke="#fff" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="3 5"/>${S.map(([a, , c], k) => `<path pathLength="1" d="M${a.map(q => X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1)).join("L")}" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" style="stroke-dasharray:1;animation:draw 1.6s ${.6 + k * .4}s ease-in-out both"/><circle class="fd" style="--d:${1.9 + k * .4}s" cx="${X(end(a)[0])}" cy="${Y(end(a)[1]).toFixed(1)}" r="6" fill="${c}"/><text class="fd" style="--d:${1.9 + k * .4}s;fill:${c};font:700 13px 'DM Sans',system-ui" x="${W}" y="${(ys[k] + 4).toFixed(1)}" text-anchor="end">${sg(end(a)[1])}</text>`).join("")}${ticks.map(([i, t]) => `<text x="${X(i)}" y="${H - 2}" text-anchor="middle" style="font:500 12px 'DM Sans',system-ui;fill:#fff;opacity:.8">${t}</text>`).join("")}</svg>`;
  }

  /* ---------- weekly ---------- */
  const WK = ["5 weeks before", "That week"];
  function week(G) {
    const { r, tr, wt } = G, S = [], { a, put } = board(), now = Date.now() - sd(r.to) < 2 * 864e5, ax = now ? ["5 weeks ago", "This week"] : WK, mi = tr.missed;
    S.push({ c: ["#2f6bff", "#8a3cf0", "#0c1a4a"], h: `<div class="fly">${[["gym", "4%", "16%", "92px", ".1s"], ["trophy", "60%", "6%", "80px", ".25s"], ["flame", "36%", "42%", "104px", ".4s"], ["scale", "4%", "66%", "72px", ".55s"], ["arm", "70%", "56%", "86px", ".7s"]].map(([i, l, t, s, d]) => `<div style="--l:${l};--t:${t};--s:${s};--d:${d}">${I[i]}</div>`).join("")}</div><p class="sub u" style="font-weight:600;margin-bottom:8px">${esc(r.sub)}</p><h1 style="font-size:clamp(${G.name.length > 9 ? "34px,10.5vw,44px" : "46px,15vw,62px"});overflow-wrap:anywhere">Your week${G.name ? ", " + esc(G.name) : ""}</h1><p class="sub u">What's getting better, what's on track and what's slipping.</p><p class="foot u" style="--d:.6s;margin-top:22px;text-align:left">Tap to start</p>` });
    const V = tr.vol[5], d = tr.vb ? pct(V, tr.vb) : 0, ld = q => q.last ? "Last done " + dl(q.last) : "Not done yet";
    put(tr.k, "gym", "Weight lifted"); put(tr.mk, "gym", "Time in the gym"); if (mi.length && mi.length < 3) mi.forEach(q => put("dn", "gym", q.k.name)); else if (mi.length) put("dn", "gym", mi.length + " missed workouts"); else if (tr.split.length) put("ok", "gym", "Full split");
    S.push({ c: ["#ff7a45", "#d92f6b", "#3a0d2c"], h: `${hd("gym", "Training")}<h1>${tr.n === 0 ? "No workouts" : tr.n === 1 ? "You trained once" : tr.n === 2 ? "You trained twice" : `You trained ${n(tr.n)} times`}</h1>${chip(tr.k, !tr.vb ? "back in the gym" : d <= 5 ? "about your usual" : d + "% " + (V > tr.vb ? "more" : "less") + " lifted")}<div class="fill"><div class="wk">${D.map((x, i) => `<div style="--n:${i}">${tr.days[i] ? icon(tr.days[i]) : '<span class="ti off"></span>'}${x}</div>`).join("")}</div>${tr.split.length ? `<div class="box u"><p>Your split: ${tr.split.length - mi.length} of ${tr.split.length} done</p><div class="sp" style="grid-template-columns:repeat(${tr.split.length < 6 ? tr.split.length : tr.split.length === 6 ? 3 : 4},1fr)">${tr.split.map((k, i) => { const y = !mi.some(q => q.k.id === k.id); return `<div class="${y ? "ok" : "dn"}" style="--n:${i}"><span class="wr">${icon(k, y ? "" : "mi")}${y ? m("ok") : '<i class="m">!</i>'}</span><span class="nn1">${esc(k.name)}</span></div>`; }).join("")}</div>${mi.length ? `<div class="ms dn u" style="--d:1.5s">${mi.length === 1 ? `Missed ${esc(mi[0].k.name)}. ${ld(mi[0])}.` : mi[0].last ? `Left longest: ${esc(mi[0].k.name)}, last done ${dl(mi[0].last)}.` : `Not done yet: ${esc(jn(mi.filter(q => !q.last).map(q => q.k.name)))}.`}</div>` : ""}</div>` : ""}${tr.vol.filter(Boolean).length > 1 ? `<div class="box u"><p>Weight lifted each week</p>${line(tr.vol, bulk, 104, ax)}</div>` : ""}${tr.n ? `<div class="g3 opt">${st(tr.k, n(kg(V), "k") + " " + U, "lifted", 0)}${st(tr.mk, n(tr.mins, "hm"), "in the gym", 1)}${tr.mus ? st(null, nick(tr.mus), "most trained", 2) : ""}</div>` : ""}</div>` });
    records(tr, S, put, "week");
    if (wt) {
      put(wt.k, "scale", "Weight"); const x = wt.dx == null ? 0 : Math.abs(wt.dx), g = toGoal(G, wt.cur);
      S.push({ c: ["#27b4e8", "#2a62d8", "#081f4a"], h: `${hd("scale", "Weight")}<h1>${n(kg(wt.cur), 1)} ${U}</h1>${chip(wt.k, x < .05 ? "steady" : (wt.dx < 0 ? "down " : "up ") + one(x) + " " + U)}<p class="sub u">${wt.dx == null ? "Your first weigh-in for a while." : (x < .05 ? "The same as your last weigh-in" : `${wt.dx < 0 ? "Down" : "Up"} ${one(x)} ${U} since you last weighed in`) + (g ? `, ${g === "at your goal" ? "and " : ""}${g}` : "") + "."}</p><div class="fill"><div class="box u"><p>Average weight each week</p>${line(wt.w, body, 150, ax)}</div></div>` });
    }
    streaks(S, G.sk, "Your longest is");
    S.push(last(`${hd("trophy", esc(r.sub))}<h1 class="one" style="font-size:clamp(28px,8.5vw,36px)">Your week in one look</h1>`, "", a, G, "next week"));
    return S;
  }

  /* ---------- monthly ---------- */
  const PW = { cut: ["You were on a cut", "a cut"], maintain: ["You were maintaining", "maintaining"], bulk: ["You were on a bulk", "a bulk"] };
  /* bubbles: area = sets this month, with a smallest readable size. Tries seeded random spots, biggest muscle first, at the largest scale where circles, last month's rings and labels all stay clear */
  function bubbles(L) {
    const W = 346, H = 410, z = L.map(([k, v, o]) => ({ k, v, o, lw: nick(k).length * 7.3 + 34 })).sort((a, b) => b.v - a.v); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const over = (c, p) => { const dx = Math.max(0, Math.abs(c.x - p.x) - p.lw / 2), dy = Math.max(0, Math.abs(c.y - p.y - p.r) - 11); return dx * dx + dy * dy < (c.R0 + 5) ** 2; }, hit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.R0 + b.R0 + 7 || over(a, b) || over(b, a) || (Math.abs(a.x - b.x) < (a.lw + b.lw) / 2 + 8 && Math.abs(a.y + a.r - b.y - b.r) < 31);
    const lay = (s, min) => { const P = []; for (const b of z) { const r = Math.min(84, Math.max(min, s * Math.sqrt(b.v))), q = b.o == null ? 0 : Math.min(r * 1.5, Math.max(16, s * Math.sqrt(b.o))), R0 = Math.max(r + 1.5, q), hw = Math.max(R0, b.lw / 2) + 4; let ok = 0; for (let i = 0; i < 70 && !ok; i++) { const c = { ...b, r, q, R0, x: hw + rnd() * (W - 2 * hw), y: R0 + 5 + rnd() * (H - 2 * R0 - 22) }; if (!P.some(p => hit(c, p))) { P.push(c); ok = 1; } } if (!ok) return null; } return P; };
    let P = null; for (const min of [27, 22, 18]) for (let s = 16; s > 1.5 && !P; s *= .96) for (let i = 0; i < 30 && !P; i++) P = lay(s, min);
    if (!P) return "";
    return `<svg class="bub" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sets per muscle: ${L.map(x => x[0] + " " + x[1]).join(", ")}">${P.map((b, i) => { const c = COL[cmp(b.v, b.o)] || OK, w = b.lw, s = b.r * 1.9;
      return `<g transform="translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})"><g class="flo" style="--x:${i % 2 ? 3 : -3}px;--y:${i % 3 ? -4.5 : 4.5}px;--t:${(5 + i * .63).toFixed(2)}s"><g class="bb" style="--n:${i};--o:${b.q ? (b.q / b.r).toFixed(3) : .3}"><circle r="${b.r.toFixed(1)}" fill="#0c1436" fill-opacity=".72" stroke="${c}" stroke-width="2.5"/><g class="br" style="--n:${i}">${mus(b.k, c, `x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}"`)}</g></g>${b.q ? `<circle class="was" r="${b.q.toFixed(1)}" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 5"/>` : ""}<g class="bl" style="--n:${i}" transform="translate(0 ${b.r.toFixed(1)})"><rect x="${-w / 2}" y="-11" width="${w}" height="22" rx="11" fill="${c}"/><text y="4.8" text-anchor="middle">${nick(b.k)} <tspan class="nn" data-n="${b.v}" data-f="">${b.v}</tspan></text></g></g></g>`; }).join("")}</svg>`;
  }
  const cal = (days, f) => `<div class="cal">${D.map(d => `<span>${d}</span>`).join("")}${"<b></b>".repeat(wday(days[0]))}${days.map((d, i) => { const k = f(d); return `<i class="${k ? "w" : ""}" style="--n:${i}${k ? ";--w:" + k.color : ""}">${k ? icon(k) : i + 1}</i>`; }).join("")}</div>`;
  function monthly(G) {
    const { r, tr, wt, phase: ph } = G, S = [], { a, put } = board(), mon = MN(r.from), prev = MN(G.prevFrom), ax = [MN(G.firstFrom, "short"), MN(r.from, "short")], aw = [], win = (s, i, t, x) => s > 0 && aw.push([s, i, t, x]);
    S.push({ c: ["#ff5f8f", "#7a3cf0", "#1a0c3f"], h: `<div class="big">${cal(G.days, d => tr.on[d])}</div><h1 class="mo" style="font-size:clamp(40px,${Math.min(19, 130 / mon.length).toFixed(1)}vw,84px)">${mon}</h1><p class="sub u">Your month in review${tr.n0 == null ? "" : ", next to " + prev}.</p>${ph ? `<p class="sub u" style="--d:.4s;margin-top:4px;font-weight:600">${G.sw && G.sw.p === ph ? `You switched to ${PW[ph][1]} on ${dl(G.sw.d)}` : PW[ph][0] + (G.sw ? `, and switched to ${PW[G.sw.p][1]} on ${dl(G.sw.d)}` : "")}.</p>` : ""}<p class="foot u" style="--d:.6s;margin-top:14px;text-align:left">Tap to start</p>` });
    const L = tr.split, mx = Math.max(1, ...L.map(q => q.n)), own = L.filter(q => q.own), least = Math.min(...own.map(q => q.n)), left = own.length > 1 && least <= mx / 2 && mx > 1 ? own.filter(q => q.n === least) : [], V = tr.vol[5] || 0, V0 = tr.vol[4], near = tr.n0 - tr.n === 1, nk = tr.n0 == null ? null : near ? "ok" : cmp(tr.n, tr.n0);
    put(nk, "gym", "Workouts"); if (tr.n) { put(V0 ? tr.k : null, "gym", "Weight lifted"); put(tr.sk, "trophy", "Strength"); } if (nk === "up" && tr.n0) win((tr.n - tr.n0) / Math.max(4, tr.n0), "gym", "Gym regular", `${tr.n} workouts, up from ${tr.n0}.`); if (tr.sk === "up") win(tr.str / 20, "arm", "Getting stronger", `Your lifts went up ${F[1](tr.str)}% on average.`);
    const strT = { cut: "strength, " + { up: "rising", dn: "slipping", ok: "holding" }[tr.sk] + " on your cut", bulk: { up: "strength, climbing", dn: "strength, falling", ok: "strength, not climbing yet" }[tr.sk] }[ph] || "strength, " + { up: "rising", dn: "slipping", ok: "holding" }[tr.sk];
    S.push({ c: ["#ff7a45", "#d92f6b", "#3a0d2c"], h: `${hd("gym", "Training")}<h1>${tr.n ? n(tr.n) + (tr.n === 1 ? " workout" : " workouts") : "No workouts"}</h1>${chip(nk, tr.n === tr.n0 ? "same as " + prev : Math.abs(tr.n - tr.n0) + (tr.n > tr.n0 ? " more" : " fewer") + " than " + prev)}<div class="fill">${L.length ? `<div class="box u"><p>How often you did each workout</p>${L.map((q, i) => `<div class="hb ${left.includes(q) ? "dn" : ""}" style="--n:${i};--w:${q.n / mx * 100}%"><span class="nn1">${esc(q.k.name)}</span><div><i></i></div><b>${q.n}</b></div>`).join("")}${left.length ? `<div class="ms u" style="--d:1.3s">${esc(jn(left.map(q => q.k.name)))} got left behind, with ${least ? "only " + pl(least, "session") : "no sessions"}${left.length > 1 ? " each" : ""}.</div>` : ""}</div>` : ""}${tr.vol.filter(Boolean).length > 1 ? `<div class="box u opt" style="--d:.5s"><p>Weight lifted each month</p>${line(tr.vol, bulk, 104, ax)}</div>` : ""}${tr.n ? row([st(V0 ? tr.k : null, n(kg(V) / 1000, 1) + (lb ? "k lb" : " t"), "lifted" + (V0 ? ", " + (V >= V0 ? "up " : "down ") + pct(V, V0) + "%" : ""), 0), tr.str != null ? st(tr.sk, (tr.str < 0 ? "-" : "+") + n(Math.abs(tr.str), 1) + "%", strT, 1) : "", tr.fav != null ? st(null, DL[tr.fav].slice(0, 3), "favourite day", 2) : tr.mins ? st(null, n(tr.mins) + " min", "a session", 2) : ""].filter(Boolean)) : ""}</div>` });
    if (tr.n && tr.mu.length > 1) {
      const z = [...tr.mu].sort((x, y) => y[1] - x[1]), vs = z[0][2] != null; if (vs) tr.mu.filter(x => cmp(x[1], x[2]) === "dn").sort((x, y) => x[1] / x[2] - y[1] / y[2]).slice(0, 2).forEach(x => put("dn", "gym", x[0]));
      S.push({ c: ["#ff8d4a", "#a02fd0", "#2a0d38"], h: `${hd("target", "Muscle balance")}<h1 class="one">${z[0][0]} led, ${low(z[z.length - 1][0])} lagged</h1><p class="sub u" style="font-size:15px">Bigger means more sets.${vs ? ` Dashed is ${prev}.` : ""}</p><div class="bw">${bubbles(tr.mu)}</div>${vs ? `<div class="lg u" style="--d:1.2s">${["up", "ok", "dn"].map(k => `<span class="${k}">${m(k)}${{ up: "More", ok: "Same", dn: "Less" }[k]}</span>`).join("")}</div>` : ""}` });
    }
    if (tr.list.length) win(tr.list.length * .12, "trophy", "Record breaker", pl(tr.list.length, "new personal best") + " in one month."); records(tr, S, put, "month");
    if (wt) bodyMonth(G, S, put, mon);
    streaks(S, G.sk, `At the end of ${mon}, your longest was`);
    const Lg = G.sk.filter(q => q.c > 1).sort((x, y) => y.c - x.c)[0]; if (Lg) win(.01, "flame", "Streak keeper", `${Lg.name}, ${pl(Lg.c, "week")} in a row.`);
    const A = aw.sort((x, y) => y[0] - x[0])[0], top = A ? `<div class="box aw"><div class="em"><svg class="rs" viewBox="0 0 64 64" aria-hidden="true">${[...Array(12)].map((_, i) => `<circle cx="32" cy="9" r="7" fill="#ffcf4a" transform="rotate(${i * 30} 32 32)"/>`).join("")}<circle cx="32" cy="32" r="23" fill="#ffe28a"/></svg>${I[A[1]]}</div><div><b>${A[2]}</b><span>${A[3]}</span></div></div>` : "";
    S.push(last(hd("trophy", mon), top, a, G, MN(plus(r.to, 1))));
    return S;
  }
  function bodyMonth(G, S, put, mon) {
    const { wt, phase: ph, r } = G, dx = wt.dx, x = dx == null ? 0 : Math.abs(dx), keep = ph === "maintain", steady = x < .05, goal = toGoal(G, wt.cur), days = wt.days, read = days.filter(v => v != null).length; put(wt.k, "scale", "Weight"); put(wt.fk, "target", "Body fat"); put(wt.lk, "arm", "Lean mass");
    const head = dx == null ? n(kg(wt.cur), 1) + " " + U : steady ? "Weight held steady" : keep && x <= 1 ? `Within ${n(kg(x), 1)} ${U}` : `${dx < 0 ? "Down" : "Up"} ${n(kg(x), 1)} ${U}`;
    const why = keep ? (wt.k === "ok" ? "steady all month" : (dx < 0 ? "down" : "up") + ` more than ${lb ? "2 lb" : "1 kg"}`) : ph === "cut" ? (wt.k === "ok" ? goal || "coming down" : "weight isn't falling") : wt.pace > .5 ? "rising faster than planned" : wt.pace < .1 ? "not gaining yet" : one(wt.pace) + ` ${U} a week, a good pace`;
    let made = "";
    if (wt.fat != null) {
      const f = wt.fat, l = wt.lean, same = x >= .2 && f * dx > 0 && l * dx > 0, q = f / dx;
      made = `<div class="box u" style="--d:.5s"><p>${x < .2 ? "What changed" : dx < 0 ? "What you lost" : "What you gained"}</p>${same ? `<div class="sil"><i style="flex:${Math.max(.3, q)};background:${COL[wt.fk] || FC}">${one(Math.abs(f))} ${U} fat</i><i style="flex:${Math.max(.3, 1 - q)};background:${COL[wt.lk] && wt.lk === "dn" ? DN : wt.lk ? OK : LC}">${one(Math.abs(l))} ${U} lean</i></div>` : `<div class="g2" style="margin:4px 0 8px">${st(wt.fk, sg(f), "fat", 0)}${st(wt.lk, sg(l), "lean", 1)}</div>`}<p style="font-weight:500;margin:0">Body fat went from ${wt.f0.toFixed(1)}% to ${wt.f1.toFixed(1)}%. ${madeOf(ph, dx, f, wt.fk, wt.lk)}</p></div>`;
    }
    let by = ""; const go = wt.left, tw = ph === "cut" ? -1 : 1;
    if (go != null && dx != null && ph && !keep && go * tw > .1 && dx * tw > .1) { const t = go / dx * 30.4; if (t < 550) { const e = plus(r.to, Math.round(t)), q = +e.slice(8); by = `<div class="box nx u" style="--d:.8s"><div class="ic">${I.target}</div><div><b>${one(G.goal)} ${U} by ${q < 11 ? "early" : q < 21 ? "mid" : "late"} ${MN(e)}${e.slice(0, 4) !== r.to.slice(0, 4) ? " " + e.slice(0, 4) : ""}</b><span>If you keep up ${mon}'s pace.</span></div></div>`; } }
    const N = days.length, sh = MN(r.from, "short");
    S.push({ c: ["#27b4e8", "#2a62d8", "#081f4a"], h: `${hd("scale", "Body")}<h1>${head}</h1>${chip(wt.k, why)}${wt.dx != null ? `<p class="sub u">Since the end of ${MN(G.prevFrom)}.</p>` : ""}${!wt.k && goal ? `<p class="sub u">You're ${goal === "at your goal" ? goal : goal.replace(" to ", " from ")}.</p>` : ""}<div class="fill"><div class="box u"><p>Weight in ${mon}</p>${line(days, body, 108, ["1 " + sh, N + " " + sh])}${read < 2 ? '<p style="font-weight:500;margin:6px 0 0;font-size:12.5px">Only one weigh-in this month, so there\'s no line yet.</p>' : ""}</div>${made}${wt.fd.length > 1 ? `<div class="box u opt" style="--d:.6s"><p>Fat and lean mass in ${mon}, change</p>${comp(wt.fd, wt.ld, N, [0, Math.floor((N - 1) / 2), N - 1].map(i => [i, i + 1]))}${leg([["Fat", FC], ["Lean mass", LC]])}</div>` : ""}${by}</div>` });
  }

  /* ---------- annual ---------- */
  /* the year as twelve small calendars, one dot a day, coloured by workout */
  const poster = (y, on) => { const s = 14.6; let k = 0; return `<svg viewBox="0 0 346 424" role="img" aria-label="Every workout of ${y} on a calendar">${ML.map((nm, i) => { const ox = i % 3 * 122, oy = Math.floor(i / 3) * 108, ds = new Date(y, i + 1, 0).getDate(), at = (new Date(y, i, 1).getDay() + 6) % 7; return `<text x="${ox}" y="${oy + 10}">${nm.slice(0, 3)}</text>${[...Array(ds)].map((_, d) => { const q = at + d, t = on[`${y}-${String(i + 1).padStart(2, "0")}-${String(d + 1).padStart(2, "0")}`]; k++; return `<circle class="po" style="--n:${k}" cx="${(ox + 6 + q % 7 * s).toFixed(1)}" cy="${(oy + 23 + Math.floor(q / 7) * s).toFixed(1)}" r="${t ? 6 : 2.6}" fill="${t ? t.color : "rgba(255,255,255,.32)"}"/>`; }).join("")}`; }).join("")}</svg>`; };
  /* one block per workout, dropped onto its month */
  const stack = (by, types) => { const mx = Math.max(8, ...by.map(l => l ? l.length : 0)), H = 196, b = Math.min(15, H / mx), at = k => types.findIndex(t => t.k.id === k.id); let k = 0; return `<svg viewBox="0 0 330 ${H + 22}" role="img" aria-label="Workouts each month: ${by.map((l, i) => ML[i] + " " + (l ? l.length : "no data")).join(", ")}">${by.map((l, i) => { const x = i * 27.6 + 2; return (l ? [...l].sort((p, q) => at(p) - at(q)).map((t, j) => `<rect class="dp" style="--n:${k++}" x="${x}" y="${(H - (j + 1) * b).toFixed(1)}" width="22" height="${(b - Math.min(2, b / 4)).toFixed(1)}" rx="3" fill="${t.color}"/>`).join("") : `<rect x="${x}" y="${H - 26}" width="22" height="24" rx="4" fill="none" stroke="#fff" stroke-opacity=".35" stroke-dasharray="3 3"/>`) + `<text x="${x + 11}" y="${H + 16}" text-anchor="middle">${MS[i]}</text>`; }).join("")}</svg>`; };
  /* weight lifted, turned into something you can picture: the largest thing that still gives at least 8 of them. Weights are in tonnes. */
  const THING = [["blue whale", 150, '<path d="M4 24q2-13 20-14 16 0 24 9 4 3 8 0l5-7q3 6-1 11 3 4 0 7-5 0-8-4-10 9-26 8Q8 33 4 24z"/><circle cx="13" cy="22" r="1.4" fill="#26103f"/>'], ["double-decker bus", 12.5, '<path d="M8 5h48a4 4 0 014 4v26H4V9a4 4 0 014-4z"/><path d="M9 10h11v7H9zM23 10h11v7H23zM37 10h11v7H37zM9 21h11v7H9zM23 21h11v7H23zM37 21h11v7H37z" fill="#26103f" opacity=".6"/><circle cx="17" cy="36" r="4.5"/><circle cx="47" cy="36" r="4.5"/>'], ["elephant", 6, '<path d="M8 20Q10 7 27 7q8 0 12 3 4-4 10-3 9 2 9 12 0 6 1 10 1 3 4 2v4q-7 2-9-4l-1-6q-3 3-7 2v12h-8v-9H23v9h-8V27q-3-1-4-4-1 4-2 8H6q-1-6 2-11z"/><path d="M41 11q7 2 5 11-7 0-8-7" fill="none" stroke="#26103f" stroke-width="1.8"/><circle cx="51" cy="15" r="1.5" fill="#26103f"/>'], ["car", 1.4, '<path d="M4 25q0-6 7-7l7-8q2-2 5-2h15q3 0 5 2l7 8q10 1 10 8v6H4z"/><path d="M17 17l5-5h7v5zM32 17v-5h6l5 5z" fill="#26103f" opacity=".6"/><circle cx="17" cy="33" r="5"/><circle cx="47" cy="33" r="5"/>']];
  function herd(t) {
    const z = THING.find(q => t / q[1] >= 8) || THING[3], c = Math.max(1, Math.round(t / z[1])), per = [1, 2, 5, 10, 20, 50].find(p => c / p <= 30) || 50, k = Math.max(1, Math.round(c / per)), nm = c === 1 ? z[0] : z[0] + (/s$/.test(z[0]) ? "es" : "s");
    return [`That's about ${gb(c)} ${nm}, at ${lb ? gb(Math.round(z[1] * 10 * LB) * 100) + " lb" : z[1] + " tonnes"} each.${per > 1 ? ` Each one here is ${per}.` : ""}`, `<div class="hrd" style="--c:${k > 20 ? 6 : k > 9 ? 5 : 3}" role="img" aria-label="${c} ${nm}">${[...Array(k)].map((_, i) => `<svg viewBox="0 0 64 42" style="--n:${i}" fill="${["#ffd84d", "#ff9ec7", "#8fd0ff", "#5ff0ae", "#c9a0ff"][i % 5]}" aria-hidden="true">${z[2]}</svg>`).join("")}</div>`];
  }
  /* top three muscles on a podium, the rest in order underneath */
  function podium(mu) {
    const P = [[1, 3, 92, "#d7deee", "#8f9bb5"], [0, 121, 128, "#ffe28a", "#e09a12"], [2, 239, 66, "#f2b184", "#a85c2a"]], B = 262, rest = mu.slice(3), per = rest.length > 5 ? Math.ceil(rest.length / 2) : rest.length, rows = Math.ceil(rest.length / (per || 1));
    return `<svg viewBox="0 0 346 ${B + 8 + rows * 66}" role="img" aria-label="Most trained muscles: ${mu.map(x => x[0] + " " + x[1] + " sets").join(", ")}"><defs>${P.map((p, i) => `<linearGradient id="pd${i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p[3]}"/><stop offset="1" stop-color="${p[4]}"/></linearGradient>`).join("")}</defs>${P.map(([r, x, h, c], i) => { const q = mu[r]; if (!q) return ""; const o = 2 - r, z = r ? 84 : 104; return `<rect class="ri" style="--n:${o}" x="${x}" y="${B - h}" width="104" height="${h}" rx="14" fill="url(#pd${i})"/><g transform="translate(${x + 52 - z / 2} ${B - h - z - 6})"><g class="hop" style="--n:${o}">${mus(q[0], c, `width="${z}" height="${z}"`)}</g></g><g class="fd" style="--d:${(1.1 + o * .25).toFixed(2)}s"><text x="${x + 52}" y="${B - h + 25}" text-anchor="middle" style="font:800 20px Sora;fill:#1c0b38">${r + 1}</text><text x="${x + 52}" y="${B - h + 42}" text-anchor="middle" style="font:700 ${q[0].length > 9 ? 13 : 14}px Sora;fill:#1c0b38">${q[0]}</text><text x="${x + 52}" y="${B - h + 58}" text-anchor="middle" style="fill:#1c0b38">${gb(q[1])} sets</text></g>`; }).join("")}${rest.map(([k, v], i) => { const j = Math.floor(i / per), inRow = Math.min(per, rest.length - j * per), w = 346 / inRow, x = w * (i % per) + w / 2, y = B + 12 + j * 66; return `<g class="po" style="--n:${i};--g:.1s">${mus(k, i === rest.length - 1 ? DN : OK, `x="${x - 17}" y="${y}" width="34" height="34"`)}<text x="${x}" y="${y + 46}" text-anchor="middle">${nick(k)} <tspan style="font-weight:500;opacity:.85">${gb(v)}</tspan></text></g>`; }).join("")}</svg>`;
  }
  /* weight through the year, on bands for each phase */
  const PC = { cut: ["#ff9a5c", "Cut"], maintain: ["#8fd0ff", "Maintain"], bulk: ["#c9a0ff", "Bulk"], null: ["#ffffff", ""] };
  function wline(w, bands) {
    const W = 330, H = 158, z = w.map((v, i) => [i, v]).filter(q => q[1] != null), v = z.map(q => q[1]), a = Math.min(...v), b = Math.max(...v), X = i => 12 + i * 27.8, Y = x => b === a ? 70 : 112 - (x - a) / (b - a) * 66, P = z.map(q => X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1)), A = z[0], L = z[z.length - 1], fr = s => { const d = sd(s); return d.getMonth() + (d.getDate() - 1) / 31; }, end = L[0] > 9;
    /* after a sharp drop the line runs through the space above the last point, so its label goes beside it */
    const steep = z.length > 1 && Y(L[1]) - Y(z[z.length - 2][1]) > 14;
    return `<svg class="ln" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight each month: ${z.map(q => ML[q[0]] + " " + body(q[1])).join(", ")}">${bands.map((q, i) => { const x = Math.max(0, X(fr(q.from)) - 12), e = i === bands.length - 1 ? W : X(fr(bands[i + 1].from)) - 12, c = PC[q.p]; return `<g class="fd" style="--d:${.3 + i * .25}s"><rect x="${x.toFixed(1)}" y="0" width="${Math.max(0, e - x - 2).toFixed(1)}" height="130" rx="10" fill="${c[0]}" opacity="${q.p ? .24 : .06}"/>${e - x > 60 ? `<text x="${(x + 9).toFixed(1)}" y="16" style="fill:${c[0]}">${c[1]}</text>` : ""}</g>`; }).join("")}<path class="p" pathLength="1" d="M${P.join("L")}"/>${L[0] - A[0] > 4 ? `<text x="${X(A[0])}" y="${Y(A[1]) - 11}">${body(A[1])}</text>` : ""}<circle class="ping" cx="${X(L[0])}" cy="${Y(L[1])}" r="7" fill="#fff"/><circle class="dot" cx="${X(L[0])}" cy="${Y(L[1])}" r="8" fill="#fff"/><text class="dot" ${steep ? `x="${X(L[0]) - 15}" y="${Y(L[1]) + 9}" text-anchor="end"` : `x="${end ? W - 4 : X(L[0])}" y="${Y(L[1]) - 14}" text-anchor="${end ? "end" : "middle"}"`}>${body(L[1])}</text>${MS.map((t, i) => `<text x="${X(i)}" y="150" text-anchor="middle" style="font-weight:500;opacity:.8">${t}</text>`).join("")}</svg>`;
  }
  const WHO = { breaker: (c, d) => ["The Record Breaker", `${c} personal bests, about one every ${d === 1 ? "day" : d + " days"}.`], power: p => ["The Powerhouse", `Your lifts are up ${p}% on average.`], unbreakable: c => ["The Unbreakable", `${c} weeks in a row with a workout.`], regular: c => ["The Regular", `${c} workouts. The gym knows your name.`], round: c => ["The All-Rounder", `${pl(c, "workout")}, and every one counted.`] };
  function yearly(G) {
    const { y, tr, vo, str, pb, mu, wt, sk, mo } = G, S = [], { a, put } = board();
    S.push({ c: ["#ff5f8f", "#5b3cf0", "#140a33"], h: `<div class="fx">${poster(y, tr.on)}</div><h1 class="yr">${y}</h1><p class="sub u" style="--d:.8s">Your year, one dot at a time.</p><p class="foot u" style="--d:1.1s;margin-top:10px;text-align:left">Tap to start</p>` });
    put(tr.k, "gym", "Training");
    S.push({ c: ["#ff7a45", "#d92f6b", "#3a0d2c"], h: `${hd("gym", "Training")}<h1>${n(tr.n)} workout${tr.n === 1 ? "" : "s"}</h1><p class="sub u">${ML[tr.busy]} was your busiest month, with ${tr.by[tr.busy].length}.${tr.since ? ` Counted from ${dl(tr.since)}, your oldest workout here.` : ""}</p><div class="fill"><div class="box u"><p>Every workout, by month</p>${stack(tr.by, tr.types)}${leg([...tr.types.slice(0, 8).map(q => [q.k.name + " " + q.n, q.k.color]), ...(tr.by.includes(null) ? [["No data", 0]] : [])])}</div><div class="g3">${st(null, n(tr.hours) + (tr.hours === 1 ? " hour" : " hours"), "in the gym", 0)}${st(tr.k, n(tr.week, 1) + " a week", tr.k === "up" ? "and rising" : tr.k === "dn" ? "lower lately" : tr.k ? "and steady" : "on average", 1)}${st(null, DL[tr.fav], "favourite day", 2)}</div></div>` });
    if (vo) { const [say, pic] = herd(vo.all / 1000), big = v => lb ? n(kg(v) / 1000, "k") + "k lb" : n(v / 1000, "k") + " tonnes"; put(vo.k, "gym", "Weight lifted"); S.push({ c: ["#c65cff", "#ff6a3d", "#26103f"], h: `${hd("gym", "Weight lifted")}<h1>${big(vo.all)}</h1><p class="sub u">${say}</p>${pic}<div class="g2">${st(null, big(vo.best), "heaviest month, " + ML[vo.bi], 0)}${st(null, n(kg(vo.one), "k") + " " + U, "heaviest workout, " + dl(vo.od), 1)}</div>` }); }
    if (str) {
      put(str.k, "trophy", "Strength"); const A = str.list, mx = Math.max(...A.map(q => Math.abs(q.p)), 1), g = A.filter(q => q.p >= 1).length, b = A[0];
      S.push({ c: ["#ffb52e", "#e0405a", "#3a0f1c"], h: `${hd("up", "Strength")}<h1>${g ? `${n(g)} of ${pl(A.length, "muscle")} got stronger` : "Strength held"}</h1><p class="sub u">${b.p >= 1 ? `${b.m} gained the most, up ${Math.round(b.p)}%. ` : ""}Estimated 1-rep max, first weeks to now.</p><div class="fill"><div class="box u ms${A.length > 8 ? " many" : ""}">${A.map((q, i) => { const k = q.p >= 1 ? "up" : q.p < -3 ? "dn" : "ok"; return `<div class="mr ${k}" style="--n:${i}">${mus(q.m, COL[k])}<div><b>${q.m}</b><em>${q.p <= -.5 ? "-" : q.p >= .5 ? "+" : ""}${n(Math.abs(q.p))}%</em><div class="tk"><i style="width:${Math.max(2, Math.abs(q.p) / mx * 100)}%;background:${COL[k]}"></i></div><small>${q.c ? `Across ${pl(q.c, "exercise")}` : `${esc(q.title)}, ${one(q.a)} to ${one(q.b)} ${U}`}</small></div></div>`; }).join("")}</div>${str.none.length ? `<p class="foot u" style="margin:0">Not enough to compare yet for ${low(jn(str.none))}.</p>` : ""}</div>` });
    }
    if (pb) { put("up", "trophy", pl(pb.n, "PB")); const mx = Math.max(...pb.by.map(x => x || 0), 1); S.push({ c: ["#ffcf3a", "#f0602b", "#43190a"], h: confetti() + `<div class="pbn medal">${wreath('aria-hidden="true"', `<path class="ls" d="${Art.star5(100, 42, 11)}" fill="url(#gd)"/>`)}<div><span>${n(pb.n)}</span><small>PERSONAL BEST${pb.n === 1 ? "" : "S"}</small></div></div><div class="box u" style="--d:.5s;margin:10px 0"><p>When they came</p><div class="tl">${pb.by.map((x, i) => `<div>${x || ""}<i class="${x ? "" : "z"}" style="--n:${i};--h:${x ? 10 + x / mx * 58 : 4}px"></i>${MS[i]}</div>`).join("")}</div></div><div class="pbs">${pb.top.map((q, i) => `<div class="box u" style="--d:${.9 + i * .25}s;padding:8px 0"><div><b>${esc(q.title)}</b><span>${setText(q)}</span></div><em>+${n(val(q, q.now - q.old), 1)} ${unitOf(q)}</em></div>`).join("")}</div>` }); }
    if (mu.length > 3) { const z = mu[mu.length - 1]; S.push({ c: ["#ff8d4a", "#a02fd0", "#2a0d38"], h: `${hd("target", "Muscles")}<h1 class="one">${mu[0][0]} took the crown</h1><p class="sub u" style="font-size:15px">Sets this year. ${z[0]} had the fewest, with ${gb(z[1])}.</p><div class="fx">${podium(mu)}</div>` }); }
    if (wt) {
      put(wt.k, "scale", "Weight"); put(wt.fk, "target", "Body fat"); put(wt.lk, "arm", "Lean mass"); const x = Math.abs(wt.dx), g = toGoal(G, wt.b), pts = v => v.map((q, i) => [i, q]).filter(q => q[1] != null), many = wt.bands.length > 1, say = wt.fm ? madeOf(G.phase, wt.dx, wt.fat, wt.fk, wt.lk) : "";
      S.push({ c: ["#27b4e8", "#2a62d8", "#081f4a"], h: `${hd("scale", "Body")}<h1>${x < .3 ? "Weight held steady" : `${wt.dx < 0 ? "Down" : "Up"} ${n(kg(x), 1)} ${U}`}</h1>${chip(wt.k, g || "over the year")}<div class="fill"><div class="box u"><p>Weight through the year</p>${wline(wt.w, many ? wt.bands : [])}${!many && G.phase ? `<p style="margin:6px 0 0;font-weight:500">${PW[G.phase][0]}.</p>` : ""}</div>${wt.fm ? `<div class="box u" style="--d:.5s"><p>Fat and lean mass, change since ${ML[wt.fm.findIndex(q => q != null)]}</p>${comp(pts(wt.fm), pts(wt.lm), 12, MS.map((t, i) => [i, t]))}${leg([["Fat", FC], ["Lean mass", LC]])}</div><p class="foot u bn" style="--d:.8s;margin:0;text-align:left">${say} Lean mass is everything except fat.</p>` : ""}</div>` });
    }
    if (sk.length) { const L = [...sk].sort((p, q) => q.c - p.c)[0]; S.push({ c: FIRE, h: `${hd("flame", "Longest streaks")}<h1>${pl(L.c, "week")} without a miss</h1><p class="sub u">${L.name} was your longest streak of ${y}.</p><div class="fill"><div class="g2">${sk.map((q, i) => flame(q, i, true)).join("")}</div></div>` }); }
    if (mo) {
      const b = mo.best, words = mo.why.map(([k, v]) => k === "n" ? pl(v, "workout") : k === "vol" ? bulk(v).replace("t", " tonnes").replace("k", "k lb") + " lifted" : k === "min" ? hm(v) + " in the gym" : pl(v, "PB"));
      S.push({ c: ["#5ff0ae", "#2f6bff", "#0b1c3d"], h: `${hd("trophy", "Month by month")}<h1>${ML[b]} was your best month</h1><p class="sub u">${words.length ? `${ML[b]} had ${jn(words)}.` : `${ML[b]} was the best all round.`}</p><div class="fill"><div class="box u"><div class="gd"><span></span>${MS.map((t, i) => `<span class="${i === b ? "w" : ""}">${t}</span>`).join("")}${mo.rows.map(([k, v], j) => `<b>${k}</b>${v.map((q, i) => `<i class="${q ? "" : "z"}" style="--n:${i + j};--b:${COL[q] || "none"}"></i>`).join("")}`).join("")}</div>${leg([["Above your average", UP], ["About average", OK], ["Below", DN], ...(mo.rows.some(q => q[1].includes(null)) ? [["No data", 0]] : [])])}</div></div>` });
    }
    const who = WHO[G.who[0]](...G.who.slice(1));
    S.push(last(confetti() + hd("trophy", "Your " + y), `<div class="box crd"><p>This year you were</p><h2>${who[0]}</h2><span>${who[1]}</span></div>`, a, G, y + 1));
    return S;
  }
  const slides = G => { lb = G.lb; U = lb ? "lb" : "kg"; return { week, month: monthly, year: yearly }[G.type](G).concat(G.free ? withPro(G) : []); };

  /* ---------- player ---------- */
  /* Full screen, in a shadow root so its styles and the app's can't touch each other. Slides move on every 8 seconds; tap the sides to skip, hold to pause, swipe down, Escape or × to close. */
  let shut = null, change = null;
  function play(r, G, closed) {
    if (shut) return;
    const box0 = document.createElement("dialog"), host = document.createElement("div"); box0.id = "recap"; box0.setAttribute("aria-label", { week: "Weekly", month: "Monthly", year: "Annual" }[r.type] + " recap"); box0.append(host); document.body.append(box0);
    const root = host.attachShadow({ mode: "open" }); root.innerHTML = `<style>${CSS}</style><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><clipPath id="mcl"><circle cx="22" cy="22" r="21.5"/></clipPath><linearGradient id="mgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs></svg><div id="story"><div class="scn"></div><div class="glow"></div><div class="pg" id="pg"></div><div id="s"></div><button id="x" type="button" aria-label="Close">×</button></div>`;
    const $ = s => root.querySelector(s), box = $("#story"), pg = $("#pg"), ac = new AbortController(), o = { signal: ac.signal }; let S = [], at = 0, held = false, run = 0, d = null;
    const hold = v => { held = v; box.classList.toggle("hold", v); }, bars = () => { pg.innerHTML = S.map((_, j) => `<i class="${j < at ? "done" : ""}"></i>`).join(""); };
    const close = shut = () => { if (!shut) return; shut = change = null; ac.abort(); run++; box0.close(); box0.remove(); closed(); };
    function count() {
      const id = ++run, all = [...root.querySelectorAll("[data-n]")], put = (e, q) => e.textContent = F[e.dataset.f](+e.dataset.n * q); if (RM) return;
      let t = 0, l = performance.now(); all.forEach(e => put(e, 0));
      const f = now => { if (id !== run) return; if (!held) t += now - l; l = now; const p = Math.min(1, Math.max(0, (t - 250) / 1200)); all.forEach(e => put(e, 1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
    }
    function go(i) {
      at = Math.max(0, Math.min(S.length - 1, i)); const s = S[at]; box.style.setProperty("--at", S.length > 1 ? at / (S.length - 1) : 0); box.classList.toggle("open", !at);
      ["a", "b", "c"].forEach((k, j) => box.style.setProperty("--" + k, s.c[j])); box.style.setProperty("--dur", DUR + "ms");
      [...pg.children].forEach((e, j) => { e.className = ""; void e.offsetWidth; e.className = j < at || (s.last && j === at) ? "done" : j === at ? "now" : ""; });
      $("#s").innerHTML = `<div class="sl" role="group" aria-label="${at + 1} of ${S.length}">${s.h}</div>`; fit(); count();
    }
    /* On small phones a slide can be taller than the screen. Leave out what's optional, then the award, then fold the scoreboard's longest list into "N more", until it fits. */
    function fit() {
      const f = $(".sl .fill"); if (!f) return;
      const over = () => { const c = [...f.children].find(e => e.offsetHeight); return c && c.offsetTop < f.offsetTop; }, b = f.querySelector(".bd");
      for (const e of [...f.querySelectorAll(":scope>.opt")].reverse()) if (over()) e.remove();
      const aw = f.querySelector(".aw"); if (aw && over()) aw.remove();
      for (let k = 0; b && k < 20 && over(); k++) {
        const L = [...b.querySelectorAll(".gp")].map(g => { const c = [...g.querySelectorAll("li")], more = c.find(x => /^\d+ more$/.test(x.textContent.trim())); return { g, more, c: c.filter(x => x !== more) }; }).sort((x, y) => y.c.length - x.c.length)[0]; if (!L || L.c.length < 2) break;
        const gone = L.c.pop(); let e = L.more; if (!e) { e = gone.cloneNode(false); L.g.querySelector("ul").append(e); } gone.remove(); e.textContent = +L.g.querySelector("em").textContent - L.c.length + " more";
      }
      const sub = root.querySelector(".sl>.sub"); if (sub && over()) sub.remove();
      for (const e of [...f.querySelectorAll(":scope>.box:not(.nx)")].reverse()) if (over() && f.querySelectorAll(":scope>.box").length > 1) e.remove();
    }
    const next = () => { if (at < S.length - 1) go(at + 1); };
    $("#x").addEventListener("click", close, o); box0.addEventListener("cancel", e => { e.preventDefault(); close(); }, o); pg.addEventListener("animationend", next, o);
    box.addEventListener("pointerdown", e => { if (e.target.closest("button, a") || !e.isPrimary) return; d = { x: e.clientX, y: e.clientY, t: Date.now() }; hold(true); }, o);
    addEventListener("pointerup", e => {
      if (!d || !e.isPrimary) return; const q = d, dx = e.clientX - q.x, dy = e.clientY - q.y; d = null; hold(false);
      if (dy > 90 && dy > Math.abs(dx)) return close(); if (Math.abs(dx) > 50) return dx < 0 ? next() : go(at - 1);
      if (Date.now() - q.t < 300) { const b = box.getBoundingClientRect(); if (e.clientX - b.left < b.width * .3) go(at - 1); else next(); }
    }, o);
    addEventListener("pointercancel", () => { d = null; hold(false); }, o);
    box.addEventListener("click", e => { const b = e.target.closest("[data-b]"); if (b) b.dataset.b === "done" ? close() : go(0); }, o);
    addEventListener("keydown", e => { if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft") go(at - 1); }, o);
    document.addEventListener("visibilitychange", () => hold(document.hidden), o);
    /* new numbers while it's open: the slide on screen is left alone */
    change = G => { const old = S.length; S = slides(G); if (S.length === old) return; at = Math.min(at, S.length - 1); bars(); pg.children[at].className = S[at].last ? "done" : "now"; };
    S = slides(G); bars(); box0.showModal(); go(0); $("#x").focus({ preventScroll: true });
  }
  return { play, slides, swap: G => change && change(G), close: () => shut && shut() };
})();
