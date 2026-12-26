# Gradatim+ for Hevy

**See what to train next, and whether your body and strength are heading where you want.**

Gradatim+ is a companion for [Hevy](https://hevy.com). It reads your workouts, routines and body measurements, picks the session in your split that's due and ready, puts the weights you accept into your Hevy routine, and charts your progress against your training phase.

Live app: https://gradatim.gradatim-app.workers.dev

> Independent project. Not made or endorsed by Hevy.

## Try it

1. Open the link and tap **Sign in with Hevy**, then approve access. Nothing else opens until you've signed in.
2. The first read covers your newest 400 workouts. After that it only fetches changes.
3. Pick the workouts in your split, such as Push, Pull and Legs, or make your own with a name, icon and colour. Then link your Hevy routines to them. Likely matches are filled in for you. Every workout needs a routine saved in Hevy. One without offers to save it: your most recent workout by that name, or a suggestion with 3 to 8 exercises. Free Hevy accounts hold 4 routines, so a new one can also take the place of an old routine that isn't in the split (Hevy doesn't let apps delete routines). If a linked routine disappears from Hevy, the app asks whether to recreate it, link another or take that workout out of the split.
4. **Home** puts the suggested workout in front; swipe the cards to pick another. **Check in** asks how sore recently trained muscles are. **Today** suggests a weight for each exercise: tap the lightbulb to accept it, then **Save** to put it in your Hevy routine. If a machine is busy, swap the exercise for the day or replace it in your routines. **Workouts** has your history, recovery and levels. Choose **Cut**, **Maintain** or **Bulk** in Settings, and **Progress** shows whether you're on track.
5. To leave, tap the cog for **Settings** and tap **Sign out and delete my data**.

No saved routines? Workouts you repeat under the same name are used instead.

## What it does

- **Home:** a greeting, today's suggestion, your last workout, body measurements and your week
- **Today:** the suggested session, or one you pick yourself. Each exercise says go up, stay or go down, from your reps and RPE last time, and offers swaps for the same muscle.
- **Workouts:** a five-week date slider, streak, muscle recovery and balance, every session with its personal bests, and a level for each muscle group from Beginner to Elite, with a promotion screen when one moves up
- **How you're getting on:** what your weight, body fat, lean mass, strength and training say about your phase (cut, maintain or bulk), and time to your goal weight
- **Body charts:** weight, body fat, lean mass and tape measurements over a week, a month, 3 months or a year
- **Fat and lean change:** how much of your weight change was fat
- **Strength and consistency:** a score out of 100, biggest movers, personal bests, sessions a week, and which workouts are slipping
- **Settings:** your name, split, phase, goal weight, units and Hevy account. My split holds up to eight workouts, ready-made or your own, each linked to one or more of your Hevy routines. With several linked, Gradatim+ suggests the one left longest.

## How the estimates work

All the maths is in [`public/js/engine.js`](public/js/engine.js) and [`public/js/trends.js`](public/js/trends.js), with tests.

