# 200 users, a paused site, and what we changed (3–4 Dec 2026)

How the SEES Games Hub went down mid-tournament on free plans, the options we weighed, what we chose and why. It's written so each decision can be explained on its own: in a design review, a write-up, or an interview.

---

## The short version

- **What broke.** On 3 Dec Vercel paused the whole project (HTTP 402). We had used up the Hobby plan's 4 hours of server compute for the month. The site had about 200 users.
- **Why such a small audience did that.** It wasn't the number of people. Every open page asked our server for work on a timer, and every score change made every page re-render itself on the server. Each of those requests drew on a small monthly compute allowance.
- **What we did.**
  1. Moved to an always-on server: Render's free plan, with nothing metered per request.
  2. Put Cloudflare in front, so one cached answer serves everyone.
  3. Replaced "everyone asks every 30 s" with "the server tells everyone when something happens": fan-out on write, using server-sent events (SSE).
- **What it cost.** $0.
- **The lesson.** Design for the meter, not the user count.

---

## 1. Timeline

| When (WAT) | What happened |
|---|---|
| 2 Dec | Vercel's Runtime Cache quota ran out, so every visit went straight to the database. We moved shared reads to in-memory caches (`"use cache"` plus `lastGood()`) and slowed polling from 10 s to 30 s. |
| 3 Dec, ~13:00 | The admin awarded a basketball walkover. It showed 3–0 instead of 20–0, a bug we had patched in the data on 30 Nov but never in the code. |
| 3 Dec, evening | The site returned **402: "This deployment is temporarily paused."** The Hobby compute allowance was used up. |
| 3–4 Dec | We weighed Vercel Pro, another Vercel account, Cloudflare Workers, GCP, Oracle and Render (section 4). |
| 4 Dec, morning | The site came back on **Render's free plan, behind Cloudflare**. During the downtime the officials scored on paper and WhatsApp, and we entered those results afterwards as database migrations. |
| 4 Dec, evening | **Live push (SSE)** merged, to go live with the next manual deploy after matches: console writes reach every open page in a second or two, and polling becomes a slow fallback. |

---

## 2. Why 200 users was enough: the maths

200 users is tiny by system-design standards. What beat us was the **budget**, not the scale.

- **The meter.** Vercel Hobby includes **4 hours of active CPU a month**, which is 14,400 CPU-seconds.
- **The cost per request.** A server-rendered Next.js page costs very roughly 30–100 ms of CPU. At 50 ms, 14,400 s buys about **288,000 renders a month**.
- **The demand.**
  - Polling: 200 viewers checking every 5 s would be 40 requests/s, or about 144,000 an hour. We were already at 30 s with CDN caching, so the checks themselves were cheap.
  - The expensive part was **what a change triggered.** Each viewer's page called `router.refresh()`, a full server render. One goal with 200 viewers meant 200 renders, and ordinary page views were rendered fresh too.

That's how a "small" app burns a monthly budget in a few match days. The cost grew with **viewers × changes × render cost**, and the hosting plan charged for every unit of it.

**What to take from it:** before asking "how many users?", ask "what does each user cost us, how often, and who is billing for it?"

---

## 3. The architecture before

```
Browser ──every 30 s──> Vercel CDN (15 s cache) ──> /api/live (Next.js function) ──> Supabase
   │
   └─on any change──> router.refresh() ──> full server render of the page (Next.js function) ──> Supabase
Officials' console ──server actions──> Supabase (match_events, append-only)
```

- `match_events` is the single record of what happened. Scores, standings and fantasy points are all calculated from it, never typed in by hand.
- Officials use Supabase Realtime in the console. There are only a few of them, so they fit inside the 200-connection free limit.
- Public pages polled rather than using Realtime. A final with 1,000 viewers would blow through Supabase's 200 Realtime connections.

---

## 4. Decision: where to host

