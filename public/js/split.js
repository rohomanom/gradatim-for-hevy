/* The workouts a split is made of: ready-made ones, the icons and colours to pick from, and matching Hevy routines to them.
   No page access, so it can be tested on its own. A workout is {id, name, icon, color, routines: [Hevy routine ids]}. */
const Split = (() => {
  const E = typeof Engine !== "undefined" ? Engine : require("./engine.js"), MAX = 8;
  /* each icon: its name, then its paths on a 24 x 24 box */
  const ICONS = {
    press: ['Bench press', '<path d="M2.5 15.5h14M5 15.5v5M14.5 15.5v5" stroke-width="1.6"/><circle cx="4.6" cy="12.6" r="1.9" fill="currentColor" stroke="none"/><path d="M7 13.4h7" stroke-width="3"/><path d="M14 13.4l3.6-1.6 1.4 7.2h2" stroke-width="2"/><path d="M8.6 13l1.8-3.4-1.6-3.4" stroke-width="1.9"/><circle cx="8.8" cy="5.2" r="3.4" stroke-width="1.6"/><circle cx="8.8" cy="5.2" r=".9" fill="currentColor" stroke="none"/>'],
    row: ['Row', '<path d="M2.5 21.3h19" stroke-width="1" opacity=".45"/><circle cx="18.4" cy="8.6" r="2" fill="currentColor" stroke="none"/><path d="M6.6 10.4L15.6 9.6" stroke-width="2.8"/><path d="M6.6 10.4l3.6 5-1.8 5.6h2.6" stroke-width="2"/><path d="M15.2 9.8l-3.4 1.8 1.4 3.4" stroke-width="1.7"/><path d="M6.5 15.2h13.4" stroke-width="1.4"/><rect x="7.4" y="12.2" width="2.4" height="6" rx=".8" stroke-width="1.3"/><rect x="16.6" y="12.2" width="2.4" height="6" rx=".8" stroke-width="1.3"/>'],
    rdl: ['Deadlift', '<path d="M2.5 21.3h19" stroke-width="1" opacity=".45"/><circle cx="17" cy="4.6" r="2" fill="currentColor" stroke="none"/><path d="M8.6 11.4L14.8 6.6" stroke-width="2.8"/><path d="M8.6 11.4l.8 5-.6 4.6h2.6" stroke-width="2"/><path d="M14.6 7l.2 8" stroke-width="1.7"/><path d="M5 15.6h15" stroke-width="1.4"/><rect x="5.8" y="12.6" width="2.4" height="6" rx=".8" stroke-width="1.3"/><rect x="16.8" y="12.6" width="2.4" height="6" rx=".8" stroke-width="1.3"/>'],
    legpress: ['Squat', '<path d="M2.5 21.3h19" stroke-width="1" opacity=".45"/><circle cx="13.2" cy="4.2" r="2" fill="currentColor" stroke="none"/><path d="M8 13.4L11.6 7.4" stroke-width="2.8"/><path d="M8 13.4h7.2l-2 5.6.2 2h3" stroke-width="2"/><path d="M11.4 8.4l3 2.2-3.4.4" stroke-width="1.7"/><path d="M3.2 7.8h17" stroke-width="1.4"/><rect x="4.2" y="4.8" width="2.4" height="6" rx=".8" stroke-width="1.3"/><rect x="16.8" y="4.8" width="2.4" height="6" rx=".8" stroke-width="1.3"/>'],
    pulldown: ['Pull up', '<path d="M12 1v2.6" stroke-width="1.2"/><path d="M3 3.8Q12 2.6 21 3.8" stroke-width="2"/><circle cx="12" cy="9" r="1.9" fill="currentColor" stroke="none"/><path d="M12 11.6v5.8" stroke-width="3.2"/><path d="M9.6 11.6L6.3 9 4.6 4M14.4 11.6l3.3-2.6 1.7-5" stroke-width="1.9"/><path d="M7 18.4h10" stroke-width="1.8"/><path d="M9 17.6v4.2M15 17.6v4.2" stroke-width="2"/><path d="M8 15.4h8" stroke-width="1.4" opacity=".6"/>'],
    db: ['Dumbbell', '<path d="M3 12h3M18 12h3M6 8v8M18 8v8M6 12h12"/>'],
    barbell: ['Barbell', '<path d="M2 12h20" stroke-width="1.6"/><rect x="5" y="5" width="3" height="14" rx="1"/><rect x="16" y="5" width="3" height="14" rx="1"/><path d="M3.2 9v6M20.8 9v6"/>'],
    kettlebell: ['Kettlebell', '<path d="M8.800 9.500L8 5.500Q8 3 12 3t4 2.500l-.8 4"/><path d="M8.800 9.500a6.500 6.500 0 106.400 0Q12 7.800 8.800 9.500z"/>'],
    ohp: ['Overhead press', '<path d="M3 4h18" stroke-width="1.500"/><rect x="4" y="1.500" width="2.200" height="5" rx=".8" stroke-width="1.300"/><rect x="17.800" y="1.500" width="2.200" height="5" rx=".8" stroke-width="1.300"/><circle cx="12" cy="7.300" r="1.900" fill="currentColor" stroke="none"/><path d="M12 10.800v4.700" stroke-width="3.200"/><path d="M10.500 10.500L7.800 8.500 8.600 4.300M13.500 10.500l2.700-2-.8-4.200" stroke-width="1.800"/><path d="M11 16l-1.600 5.800M13 16l1.600 5.800" stroke-width="2"/>'],
    raise: ['Lateral raise', '<circle cx="12" cy="4.500" r="2" fill="currentColor" stroke="none"/><path d="M12 9v6" stroke-width="3.400"/><path d="M11 8.500L4 9M13 8.500L20 9" stroke-width="1.900"/><path d="M3.200 6.500v5M20.800 6.500v5" stroke-width="2.200"/><path d="M11 16l-1.300 5.800M13 16l1.300 5.800" stroke-width="2"/>'],
    arm: ['Biceps', '<path d="M12.400 13A5 5 0 0122 15c0 3.900-4 7-9 7-4.100 0-8.200-.8-10.400-2.500-.4-.3-.6-.8-.6-1.300C2.100 12.700 2.600 2 10 2a3 3 0 013 3 2 2 0 01-2 2c-1.100 0-1.600-.4-2-1M15 14a5 5 0 00-7.600 2M10 6.800C8 8 9.500 13 8 15"/>'],
    chest: ['Chest', '<path d="M9 2.500Q9 5 4 6 2.500 7.500 3 11l3 1q.6 5 1.500 9.500h9q.9-4.500 1.500-9.500l3-1Q21.500 7.500 20 6q-5-1-5-3.500"/><path d="M12 8v5M6.600 11.500q1.600 3.300 5.400 1.500 3.800 1.800 5.400-1.500M12 16.500v2" stroke-width="1.500"/>'],
    back: ['Back', '<path d="M9 2.500Q9 5 4 6 2.500 7.500 3 11l3 1q.6 5 2 9.500h8q1.400-4.500 2-9.500l3-1Q21.500 7.500 20 6q-5-1-5-3.500"/><path d="M12 6v13M7 8.500q3.500.5 4 5M17 8.500q-3.500.5-4 5" stroke-width="1.400"/>'],
    core: ['Abs', '<path d="M5 3q2 8 .5 18M19 3q-2 8-.5 18"/><path d="M12 4.500v15M8.500 5.500Q10 4 12 5q2-1 3.500.5M8.300 10h7.400M8.300 14.500h7.400M9 19q3 2 6 0" stroke-width="1.500"/><path d="M8.500 5.500q-.5 7 .5 13.500M15.500 5.500q.5 7-.5 13.500" stroke-width="1.500"/>'],
    leg: ['Leg', '<path d="M7 2.500Q6 8 8 12.500 6.800 16 9 19.500V21.500h8.500q0-2-4.500-3 1.800-3.500.8-6Q16.500 8 16 2.500"/><path d="M9.500 12.300q1.800 1 3.600 0M11.500 4v4.500" stroke-width="1.400"/>'],
    glutes: ['Glutes', '<path d="M12 7.500C9.500 4.500 3.500 5.800 3.500 12.300 3.500 17.500 7.500 21 12 21s8.500-3.500 8.500-8.700C20.500 5.800 14.500 4.500 12 7.500z"/><path d="M12 7.500q-2 5.500.3 9.500M12 7q0-3 3.500-4.500.8 3-3.500 4.500z"/>'],
    body: ['Full body', '<circle cx="12" cy="4" r="2.200" fill="currentColor" stroke="none"/><path d="M12 9v5" stroke-width="4"/><path d="M10.800 8.600L5 5.200M13.200 8.600L19 5.200" stroke-width="2"/><path d="M11 15l-3.500 6.500M13 15l3.500 6.500" stroke-width="2.200"/>'],
    thrust: ['Hip thrust', '<path d="M2.500 21.300h19" stroke-width="1" opacity=".45"/><path d="M2.800 13.500h4.500v7" stroke-width="1.600"/><circle cx="4.500" cy="9.800" r="2" fill="currentColor" stroke="none"/><path d="M7.300 11.800l7.200-.6" stroke-width="2.800"/><path d="M14.500 11.200l4 1.500-.8 7.500h2.500" stroke-width="2"/><circle cx="12.600" cy="7.300" r="2.600" stroke-width="1.500"/>'],
    run: ['Running', '<circle cx="15" cy="4" r="2" fill="currentColor" stroke="none"/><path d="M13 8.500L10.500 14" stroke-width="3"/><path d="M13 8l3.500 3.500 3-.8M12 8L8 8.500 6 12M10.800 14.500l3.700 2.300L13.500 21.500M10 14.500L8.500 18H4" stroke-width="1.900"/>'],
    bike: ['Bike', '<circle cx="5.500" cy="16.500" r="3.700"/><circle cx="18.500" cy="16.500" r="3.700"/><path d="M5.500 16.500l4-7h6l3 7M9.500 9.500l3 7h-7M12.500 16.500l3-7M8 7.500h3M14.500 6.500h2.500"/>'],
    pulse: ['Heart rate', '<path d="M12 20.500S3.500 15.500 3.500 9a4.300 4.300 0 018.500-1.200A4.300 4.300 0 0120.500 9c0 6.500-8.500 11.500-8.500 11.500z"/><path d="M6 12h3l1.500-3 2.500 5.500 1.500-2.500H18" stroke-width="1.500"/>'],
    flame: ['Flame', '<path d="M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1-3-1-6 2-9.500z"/>'],
    bolt: ['Bolt', '<path d="M13.500 2.500L5 13.500h6l-1 8 8.500-11.500h-6z"/>'],
    star: ['Star', '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300 7.600 14 3 9.600l6.300-.8z"/>']
  };
  const COLORS = { "#7cc4ff": "Sky", "#6f9dff": "Blue", "#a98bff": "Violet", "#c9a0ff": "Lilac", "#ff9ec7": "Pink", "#ff7d7d": "Red", "#ff9a7a": "Coral", "#ffb86b": "Orange", "#ffe27a": "Yellow", "#b4ec6a": "Lime", "#7ee0b0": "Green", "#4fe0d0": "Teal" };
  /* id, name, icon, colour, muscles, and the words in a routine's title that mean this workout */
  const READY_MADE = [
    ["push", "Push", "press", "#7cc4ff", ["Chest", "Shoulders", "Triceps"], /push/],
    ["pull", "Pull", "row", "#c9a0ff", ["Back", "Biceps"], /pull(?!.?(up|down|over))/],
    ["legs", "Legs", "leg", "#4fe0d0", ["Quads", "Hamstrings", "Glutes", "Calves"], /\blegs?\b/],
    ["quads", "Quads", "legpress", "#7ee0b0", ["Quads", "Glutes"], /quad/],
    ["hams", "Hams", "rdl", "#ffb86b", ["Hamstrings", "Glutes"], /\bhams?\b|hamstring|posterior/],
    ["upper", "Upper", "pulldown", "#ff9ec7", ["Chest", "Back", "Shoulders"], /upper/],
    ["lower", "Lower", "leg", "#ff9a7a", ["Quads", "Hamstrings", "Glutes", "Calves"], /lower/],
    ["full", "Full body", "body", "#ffe27a", ["Chest", "Back", "Quads", "Hamstrings"], /(full|whole|total)[ -]?body/],
    ["chest", "Chest", "chest", "#6f9dff", ["Chest"], /chest|\bpecs?\b/],
    ["back", "Back", "back", "#a98bff", ["Back"], /\bback\b|\blats?\b/],
    ["shoulders", "Shoulders", "raise", "#ffd05c", ["Shoulders"], /shoulder|\bdelts?\b/],
    ["arms", "Arms", "arm", "#b4ec6a", ["Biceps", "Triceps"], /\barms?\b|bicep|tricep/],
    ["glutes", "Glutes", "glutes", "#ff86b0", ["Glutes", "Hamstrings"], /glute/],
    ["core", "Core", "core", "#6be4ff", ["Core"], /\bcore\b|\babs?\b|abdominal/],
    ["cardio", "Cardio", "run", "#ff7d7d", [], /cardio|\bruns?\b|running|treadmill|\bbike\b|cycl|\bspin\b|swim|hiit/]
  ].map(([id, name, icon, color, muscles, words]) => ({ id, name, icon, color, muscles, words }));
  const make = p => ({ id: p.id, name: p.name, icon: p.icon, color: p.color, routines: [] });

  /* the ready-made workout a routine looks like, by its title and then by the muscles it trains, or null when it isn't clear */
  function guess(routine, tpl) {
    const hit = named(routine.title); if (hit) return hit;
    const vec = E.load(routine.exercises, tpl);
    const near = READY_MADE.filter(p => p.muscles.length).map(p => [p.id, E.cosine(vec, Object.fromEntries(p.muscles.map(m => [m, 1])))]).sort((a, b) => b[1] - a[1])[0];
    return near[1] >= 0.8 ? near[0] : null;
  }
  /* the same, by title alone */
  function named(title) {
    const t = String(title || "").toLowerCase(), has = id => READY_MADE.find(p => p.id === id).words.test(t);
    if (has("full")) return "full";
    if (has("quads") && has("hams")) return "legs";
    if (has("push") && has("pull")) return "upper";
    /* the more exact names first, so "Legs (Quad)" is Quads and "Upper Push" is Push */
    const hit = ["quads", "hams", "push", "pull", "upper", "lower"].find(has);
    if (hit) return hit;
    /* otherwise whichever is named first, so "Chest and Triceps" is Chest */
    const first = READY_MADE.map(p => [p.id, t.search(p.words)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1])[0];
    return first ? first[0] : null;
  }
  /* a starting point for setup: ready-made workouts matching the routines this person uses, already linked */
  function start(workouts, routines, tpl, now = Date.now()) {
    const out = [];
    E.inUse(workouts, routines, tpl, now).forEach(r => {
      const id = guess(r, tpl); if (!id) return;
      let d = out.find(x => x.id === id);
      if (!d) { if (out.length === MAX) return; out.push(d = make(READY_MADE.find(p => p.id === id))); }
      d.routines.push(r.id);
    });
    return READY_MADE.map(p => out.find(d => d.id === p.id)).filter(Boolean);
  }
  /* a routine belongs to one workout, so linking it to another moves it */
  const link = (days, id, routine) => days.map(d => {
    const has = d.routines.includes(routine), rest = d.routines.filter(r => r !== routine);
    return { ...d, routines: d.id === id && !has ? [...rest, routine] : d.id === id || has ? rest : d.routines };
  });
  /* read saved or pasted workouts, keeping only what this version understands */
  function clean(days) {
    const seen = new Set(), used = new Set();
    return (Array.isArray(days) ? days : []).filter(d => d && d.id && !seen.has(String(d.id)) && seen.add(String(d.id))).slice(0, MAX).map(d => ({
      id: String(d.id).slice(0, 40), name: String(d.name || "Workout").slice(0, 30),
      icon: Object.hasOwn(ICONS, d.icon) ? d.icon : "db", color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : "#7cc4ff",
      routines: (Array.isArray(d.routines) ? d.routines : d.routine ? [d.routine] : []).map(r => String(r).slice(0, 120)).filter(r => !used.has(r) && used.add(r)).slice(0, 30)
    }));
  }

  /* ---------- a routine for a workout that has none ---------- */
  /* What to suggest, most important first, so the first few make a balanced session on their own. Each line is one exercise, with others
     that do the same job after it. Names are Hevy's own; any that aren't in the person's list are passed over. */
  const PLANS = {
    push: ["Bench Press (Barbell)|Bench Press (Dumbbell)|Chest Press (Machine)", "Shoulder Press (Dumbbell)|Overhead Press (Barbell)|Seated Shoulder Press (Machine)", "Triceps Pushdown|Triceps Rope Pushdown", "Lateral Raise (Dumbbell)|Lateral Raise (Cable)|Lateral Raise (Machine)", "Incline Bench Press (Dumbbell)|Incline Bench Press (Barbell)|Incline Chest Press (Machine)", "Overhead Triceps Extension (Cable)|Triceps Extension (Dumbbell)|Skullcrusher (Barbell)", "Chest Fly (Machine)|Cable Fly Crossovers|Chest Fly (Dumbbell)", "Chest Dip|Push Up"],
    pull: ["Lat Pulldown (Cable)|Pull Up|Lat Pulldown (Machine)", "Bent Over Row (Barbell)|Dumbbell Row|Seated Row (Machine)", "Bicep Curl (Dumbbell)|Bicep Curl (Barbell)|Bicep Curl (Cable)", "Face Pull|Rear Delt Reverse Fly (Machine)|Rear Delt Reverse Fly (Dumbbell)", "Seated Cable Row - V Grip (Cable)|Iso-Lateral Row (Machine)|T Bar Row", "Hammer Curl (Dumbbell)|Preacher Curl (Barbell)|Preacher Curl (Machine)", "Straight Arm Lat Pulldown (Cable)|Pullover (Dumbbell)", "Shrug (Dumbbell)|Shrug (Barbell)"],
    legs: ["Squat (Barbell)|Hack Squat (Machine)|Goblet Squat", "Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)", "Leg Press (Machine)|Leg Press Horizontal (Machine)", "Lying Leg Curl (Machine)|Seated Leg Curl (Machine)", "Standing Calf Raise (Machine)|Seated Calf Raise|Standing Calf Raise (Dumbbell)", "Leg Extension (Machine)", "Hip Thrust (Barbell)|Hip Thrust (Machine)|Glute Bridge", "Bulgarian Split Squat (Dumbbell)|Walking Lunge (Dumbbell)|Lunge (Dumbbell)"],
    quads: ["Squat (Barbell)|Hack Squat (Machine)|Goblet Squat", "Leg Press (Machine)|Leg Press Horizontal (Machine)", "Leg Extension (Machine)", "Bulgarian Split Squat (Dumbbell)|Walking Lunge (Dumbbell)|Lunge (Dumbbell)", "Standing Calf Raise (Machine)|Seated Calf Raise|Standing Calf Raise (Dumbbell)", "Hip Thrust (Barbell)|Hip Thrust (Machine)|Glute Bridge", "Hip Adduction (Machine)", "Lying Leg Curl (Machine)|Seated Leg Curl (Machine)"],
    hams: ["Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)", "Lying Leg Curl (Machine)|Seated Leg Curl (Machine)", "Hip Thrust (Barbell)|Hip Thrust (Machine)|Glute Bridge", "Back Extension (Hyperextension)|Good Morning (Barbell)", "Standing Calf Raise (Machine)|Seated Calf Raise|Standing Calf Raise (Dumbbell)", "Single Leg Romanian Deadlift (Dumbbell)|Nordic Hamstrings Curls", "Hip Abduction (Machine)", "Bulgarian Split Squat (Dumbbell)|Lunge (Dumbbell)"],
    upper: ["Bench Press (Barbell)|Bench Press (Dumbbell)|Chest Press (Machine)", "Lat Pulldown (Cable)|Pull Up|Lat Pulldown (Machine)", "Shoulder Press (Dumbbell)|Overhead Press (Barbell)|Seated Shoulder Press (Machine)", "Bent Over Row (Barbell)|Seated Cable Row - V Grip (Cable)|Dumbbell Row", "Lateral Raise (Dumbbell)|Lateral Raise (Cable)|Lateral Raise (Machine)", "Bicep Curl (Dumbbell)|Bicep Curl (Barbell)|Bicep Curl (Cable)", "Triceps Pushdown|Triceps Rope Pushdown", "Incline Bench Press (Dumbbell)|Incline Chest Press (Machine)"],
    full: ["Squat (Barbell)|Leg Press (Machine)|Goblet Squat", "Bench Press (Barbell)|Bench Press (Dumbbell)|Chest Press (Machine)", "Lat Pulldown (Cable)|Pull Up|Bent Over Row (Barbell)", "Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)", "Shoulder Press (Dumbbell)|Overhead Press (Barbell)|Seated Shoulder Press (Machine)", "Bicep Curl (Dumbbell)|Bicep Curl (Barbell)|Bicep Curl (Cable)", "Triceps Pushdown|Triceps Rope Pushdown", "Cable Crunch|Hanging Leg Raise|Crunch"],
    chest: ["Bench Press (Barbell)|Bench Press (Dumbbell)|Chest Press (Machine)", "Incline Bench Press (Dumbbell)|Incline Bench Press (Barbell)|Incline Chest Press (Machine)", "Chest Fly (Machine)|Cable Fly Crossovers|Chest Fly (Dumbbell)", "Chest Dip|Push Up", "Decline Bench Press (Barbell)", "Incline Chest Fly (Dumbbell)"],
    back: ["Lat Pulldown (Cable)|Pull Up|Lat Pulldown (Machine)", "Bent Over Row (Barbell)|Dumbbell Row|Seated Row (Machine)", "Seated Cable Row - V Grip (Cable)|Iso-Lateral Row (Machine)|T Bar Row", "Straight Arm Lat Pulldown (Cable)|Pullover (Dumbbell)", "Back Extension (Hyperextension)", "Chest Supported Incline Row (Dumbbell)|Bent Over Row (Dumbbell)", "Shrug (Dumbbell)|Shrug (Barbell)"],
    shoulders: ["Shoulder Press (Dumbbell)|Overhead Press (Barbell)|Seated Shoulder Press (Machine)", "Lateral Raise (Dumbbell)|Lateral Raise (Machine)", "Rear Delt Reverse Fly (Machine)|Rear Delt Reverse Fly (Dumbbell)", "Face Pull", "Arnold Press (Dumbbell)|Shoulder Press (Machine Plates)", "Lateral Raise (Cable)", "Front Raise (Dumbbell)", "Shrug (Dumbbell)|Shrug (Barbell)"],
    arms: ["Bicep Curl (Barbell)|EZ Bar Biceps Curl|Bicep Curl (Dumbbell)", "Triceps Pushdown|Triceps Rope Pushdown", "Hammer Curl (Dumbbell)", "Overhead Triceps Extension (Cable)|Triceps Extension (Dumbbell)", "Preacher Curl (Machine)|Preacher Curl (Barbell)|Concentration Curl", "Skullcrusher (Barbell)|Triceps Extension (Machine)", "Bicep Curl (Cable)|Seated Incline Curl (Dumbbell)", "Triceps Dip|Bench Press - Close Grip (Barbell)"],
    glutes: ["Hip Thrust (Barbell)|Hip Thrust (Machine)|Glute Bridge", "Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)", "Bulgarian Split Squat (Dumbbell)|Walking Lunge (Dumbbell)|Lunge (Dumbbell)", "Hip Abduction (Machine)", "Glute Kickback (Machine)|Standing Cable Glute Kickbacks", "Leg Press (Machine)|Leg Press Horizontal (Machine)", "Back Extension (Hyperextension)", "Cable Pull Through"],
    core: ["Cable Crunch|Crunch (Machine)|Crunch", "Hanging Leg Raise|Knee Raise Parallel Bars|Lying Leg Raise", "Plank", "Russian Twist (Weighted)|Cable Twist (Up to down)", "Ab Wheel", "Side Plank", "Decline Crunch", "Bicycle Crunch"],
    cardio: ["Treadmill|Running", "Cycling|Spinning|Air Bike", "Rowing Machine", "Elliptical Trainer"]
  };
  PLANS.lower = PLANS.legs;
  const COUNT = { min: 3, max: 8, usual: 5 };
  /* which plan suits a workout, or null when its name doesn't say */
  const planFor = d => PLANS[d.id] ? d.id : named(d.name);
  /* The newest workout in the last 90 days that goes by this one's name and isn't already a saved routine. others: names of the rest of the split. */
  function recent(d, workouts, routines, others = [], now = Date.now()) {
    const low = t => String(t).trim().toLowerCase(), real = routines.filter(r => !r.repeat), ids = new Set(real.map(r => r.id)), names = new Set(real.map(r => low(r.title))), not = new Set(others.map(low)), key = planFor(d);
    const l = E.newestFirst(workouts).filter(w => now - new Date(w.start_time) < 90 * 864e5 && w.exercises.some(e => e.sets.length) && !ids.has(w.routine_id) && !names.has(low(w.title)));
    return l.find(w => low(w.title) === low(d.name)) || l.find(w => key && named(w.title) === key && !not.has(low(w.title))) || null;
  }
  /* Up to COUNT.max exercises for a workout: [[exercise ids, the one to use first]]. Ones this person has done come first, newest first. */
  function suggest(d, workouts, tpl) {
    const key = planFor(d) || "full", by = new Map(), used = new Set(), out = [], when = new Map();
    Object.values(tpl).forEach(t => { const k = t.title.toLowerCase(); if (!by.has(k)) by.set(k, t.id); });
    E.newestFirst(workouts).forEach((w, i) => w.exercises.forEach(e => when.has(e.exercise_template_id) || when.set(e.exercise_template_id, i)));
    const order = id => when.has(id) ? when.get(id) : Infinity, alike = id => E.swaps({ exercise_template_id: id }, workouts, tpl).slice(0, 6).map(x => x.id);
    const add = l => { const [id] = l.filter(x => !used.has(x)); if (!id || out.length >= COUNT.max) return; used.add(id); out.push([...new Set([id, ...l, ...alike(id)])]); };
    PLANS[key].forEach(s => add(s.split("|").map(n => by.get(n.toLowerCase())).filter(Boolean).map((id, i) => [id, i]).sort((a, b) => (order(a[0]) === order(b[0]) ? a[1] - b[1] : order(a[0]) - order(b[0]))).map(x => x[0])));
    /* a short plan is filled out with more for the same muscles */
    if (key !== "cardio") for (let i = 0; i < out.length && out.length < COUNT.max; i++) { const more = out[i].find(id => !used.has(id)); if (more) add([more]); }
    return { known: !!planFor(d), key, list: out };
  }
  /* The sets to start with: what this person did last time, or 3 sets of 8 for the first two exercises and 12 for the rest */
  function setsFor(id, i, workouts, tpl) {
    const t = tpl[id] || {}, set = o => ({ type: "normal", weight_kg: null, reps: null, ...o });
    if (E.timed(t)) return t.primary_muscle_group === "cardio" ? [set({ duration_seconds: 1200 })] : [1, 2, 3].map(() => set({ duration_seconds: 45 }));
    for (const w of E.newestFirst(workouts)) { const e = w.exercises.find(x => x.exercise_template_id === id), s = e ? E.work(e).slice(0, 4) : []; if (s.length) return s.map(q => set({ weight_kg: q.weight_kg || null, reps: q.reps })); }
    return [1, 2, 3].map(() => set({ reps: i < 2 ? 8 : 12 }));
  }
  /* a past workout's exercises, as a routine has them */
  const fromWorkout = w => w.exercises.filter(e => e.sets.length).map(e => ({ id: e.exercise_template_id, title: e.title, sets: e.sets.map(s => ({ type: ["warmup", "dropset", "failure"].includes(s.type) ? s.type : "normal", weight_kg: s.weight_kg > 0 ? s.weight_kg : null, reps: s.reps > 0 ? Math.round(s.reps) : null, ...(s.range ? { rep_range: { start: s.range[0], end: s.range[1] } } : {}) })) }));
  return { PLANS, COUNT, named, recent, suggest, setsFor, fromWorkout, MAX, ICONS, COLORS, READY_MADE, make, guess, start, link, clean };
})();
if (typeof module !== "undefined") module.exports = Split;
