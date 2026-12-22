# Primed for Hevy

**Open it, see what to train, how long it'll take and what to lift.**

Primed is a companion for [Hevy](https://hevy.com). It reads your workouts and routines, estimates which muscles have recovered, and picks the session in your split that's due and ready.

Live app: https://primed.primed-app.workers.dev

> Independent project. Not made or endorsed by Hevy.

## Try it

1. Open the link and tap **Sign in with Hevy**, then approve read-only access. Nothing else opens until you've signed in.
2. The first read covers your newest 400 workouts. After that it only fetches changes.
3. Pick the workouts in your split, such as Push, Pull and Legs, or make your own with a name, icon and colour. Then link your Hevy routines to them. Likely matches are filled in for you.
4. **Home** shows how recovered you are, what to train, your last workout, and your weight and measurements from Hevy. Open **Workout**, mark a muscle as Sore, or tap **30 min**, and watch the plan change.
5. To leave, tap the cog for **Settings** and tap **Sign out and delete my data**.

No saved routines? Workouts you repeat under the same name are used instead.

## What it does

- **Home:** a greeting, muscle readiness, today's suggestion, your last workout, body measurements and your week
- **Workout:** which routine to do and why, with a target weight and reps for each exercise
- **How do they feel?** Fresh, Okay or Sore changes today's plan and gradually adjusts your recovery times
- **How long have you got?** Trims the session to fit, based on your own pace, keeping the main lifts
- **Muscles:** a body map of recovery, and your balance of sets
- **Progress:** streak, calendar, personal bests, lift charts and rough strength levels
- **Settings:** your split, units and Hevy account. My split holds up to eight workouts, ready-made or your own, each linked to one or more of your Hevy routines. With several linked, Primed suggests the one left longest.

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

A test copy can run beside the live app: `npx wrangler deploy --env test` makes a separate Worker, `primed-test`, with its own Hevy app: its client ID is under `env.test` in `wrangler.jsonc`, and its secret is set on that Worker.

Tests: `npm test`

Built with help from Claude. The Sora and DM Sans fonts are used under the SIL Open Font License.