| Option | Cost | Why yes | Why not |
|---|---|---|---|
| **Vercel Pro** | $20/mo | Back in minutes; nothing to move | Money for a 9-day event, and usage-based billing past the included amount: same meter, bigger tank |
| **Redeploy on a personal Vercel account** | $0 | Would deploy in minutes | Dodges a usage pause, against the spirit of Hobby's one-account, non-commercial terms; risks the personal account; the fresh 4 h would run out in days anyway |
| **Cloudflare Workers, free** | $0 | Free; we already use Cloudflare for DNS | **10 ms CPU per request** (Next.js pages need more); 100k requests/day cap; `sharp` (image resizing) can't run there |
| **Cloudflare Workers, paid** | $5/mo | No monthly CPU cap; 30 s per request | Hours of porting through the OpenNext adapter mid-tournament; our Cache Components setup not clearly supported |
| **GCP free tier (e2-micro)** | $0 | Always-on VM | US regions only (far from Lagos and the database); 1 GB RAM; 1 GB egress/month |
| **GCP $300 trial** | $30 refundable deposit for this card | A proper VM in Europe | Google asked for a $30 prepayment, which the team didn't have to spare |
| **Oracle Always Free** | $0 | 4 ARM cores, 24 GB, 10 TB egress | Card checks often fail for Nigerian cards; "out of capacity" for ARM machines |
| **Render free** ✅ | $0, no card | Always-on Node server, Frankfurt available, deploys from GitHub, no per-request meter | 0.1 CPU and 512 MB RAM; sleeps after 15 min idle |

**We chose Render free plus Cloudflare.** Render removes the per-request meter: a long-running `next start` costs the same whether it renders 10 pages or 10,000. Cloudflare covers Render's weakness (very little CPU) by answering most requests itself.

**Mitigations for Render's limits:**
- **Sleep:** UptimeRobot calls `/api/health` every 5 minutes. That route never touches the database, so the ping is free.
- **Memory:** `start:render` caps Node's heap at 400 MB, below the instance's 512 MB. A production run locally used about 160 MB.
- **Deploys:** `autoDeploy: false`. Deploys are manual and done in the evening, because a deploy empties the in-memory caches and leaves officials' consoles stuck until they reload.
- **Config as code:** `render.yaml` describes the service, with secrets set in the dashboard, never in the file.

**Known gap:** the DNS chain suggested the service landed in a US region instead of Frankfurt. Pages took 2.5–3 s, and even the empty health check took about 1.2 s. Recreating it in Frankfurt is the next performance fix.

**What to take from it:** hosting choices are trade-offs between cost model, operational risk and time. Serverless bills per request, which is great for spiky low traffic and painful for chatty clients. An always-on server bills nothing per request but needs keep-alive pings and a single-instance mindset.

---

## 5. Decision: Cloudflare in front (CDN caching)

The domain's DNS was already on Cloudflare, so putting its CDN in front of Render was free and took minutes.

- **Proxied DNS record:** the `games` record is proxied (orange cloud). It has to start as DNS-only (grey) until Render issues its HTTPS certificate, because Render's certificate check fails behind the proxy.
- **SSL mode:** must be **Full** or **Full (strict)**. With "Flexible", Cloudflare talks plain HTTP to Render, Render redirects to HTTPS, and the site loops forever. If the rest of the zone needs Flexible, a per-hostname Configuration Rule handles it.
- **Cache rule:** `games.seesunilag.com` + `/api/live*` is marked eligible for cache, using the response's own headers. Our handlers already send `CDN-Cache-Control: s-maxage=15, stale-while-revalidate=15`.
- **Verified:** the first request was a `MISS`, the second a `HIT`.

The effect: however many people poll, Render builds `/api/live` at most about once every 15 s.

Cloudflare doesn't cache paths without a file extension by default, which is why the rule is needed. Static files (`/_next/static`, fonts, images) are cached without one.

---

## 6. Decision: from polling to fan-out on write (SSE)

### The problem with polling
Polling asks "anything new?" on a timer, whether or not anything happened. A football match has maybe 20–30 events in 50 minutes, but 200 viewers polling every 30 s make **20,000 requests** in that time. That's about 99.9% wasted questions. A goal also took up to ~45 s to appear (30 s poll plus 15 s CDN cache).

### Fan-out on write, in one paragraph
Do the work **once, when the data changes**, and push the result to everyone, instead of having every reader ask repeatedly. That's the same pattern Twitter used for timelines (write the tweet into each follower's feed at write time). Here "followers" are open browser tabs and the "feed" is a live connection.

### Options we compared

