/* Invented training history, in the shape the Hevy API returns. Dates are worked out from today, so it always looks current.
   The live version replaces this file with calls to /v1/workouts, /v1/routines and /v1/exercise_templates. */
const Sample = (now = Date.now()) => {
  /* id, title, main muscle, helpers, start weight, gain per cycle, reps */
  const X = [
    ["bench", "Bench Press (Barbell)", "chest", ["triceps", "shoulders"], 60, 1.25, 8],
    ["incline", "Incline Bench Press (Dumbbell)", "chest", ["shoulders", "triceps"], 20, 0.6, 10],
    ["ohp", "Shoulder Press (Dumbbell)", "shoulders", ["triceps"], 16, 0.5, 9],
    ["lateral", "Lateral Raise (Dumbbell)", "shoulders", [], 7, 0.25, 13],
    ["pushdown", "Triceps Pushdown", "triceps", [], 22.5, 0.7, 12],
    ["pulldown", "Lat Pulldown (Cable)", "lats", ["biceps"], 50, 1.2, 9],
    ["row", "Bent Over Row (Barbell)", "upper_back", ["biceps", "lats"], 50, 1.3, 8],
    ["cablerow", "Seated Cable Row", "upper_back", ["biceps"], 45, 1, 10],
    ["facepull", "Face Pull", "shoulders", ["upper_back"], 17.5, 0.5, 14],
    ["curl", "Bicep Curl (Dumbbell)", "biceps", [], 10, 0.3, 10],
    ["hammer", "Hammer Curl (Dumbbell)", "biceps", [], 12, 0.3, 11],
    ["squat", "Squat (Barbell)", "quadriceps", ["glutes"], 75, 2, 6],
    ["rdl", "Romanian Deadlift (Barbell)", "hamstrings", ["glutes", "lower_back"], 70, 2, 8],
    ["legpress", "Leg Press (Machine)", "quadriceps", ["glutes"], 120, 3.5, 11],
    ["legcurl", "Lying Leg Curl (Machine)", "hamstrings", [], 35, 0.9, 11],
    ["calf", "Standing Calf Raise (Machine)", "calves", [], 50, 1.4, 13],
    ["plank", "Hanging Leg Raise", "abdominals", [], 0, 0, 10]
  ];
  const exercise_templates = X.map(([id, title, m, s]) => ({ id, title, type: id === "plank" ? "reps_only" : "weight_reps", primary_muscle_group: m, secondary_muscle_groups: s, is_custom: false }));
  const get = id => X.find(x => x[0] === id);
  const R = [
    ["r-push", "Push Day", [["bench", 4], ["ohp", 3], ["incline", 3], ["lateral", 4], ["pushdown", 3]]],
    ["r-legs", "Leg Day", [["squat", 4], ["rdl", 4], ["legpress", 3], ["legcurl", 3], ["calf", 4]]],
    ["r-upper", "Upper Body", [["incline", 3], ["cablerow", 3], ["ohp", 3], ["pulldown", 3], ["lateral", 3], ["plank", 3]]],
    ["r-pull", "Pull Day", [["pulldown", 4], ["row", 4], ["cablerow", 3], ["facepull", 3], ["curl", 3], ["hammer", 2]]]
  ];
  const step = t => /dumbbell/i.test(t) ? 2 : 2.5;
  const routines = R.map(([id, title, ex]) => ({ id, title, folder_id: null, exercises: ex.map(([x, n], i) => ({ index: i, title: get(x)[1], exercise_template_id: x, sets: Array.from({ length: n }, (_, k) => ({ index: k, type: "normal", weight_kg: null, reps: get(x)[6] })) })) }));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const workouts = [], CYCLES = 15;
  for (let c = CYCLES - 1; c >= 0; c--) {
    if (c === 11) continue; /* a week off */
    [7, 5, 3, 1].forEach((ago, k) => {
      const [rid, title, ex] = [R[3], R[2], R[1], R[0]][k], d = new Date(now);
      d.setDate(d.getDate() - ago - c * 8);
      d.setHours(17, 20 + Math.floor(rnd() * 30), 0, 0);
      const exercises = ex.map(([x, n], i) => {
        const [, t, , , start, gain, reps] = get(x), st = step(t), grown = start + gain * (CYCLES - 1 - c), w = start ? Math.round(grown / st) * st : 0;
        const off = start ? Math.round((grown - w) / st * 3) : Math.floor((CYCLES - 1 - c) / 4);
        return { index: i, title: t, exercise_template_id: x, notes: "", sets: Array.from({ length: n }, (_, s) => ({ index: s, type: "normal", weight_kg: w || null, reps: Math.max(4, reps + off - (s > 1 ? 1 : 0) + (rnd() > 0.8 ? 1 : 0)), rpe: i < 2 && s === n - 1 ? [7.5, 8, 8.5, 9][Math.floor(rnd() * 4)] : null })) };
      });
      const sets = ex.reduce((a, q) => a + q[1], 0);
      workouts.push({ id: "w" + c + k, title, routine_id: rid, start_time: d.toISOString(), end_time: new Date(+d + sets * (2.9 + rnd() * 0.5) * 6e4).toISOString(), exercises });
    });
  }
  return { workouts, routines, exercise_templates };
};
if (typeof module !== "undefined") module.exports = Sample;