- **Recovery:** each session needs 24 hours plus 5 per set for a muscle, up to 96. Helper muscles count as half a set. The least recovered recent session decides. The default in Settings scales this.
- **Learning recovery times:** when it's on, and a muscle has at least 4 check-in answers in 30 days, each answered session is replayed from the default. The average change its answers made, limited to 40% shorter or 60% longer, adjusts that muscle's time for later sessions. After 14 days without training the muscle, a shorter time goes back up to the default by day 28. Progress compares the hours the later half of those sessions took with the earlier half.
- **Check-in:** asks about each session's main muscles from the next day. 1 halves the time left, 2 leaves it, and 3, 4 and 5 add 12, 24 and 48 hours (never past five days). It asks daily until the answer is 1. Without an answer, the clock decides. These amounts are a rule of thumb.
- **Go up, stay or go down:** RPE 8 or less with every top set at the routine's own reps means go up; RPE 9.5 or more with fewer than 6 (or the routine's reps, if lower) means go down. If the routine has a rep range in Hevy, its top and bottom are used instead. With neither, 6 reps is the line. Without RPE, it goes by reps alone. A muscle that isn't recovered holds the weight or brings it down.
- **Progression style:** the rule above is Balanced, the default. Steady needs a good session twice running to go up, and goes down from RPE 9. Bold goes up from RPE 8.5, and goes down only after two bad sessions running. Settings suggests Steady for a cut, Balanced for maintaining and Bold for a bulk, and shows the rules for people who don't log RPE. Top sets follow the style too, but 4 or more reps never drops one on any style unless the muscle isn't recovered.
- **Editing a routine:** the pencil at the top right of a workout in setup or My split changes the whole routine: its name, exercises, order, sets, weights, reps and rest timers. It is read fresh from Hevy first and saved in one go, and only if it hasn't changed in Hevy meanwhile. Notes and supersets are kept.
- **Saving to Hevy:** the routine is read fresh, only the chosen exercise changes, and the rest goes back as it was. A new weight goes on the sets at the top weight, so warm-ups and lighter sets stay. The reps stay at the routine's own, and the save popup can change them (a rep range moves as a whole). Hevy may overwrite a routine's reps with what was lifted, so the app remembers the ones to aim for (`remember()` in `engine.js`): new reps in Hevy replace them, unless they're exactly the last session's.
- **Top and back-off sets:** an exercise's first set counts as its top set if it's heavier than the second, unless you pick another in setup or My split, and the sets after it become back-off sets. Each gets its own suggestion. A top set holds its weight at 4 or more reps, goes up at the routine's reps with RPE 8 or less, and comes down below 4 (unless that was RPE 8 or less) or when the muscle isn't recovered. Back-off sets follow the usual rules and never pass the top set.
- **Swaps:** the same main muscle, ranked by the same movement, whether you've done it before, and different equipment.
- **Levels:** estimated one-rep max for your sex and bodyweight, adjusted for age. Novice means stronger than 20% of students in weight training classes, Intermediate 50%, Advanced 80% and Elite 95%; Beginner starts at 5%, and covers anyone below that too. The students come from two studies of 10-rep maxes ([1,095 men](https://journal.iusca.org/index.php/Journal/article/view/40) and [371 women](https://doaj.org/article/56ef004b5f844864afbd4531896a62ba), CC BY 4.0, adapted). Men's bench press is fitted to the study's table. Squat and deadlift weren't tested, so they use [OpenPowerlifting](https://gitlab.com/openpowerlifting/opl-data) results (public domain, read December 2026, 402,298 lifters) at the percentiles where the students' bench press falls: 2, 10, 28 and 69 for men, and 2, 5, 13 and 40 for women. The women's 80% and 95% points are estimated from the men's spread. Lat pulldown, seated barbell press, preacher curl and leg press are shares of bench press from the same studies. Every other lift is our own estimated share, so its percentages are only a guide. Without a choice of male or female in Settings, levels sit halfway between. Plain pull-ups, chin-ups and triceps dips go by reps: their share of bench press is turned into reps with the same one-rep max formula. Weighted pull-ups, chin-ups and dips show only the weight added, and current bodyweight is added in the sums. Beginner starts at 1 or more, and each level needs at least one more than the last. Assisted, band and other rep-only exercises have no level. The numbers are in `public/js/standards.js`.
- **Muscle levels:** each muscle group has four or five common lifts (`LEAGUES` in `standards.js`). Its level averages the ones done in the last 90 days, with published lifts counting double. With none done, it says which lift would place it. Calves and core have no level. Anyone can swap our values for their own, lift by lift, in Settings > Level values; those are fixed numbers, so they don't move with bodyweight or age. The same page exports them to a file for someone else to import.
- **Strength test:** a muscle group is covered by two recent lifts, or one with published standards, in the last 90 days (`ENOUGH` and `RECENT` in `strength.js`). Groups with less get one or two lifts, up to seven in a test. The top set is 5 reps, or 8 on lifts that bend one joint, worked back from the estimated one-rep max. The lighter sets are 85% of that for 8, or 80% for 12. A lift not done for 90 days starts 10% lower, and a new one starts 10% below the level of that muscle, or of the others.
- **Weekly weight change:** a straight line through the last four weeks of weigh-ins. It needs at least three, across ten days.
- **Phase guide:** losing 0.5 to 1% of bodyweight a week in a cut ([Helms and others, 2014](https://pubmed.ncbi.nlm.nih.gov/24864135/)), gaining 0.25 to 0.5% in a bulk ([Iraki and others, 2019](https://pubmed.ncbi.nlm.nih.gov/31247944/)).
- **Fat and lean change:** weight times body fat %, trended with a straight line. Lean is everything else, including water.
- **Strength score:** estimated one-rep max for your five most-logged main lifts, placed on the same levels.

These are rules of thumb, not medical or coaching advice.

## How it's built

Plain HTML, CSS and JavaScript, with one Cloudflare Worker.

- Scopes: `read-workout`, `read-routine`, `read-exercise`, `read-body-measurement`, `read-profile` for whether they have Hevy Pro (without it, that is worked out from what they have logged), and `modify-routine` for saving weights and replacing exercises. Nothing is written without a tap on Save or Replace, and workouts are never changed.
- Exercise pictures load from Hevy's own image store.
- Settings can be exported to a file and imported again. It holds choices only, never workouts or the sign-in.
- No database. Tokens are kept in an AES-GCM encrypted, HttpOnly cookie, and workouts are kept in your browser.
- Each Hevy refresh token works once, so refreshing happens in one place and is locked across tabs.

## Help videos

The **?** at the top of each screen after sign-in plays `public/videos/<name>.mp4`. Until a file is there it says the video is coming soon, so adding one is only adding the file. Use H.264 MP4s under 25 MB (Cloudflare's limit for one file). Make them 1080 by 2340 so they fill a phone; `backdrop.jpg` is their plain background, shown at the sides on wider screens.

Names: `you`, `goal` and `style` (setup's three questions; no videos yet, so `SILENT` in app.js hides their **?**), `pick` and `link` (choosing workouts and routines in setup), `tops` (top sets), `edit` (making a workout), `home`, `checkin`, `today`, `workouts`, `workout` (one past session), `progress`, `split`, `settings`, `recovery`, `values`, `about`.

`onboarding.mp4` is different: it plays once, for someone new, after the Home Screen step and before setup. If it can't load, setup opens straight away.

## Run it yourself

1. Create an OAuth app at [developers.hevy.com](https://developers.hevy.com) with the redirect URI `https://YOUR-WORKER/oauth/callback`.
2. Put your client ID in `wrangler.jsonc`, and your contact address in `public/privacy.html`.
3. `npm install`, then `npx wrangler deploy`
4. `npx wrangler secret put HEVY_CLIENT_SECRET`

A test copy can run beside the live app: `npx wrangler deploy --env test` makes a separate Worker, `gradatim-beta`, using the same Hevy app. The client ID is repeated under `env.test` in `wrangler.jsonc`, and the secret has to be set on that Worker too.

Tests: `npm test`

Built with help from Claude. The Sora and DM Sans fonts are used under the SIL Open Font License.