| | How it works | Why not (for us) |
|---|---|---|
| **Supabase Realtime** to every viewer | Each browser subscribes to database changes | Free plan: **200 concurrent connections**, about our whole audience, so a busy final would hit the wall |
| **Redis pub/sub** (Samuel's suggestion) | Server publishes, subscribers receive | Redis moves messages *between servers*, but something still has to hold a connection to every browser. With one server there's no "between". It would add a dependency and a quota for nothing |
| **Ably / Pusher** | Hosted pub/sub | Another account and its own free-tier limits; more moving parts mid-tournament |
| **WebSockets** | Two-way socket | We only need server → browser. WebSockets need more code, and the extra bits (two-way, binary) buy us nothing |
| **SSE** ✅ | One long HTTP response the server keeps writing to (`text/event-stream`) | Plain HTTP, built into browsers (`EventSource`), reconnects by itself, passes through Cloudflare. It's one-way, which is exactly what we need |

**Why it's possible now and wasn't on Vercel:** serverless functions run per request and then stop, so they can't hold thousands of open connections. Render runs one process continuously, so it can.

### How it works

```
Official records a goal
   └─> server action recordMatchEvent (lib/live/actions.ts)
         └─> database write succeeds
         └─> expireFixture(id): expire caches + publishFixture(id)       (lib/live/push.ts)
               └─> wait 300 ms (coalesce a burst: goal + assist + sub = one message)
               └─> ONE database read: the fixture's new state + version  (loadFixtureVersion)
               └─> write "event: fixture / data: {...}" to every open connection
                        │
Every open tab ── GET /api/stream (app/api/stream/route.ts) ◄────────────┘
   └─> lib/live/live-stream.ts (one EventSource per tab)
         └─> lib/live/use-live.ts applies the state at once (score, clock, status)
```

### Design details and why

1. **One database read per change, not per viewer.** The whole point of fan-out on write: the cost grows with *changes* (tens per match), not *viewers × time*.
2. **Coalescing (300 ms).** A goal is often followed within seconds by an assist edit or a sub. Debouncing per fixture turns a burst into one read and one message.
3. **The connection list lives on `globalThis`.** Next.js bundles route handlers and server actions separately, so a plain module variable would give each bundle its own empty list. The action would publish to nobody.
4. **Single-instance assumption, written down.** "Send to everyone connected" works because Render's free plan runs exactly one process. With two servers, a write on server A wouldn't reach viewers on server B. *That* is when Redis pub/sub (or Supabase Realtime between servers) becomes the right tool. Knowing when you'd need it is the interesting part.
5. **Keep-alive every 25 s.** Cloudflare drops connections after about 100 s of silence. A comment line (`: ping`) keeps the stream open.
6. **`Cache-Control: no-transform`.** Without it, Next's gzip compression can hold back small messages until a buffer fills, and the "live" stream arrives in clumps. Verified locally: no `Content-Encoding` on the stream.
7. **`/api/stream`, not `/api/live/stream`.** The Cloudflare cache rule covers `/api/live*`, and a cached stream would be a disaster.
8. **Connection cap (2,000).** Past that, the server sends `retry: 300000` and closes. Those browsers fall back to polling instead of the server running out of memory.
9. **One connection per tab, closed when hidden.** All the live widgets on a page share one `EventSource`. A phone in a pocket holds no connection, and it reconnects when the tab is shown again.
10. **Polling stays as the safety net.** Every 60 s while push is connected, 30 s when it isn't. It catches what push can't see: fixes entered through the SQL Editor, a dropped connection, a server restart. If push breaks, the site behaves exactly as it did before.
11. **Forward-only updates.** A poll can return a copy up to 30 s old from Cloudflare's cache, which could arrive *after* a fresher push. The client compares `updatedAt` and never steps back.
12. **No side effects on failure.** `publishFixture` never throws. A failed push only means viewers catch up on their next poll; the official's console never sees an error.

### What it achieved
- **Latency:** goals appear in about 1–2 s instead of up to about 45 s.
- **Load:** the fallback poll halves (30 s to 60 s), and each change costs one database read for the server, however many people are watching.
- **Verified:** on a production build, two `curl` streams and a real match page all received the same pushed state at once, with keep-alives at 25 s. Unit tests in `lib/live/push.test.ts` cover coalescing, no reads with no viewers, dropping dead connections, and never throwing.

### What's still not ideal
- When an event changes more than the score (new goalscorer lines, lineups), pages still call `router.refresh()` 6–10 s later, spread out with random jitter. That's one server render per viewer, but only for changes, not on a timer. The next step would be to push the event list too, so pages never need to re-render.
- Live reactions still arrive by poll (now every 60 s on match pages).

---

## 7. Decision: fix the cause, not just the data (walkovers)

- **What happened:** the admin "Award a walkover" button never sent a score, so the database used its default of 3 (football's 3–0).
- **The first fix was wrong:** on 30 Nov we corrected one basketball result in the data. The button still had the bug, so on 3 Dec it happened again, live.
- **The real fix:**
  - The admin action now looks up the sport and sends the correct forfeit score: basketball 20–0 (FIBA), handball 10–0 (IHF), sets sports `sets_to_win`.
  - Migrations corrected every affected result.

**The rule since then:** every data-fix migration ships with the code fix and a test.

---

## 8. Decision: entering results from paper, safely

While the site was down, officials kept going on paper and WhatsApp. We entered those results as **SQL migrations**, not by hand-editing rows:

- **Append-only history.** Events are never edited or deleted. A wrong event is *voided* with a reason, and the correction is a new event. Scores and fantasy points are recalculated from the events.
- **Idempotent migrations.** Each uses fixed `client_event_id`s or "already exists?" checks, so running one twice changes nothing. That mattered when one was accidentally run twice: the database was checked afterwards and showed no duplicates.
- **Tested against production-shaped data.** Each migration has a PGlite test that recreates the match as it was in production, runs the migration twice and checks the score, events and lineups.
- **Reconstructing timelines.** WhatsApp message times became event times. Conflicts were raised, not guessed. For example, the team sheet said Benz started, but the console showed him coming on; he had arrived late.
- **Edit vs new file.** A migration that hasn't been applied can still be edited. Once it's applied, every change is a new migration.

---

## 9. Numbers worth remembering

| Number | What it means |
|---|---|
| 4 h / month | Vercel Hobby's active CPU allowance, the meter that paused us |
| ~288,000 | Renders that 4 h buys at ~50 ms each |
| 200 | Users at the time, and also Supabase Realtime's free connection cap |
| 30 s → 60 s | Poll interval before push → fallback poll with push |
| ~45 s → ~1–2 s | Worst-case delay before a goal appears: polling → push |
| 15 s | Cloudflare/CDN cache life of `/api/live` |
| 25 s | SSE keep-alive (Cloudflare idles out at ~100 s) |
| 300 ms | Push coalescing window |
| ~160 MB | The app's memory in production (Render gives 512 MB; heap capped at 400 MB) |
| $0 | Total spent |

---

## 10. Interview angles

**Behavioural (STAR):**
- **Situation:** I was tech lead for a volunteer-built live-scores and fantasy platform for a university tournament, running entirely on free plans.
- **Task:** keep it up through the final week with no budget.
- **Action:**
  - Diagnosed the cause from usage numbers rather than guessing: per-viewer rendering and polling against a CPU-time meter.
  - Laid out the hosting options with cost, risk and time, and ruled out a quick fix that broke the provider's terms.
  - Kept officials on paper during the outage and entered their results as tested, idempotent migrations.
  - Moved to an always-on server behind a CDN, then replaced polling with fan-out on write over SSE.
- **Result:** back online the next morning at $0; goals now show in about 1–2 s instead of up to ~45 s; each score change costs one database read however many people are watching.

**System design talking points:**
- **Pull vs push:** polling cost grows with viewers × time; push cost grows with *changes*.
- **Serverless vs always-on:** per-request billing punishes chatty clients, and long-lived connections need a long-lived process.
- **SSE vs WebSockets vs pub/sub:** pick the simplest thing that's one-way and plain HTTP. Bring in Redis only when there is more than one server.
- **CDN as a load shield:** one origin render per cache window serves everyone.
- **Graceful degradation:** push is an optimisation layered on a working poll, never a single point of failure.
- **Ordering:** cached polls can be older than pushes, so updates must be forward-only.
- **Operational hygiene:** no deploys during live matches, idempotent fixes, root-cause fixes with tests.

**What I'd do differently from day one:**
- Budget per-request cost against the hosting plan's meter before launch.
- Start with CDN-cached public reads and push for live data.
- Pick the region next to the database.
- Load-test a match day with 200 simulated viewers.

---

## 11. Where the code is

| Piece | File |
|---|---|
| Push hub (fan-out) | `lib/live/push.ts`, tests in `lib/live/push.test.ts` |
| SSE endpoint | `app/api/stream/route.ts` |
| Browser stream | `lib/live/live-stream.ts` |
| Live hooks (push + fallback poll) | `lib/live/use-live.ts` |
| Publish on write | `expireFixture` in `lib/live/actions.ts` |
| Uncached state read | `loadFixtureVersion` in `lib/live/live-state.ts` |
| CDN headers for `/api/live` | `app/api/live/cache-headers.ts` |
| Render service | `render.yaml`, `.node-version`, `app/api/health/route.ts`, `start:render` in `package.json` |
| Walkover defaults | `WALKOVER_POINTS` in `lib/admin/actions/corrections.ts` |
| Live scores guide | `docs/live-scores.md` ("Live push") |
