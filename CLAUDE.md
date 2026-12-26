# Gradatim+ for Hevy

Companion web app for Hevy: plain HTML, CSS and JavaScript with one Cloudflare Worker. No build step. Read only the files a change touches. How the estimates work is in README.md.

## Branches and deploy
- Work on `test`. Pushing it deploys the beta: https://gradatim-beta.gradatim-app.workers.dev. Pull first; other threads push there too.
- Never push `main` (the live app) unless Ben says to go live.
- Watch the `gradatim-beta` check on the commit, then allow about 20 seconds. A failed `gradatim` check on a `test` push is harmless.
- The cloud container can't reach the beta address. Confirm served files in the built-in browser, if connected (`fetch` with `cache: "no-store"`).
- With every push to `test`, raise `BETA_VERSION` in `wrangler.jsonc` by 0.01. Settings shows it on the beta, with the deploy date, which is automatic. The live app shows `VERSION` in `app.js` instead (2.0 since 2026-12-24); raise it, and `version` in `package.json`, at each go-live.
- Phones can show an old copy, so give links the new version's number: version 0.60 is `/?v=60#today`.
- `isBeta()` in `app.js` hides beta-only parts of a page from the live app, such as the Level up screens preview in Settings.
- Change Hevy client IDs in `wrangler.jsonc`, not the Cloudflare dashboard: deploys overwrite the dashboard. `HEVY_CLIENT_SECRET` lives only in Cloudflare. Live and beta share one Hevy app, so a new secret must be set on both Workers.

- The beta's orange-tagged icons (`icon-beta*`) and "- Beta" name are put in by `beta()` in `src/worker.js`, only when `TEST_COPY` is set. Don't write them into `index.html` or the manifest, or they'd go live. A new path the Worker must handle goes in both `run_worker_first` lists in `wrangler.jsonc`.

