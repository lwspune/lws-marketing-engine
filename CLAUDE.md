# CLAUDE.md — LWS Marketing Engine

Project context for Claude Code. Read this first, every session.
Strategy source of truth: **[MARKETING_PLAN.md](MARKETING_PLAN.md)** (beginner-facing). This file is the *builder's* doc.

## What we're building

A **personal marketing operating system** for a solo founder with several education products
(PYQ Vault, Crack SSB, NDA Maths Tracker, LWS coaching). Its one job: turn each product into a
steady flow of leads with a routine of about two hours a week. Not a generic AI marketing tool,
not a scheduler, not an SEO tool, not (yet) a product for other coaches.

The user is a **marketing beginner** who has delegated the driving to Claude. Decide and build,
explain in plain language, don't hand back menus of options. (See memory.)

## Architecture

| Part | Job | Status |
|---|---|---|
| **Product profiles** | one profile per product: buyer, real problems in their words, assets, offer, voice, channels | Phase 1 |
| **Ideas → Drafts** | per product: idea cards, then Reel scripts / captions / Telegram / WhatsApp / YouTube titles | Phase 1 |
| **Review queue** | Approve / Tweak / Kill; approved pieces export as a batch | Phase 1 |
| **Capture** | free gift per product, Telegram/WhatsApp list | Phase 2 |
| **Nurture + convert** | sequence writer, Telegram bot, UPI checkout | Phase 3 |

Human gate sits between drafting and publishing. Enforcement point for the no-slop rule.

## Stack and conventions

- **Local, no server.** `marketing-engine.html` + `core.js`, opened over `file://`. Vanilla JS,
  no framework, no bundler, no npm packages. `core.js` holds all pure logic (profile validation,
  prompt building, response parsing, queue transitions, export formatting, storage) and is loaded
  by both the page and the tests.
- **Tests:** `tests/core.test.js`, run with `node --test`. Test-first for anything in core.
- **API key:** password input, persisted in `localStorage` in try/catch. Never hardcoded.
- **Anthropic API:** direct browser call to `POST /v1/messages` with the
  `anthropic-dangerous-direct-browser-access: true` header (personal local tool, user's own key).
  Model `claude-opus-5`. JSON responses via `output_config.format` (`json_schema`). Refusal
  fallbacks on by default (`fallbacks: "default"` + beta `server-side-fallback-2026-07-01`).
  Always check `stop_reason` before reading content.
- **Look:** dark utilitarian control panel, monospace, single green accent `#4fd1a5`, matching
  the comment extractor / idea generator family.
- **Storage:** profiles, queue, and settings in `localStorage`, all wrapped in try/catch, with
  JSON export/import so nothing is trapped in one browser.

## Non-negotiable constraints

- **Write as if the repo were public** (founder, 2026-10-21: "assume it won't be private in future"). Never
  commit secrets, `analytics/` exports (git-ignored), other accounts' material, an outside brand's numbers, or
  anyone's personal details (students, leads, staff logins): tests use made-up names, numbers and emails.
- **No slop.** Every idea and draft must name a real problem from the profile AND a real asset
  (or a flagged gap). Generic study-tip/motivation output is a failure.
- **Faceless + silent-first.** Default Reel format is pen-and-paper solving filmed top-down, steps
  as on-screen text, music, no face, no voice. Never design flows that assume face/voice.
- **One approval gate.** AI drafts; human approves. Never auto-publish.
- **No hardcoded key, no server dependency.**
- **No fabricated student quotes.**

## Decisions log (the *why*)

- **Multi-product from day one** (2026-09-24). The user has several products; a tool bound to
  one of them would be rebuilt for the next. Profiles make the machine reusable.
- **PYQ Vault is the first campaign** because its audience research (ten ranked problems from
  YouTube comments) already exists and it has a clear offer.
- **Profiles + drafting loop before capture.** Capture and nurture are useless without a
  steady content supply; the loop is what the founder will actually run weekly.
- **₹0 ads until the funnel converts organically.** Green light about 2 in 100 free leads buy.
- **SEO is out of scope.** PYQ Vault's indexing problem lives in that app's codebase.
- **Personal tool, not a product.** Prove it brings buyers before packaging it.
- **Hosted publisher (2026-10-12, founder-approved).** One-click "approve → publish" to Instagram,
  Facebook and YouTube needs public media URLs, OAuth and a scheduler, which a `file://` page can't
  provide. So `publisher/` is a separate **Next.js + Supabase app on its own Vercel project** (Hobby
  plan, as a trial of whether it works at all). This lifts "local, no server" and "no npm packages"
  **for `publisher/` only**; the local marketing engine keeps both rules. Same stack as PYQ Vault.
- **Organisation → project → posts (2026-10-12).** Every row carries `org_id` and `project_id` (one
  project per product, e.g. PYQ Vault, Crack SSB) so other teams *could* use it later. Nothing is
  built for other organisations yet (no invites, billing or onboarding): LWS Pune is org #1.
- **Scheduling runs on Supabase pg_cron**, not Vercel Cron (Hobby only allows daily jobs).
- **First paid ads, and ads in the publisher (2026-10-16, founder-approved).** The "₹0 ads" rule
  was for the online products' funnel. A local paid offer (SPI Mock Test, ₹499, Sagar Arcade FC
  Road) is the exception: rupees spent vs. tests booked is directly measurable, and the test is
  really lead generation for the NDA course. Format: Click-to-WhatsApp, parents 35–55 within 20 km,
  ₹150/day test weeks. The publisher reads results and creates ads, but **two gates**: Approve
  creates everything PAUSED on Meta, a separate Launch (with confirmation) starts spending. Budget
  guardrails (≤ ₹1,000/day, 1–30 days, end date required) are database constraints.

- **Remotion trial (2026-10-18, founder-approved).** Does Remotion (React video, rendered frame by frame)
  make reels clearly better without slowing the weekly routine? Trial = reel 005 remade in `remotion/`
  (not posted: the question is already up) and judged side by side. npm is allowed **in `remotion/`
  only**; `reels/engine.js` keeps "no npm packages". Free licence: LWS has ≤ 3 employees. Renders with
  the laptop's Edge (no browser download). If it loses, delete `remotion/`; nothing else depends on it.
  **Result (same day): founder judged Remotion "far better".** Measured: the engine's real-time MP4 of
  005 averages 29.2 fps with gaps of up to 0.4 s in the first second (the hook) and runs ~0.5 s behind
  its script; Remotion gives exactly 30 fps, on time. Cost: 2 min 15 s to render 31.5 s (engine ≈ 32 s).
  Next: the next new visual reel is made in Remotion and posted; its numbers go in reels/learnings.md.
- **First outside brand in the publisher (2026-10-18, founder-approved).** @soundmindwithshivani (Shivani
  Dhumal's "Sound Mind" brand, not an LWS product) posts through the publisher as project `soundmind-shivani`
  inside the LWS Pune org: no separate org, no login for Shivani yet. Access is Shivani's Page "Sound Mind
  Shivani" (owned by her "Sound Mind" business portfolio) shared with the LWS Facebook login, which she can
  revoke at any time. The marketing engine's profiles and house reel styles don't cover this brand.

- **Sound Mind carousels (2026-10-19, founder-approved).** Sound Mind posts shareable carousels (quote cards +
  metaphor stories), modelled on @komal_reads / @myeasytherapy after a Business Discovery read of four accounts showed
  their images and carousels beat reels, and Sound Mind's reels were rarely shared. Made in `soundmind/` (vanilla JS +
  headless Edge, like the reels), queued with `queue:add`; Shivani judges finished posts, not drafts. Runbook:
  `soundmind/brand.md`.

- **Instagram DMs in GoPost (2026-10-19, founder-approved).** Pull DMs into an owner-only **Inbox** to read,
  reply, mark leads, count them, and mine what students ask. This reverses the 2026-10-15 "no messaging
  permissions" choice, with safeguards: only `owner` logins read messages (RLS, not editors or staff), nobody
  signed in writes them (webhook → service role), text deleted after 12 months, no attachment URLs or raw
  payloads, personal details redacted before the themes report goes to Claude. WhatsApp uses the same tables
  (`channel`): first the API number 7620699213 that WABridge already uses (no coexistence needed), with GoPost
  listening alongside WABridge rather than taking the number over.

