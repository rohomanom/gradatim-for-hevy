# Gradatim+ for Hevy

**Open it, see what to train, how long it'll take and what to lift.**

Gradatim+ is a companion for [Hevy](https://hevy.com). It reads your workouts and routines, estimates which muscles have recovered, and picks the session in your split that's due and ready.

Live app: https://gradatim.gradatim-app.workers.dev

> Independent project. Not made or endorsed by Hevy.

## Try it

1. Open the link. It starts on sample workouts, so you can look around without connecting.
2. Tap **Use my Hevy workouts**, then **Continue to Hevy**, and approve access.
3. The first read covers your newest 400 workouts. After that it only fetches changes.
4. On **Today**, mark a muscle as Sore, or tap **30 min**, and watch the plan change.

No saved routines? Workouts you repeat under the same name are used instead.

## What it does

- **Today:** which routine to do and why, with a target weight and reps for each exercise
- **How do they feel?** Fresh, Okay or Sore changes today's plan and gradually adjusts your recovery times
- **How long have you got?** Trims the session to fit, based on your own pace, keeping the main lifts
- **Muscles:** a body map of recovery, and your balance of sets
- **Progress:** streak, calendar, personal bests, lift charts and rough strength levels
- **My split:** up to eight days, any names, each linked to a routine

## How the estimates work

All the maths is in [`public/js/engine.js`](public/js/engine.js), with tests.

- **Recovery:** each session needs 24 hours plus 5 per set for a muscle, up to 96. Helper muscles count as half a set. The least recovered recent session decides.
- **Learning:** if your answer disagrees with the estimate, that muscle's recovery time moves by 15%, once a day at most.
- **Time:** the median minutes per set across your last 20 sessions.
- **Weights:** based on reps and RPE in your last two sessions, held back when the muscle isn't ready.

These are rules of thumb, not medical or coaching advice.

## How it's built

Plain HTML, CSS and JavaScript, with one Cloudflare Worker.

- Read-only scopes: `read-workout`, `read-routine`, `read-exercise`
- No database. Tokens are kept in an AES-GCM encrypted, HttpOnly cookie, and workouts are kept in your browser.
- Each Hevy refresh token works once, so refreshing happens in one place and is locked across tabs.

## Run it yourself

1. Create an OAuth app at [developers.hevy.com](https://developers.hevy.com) with the redirect URI `https://YOUR-WORKER/oauth/callback`.
2. Put your client ID in `wrangler.jsonc`, and your contact address in `public/privacy.html`.
3. `npm install`, then `npx wrangler deploy`
4. `npx wrangler secret put HEVY_CLIENT_SECRET`

Tests: `npm test`

Built with help from Claude. The Archivo font is used under the SIL Open Font License.