## Layout
- `src/worker.js`: Hevy sign-in, the Hevy proxy, routine writes (`POST /api/routine`: with `id` edits one, or with `had` too overwrites it with a new one; with `had` and `edit` saves a whole edited routine; without `id` adds one; `GET` reads one in full), and `/videos/*` in ranges for iPhones. No database; the token sits in an encrypted cookie.
- `public/js/app.js`: every screen. `VIEWS` maps `#route` to a function; `HELP` lists the help videos, and a new screen needs an entry. `greet()` plays `videos/onboarding.mp4` once before setup, or, for someone already set up, `videos/new-2.mp4` (What's new in version 2) once; a later version's video needs a new `NEWS` key. Setup starts with three questions (`ask()`, `answer()`; `S.draft.ask` is 1 to 3, then 0), only for someone new; Add or remove workouts skips them.
- `hasPro()` in app.js decides what's locked behind Hevy Pro (`PROS`, `proTile()`). Read body data for Progress and recaps through `measures()`, which drops what the free plan can't log. The Settings switch "See it without Hevy Pro" is beta only.
- `hint()` in app.js draws the "First time? Start here" bubble at each "?" (class `.bub`). It leaves out `about`, which has no video. Pages already dismissed are in localStorage `gradatim-hints-seen`.
- `public/js/engine.js`: suggestions, recovery, target weights, progression styles (`STYLES`; their wording is `STYLE` in app.js), levels, swaps. `learnAt()` there works out recovery times from check-ins. `leagues()` averages lifts into a level per muscle group. `standards.js`: what each level takes, by sex, bodyweight and age, and which lifts count for each muscle (raise `STD` in app.js when its numbers change; never tune it to Strength Level's tables, which need a licence). `parts()` in engine.js splits an exercise into its top set and back-off sets, from `S.tops` (`{routine id: {exercise id: set}}`); each part is its own entry in `M` on Today. `remember()` there keeps the reps a routine is meant to have (`S.aims`), because Hevy can overwrite them with what was lifted; Today reads routines through `aimed()` in app.js. `trends.js`: Progress maths. `split.js`: ready-made workouts, and `PLANS`, the routines suggested for one that has none (names must match Hevy's exercise list). `backup.js`: the settings file people export and import; a new saved setting needs adding to `KEEP` and `unpack()` there. `packLevels()` and `levels()` there share only the level values (`#values`). `routine.js`: the maths behind the pencil that edits a whole routine; its popup is from `editRoutine` in app.js. `hevy.js`: fetching and tidying Hevy data. `body.js`: muscle figure. `art.js`: the logo-step level badges and other drawings. `scaffold.js`: the logo under maintenance on Leave feedback (`#feedback`), which links to the Jotform form. `league.js`: the zoom shown when a muscle group changes level. `wheel.js`: the wheel of muscle groups in the Lift progress tile. `intro.js`: opening animation and the app's name.
- `scene.js` and `css/mountain.css`: the mountain look. The WebGL mountain and its camera (`CAM`, one view per page), the big workout name behind the peaks, pages sliding in and out, and swiping between tabs. `draw()` in app.js calls `Scene.leave()` before and `Scene.page()` after each redraw; the old page waits in `#ghost` for a moment, which `$()` in app.js ignores. Today, Workouts and Progress are made by `rel()`: a first screen (`.hero`), then `.blks`. The details are one page that scrolls freely (Ben's choice); only the move between the first screen and the details snaps, by `rest()` in scene.js. Their white button (`.wb`) and the header sit in exactly the same place on every tab.
- Once a workout is logged today, `today()` in app.js draws two halves side by side (`.afw`) until midnight: how it went (`went()`, from `versus()` in engine.js) and the next one. `half` is the open one; `flip()` changes it without redrawing the page, so the row can slide in CSS. Home's button opens the next one, the Today tab how it went.
- Six scenes (`BGS` in app.js, `TINT` in scene.js, colours in app.css as `[data-bg]`). Each has `public/img/<name>.jpg`, `-sky.png` (skyline mask), `-mist.jpg` and `-s.jpg` (small copy for Settings). Only the chosen one loads. With Reduce Motion or no WebGL a still picture stands in, so check both. Pictures in `public/img` are cached for good: rename one to change it.
- No scene shows until setup is finished (`pageKey()` is `setup`): only its colours, from the glows `--g1` and `--g2`. `dawn()` in scene.js uncovers it at the end. Recaps use the same picture, turning with each slide.
- `recaps.js`: weekly, monthly and annual recaps: the calendar rules, the tab on Home and Past recaps on Progress. `recap-data.js` (the numbers) and `recap-slides.js` (the slides and their styles) load only when needed. `S.phases` logs phase and goal changes so a recap is judged by what applied then; `S.recaps` holds the ones removed from Home.
- Progress and Settings are lists of rows: `line()` in app.js makes one that opens in place (class `.lrw`; `lines` holds the open ones, and a link such as `#settings-phase` opens one through `ROWS`). `stage()` draws every step of setup, with its progress bar and the Next button kept in view (`onward()`).
- `public/css/app.css`: all styling except `mountain.css`, `league.css` and `recaps.css`. `.glass` is a tile, `.dock` the fade behind the tabs, `.lid` the top edge. `mountain.css` comes after it and takes tiles away everywhere but setup, sign-in and popups.
- `strength.js` and `#test`: the strength test, offered on Progress's Strength tile (`testOffer()`) while a muscle group lacks recent lifts. It fills only the gaps. Its one Hevy routine, `E.TEST`, is found by name, edited each time and kept in `D.test`, never in `D.routines` (`withRepeats` in hevy.js splits it off), so it can't join a split. Workouts with that name count for levels but not for everyday targets.
- Hevy data is in IndexedDB; choices are in localStorage (`primed-v1:<user>`).

## Rules
- Keep the internal `primed` names (storage keys, `__Host-primed` cookie, encryption salt): changing them signs people out or loses their choices. On-screen text says Gradatim+.
- Use `--night`, `--dusk` and `--bar` for background colours, not fixed navy: there are six scenes.
- No `backdrop-filter` over the moving mountain, and no `transform` on a whole page (it breaks the fixed parts inside).
- The content policy blocks inline scripts. Inline styles are fine.
- iPhone Safari's address bar takes its colour from the full-width fixed element at the bottom, so keep `.dock` solid.

## Checks
- `npm test` takes seconds.
- Browser checks, for screen changes: `mkdir -p /tmp/h && cp /mnt/project-files/primed/harness/* /tmp/h/ && cd /tmp/h && npm install && bash run.sh`. About a minute, prints `ok` or `FAIL`. Its README lists the extra script for each feature; run only the one that fits.
- "Pictures in workout details" fails in the container because the picture host is blocked. It isn't a bug.
- iPhone Safari can't be tested here; ask Ben to look.
- Batch edits, then check once. One screenshot is usually enough.