- **Reel toolkit (2026-10-20, founder-approved).** Five vetted packages in `remotion/` for more sophisticated reels:
  `@remotion/paths`, `@remotion/noise`, `@remotion/rough-notation`, `@react-three/postprocessing`, `perfect-freehand`
  (+ Remotion's official `remotion-markup` skill, local only: its repo has no licence file). Chosen from a GitHub search
  for maintained, licensed, well-known repos; drei and tegaki were checked and dropped. Installed pinned with scripts off;
  `tests/deps.test.ts` keeps every future package that way. First reels: @pyqvault_ Physics #7, Sound Mind sm-r004.

- **Voiceover trial (2026-10-20, founder-approved).** A free AI voice (Kokoro via `kokoro-js`, Apache 2.0, offline,
  pinned in `remotion/` with its install scripts read) reads only words already on screen, so reels stay faceless and
  still work muted. Every voiced reel is also rendered silent; the founder picks. Framework F23, lesson L43; decide after
  3 voiced reels. The own-voice ElevenLabs plan (2026-10-15) stays parked. **Result (2026-10-26): dropped on @pyqvault_**
  (5 voiced reels, median watch 9.0 s vs 8.4 s silent, views 1,378 vs 1,510: no clear gain for a second render).
  **Indian voice (2026-10-27, founder-approved):** AI4Bharat's Indic Parler-TTS (Apache 2.0, gated on Hugging Face,
  offline after one download) runs from a Python venv in `remotion/.parler/` (git-ignored; pinned in
  `tools/parler-requirements.txt`): `node tools/voice.ts <reel> --voice=parler-Mary --takes=3 --fit`. The founder
  preferred Mary to `af_heart` and Thoma, then kept the Army ranks reel silent: reels stay silent; Mary if voice returns.

- **Realism demos (2026-10-20, founder-approved after seeing them).** Rapier physics (`@dimforge/rapier3d-compat`) and
  three.quarks particles are kept in `remotion/` for topics that need them (demos: `DemoPhysics.tsx`, `DemoParticles.tsx`;
  how to use them in Remotion: `reels/visual-reel-workflow.md` → Reel toolkit). The path tracer was tried and dropped
  (too slow and unreliable on this laptop).

