/* The maths behind editing a whole routine: what each exercise's sets are measured in, what has changed, and where top sets end up.
   The popup itself is in app.js. Works on a copy: {title, ex: [{u, from, id, title, rest, sets: [{u, from, v}]}]}.
   from: its position in the routine as read from Hevy, or null if it's new. v: the set as Hevy has it, with anything typed put straight in. */
const Routine = (() => {
  const LB = 0.45359237, some = v => v !== null && v !== undefined && v !== "";
  /* key: [heading, field, how many of Hevy's units in one shown, decimals] */
  const UNIT = { kg: ["kg", "weight_kg", 1, 2], reps: ["Reps", "reps", 1, 0], sec: ["Seconds", "duration_seconds", 1, 0], min: ["Minutes", "duration_seconds", 60, 2], km: ["km", "distance_meters", 1000, 3], m: ["Metres", "distance_meters", 1, 0], floors: ["Floors", "custom_metric", 1, 0], steps: ["Steps", "custom_metric", 1, 0] };
  const COLS = { reps_only: ["reps"], bodyweight_reps: ["reps"], duration: ["sec"], weight_duration: ["kg", "sec"], distance_duration: ["km", "min"], short_distance_weight: ["kg", "m"], floors_duration: ["floors", "min"], steps_duration: ["steps", "min"] };
  const cols = type => COLS[type] || ["kg", "reps"];
  const head = (k, type, lb) => k === "kg" ? (lb ? "lb" : "kg") + (type === "bodyweight_assisted_reps" ? " help" : "") : UNIT[k][0];
  const ranged = v => !!v.rep_range && some(v.rep_range.start) && some(v.rep_range.end);
  /* one box's text. lo and hi are the two ends of a rep range. */
  function show(v, k, lb) {
    if (k === "lo" || k === "hi") return String(v.rep_range[k === "lo" ? "start" : "end"]);
    const [, f, by, dp] = UNIT[k], n = k === "reps" && !some(v.reps) && v.rep_range ? v.rep_range.start : v[f];
    if (!some(n) || (k === "kg" && !+n)) return "";
    if (k === "kg" && lb) return String(Math.round(n / LB * 10) / 10);
    return String(Math.round(n / by * 10 ** dp) / 10 ** dp);
  }
  /* put what was typed into the set. Empty is allowed, as in Hevy. False if it isn't a sensible number, and the set is left alone. */
  function type(v, k, text, lb) {
    const s = String(text).trim().replace(",", "."), end = k === "lo" || k === "hi", n = s === "" ? null : Number(s), most = { kg: lb ? 2200 : 1000, reps: 1000, lo: 1000, hi: 1000, sec: 86400, min: 1440, km: 1000, m: 100000 }[k] || 100000;
    if (n !== null && (!/^\d*\.?\d*$/.test(s) || !Number.isFinite(n) || n > most || n < 0 || (k !== "kg" && n === 0))) return false;
    if (["reps", "lo", "hi", "sec", "m", "floors", "steps"].includes(k) && n !== null && !Number.isInteger(n)) return false;
    if (end) { if (n === null) return false; v.rep_range = { ...v.rep_range, [k === "lo" ? "start" : "end"]: n }; return true; }
    if (k === "reps") delete v.rep_range;
    v[UNIT[k][1]] = n === null ? null : k === "kg" ? (lb ? Math.round(n * LB * 1e4) / 1e4 : n) : Math.round(n * UNIT[k][2]);
    return true;
  }
  const boxes = (v, type) => cols(type).flatMap(k => k === "reps" && ranged(v) ? ["lo", "hi"] : [k]);
  const wrong = s => (s.bad && s.bad.length > 0) || (ranged(s.v) && +s.v.rep_range.start > +s.v.rep_range.end);
  /* a set in words */
  function say(v, type, lb) {
    const t = cols(type).map(k => { const x = k === "reps" && ranged(v) ? show(v, "lo") + " to " + show(v, "hi") : show(v, k, lb); return !x ? "" : k === "kg" ? x + (lb ? " lb" : " kg") : k === "km" ? x + " km" : `${x} ${x === "1" ? UNIT[k][0].toLowerCase().replace(/s$/, "") : UNIT[k][0].toLowerCase()}`; }).filter(Boolean);
    return t.join(cols(type).includes("reps") ? " × " : ", ") || "empty";
  }
  let n = 0;
  const rest = e => Number(e.rest_seconds) || 0;
  /* the working copy of a routine as Hevy sent it */
  const open = (r, tpl) => ({ title: r.title || "Routine", ex: (r.exercises || []).map((e, i) => ({ u: ++n, from: i, id: e.exercise_template_id, title: (tpl[e.exercise_template_id] || {}).title || e.title || "Exercise", rest: rest(e), sets: (e.sets || []).map((s, j) => ({ u: ++n, from: j, v: { ...s } })) })) });
  const newSet = v => { const { index, ...rest } = v; return { u: ++n, from: null, v: structuredClone(rest) }; };
  const newEx = (id, title, sets) => ({ u: ++n, from: null, id, title, rest: 0, sets: sets.map(newSet) });
  /* another exercise in the same place: its sets and reps stay, the weight is kg, and anything it isn't measured in goes */
  function swap(e, id, title, type, kg) {
    const keep = cols(type).map(k => UNIT[k][1]);
    e.id = id; e.title = title;
    e.sets.forEach(s => { delete s.bad; delete s.text; ["weight_kg", "reps", "duration_seconds", "distance_meters", "custom_metric"].forEach(f => { if (!keep.includes(f)) s.v[f] = null; }); if (!keep.includes("reps")) delete s.v.rep_range; if (keep.includes("weight_kg")) s.v.weight_kg = s.v.type === "warmup" ? null : kg; });
  }
  const clock = s => s ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "off", count = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  /* ["a", "a", "b"] becomes "2 sets of a, 1 set of b" */
  const grouped = l => l.reduce((a, x) => { const z = a[a.length - 1]; z && z[0] === x ? z[1]++ : a.push([x, 1]); return a; }, []).map(([x, k]) => count(k, "set") + " of " + x).join(", ");
  /* every change, as [what, [in words]] */
  function changes(was, q, tpl, lb) {
    const L = [], old = was.exercises || [], kind = id => (tpl[id] || {}).type, name = e => (tpl[e.exercise_template_id] || {}).title || e.title || "Exercise";
    if (q.title.trim() !== (was.title || "Routine").trim()) L.push([was.title || "Routine", ["Renamed to " + q.title.trim()]]);
    q.ex.forEach(e => {
      if (e.from === null) return L.push([e.title, ["Added, " + count(e.sets.length, "set")]]);
      const o = old[e.from], bits = [], t = kind(e.id), said = e.id !== o.exercise_template_id;
      if (said) bits.push("Replaces " + name(o), grouped(e.sets.map(s => say(s.v, t, lb))));
      e.sets.forEach((s, j) => {
        if (s.from === null) return said || bits.push(`Set ${j + 1} added: ${say(s.v, t, lb)}`);
        const p = o.sets[s.from], a = say(p, t, lb), b = say(s.v, t, lb);
        if (a !== b && !said) bits.push(`Set ${j + 1}: ${a} becomes ${b}`);
        if ((p.type === "warmup") !== (s.v.type === "warmup")) bits.push(`Set ${j + 1} is ${s.v.type === "warmup" ? "now" : "no longer"} a warm-up`);
      });
      const gone = (o.sets || []).length - e.sets.filter(s => s.from !== null).length; if (gone) bits.push(count(gone, "set") + " removed");
      if (rest(o) !== e.rest) bits.push(`Rest timer ${clock(rest(o))} becomes ${clock(e.rest)}`);
      if (bits.length) L.push([e.title, bits]);
    });
    const left = q.ex.filter(e => e.from !== null).map(e => e.from);
    old.forEach((o, i) => { if (!left.includes(i)) L.push([name(o), ["Removed"]]); });
    const news = q.ex.findIndex(e => e.from === null);
    if (left.some((v, i) => i && v < left[i - 1]) || (news >= 0 && q.ex.slice(news).some(e => e.from !== null))) L.push(["Order", ["Exercises moved"]]);
    return L;
  }
  const ready = q => !!q.title.trim() && q.ex.length > 0 && !q.ex.some(e => e.sets.some(wrong));
  /* what the Worker needs to make the change */
  const pack = (was, q) => ({ had: { title: was.title, exercises: was.exercises }, title: q.title.trim(), edit: q.ex.map(e => ({ from: e.from, id: e.id, rest: e.rest || null, sets: e.sets.map(s => { const { index, ...v } = s.v; return v; }) })) });
  /* Top sets are remembered by position among an exercise's working sets, so they're worked out again after an edit.
     tops: {exercise key: position} for this routine. key: E.topKey. A top set that was removed or made a warm-up is forgotten. */
  function moveTops(tops, was, q, key) {
    const out = { ...tops }, old = was.exercises || [], now = q.ex.map(e => ({ exercise_template_id: e.id }));
    old.forEach((_, i) => delete out[key(old, i)]);
    q.ex.forEach((e, i) => {
      if (e.from === null) return;
      const at = tops[key(old, e.from)]; if (at == null) return;
      const j = old[e.from].sets.map((s, x) => [s, x]).filter(p => p[0].type !== "warmup")[at]; if (!j) return;
      const to = e.sets.filter(s => s.v.type !== "warmup").findIndex(s => s.from === j[1]);
      if (to >= 0) out[key(now, i)] = to;
    });
    return out;
  }
  return { cols, head, boxes, show, type, wrong, say, open, newSet, newEx, swap, changes, ready, pack, moveTops, clock };
})();
if (typeof module !== "undefined") module.exports = Routine;