- **@pyqvault_ daily maths question stories (2026-10-21, founder-approved).** For engagement and reach: an easy MHT-CET
  maths MCQ at 07:30 IST ("Reply A, B, C or D") and its answer at 19:30. The cards never name an exam (founder: "just
  q and options"). Replies, not a quiz sticker: the API can't add stickers, and replies land in the Inbox. Made a week
  at a time in `stories/` (KaTeX in headless Edge, because the server's card maker can't set maths, and every answer
  is re-derived first), queued with `queue:add`, approved with "Approve all stories". Its reels are physics,
  chemistry and, from 2026-10-28, maths again. Runbook: `stories/README.md`.

- **Sound Mind pause reels (2026-10-23, founder-approved).** After studying an AI-made anime "peace" reel, the founder
  chose to make such reels our own way rather than with AI video (no "AI info" label on Shivani's brand): one calm
  everyday scene, flat 2D in Remotion with the scene stories' people, 3–4 shots, 12–15 s, made to loop, rain made in code
  (`sfx.ts` bed `rain`). Framework S20, lesson L66; first: sm-r011 "chai in the rain". Runbook: `soundmind/brand.md`.

- **Painted 2D look for Sound Mind (2026-10-24, founder-approved).** Pause reel #2 "tapri at dusk" (no black outlines,
  shaded shapes, dusk light, wet reflections, depth and soft focus) "looks much better" than the flat outlined style:
  every new Sound Mind reel is made this way (framework S21; recipe in `soundmind/brand.md`; palette check
  `remotion/src/lib/paint.ts`). Older flat reels are a backfill candidate in `SUGGESTIONS.md`, not reworked.

- **Sound Mind reminder reels (2026-10-27, founder-approved).** After studying a "let me remind you" reel (one short line
  at a time over drifting night skies, no cuts), a third Sound Mind reel kind: 9–12 short lines over painted scenes that
  dissolve, 25–32 s, ending dark (framework S22, lesson L75; first: sm-r014 "a reminder under the stars"). Silent-first:
  no AI voice on Shivani's account (it would pass as hers); her own recorded voice can be a second version.

- **Sound Mind racing-mind reels (2026-10-27, founder-approved).** After studying a "racing thoughts" reel: her thoughts
  pile up on screen faster and faster over a quickening heartbeat, a hard cut to half a second of silence, then a calm view
  from above with one slow breath (framework S23, lesson L76; first: sm-r015 "the 1 a.m. thoughts").

- **YouTube Shorts in the publisher (2026-10-23, founder-approved).** Same approve → publish flow as Instagram, to the
  LWS Pune and Sound Mind channels first (Sound Mind with Shivani's OK), PYQ Vault once its channel exists. Google
  Cloud project `gopost-512510` ("GoPost", In production, not Google-verified: fine for our own channels). The first
  upload (2026-10-26, test Short `9Rgd3pBSkys`) went out **public**, so Google's "private until audited" lock didn't
  apply; the audit (SETUP.md step 11) is only needed if that changes or we need more than ~6 uploads a day.

- **@lws.pune daily NDA maths question stories (2026-10-23, founder-approved).** The daily quiz-link stories brought
  zero leads ("quizzes are not at all effective"), so from 24 Oct @lws.pune posts @pyqvault_'s story format with easy NDA
  maths MCQs (07:30 question, 19:30 answer, "Reply A, B, C or D": a reply opens an Inbox chat). `stories/` now holds one
  series per account (`stories/<series>/`, `SERIES` in `questions.js`); the Saturday quiz planner is off (0022). Judge
  after a week against the quiz stories' 23 h numbers (Insights).

- **@pyqvault_ framework pruned on the data (2026-10-26, founder: "too many rules").** v1.33 dropped 7 points the numbers
  showed no gain for (background alternation, orbit rule, voiceover, second hook, virality predictor; sound points merged),
  made every reel loop, and froze the idea score's weights: 34 points → 27. Views sit at ~1,300–1,600 whatever the rules
  (L64). **Standing rule:** every reel review also reviews the framework (its rule 5), to keep deleting and fine-tuning.

- **@pyqvault_ makes proven ideas only (2026-10-30, founder: "only on proven ideas… 100k as min criteria").** Every reel
  copies a reel with ≥ 100k views (framework F1, F40, v1.36); notes and founder concepts are no longer made. Same review
  dropped F37 (aftershock), F38 (review panel, @pyqvault_ only) and F39 (made to send) on the data: none moved views.

- **Account split + imitate proven reels (2026-10-28, founder).** "Defence related reels will go to lwspune. Maths,
  physics, chem will go to pyqvault. For pyqvault we will imitate top performing reels (let's not reinvent the wheel)."
  @lws.pune keeps defence reels and NDA maths; @pyqvault_ takes Class 11–12 maths again (P → C → M), never a topic made for
  both. @pyqvault_ reels copy a ≥ 3× reel from another creator "as closely as possible while maintaining our unique brand
  identity": topic, picture, hook, shot order, timing and length copied; look, words, sound, tag and loop ours; never their
  video, words, music or mascot (framework F40, lesson L77). First: @learnara.math's chain rule as gears (86k, 7.1×).
- **Music shelf (2026-10-30, founder: "i need music which can be directly used in reel").** Licensed tracks we put in our own
  MP4 and post through GoPost everywhere (Instagram, Facebook, YouTube): 14 Pixabay tracks (Pixabay Content License:
  commercial use, no credit), two per mood (patriotic, epic, motivational, lofi, suspense, upbeat, emotional). A reel's music
  spec names one (`{ "music": { "track": "<id>", "from": s } }`) instead of a code-made style; code-made music stays the
  default. Another creator's audio (their voice, their song) is never put in our file: that goes on in the Instagram app
  ("Use audio"), posted by hand from the phone (GoPost's Download button).

- **@lws.pune reels: NDA life first, maths paused (2026-11-02, founder).** After the two defence reels beat every maths
  reel on views, watch time and likes (One Day 2,103 at 48 h; Army ranks 1,876 in 13 h; maths stuck under ~1,950, L74),
  the founder paused maths reels: each week 4 NDA life (the academy as cadets live it), 2 defence knowledge, 1 SSB /
  syllabus, every fact sourced, our own faceless 3D, one line back to the written exam (framework F41–F43, lesson L79;
  ideas in `reels/lwspune-ideas.md`). The daily NDA maths question stories carry on.

- **Current families get a standard reply (2026-12-16, founder).** Students and parents write to the WhatsApp number
  that sends attendance (+91 76206 99213), which nobody reads. Owners keep a list of their numbers in the Inbox
  ("Current families", pasted, replaced whole); a listed number that writes in gets a fixed reply sending them to the
  office, at most once in 30 days and not while a person is chatting with them there, and is never a lead. First step
  before automatic AI replies to enquiries (planned next; AI must never answer a current family). From 2026-12-16 nda-tracker's
  current students and parents join the list every hour on their own (0042); pasted numbers stay a separate list.

- **Automatic AI replies on WhatsApp (2026-12-16 → 2026-12-20, founder).** GoPost's first messages written by AI and sent
  without anyone reviewing them: Claude Haiku 5.5 answers new enquiries on +91 76206 99213, asking name, class, city and
  course one at a time, answering only from the owner's fact sheet, never quoting fees, timings or batch dates ("a
  counsellor will call"). Practice (drafts only) for 2–3 days, then Live. A person's reply takes a chat over for good;
  current families are never answered. The first reply opens with "Welcome to LWS Pune." (founder: no "automatic
  assistant" label, it only adds reading); it never claims to be a person and says so if asked.
- **Inbox labels (2026-12-20, founder).** "Needs reply" (who wrote last) stopped meaning anything once the AI answers, so
  every chat now has one label, in this order: Reply needed → Current families → Leads → Spam → No reply needed. A lead
  always goes to Leads (a counsellor calls every lead), even when it asked something; Reply needed is for everyone else
  and for the AI's hand-overs that need a person. A WhatsApp alert to the founder for Reply needed is planned but parked
  (SUGGESTIONS.md).
- **Daily call lists on WhatsApp (2026-12-20, founder).** After each "update leads", every counsellor gets their own
  genuine leads, sent from the office number through WhatsApp Web rather than the API (no template approval, no
  per-message cost, line breaks allowed): calls due on the day (today before 3 pm, tomorrow after), then those with no call
  booked or a date that passed. Paused sources and App sign-ups are left out. Standing OK to send.

## File structure

```
MARKETING_PLAN.md        # beginner-facing strategy
CLAUDE.md                # this file
SUGGESTIONS.md           # deferred improvements + blockers, living checklist
marketing-engine.html    # the app UI
core.js                  # pure logic shared by the page and the tests
tests/core.test.js       # node --test
tests/reel-theme.test.js # Reel.WHITE colours pass WCAG contrast on the board
reels/                   # ready-to-post reels/posts: MP4/PNG + caption kit per piece
  engine.js              #   shared canvas renderer: paper, maths layout, red pen, captions,
                         #   speech bubbles, end card, synthesised music, MP4 recording
  *.render.html          #   one per piece: content config + Reel.mount(); open in Edge to re-make
  lwspune-insta.md       #   @lws.pune HOUSE SETTINGS (approved): look, sound, captions, upload steps
  format-test.md         #   format test (days 1–5): schedule, captions, scorecard
  learnings.md           #   @lws.pune LEARNINGS LOG: every lesson as a testable idea (evidence → test reel → result →
                         #   status). Update after each reel's 48 h / 7 d numbers; only Confirmed rules move
                         #   into lwspune-insta.md or visual-reel-workflow.md
  pyqvault-insta.md      #   @pyqvault_ HOUSE SETTINGS: audience, series, captions, hashtags, posting slots
  pyqvault-framework.md  #   @pyqvault_ REEL FRAMEWORK (founder 2026-10-20): numbered points F1…, each with its reason,
                         #   check and status; change only through its change log, with a reason
  pyqvault-learnings.md  #   @pyqvault_ LEARNINGS LOG, kept apart (founder 2026-10-20); one L-numbering shared with
                         #   learnings.md
  lwspune-framework.md   #   @lws.pune REEL FRAMEWORK (founder 2026-10-20): same F-numbers as @pyqvault_'s for the same
                         #   idea, adapted (NDA maths concepts first, white, "Follow for more"); own change log
  visual-reel-workflow.md #  runbook for white-board animated-graph reels (skill: .claude/skills/visual-reel)
  visual-candidates.md   #   PYQs whose answer is a picture, by paper (pick visual reels from here)
  tools/                 #   headless-Edge scripts: frames, record, cover, check-video, unchanged (+ baseline.txt)
  pyqvault-ideas.md      #   @pyqvault_ IDEA LIST (founder 2026-10-21): every future reel comes from here. The test (F29 no
                         #   words, Views ≥ 100k: proven only…), the score (weights × points /100, frozen since v1.33), Ideas table, one
                         #   card per open idea (frame 0, beats without words), Hook queue, Concept sweep, Archive
  lwspune-ideas.md       #   @lws.pune IDEA LIST since 2026-11-02 (F41): NDA life, defence, SSB; week plan + one row per idea
  remake-backlog.md      #   @lws.pune ideas (score /10) + the remake rules; @pyqvault_ moved to pyqvault-ideas.md
  tools/topic-scores.js  #   next topic by score, per handle (framework F21); `node reels/tools/topic-scores.js
                         #   [pyqvault|lwspune]`; `pyqvault --calibrate` = the weight tuning (48 h results from
                         #   pyqvault-learnings.md → results, Idea column; needs 6 reels; prints, changes nothing); lwspune also
                         #   prints the week's Probability + Statistics picks (F32–F33, ideas "Probability · …")
  virality-log.md        #   @pyqvault_ virality predictor: RETIRED 2026-10-26 (framework v1.33, L60: ranked views at −0.47);
                         #   log frozen as the record. tools/virality.js likewise; virality-measure.mjs (motion, colour,
                         #   length, cover from the MP4 in headless Edge) is kept for study; F37, its last user, was dropped in v1.36
  tools/results-sync.js  #   copies GoPost's 48 h readings (publisher `npm run results`) into pyqvault-learnings.md's
                         #   results table; the analysis routine (ending in a framework review, rule 5) is at the top of it
  tools/hook-rotation.js #   @pyqvault_ hook, opening, sound, loop per queued reel (framework F25, F27;
                         #   pyqvault-ideas.md → Hook queue): no repeat in a row, P → C → M, every reel loops;
                         #   `node reels/tools/hook-rotation.js`
  analysis-framework.md  #   REEL ELEMENT ANALYSIS: which elements go with hits (top vs typical reels per account), method +
                         #   decision rule + runs; tools/element-analysis.js (+ elements.js, cover-metrics.mjs, element-report.js),
                         #   covers via publisher `npm run covers:fetch` (read-only, deleted after measuring); data in analytics/elements/.
                         #   Two sets: `science` (reels, views) and `soundmind` (every post, likes). Other accounts' posts:
                         #   publisher `npm run competitors:export -- --org=lws-pune --handles=…` → analytics/competitors/
  assets/                #   V mascot poses (copied from Question_Bank/public/chat)
  *.post.json            #   one per piece: manifest for publisher's `queue:add` (files + captions)
soundmind/               # @soundmindwithshivani carousels (outside brand). Runbook + research: brand.md
  framework.md           #   POST FRAMEWORK (founder 2026-10-21): S1… points (carousels + ME reels), each with reason, check,
                         #   status, in three parts (both formats / carousels / reels, each with its own winning measure); change
                         #   only through its change log. Sound Mind's numbers: analytics/soundmind-baseline.md (local only)
  learnings.md           #   Sound Mind LEARNINGS LOG (L52 on; one L-numbering with the LWS logs)
  cards.js               #   pure rules: batch validation, health-claim check, font sizes, GoPost manifest
  art.js                 #   line-drawing catalogue for story slides
  card.html, render.mjs  #   one template; render.mjs → 1080×1350 JPEGs + <slug>.post.json per post
  <year>-w<week>/        #   batch.json (committed) + rendered slides (gitignored)
  reels/                 #   "ME" story reels (and pause reels, S20) made in remotion/ (MeStory.tsx shared, SoundMind0NN.tsx each):
                         #   .post.json + cover; MP4 gitignored
tests/soundmind-cards.test.js # node --test
stories/                 # daily maths question stories, one series per account. Runbook: stories/README.md
  questions.js           #   pure rules: SERIES (folder → project + exam), batch check (no exam names, A–D spread,
                         #   re-derived), times, card words, manifests
  card.html, render.mjs  #   KaTeX card (vendor/katex = pyqvault.com's version) → 1080×1920 JPEGs + .post.json per card
  pick.mjs               #   shortlist easy MCQs from the question bank (anon key, read-only); --series picks the exam
  pyqvault/<year>-w<wk>/ #   @pyqvault_ (MHT-CET): batch.json + manifests (committed) + cards (gitignored)
  lwspune/<year>-w<wk>/  #   @lws.pune (NDA, from 2026-10-24, replacing the quiz-link stories)
tests/stories-questions.test.js # node --test
study/reels/             # other accounts' reels saved for private study (git-ignored; never repost). How: memory
                         #   reference-study-reel-downloads (snapinsta.to in Chrome)
remotion/                # TRIAL: reels in Remotion (React + SVG, frame-by-frame render, Edge). `npm test`,
                         #   `npm run typecheck`, `npm run audio` (soundtrack from the engine MP4), `npm run render`,
                         #   `npm run compare:files && npm run compare` (old vs new side by side) → out/
                         #   ONE RENDER AT A TIME; temp files in %TEMP%/remotion-lws-render, cleared at each render start
                         #   (tools/tempDir.ts; `npm run clean:temp`); 4 browser tabs per render (remotion.config.ts)
  src/lib/               #   pure timelines (same prog/ease/caption timing as engine.js; palette test-locked to Reel.WHITE)
  src/lib/voice.ts       #   voiceover (F23): place, level, check lines; `npm run voice:<reel>` (tools/voice.ts, Kokoro,
                         #   offline) → public/voice/; `mix.ts <reel> --voice` → <reel>-voice-mix.wav
  src/lib/sfx.ts         #   sound effects made in code from a reel's SOUND score + ducking + −3 dB limiter (framework F14–F16);
                         #   `npm run mix:<reel>` (tools/mix.ts) mixes them into the music → public/<reel>-mix.wav
  src/shapes.tsx         #   RoundBox (rounded 3D boxes, framework F8); camera zooms are `tween` keys (motion.ts, F9)
  src/Reel014.tsx        #   first 3D reel (@remotion/three + three.js, GPU via ANGLE); `npm run music:014`,
                         #   `render:014`, `cover:014` write to ../reels/. Runbook: reels/visual-reel-workflow.md
  src/MostAsked.tsx      #   Most-asked NDA PYQ template (@lws.pune, framework F45): one data file per reel in
                         #   src/most-asked/NNN.ts (drafted from PYQ Vault by ../reels/tools/most-asked-draft.mjs; `--list`
                         #   ranks the question types by papers), timeline/layout/sound/voice from src/lib/mostAsked.ts;
                         #   tests/mostAsked.test.ts checks every data file. Maths by KaTeX from ../stories/vendor/katex,
                         #   copied to public/katex (git-ignored) by `npm run katex:sync` (the render scripts run it)
  music/*.json           #   music spec per reel → reels/tools/music.mjs renders engine.js music offline to WAV, or cuts a
                         #   music-shelf track ("track": "<id>", reels/music-shelf.json; MP3s in public/music-shelf/, git-ignored)
  tests/deps.test.ts     #   package guard: exact versions, npm registry only, no unread install scripts. Reel toolkit
                         #   (glow, self-drawing paths, noise, hand-drawn notes, pen strokes): reels/visual-reel-workflow.md
publisher/               # HOSTED approve → publish app (Next.js 14 + Supabase, own Vercel project)
  SETUP.md               #   one-time setup runbook (Supabase, Meta app, Vercel, scheduler)
  supabase/migrations/   #   schema + RLS + transition triggers (0001), write functions (0002), pg_cron (0003)
  src/lib/domain/        #   pure rules: captions, manifest, approval + publication state machine
  src/lib/platforms/     #   Meta Graph client (Instagram reels/carousels, Facebook Page reels)
  src/lib/publishing/    #   worker tick, cron handler, Supabase repo, result shape
  scripts/               #   migrate, seed (org/projects/owner), connect-meta, queue-add
  tests/                 #   vitest: domain, fake-Meta integration, worker, cron, content, DB (rollback)
```

**Publisher:** `cd publisher && npm test` (DB suite skips until `TEST_DATABASE_URL` is set), `npm run
typecheck`, `npm run lint`, `npm run build`. Writes only through the 0002 database functions; the
worker uses the service role. Tokens live in Supabase Vault, never in code or the browser. Every
response uses `{ ok, data | error: { code, message } }`. **YouTube Shorts (0023/0024, 2026-10-23):** reels go to
YouTube through the Data API (`src/lib/platforms/youtube.ts`): resumable upload whose session is saved first
(`private.upload_sessions`, service role only), so a cut-off run resumes or records the finished video, never uploads
twice; then poll until processed → `youtube.com/shorts/<id>`; 48 h / 7 d views, likes, comments. Channel connected with
`npm run connect:youtube -- --org=lws-pune --projects=<slug>` (Google sign-in, refresh token in Vault; needs
`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` in `.env.local` and Vercel). A reel's optional `youtubeVideo` (`-yt.mp4`, end
card "Subscribe for more": Remotion `EndCard platform`, `--props=props/youtube.json`) is what YouTube gets. Uploads go out public (first one 2026-10-26); if YouTube ever
locks one as Private, do the API audit (SETUP.md step 11). **Cut-off runs (0021, 2026-10-23):** a run that outlasts the cron's
55 s records nothing, so the next one starts again; a 9-slide carousel did that ~50 times and Instagram blocked the
account's uploads for a day (code 9). Now carousel slides upload 5 at once and are saved as they go (`child_refs`,
resumed next run), a tick starts nothing new after 30 s (`TICK_BUDGET_MS`), and a pending post picked up more than 5
times fails with "Press Retry" (`claims`, `MAX_START_TRIES`). Retry clears both. **Scorecard (0004):** the same per-minute tick
takes write-once snapshots of each published post at 48 h and 7 d (`publication_metrics`), shown
on Done cards against `LWS_BASELINE` (src/lib/domain/metrics.ts, the median @lws.pune reel).
`npm run insights -- --org=lws-pune` exports every reel's numbers to `../analytics/` (local only, git-ignored); `npm run results -- --org=lws-pune --project=pyqvault-insta` exports each reel's 48 h / 7 d readings by post slug for `reels/tools/results-sync.js` (`src/lib/domain/reelResults.ts`). **Insights tab
(0005):** `/insights` lists every reel on the account (hand-posted too, `account_media`) against the
typical reel computed live (`typicalReel`, median); refreshed nightly at 03:00 IST by pg_cron →
`/api/cron/insights`, by the tab's Refresh button, or by `npm run insights` (same sync code).
**Daily quiz Stories (0006/0007; Saturday job off since 0022, 2026-10-23: zero leads, replaced by NDA question
stories from `stories/lwspune/`):** post kind `story` = one 1080×1920 **JPEG** card in `cover_path`
(the Instagram API rejects PNG: code 9004), no caption, Instagram only, plus the
`quiz` it shows (from PYQ Vault `/api/quiz/today?date=`, with per-place tagged `links`) so the
story-reply DM and Telegram post link the same quiz. Saturdays 18:00 IST pg_cron → `/api/cron/stories`
(or `npm run stories:plan`) queues next Mon–Sun as Ready; "Approve all stories" schedules each for
07:30 IST on its day (`storyApproval`: posts now if its day started, refused once it's over). Card:
`storyCard.ts` (satori + sharp, bundled Noto Sans in `assets/fonts`). `STORY_CTA=reply` switches the
card from "link in bio" to "Reply QUIZ" once the reply DM exists. **Story scorecard (0015):** Instagram deletes
a story's insights ~24 h after it goes up, so a story gets one `23h` snapshot (reach, views, replies, follows,
profile visits, taps out; `record_story_metrics`, same write-once table and per-minute tick), shown on its card
and in Insights → "Daily quiz stories" (typical story once 5 have numbers). No link-tap count: API stories can't
carry a link sticker, so profile visits are the bio-link proxy; quiz visits are PYQ Vault's `utm_medium=story`.
**Question stories (0019, founder 2026-10-21):** a story shows a `quiz` (the @lws.pune planner) OR a `question`
(`{id, answer, part}`: @pyqvault_'s maths cards from `stories/`), never both, frozen once approved. Manifests take
`kind: "story"` with `plannedFor` + `question` (`queue:add`). Insights keeps "Daily maths questions" apart from
"Daily quiz stories", with one maths box per project (both @pyqvault_ and @lws.pune post them).
**Ads (0008):** the ad account is a `meta_ads` connected account (System User token, `npm run
connect:ads`). Results (`ad_entities`, `ad_daily`: spend + WhatsApp chats per ad per day, in the ad
account's own time zone: Asia/Kolkata for LWS Pune `act_570714718754453`) sync with the nightly insights job and show in the Insights
tab's Ads box; weekly tests booked / NDA leads are typed in there (`ad_outcomes`). Ads are made from
an `.ad.json` next to the poster (`npm run ads:add`, fields in `src/lib/domain/ads.ts`) → Ads tab:
Approve creates campaign/ad set/creative/ad PAUSED (each Meta id write-once, so Retry resumes) →
Launch. The Meta app must be **Live** (published) or Meta refuses the creative (subcode 1885183). Meta's AI creative changes and Multi-advertiser ads are opted out per feature. Untested
against the live API until the first real Approve: if Meta rejects a field, the card shows its
reason; fix `src/lib/domain/ads.ts` and Retry.
**Projects (0009, founder 2026-10-18): LWS Pune first, PYQ Vault second.** Names follow the Instagram account:
slug `pyq-vault` is shown as **LWS Pune** (@lws.pune: NDA reels, daily stories), `pyqvault-insta` as **PYQ Vault**
(@pyqvault_), `lws-coaching` as **LWS Pune ads** (ads only; the Queue hides projects with no posts), `soundmind-shivani` as **Sound Mind with Shivani**
(@soundmindwithshivani, an outside brand, 18:00 IST).
**Staff logins (0011, founder 2026-10-18):** role `staff` sees only the projects in `project_members` (their posts,
channels, accounts, reels, media), never ads; owners/editors see the whole org. Enforced by RLS + `lock_member_post`
(tests/db/staff.test.ts). Add one with `npm run staff:add -- --org=lws-pune --email=… --projects=<slug>` (asks for
the password). First staff: Shivani's Sound Mind login → `soundmind-shivani`. Slugs never
change: manifests and the story planner name projects by slug.
**Inbox (0012, founder 2026-10-19):** Instagram DMs reach `/api/webhooks/meta` (signed with `META_APP_SECRET`,
checked by `verifyMetaSignature`; GET answers Meta's check with `META_WEBHOOK_VERIFY_TOKEN`; not behind sign-in) →
`ingest_messages` (service role; dedupes on Meta's message id, deletes unsent ones) → `conversations` + `messages`,
readable by **owners only** (`private.is_org_owner`). `/inbox` lists chats (Needs reply / Leads / All), `/inbox/[id]`
replies via `me/messages` (24-hour window, `canReply`) and sets the lead status (`set_conversation_status`). Insights
shows "Messages this week" to owners. Nightly pg_cron `messages-retention` deletes text older than 12 months.
`npm run messages:backfill -- --accounts=@lws.pune,…` (old chats, ~20 messages each; only named accounts), `npm run messages:themes` (redacted → Claude →
`../analytics/dm-themes-<date>.md`). **WhatsApp (0013, founder 2026-10-19):** connected account platform `whatsapp`
(external_id = Meta phone number id, token = Digi Publisher system user token) via `npm run connect:whatsapp`, which
subscribes this app to the WhatsApp account alongside WABridge (attendance messages keep flowing; GoPost sees only what
people send in). Same webhook address (`parseWhatsAppWebhook`), sender names arrive with the message, Click-to-WhatsApp
ad ids are kept, replies via `/{phone-number-id}/messages` (JSON, 24-hour window). SETUP.md step 9. First number: +91
76206 99213 (ads still point to +91 91563 10546, outside the portfolio, so their chats don't reach GoPost yet). Needs `instagram_manage_messages` + `pages_manage_metadata` + `pages_messaging`
(Meta refuses the Page subscription without it before Advanced Access) and the Page subscribed (`connect:meta` does
it): SETUP.md step 8. Live since 2026-10-19 for @lws.pune and @pyqvault_ (Sound Mind not connected: needs Shivani's OK). Pure rules: `src/lib/domain/inbox.ts`.
**Facebook Page chats (0025, founder 2026-10-25):** Messenger messages to a Page are channel `facebook` (contact = page-scoped
id; webhook object `page`, `parseFacebookWebhook`), replies via `sendFacebookText` (`messaging_type: RESPONSE`, 24-hour
window), and a shared number or email makes a lead, as on Instagram. `connect:meta` subscribes every Page, Sound Mind's too,
so a Page's chats are stored only while `connected_accounts.inbox` is on: `npm run messages:backfill -- --org=lws-pune
--pages="LWS Pune"` switches it on (`set_account_inbox`) and pulls old chats. On for LWS Pune only. Old-chat pages that Meta
calls too much data (500, code 1) are retried at half size (`fetchConversations`).
**Auto-reply to ad chats (0014, founder 2026-10-19):** Instagram only. After the webhook stores a delivery, anyone whose
message is from an ad (Meta's ad mark, or one of Meta's ready-made ad questions, `adStarts`) gets the account's saved
reply once (`src/lib/inbox/autoReply.ts`). `claim_auto_reply` (service role) is the gate: switched on, never claimed,
nobody has replied yet; a failed send calls `release_auto_reply`. Owners set text + on/off in the Inbox box (`set_auto_reply`).
**Current families (0041, founder 2026-12-16):** `family_numbers` (org's students' and parents' WhatsApp numbers as
`91XXXXXXXXXX`, optional note; owners read; `set_family_numbers` replaces the list whole, ≤ 5,000) and `family_replies`
(per WhatsApp number: on/off + text, `set_family_reply`). After the webhook stores a WhatsApp delivery,
`replyToFamilies` (`src/lib/inbox/familyReply.ts`, shares `sendClaimedReplies` with the ad auto-reply) asks
`claim_family_reply` for everyone who wrote in the last hour (so a history import can't set it off): on, listed, not
sent in 30 days, and no person replied there in 30 days. `leads_to_check` skips listed numbers. Pasted lists are read by
`parseFamilyList` (`src/lib/domain/families.ts`). **From nda-tracker (0042, founder 2026-12-16):** the hourly leads job (first, before the lead check) reads every current student's and parent's mobile from nda-tracker (`POST nda-tracker.vercel.app/api/quiz-import {kind:"families"}`, `NDA_TRACKER_FAMILIES_SECRET` here = `GOPOST_FAMILIES_SECRET` there; numbers only, current = its WhatsApp send gate) → `trackerFamilies` → `sync_family_numbers` (service role). `family_numbers.source` is `pasted` or `nda_tracker`, part of the key: pasting replaces only `pasted`, the sync only its own, a number may be on both (so never `.single()` a phone lookup); an empty read is refused and keeps the list; `family_syncs` holds last read, count and error, shown in the box (`familySyncStatus`). `npm run families:sync -- --org=lws-pune [--dry-run]` registers and runs it (SETUP.md step 15). First read (local, 2026-12-16): 229 current students → 379 numbers. DB tests can preview an unapplied migration:
`PREVIEW_MIGRATION=supabase/migrations/<file>.sql npx vitest run tests/db/<one file>` (tests/helpers/testdb.ts; several files
comma-separated, in order).
**WhatsApp assistant (0045, founder 2026-12-20):** per number `ai_reply_settings` (mode `off`/`practice`/`live`, fact sheet,
daily cap; `set_ai_reply`, owners; Live refused while the fact sheet has a `[ ]` line). An incoming message makes the chat due
25 s later (trigger `messages_ai`; only chats begun since the mode last changed); pg_cron `ai-replies-tick` calls
`/api/cron/ai-replies` every 10 seconds while one is due (0048, 2026-12-22: replies took a median 104 s with 60 s and a
once-a-minute check, ~4 s of it Claude; a shorter pause would split more bursts of messages into two replies); `claim_ai_turn` (service role, one chat at a time) refuses current
families, chats a person replied in, 8 AI messages a day, the daily cap and 3 failures; `record_ai_turn` saves the turn
(`ai_turns`: draft / sent / handed_over / no_reply, tokens, cost) and decides whether it may be sent. All four answers or two
quiet hours save a complete lead (`finish_ai_chat`). Pure rules (prompt, structured-output schema, `checkReply` safety check:
no money words, times, links or numbers the fact sheet lacks): `src/lib/domain/aiReplies.ts`; the job:
`src/lib/inbox/aiReplies.ts` (plain fetch to Claude, `aiClaude.ts`). `messages.automated` marks GoPost's own messages.
`npm run ai:try` replays made-up chats against Claude (no database, ~$0.02). `ANTHROPIC_API_KEY` on Vercel switches it on;
`LEADS_WHATSAPP_SCREENING=on` separately lets the hourly leads job sort WhatsApp chats with Claude. SETUP.md step 16.
**Phone greeting (0049, founder 2026-12-26):** +91 70200 03600 (WhatsApp Business app, step 10) sends every new chat a file
within seconds, which counted as a person replying. Each number's assistant box has "This phone sends an automatic greeting"
(`ai_reply_settings.phone_greeting`, on for 70200 03600 only): the chat's first message from our side, a file with no text,
within 60 s of the person's first message, is marked `messages.phone_greeting` (trigger `mark_phone_greeting`) and doesn't
take the chat over; Claude sees it as "Us (automatic greeting)". A file the person answers more than a minute later is
staff starting the chat (mark taken back). `set_ai_reply`'s `p_phone_greeting` left out keeps the switch as it was.
**Inbox labels (0046, founder 2026-12-20):** `chatLabel` (`src/lib/domain/chatLabels.ts`) gives every chat one of
`reply_needed`, `family`, `lead`, `spam`, `no_reply`: an owner's `conversations.label` (`set_chat_label`, owners; null = back
to the rules) wins; then an AI hand-over that needs a person (`ai_label`, 0045; none counts as needing one); then current
family, lead status (or, when Live, an enquiry the AI is handling), the AI's spam / no-reply verdict, and finally the rules:
forwarded reels, posts and stickers need no reply, a question needs one while the 24-hour window is open. In Practice the
AI's chats still count as needing a person. The Inbox opens on Reply needed, one tab per label with counts; "Too late to
reply" marks a Reply needed or Lead chat past 24 hours. The AI's `label` is forced to `reply_needed` for any enquiry.
**Leads (0016, founder 2026-10-21):** one list at `/leads` (owners only): name, contact, course, date, source, with
"Download for Excel" (`/leads/export`, CSV) and Edit / "Not a lead" (marks the chat `not_lead` so it never comes back).
Instagram chats become leads when the person shares a phone number or email (`findContact`, no AI); WhatsApp chats when
judged genuine (Claude, `src/lib/leads/claude.ts`, only with `ANTHROPIC_API_KEY`; none is set yet, so the founder chose
sorting in a Claude Code chat: `npm run leads:screen -- --org=lws-pune --whatsapp-out=<file>` → verdicts →
`--whatsapp-in=<file>`). Hourly pg_cron `leads-hourly` → `/api/cron/leads` (`leads_to_check` → `screenLeads` →
`record_lead_checks`); each chat is re-checked only after a new incoming message. One lead per contact per org.
**Website leads (0017, founder 2026-10-21):** lwspune.com form entries (emailed from lws.adacoount@gmail.com, two layouts:
"New message from" and "Request a Call Back") are read in a Claude Code chat through the Gmail connector, that sender
only (no Gmail access for GoPost), and added with `npm run leads:website -- --org=lws-pune --file=<[{date,text}]>`
(`parseFormEmail` + `mergeFormLeads` → `add_website_leads`): channel `website`, the form's page in `page`. Next time,
search `from:(lws.adacoount@gmail.com OR harsh.koreanalytix@gmail.com) after:<newest website lead date>` (since ~21 Oct 2026
the new site lwspune.in mails from harsh.koreanalytix@gmail.com, subject "New message from "LWS Pune""; most of its entries
are also in the popup form sheet, so few are new). Skip test entries (first import: "test abc",
"ABC XYZ", "LWS Foundation 8523697412", "Rajeev Thakkar 8526974562").
**Website lead sheets (0026, founder 2026-10-25):** lwspune.com's NDA age calculator and popup form write to a Google Sheet
kept by the web agency ("Defence Age Calculator Data- LWS Pune", tabs "Age Calculator" and "Popup Form Data"). The hourly
leads job reads each tab's rows after its marker (`lead_sheets.next_row`) as a Google service account (`GOOGLE_SHEETS_KEY`,
read-only, sees only sheets shared with it; `src/lib/platforms/googleSheets.ts`, no Google package) → `sheetLeads`
(`src/lib/domain/leadSheets.ts`: columns by heading, valid Indian mobiles only, made-up numbers and repeats dropped, sheet
times are UTC) → `import_sheet_rows` (leads + marker in one transaction; channel `website`, `page` = the tab's label). A
broken tab records `last_error`; the Leads page shows one line (`sheetWarning`). `npm run leads:sheets -- --org=lws-pune
[--dry-run]` runs it by hand; `npm run leads:sheet:add` registers a tab. SETUP.md step 12. **Class (0027):** `leads.class_level`
("10", "12 passed"…) comes from the calculator's "Class Level"; owners can type it for any lead (Edit); it is in the Excel
download. Calculator leads imported before 0027 got it from their note (`private.class_from_note`).
**PYQ Vault leads (0028, founder 2026-10-25):** PYQ Vault students who chose NDA, CDS or AFCAT, gave a mobile and ticked
"I agree to be contacted" (account) or took a public NDA quiz. PYQ Vault decides who counts (`defence_leads_after`, its
migration 0185) and serves them at `https://www.pyqvault.com/api/leads/defence` behind a shared secret (`GOPOST_LEADS_SECRET`
there, `PYQVAULT_LEADS_SECRET` here); GoPost holds no key to PYQ Vault's database. The hourly leads job reads two feeds
(`lead_feeds`: `pyqvault_account`, `pyqvault_quiz`) after their cursor (`<timestamp>~<id>`) → `feedLeads`
(`src/lib/domain/pyqvaultLeads.ts`: course "NDA, CDS…", class from stage, city in the note) → `import_feed_rows` (leads +
cursor in one transaction; channel `website`, `page` "PYQ Vault · account" / "PYQ Vault · quiz"). A feed that can't be read
shows one line on the Leads page. `npm run leads:pyqvault -- --org=lws-pune [--dry-run]` runs it by hand and registers the
feeds. SETUP.md step 13. A student marked "Not a lead" comes back only if they change their PYQ Vault profile again. **Board feed (0032 here, PYQ Vault 0276, founder 2026-11-20):** a third feed
`pyqvault_board` (`source=board`) brings Maharashtra SSC (Class 10) students with a mobile + the consent tick, course "MH SSC
(Class 10)", page "PYQ Vault · MH SSC 10" (for the NDA Foundation course); its own cursor, so it read every such student from
the start (20 on 2026-11-20). From 2026-11-25 it also carries Homi Bhabha students (`homi-bhabha-6`, `-9`; PYQ Vault 0287),
course "Homi Bhabha (Std 6/9)"; the feed's page is now "PYQ Vault · school exams" (rewound once to pick up earlier sign-ups).
**Admissions feed (0029, founder 2026-10-26):** Admissions AI (the aptitude test app, where LWS's counsellors and
telecallers call leads) reads every `lws-pune` lead with an Indian mobile, whatever the course, from `GET
/api/feeds/admissions` every hour, behind `ADMISSIONS_LEADS_SECRET` (`GOPOST_LEADS_SECRET` there); it holds no key to this
database. `admissions_leads_after` (service role) decides who counts; the cursor is `(created_at, id)`, not `lead_at`, so a
lead added late with an old date isn't passed by, and a lead added in the last two minutes is held back so one still being
saved can't land behind the cursor. `src/lib/domain/admissionsFeed.ts`. **Account (0038, founder 2026-12-11):** each lead also carries `account`, the connected account it came in on (a WhatsApp number, `@lws.pune`, the `LWS Pune` Page; null without a chat), so Admissions AI can file it as "WhatsApp (7620699213)". **In EIS (0039, founder 2026-12-11):** and `inEis`, true when the last EIS check marked it (`eis_at`) or its number is in `eis_enquiries` as student or guardian, so Admissions AI files it straight under In EIS instead of New. Only new leads travel: an edit here afterwards
doesn't reach Admissions AI. The middleware lets `api/feeds/` through, so each feed guards itself. SETUP.md step 14.
**Next 14 caches a GET route's fetches, POST bodies included (2026-10-31):** supabase-js sends a database function as a
POST, so the feed answered each (cursor, limit) it had once answered empty with that empty page, for days, while leads
waited. `force-dynamic` and a `no-store` response header did not stop it. The service-role client (`src/lib/supabase/admin.ts`)
now sends every request `no-store` (`tests/platforms/adminClient.test.ts`); any other `fetch` a GET route makes must say
`cache: "no-store"` too.
**LWS Pune App sign-ups (0031, founder 2026-11-20):** the app runs on Appx; its admin list
(https://cms.appx.co.in/reports/users: name, email, phone, state, sign-up time, newest first, paid users included) has no
feed, so in "update leads" Claude reads it in Chrome, read-only (DataTables API: `page.len(100)`, read pages until past the
newest app lead; the browser tool cuts output at ~1,000 characters, so read ~18 rows at a time, no emails) and adds them with
`npm run leads:add -- --org=lws-pune --channel=app --file=…` (channel `app`, shown "LWS Pune App", no `--via`). Skip the
app-store reviewer account "App Review" (8989898989). First import: sign-ups from 1 Jun 2026 (founder), 189 → 169 new. **From 25 Nov 2026 only
sign-ups whose State is Maharashtra** (founder: "going forward import only maharashtra leads"); earlier ones stay.
**Outside marketers' leads (0040, founder 2026-12-12):** leads someone outside LWS hands over, first Saurabh's Meta
lead-form sheet ("Digital Marketing (Saurabh)", read in the daily "update leads" through the Google Drive connector), are
channel `agency` with the marketer's name in `page` (required: `leads_agency_named`): `npm run leads:add -- --org=lws-pune
--channel=agency --via="Digital Marketing Saurabh" --file=…`. Shown as "Digital Marketing Saurabh (ad)" here, in Admissions AI
(`sourceName`) and in the lead quality report, with no channel in front.
**Leads already in EIS (0033, founder 2026-12-05):** EIS ("Easy Institute Software", https://eisdigital.com/cloud/ezeon/enquirySearch)
is where LWS's staff enter enquiries. At the end of every "update leads", Claude reads its Enquiry List in Chrome, read-only
(newest first; Contact cells of rows dated since the last check; EIS has a bulk-delete link nearby: never click it), and
`npm run leads:eis -- --org=lws-pune --file=<["9607267177",…]> [--dry-run]` marks every GoPost lead with one of those numbers
(`leads.eis_at`, `mark_leads_in_eis`, service role only; `src/lib/domain/eis.ts`). Marked leads leave the Leads page and the
Excel download (the page says how many); the row stays, so no import adds that number again. Clearing `eis_at` undoes it.
Admissions AI keeps whatever it already received, so the same file then goes to Admissions AI's own `npm run leads:eis`
(its migration 0033, founder 2026-12-08): every lead there with one of those numbers moves to the In EIS stage, Not
interested included. First check: 12 of EIS's newest 25 enquiries were GoPost leads.
**New leads into EIS (founder 2026-12-12: "move everything to EIS", "only new leads go to EIS", unassigned "so they can be
manually assigned"):** the last step of every "update leads", after the EIS copy is refreshed (`eis:import`). `npm run
leads:to-eis -- --org=lws-pune --since=2026-12-12 --out=<rows.json>` lists unmarked leads added since that floor whose number
EIS has never seen as student or guardian (`src/lib/domain/eisImport.ts`: course → EIS course id, else Unknown; channel →
EIS source, Saurabh's `agency` → Facebook, PYQ Vault's feeds → EIS's own "PYQ Vault" source and MH SSC (Class 10) → 10th NDA (founder 2026-12-22); Gender Male, fee 0, nobody assigned, dated the import day so it shows under EIS's "Today" filter (founder 2026-12-12), GoPost source + the day the lead came in + reason in Remark; City Pune (as EIS's id 337944: the import refuses the name, "City is not integer") + "City not known"; names English letters only and remarks ASCII without ` " ', max 400, because EIS's edit form, which staff use to assign, refuses anything else) and prints
them for the founder's yes → `powershell -File scripts/eis-import-xls.ps1 -Rows <rows.json> -Out <file.xls>` (EIS's template
format, through Excel) → EIS Enquiry → Import Enquiry (upload, Import Data; it reports Success/Failed) → check each number
once in the Enquiry List → `leads:eis --file=<rows.numbers.json>` here and in Admissions AI. EIS's Lead section is unused
since Nov 2025: enquiries only. First import 2026-12-12: 11 of 11.
**Paused lead sources (0034, founder 2026-12-08):** EIS's comments on the 724 GoPost leads staff had entered there
(`analytics/lead-quality-2026-12-08.md`, local only; EIS's Excel export, since its CSV breaks on commas in comments) showed
the NDA age calculator, PYQ Vault's feeds and LWS Pune App sign-ups bring the fewest genuine leads (12–23%, against 62–63%
for the popup form and Facebook). So the hourly job skips a feed or sheet whose `paused_at` is set: `npm run leads:pause --
--org=lws-pune --sources=pyqvault,age_calculator [--resume]` (`pause_lead_sources`, service role; no flags = show the
state). Its cursor stays, so a resume carries on from where it stopped (the paused weeks' sign-ups then arrive). The Leads
page names what is paused and leaves it out of the "hasn't synced" warning. App sign-ups (read by hand) are simply skipped.
Paused since 2026-12-08: all three PYQ Vault feeds and the Age Calculator tab; the popup form still runs.
**EIS enquiries (0035–0037, founder 2026-12-08):** GoPost keeps a copy of EIS's Enquiry List in `eis_enquiries` (enquiry
number, date, student + guardian number, course, status, follow-up count, latest comment, remark, EIS source; no names;
owners read, only the service role writes). Filled once (8,789 enquiries, two Excel exports); each "update leads" then
exports EIS's last 90 days of enquiries and the Follow-up List since the last run (Excel, read with
`analytics/eis-quality/eis_quality.py convert`, local) → `npm run eis:import -- --org=lws-pune --enquiries=… --followups=…
[--dry-run]` (`src/lib/domain/eisEnquiries.ts`; a follow-up goes on the latest enquiry with that number, so old enquiries
with new comments stay current). The Enquiry List writes comments with literal "\n" and "(Conversion Date : …)"; they are
stored as the Follow-up List writes them. `npm run leads:eis -- --org=lws-pune --from-table --save=<file>` marks leads from
the table's numbers and saves them for Admissions AI. Lead quality counts only enquiries from the last 90 days: `npm run
eis:quality -- --out=<file>` (each lead's latest enquiry, `eis_quality_rows`) → classified locally → `--in=<verdicts>`
stores each verdict on its enquiry (`set_eis_verdicts`); a changed status, comment or remark clears it.
**Renamed staff (founder 2026-12-19):** EIS keeps a staff member's old spelling on records saved before a name was
corrected in HRM, so one person showed as two in "follow-up by person". `eis:import` stores the current name for every
old one listed in `analytics/eis-quality/staff-aliases.json` (`{"old name": "current name"}`, local only: no staff names
in git; `staffAliases` in `src/lib/domain/eisEnquiries.ts`). When someone is renamed in EIS, add the old name there.
**Lead quality page (0043, founder 2026-12-18):** `/leads/quality` (owners only, linked from Leads) shows quality by source
(last 90 days, change in % genuine since the previous update), follow-up by the person each lead is assigned to in EIS
(never called, waiting > 7 days in red, called with no answer; a chip per source) and new leads per week. It reads
`lead_quality_view` and `lead_weeks` (security invoker: the owner-only RLS decides) and `lead_quality_snapshots`, which
`eis:quality --in` fills with that day's counts. `eis_enquiries.assigned_to` is EIS's "Assign To" (tick it in the Enquiry
List export; a file without the column keeps the stored names). Counting: `src/lib/domain/leadQuality.ts`, whose
`sourceLine` must match `fam` in `analytics/eis-quality/eis_quality.py`, so chat and page agree.
**Shared lead quality link (founder 2026-12-25: "make the link public", "with staff names shown"):** `/shared/lead-quality/<code>`
is the same report without a sign-in, for people with no GoPost login. The code is `QUALITY_SHARE_CODE` (Vercel + `.env.local`,
32+ characters, never in git; `shareCodeMatches`); changing or removing it and redeploying switches the old link off. Both pages
draw `src/components/LeadQualityReport.tsx` from `src/lib/leads/quality.ts`: counts and staff names only, never a lead's name or
number, because the shared one reads as the service role. The middleware lets only `shared/lead-quality/` through; the Leads list
stays behind the sign-in.
**Next call (0044, founder 2026-12-19):** "Genuine leads: next call" on the same page puts every genuine lead in one place
(closed by EIS status first: Not interested / Joined somewhere / Fake; then open ones by next call date against today in
India: booked, today, passed, none) and lists, per person, the open genuine leads with no call coming (no NCD, or one that
passed: logging a follow-up moves the NCD). `eis_enquiries.next_call_date` is EIS's "Next Call Date" (Enquiry List export
column 15; a file without it keeps the stored dates, `next_call_known` tells an empty date from one never imported, a new
date keeps the verdict). Counting: `genuineByNextCall` / `noCallByPerson` in `leadQuality.ts`.
**Call lists (0047, founder 2026-12-20):** the last step of every "update leads": `npm run leads:calls -- --org=lws-pune
--out=<scratch>/calls.json` writes each counsellor's WhatsApp message (their open genuine leads: due on the day, then the
oldest 10 with no NCD or one before the day) and the founder's summary, from `call_list_rows` (service role; names and
numbers, which `lead_quality_view` leaves out). Before 3 pm IST the day is today, from 3 pm tomorrow (a lead still dated
today is then missed); `--for=today|tomorrow` overrides. Leads on a paused feed's or sheet's quality line, and LWS Pune App
sign-ups, are left out (`excludedLines`). Claude sends each from the office number in WhatsApp Web (`web.whatsapp.com/send?phone=…&text=…`,
then Send; standing OK). Numbers: `analytics/eis-quality/staff-whatsapp.json` (`{"EIS Assign To name": "+91 …"}`, local
only); someone missing is named in the summary and not sent. Rules: `src/lib/domain/callLists.ts`.
**Supabase refuses an UPDATE or DELETE without WHERE (pg_safeupdate, found 2026-12-08)**, even inside a function called
through the API, while tests (direct connection) don't see it: 0035's follow-up import passed its tests and failed on its
first real run (fixed in 0037). `tests/content/migrations.test.ts` checks every migration for it.
**Leads from chats GoPost can't see (0018, founder 2026-10-21):** e.g. +91 91563 10546 (the SPI ad number, not connected):
read in WhatsApp Web through Claude in Chrome, read-only; opening an unread chat marks it read, so judge unread ones by
their preview or ask first. The founder approves the verdicts, then `npm run leads:add -- --org=lws-pune --channel=whatsapp
--via="+91 91563 10546" --file=<[{phone,date,name?,course?,from_ad?,reason?}]>` → `add_outside_leads`.
**Lead downloads (0020, founder 2026-10-21):** "Download for Excel" asks: all leads, or only those added since your last
download (by when they were added, `created_at`). A POST from the page (`src/lib/leads/export.ts`); either choice moves
that owner's download point (`lead_downloads`, per person), saved only after the file is built.
**WhatsApp Business app numbers (founder 2026-10-19, first: +91 70200 03600):** Meta "coexistence": the number stays on
the phone app and also reaches GoPost. Inbox → "Connect a WhatsApp Business app number" opens Meta's Embedded Signup
(`WhatsAppConnectBox`, env `META_WA_SIGNUP_CONFIG_ID`) → `connectWhatsAppBusinessApp` (owners) → `connectBusinessAppNumber`:
swap the 30-s code, save the number (platform `whatsapp`, business token in Vault), subscribe, request history once
(Meta allows it only within 24 h). Never call `/register` on such a number (it would leave the phone). The webhook also
reads `smb_message_echoes` (sent from the phone → `out`) and `history` (old chats). No migration. Meta requires Tech
Provider status (App Review; the portfolio is verified): SETUP.md step 10.
**1,000-row cap (found 2026-10-25):** Supabase returns at most 1,000 rows per request whatever `.limit()` says (the Leads page
showed "1000 leads" of ~2,300). Any list that can grow past that reads through `allRows` (`src/lib/supabase/pages.ts`) with a
unique tie-breaker in the order. **Leads page paged (0030, 2026-10-28):** drawing all ~4,800 leads made `/leads` slow, so it
shows 100 at a time (`?page=`, Older/Newer) with a server-side search by name, email or number (`?q=`,
`src/lib/domain/leadList.ts`); totals are counts. Only the download reads every lead (`loadLeads`).
**Note:** `TEST_DATABASE_URL` is the same database as `DATABASE_URL` (tests roll back), so
`db:migrate` changes the live schema; dry-run a new migration in a rolled-back transaction first.
**Address and name (2026-10-19, founder):** the app is **GoPost** at **https://gopostapp.vercel.app** (no "LWS":
outside brands use it too). The old https://lws-marketing-engine.vercel.app still works as an alias; the Vercel
project keeps its name `lws-marketing-engine`. pg_cron reaches the app through the Vault secret `publisher_cron_url`
(now the gopostapp address); change it there if the address ever changes again.
**GoPost local (RETIRED 2026-12-05; kept as the fallback if Vercel goes down again):** Vercel answered 402 from 2026-11-03
to about 2026-11-26, and GoPost ran on the laptop meanwhile (from 2026-11-16). `npm run local` (`scripts/local-gopost.ts`)
runs `next start` on **http://localhost:3005** plus pg_cron's jobs at pg_cron's times (`src/lib/domain/localSchedule.ts`):
publish + snapshots every minute, leads hourly, Insights 03:00 IST, and an hourly chat pull (`messages-backfill`; Meta's
webhook can't reach a laptop). Log: `%TEMP%\gopost-local\run.log`. To bring it back: a worktree on `main`, its
`publisher/node_modules` a junction to the main checkout's, a Windows task at sign-in running `npm run local -- --build`
from `C:\` (upper case: from `c:\` vitest/Next load two copies of their packages). It can't receive WhatsApp to +91 76206
99213 (webhook only: messages sent while Vercel is down are lost; 3–25 Nov 2026 were), ad-chat auto-replies or serve the
Admissions AI feed. **Retiring it** (done 2026-12-05): `Unregister-ScheduledTask "GoPost local"`, `taskkill /T /F` its node
processes (they outlive the task), check Meta's webhooks (`GET /{app-id}/subscriptions`: instagram, page,
whatsapp_business_account → gopostapp.vercel.app), `rmdir` the junction, then `git worktree remove`. pg_cron needs no change:
`private.trigger_publisher` calls Vercel only when a post or snapshot is due.
**Deploys (2026-10-16):** Vercel (Hobby, owner `thefableisland`) now BLOCKS git-push deploys
because the commit author (GitHub `lwspune`) isn't on the Vercel account. Until the founder links
GitHub `lwspune` in Vercel → Account Settings → Login Connections, deploy with the owner's token:
`POST https://api.vercel.com/v13/deployments` with `VERCEL_TOKEN` from `.env.local`, body
`{name:"lws-marketing-engine", project:VERCEL_PROJECT_ID, target:"production", gitSource:{type:"github",
repoId:1418874769, ref:"main", sha:<pushed sha>}}`, then poll `/v13/deployments/<id>` until READY.
**Phone screenshots:** headless Edge won't make a window narrower than ~500 px, so `--window-size=390,…`
crops a wider layout and fakes an overflow. Use DevTools `Emulation.setDeviceMetricsOverride`
(`mobile: true`) and compare `document.documentElement.scrollWidth` to the viewport.

**Reels:** rendered in Edge from `*.render.html` (MediaRecorder → H.264 + AAC MP4, 1080×1920; carousels
1080×1350 PNG). Text in Cambria (legible, "ln" ≠ "In"). Music is generated in code, never a
licensed track. Keep the first frame's hook visible at t = 0 and cover text mid-page (the profile grid
crops reels to 3:4). `nda-maths-001.render.html` is standalone (pre-engine) by design.
`theme: 'white'` (reel 005 on) is the premium, soothing animated-graph look (soft board, cards, chips), on test; the paper look
is the default. Make these with `reels/visual-reel-workflow.md`. After any `engine.js` change, run
`node reels/tools/unchanged.mjs`: every existing reel must say SAME.

**Real PYQs:** the PYQ Vault question bank (`../Question_Bank`, Supabase) is the source for real
questions + verified solutions. Read it with the public anon key only (read-only); never write to it.
Re-derive the answer before using any question in content.

## Run

Open `marketing-engine.html` in a browser. Paste API key. Pick a product. Generate.
Tests: `node --test tests/*.test.js` from this folder.

## Don'ts

- No content that assumes the user's face or voice.
- No fully-autonomous publishing.
- No generic slop; keep everything grounded in the selected product profile.
- No hardcoded keys, no server dependency, no npm packages.
