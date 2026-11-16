# @lws.pune reel framework (v1.20, 2026-11-16)

How every new @lws.pune reel is made, one numbered point at a time. Same standard as @pyqvault_'s
(`pyqvault-framework.md`, founder 2026-10-20): **every point has a reason**, and **no point is added, changed or dropped
without one**. A point keeps **the same number as on @pyqvault_ when it's the same idea** (F4 is "ask first" on both), so
a note like "F9" means one thing; the wording, reasons and status are this account's own, because each handle is tuned
by its own numbers. Account settings (captions, hashtags, posting time, the daily Story) live in `lwspune-insta.md`;
the numbers and lessons live in `learnings.md` (the L-numbers below).

**Status:** ✅ proven by @lws.pune's own numbers · 🧪 on test here (the L-number measures it; evidence from other
accounts or from @pyqvault_ counts as a reason, not as proof) · 📌 standing rule: the founder's call or a house standard ·
⏸ paused (kept as written, for when maths reels come back)

**Since 2026-11-02 the reels are NDA life, defence and SSB, and maths reels are paused** (F41). The points written for
maths (F1, F3, F10, F19, F21, F28, F32, F33) are adapted or set aside per reel in its storyboard's "Framework points"
table (first done for `nda-defence-001-army-ranks`); everything about the hook, picture, sound and shape still applies.

**Winning means:** beating the typical recent @lws.pune maths reel at 48 h. Today that's **1,271 views · 6.1 s watched ·
3 saves · 0 comments · 0 shares** (median of the 7 NDA maths reels posted 12–19 Oct, read 20 Oct). Watch time comes
first: Instagram only shows a reel to more people when the first viewers stay. Saves come second: they're why NDA
aspirants follow (L6). The reach test's targets still stand: reach > 2,000, watch > 10 s, one reel > 10k.
**For NDA life, defence and SSB reels (F41)** the bar is the ceiling they're meant to break: **3,800 views at 48 h**
(2× the late-October maths reels, L74), with watch > 8 s; and leads, counted in L79.

---

## Topic

**F41 · NDA life first, then defence, then SSB.** Each week: **4 NDA life** reels (the academy as a cadet lives it:
the campus, a day, uniforms, squadrons, camps, sports, the passing-out parade, the road after NDA), **2 defence
knowledge** reels (ranks, jets, ships, medals, regiments, as showcases, F4 v1.17) and **1 SSB / syllabus**
reel (the five SSB days, one task per reel; the written exam's marks). Ideas come from `lwspune-ideas.md`, each with a
frame-0 picture that stops a thumb on its own. On screen `NDA LIFE · <TOPIC>`, `DEFENCE · <TOPIC>` or `SSB · <TOPIC>`
(F19 adapted); the caption kit counts "NDA Life #N", "Defence #N", "SSB #N". **Maths reels are paused** (F1, F21, F28,
F32, F33 ⏸); the daily maths question stories carry on. · *Why:* the founder (2026-11-02: "we can pause maths for now.
lets focus more on nda life", in the order NDA life → defence → SSB). Our numbers: no maths reel has passed ~1,950 views
(L74), and the two defence reels did better on every number but comments: One Day 2,103 views at 48 h (8.3 s watched,
27 likes), Army ranks 1,876 views in 13 h (9.5 s, 24 likes, 6 saves), against a typical late-October maths reel of ~1,900
views, 6–8 s and 8–16 likes. The account's only reels ever above 10k were defence stories (L8). · *Check:* each week's
seven reels in `lwspune-ideas.md` → Week plan. · 📌 founder, measured by L79

**F42 · True, public and our own.** Every fact on screen or in the caption (a name, a number, a date, which uniform for
which occasion) is checked against an official source (NDA's own site `nda.nic.in`, the Army, Navy or Air Force site,
PIB, UPSC), named in the storyboard's Facts table; a fact we can't source is cut, not guessed. Pictures are our own 3D:
no photos or footage of the academy, no copied crests or emblems, people faceless (silhouettes or figures without
features), nothing that isn't already public, and nothing about ragging or punishment for laughs. · *Why:* F10's
honesty for topics with no maths to re-derive; a wrong fact about NDA on a coaching account costs the trust aspirants
pay for; faceless and own-material are standing rules (CLAUDE.md). · *Check:* the storyboard's Facts table has a source
for every fact before the review (F31). · 📌 founder

**F43 · Back to the exam, in one line.** Every NDA life, defence or SSB reel ends its end card or its caption on one line
that leads to the written exam ("It starts with the written exam: maths is 300 of 900 marks"), never a sales pitch on
screen. · *Why:* reach that never meets the exam brings followers, not leads; the reels are here to fill the Leads page.
· *Check:* the line is in the caption kit. · 🧪 L79 (leads and DMs in the week after each reel)

**F44 · The miniature look.** Every 3D diorama reel uses the shared kit `remotion/src/miniature.tsx`: contact shadows, a
tilt-shift focus band through the subject, a glow on lit things, Khronos Neutral tone mapping, and living scenery (swaying
trees, grass patches, a moving sea, cloth flags), with detailed pieces (framed windows, doors, steps; cadets with brims,
hands and boots). How to use it: `visual-reel-workflow.md` → Miniature look. · *Why:* the founder, 2026-11-04: "we need
to keep improving the quality of reels"; NDA Life #2 made both ways, and on 2026-11-05 the founder chose the new look.
Plain flat colours, frozen scenery and pasted-on objects read as cheap toys. · *Check:* the reel imports `MiniatureFinish`
and the kit's pieces; stills show no black board, no white halo and road or accent colours as vivid as before. · 📌

**F45 · Most-asked NDA PYQ, one a week, from one template.** Inside the F41 pause, one maths reel a week: the NDA question
type PYQ Vault's repeat analysis shows asked in the most papers (the published `nda-maths` homework plan's groups, most
papers first: `node reels/tools/most-asked-draft.mjs --list`). The founder's format, one template for every reel: the
hook at the centre, "QUESTIONS LIKE THIS WERE / asked in **N** NDA papers" (a `repeat` group: "THIS QUESTION WAS"; the
count is papers, so never "times"), the N papers popping below it (N ≤ 12), the solved paper's lit; the hook shrinks to
the top; the paper's question and its four options at the centre (F4's quiz is kept for this series); "Pause and solve"
for 2 s while the options pulse; the question moves to the top; the solution, 2–5 steps, one line each (this series'
exception to F7); the right option fills; end card with the rule and "Follow for #N+1". White board, 2D, no picture per
reel (F3, F22, F34 and F44 not used); ≤ 25 s. Voice (offline "Mary") on the hook and the pause only, words already on
screen; a silent render too. Each reel is a data file `remotion/src/most-asked/NNN.ts` (drafted from PYQ Vault by
`most-asked-draft.mjs`; Claude writes the steps and re-derives the answer) shown by `remotion/src/MostAsked.tsx`
(timeline, layout and sound from `src/lib/mostAsked.ts`); maths by KaTeX (`stories/vendor/katex`, pyqvault.com's
version). F31's storyboard review and F38's panel ran **once, on the template**
(`reels/most-asked-template.storyboard.md`); each later reel gets the tests (limits, KaTeX, count, wording, length) and
Claude's own look at its frames. Slug `nda-pyq-NNN-<topic>`. · *Why:* the founder (2026-11-16: "we have most frequent
maths pyqs. can we make reels on those. like this or similar pyq was asked 8 times in NDA Maths paper. then pyq q and
options. then their step by step solution", then, after the first version, "lets keep it lean, and scalable", with the
order above); a question NDA keeps asking is proof up front and worth saving; a template makes a reel an hour's work. ·
*Check:* `tests/mostAsked.test.ts` on every data file; each reel's own test re-derives its answer (F10). · 🧪 L82

**F1 · NDA maths concepts first, from proven ideas.** ⏸ paused 2026-11-02 (F41). The reel explains one NDA maths idea; a real NDA PYQ is named in the
caption when one fits, but a good concept isn't blocked for lack of one. Ideas come from the @lws.pune list in
`remake-backlog.md`: ideas that already went viral for other creators, remade our way. · *Why:* the founder (2026-10-20:
"let's not make real PYQs too harsh; focus on NDA maths concepts"); the maths accounts that grow teach syllabus
fundamentals named by exam and topic (@mathsy.uk, L23); someone else's views prove people want the idea. · *Check:* the
backlog row has the proof link and an NDA chapter. · 🧪 L39

**F21 · Pick by topic score.** ⏸ paused 2026-11-02 (F41). Each open idea is scored out of 10 in `remake-backlog.md` → **@lws.pune topic scores**:
proof (−1–3, from their views multiple; a known flop, under 1×, is −1) + vivid (0–3) + a 2-second question (0–2) + concept live (0–1) + everyday hook
(0–1), with @pyqvault_'s written anchors. **Gate:** NDA maths chapters only. No exam-weight criterion: the gate already
keeps it on the syllabus, and the reel's job is reach (except F32's weekly Probability and Statistics reels). `node reels/tools/topic-scores.js lwspune` checks the table and
names the next pick. **Map reels (F28) are picked by exam weight instead.** · *Why:* the same choice whoever makes it, and testable; the criteria are F1–F4's reasons as
numbers. · *Check:* the tool passes (`tests/topic-scores.test.js` also checks the real table). · 🧪 L39

**F2 · Vivid first.** The whole screen moves and changes: curves drawing, many strips or points at once, colour that
follows the numbers, something new every second. · *Why:* constant motion holds people even at 60 s; still moments lose
them (@ubilumapp, L13; our own exit at 5–7 s, L3); @pyqvault_'s 3 busiest reels were its top 3 (L30). **New, not rushed
(v1.15):** every caption stays on screen ≥ 1.4 s, every camera glide from place to place takes ≥ 1.5 s, and a 3D opening turn
takes ≥ 4 s; the newness comes from things moving inside the shot, not from cutting faster. · *Check:* the frame
strip: something new every second, across the frame; the reel's tests check the caption and glide floors. · 🧪 L38, L80

**F3 · The concept shown live.** A moving picture + numbers that change with it + a graph that draws itself (a tangent
sliding while f′ plots below; strips filling an area while the sum counts up). · *Why:* one formula + one moving picture
+ live numbers is what the big simulation reels share (@sciencevisualised L19, @bisal.physics L20). · *Check:* the reel
has all three; a map reel (F28) shows a whole chapter instead. · 🧪 L38

**F31 · Storyboard first, reviewed by an independent agent.** Before any code, the reel gets a written storyboard,
`reels/<slug>.storyboard.md` (template in `lwspune-storyboard.md`): the idea in one sentence, the viewer and the trap,
the question with **everything needed to answer it on frame 0**, frame 0 and the cover, the beats, a layout map (which
zone holds what, which side of each line its label sits on, what stays in frame at each zoom, the widest value in each
number box), the story told without words, every on-screen number and its test, and the risks. Then one fresh agent that
didn't write it reviews it (the brief in `lwspune-storyboard.md`, nothing else from the session) as a first-time NDA
aspirant and as a maths teacher. Every blocker is fixed or declined with a reason in the storyboard's Review section
before the tests and code are written. The founder still judges finished reels only. · *Why:* the founder (2026-10-23:
"storyboarding be better; one independent agent should review the story"). 018–020 surfaced seven faults only after
building (an empty frame 0, label collisions, a cropped punch-in, a cell off-screen, numbers running together, and a
question whose matrix wasn't on screen), each a re-render; 016 was rejected as "confusing". A reader who didn't write the
story sees the confusion its writer can't. · *Check:* the storyboard, with its Review section filled, is committed before
`src/lib/<reel>.ts`; L63 counts the faults found after the review. · 📌 founder, measured by L63

**F38 · Four critics before it goes out.** Every new reel is read by a review panel of four fresh agents, each one harsh
critic with one job: **Drama** (would frame 0 stop a thumb, is the event big and close, does it build to the reveal),
**Colour** (does it pop on a phone, one focal point a beat, nothing washed out or glaring, the cover on the grid),
**Motion** (something new every second to 3 s, purposeful camera, weight, no still stretch) and **Sound** (every impact
heard on its frame, the shock the loudest moment, effects against music, accents on the reveals). Pass 1 on the stills
sheet (Drama, Colour, Motion), pass 2 on the rendered MP4 (Sound, Motion on the measured numbers). A critic sees only the
kit (frames, motion and sound reports, the beat table, our best reels' frames), never my reasoning or the predictor's
score. It passes with **no defect left** (a bug or glitch, unreadable text, a colour-blind clash, an object that doesn't
read as itself, an event with no cause); scores are logged, not a gate, until L73 shows they predict; at most two passes,
then the founder judges; declined suggestions are written in the caption kit with the reason. At most 3 agents at once; they never edit, render, queue or commit. The founder still judges the finished
reel. Runbook, checklists, brief and log: `reels/review-panel.md`. · *Why:* the founder (2026-10-26) found Chemistry #11
"not dramatic enough, pretty bland" after it had passed every test and check: my own look at my own stills is anchored on
what I meant to make. "There should be agents to review dramatic effect, colors, motions, sound effects. They will review
critically to ensure virality of the reel." · *Check:* the reel's row in `review-panel.md` → Log, no defect left,
before `queue:add`. · 📌 founder, measured by L73 (both handles; @lws.pune keeps F31's storyboard review first)

**F32 · Probability and Statistics every week.** ⏸ paused 2026-11-02 (F41). One Probability reel and one Statistics reel each week, the best open
idea in that chapter (`remake-backlog.md`, ideas named "Probability · …" / "Statistics · …"), whatever F21's overall score
says; the rest of the week stays with F21. Each chapter keeps at least 2 ideas waiting. · *Why:* the founder (2026-10-24:
"they are the most important NDA maths topics"). Probability is the biggest chapter now (41 of the last 360 questions,
first in each of the last 3 papers) and Statistics is #3 over all 19 papers. F21 alone would rarely pick them: almost no
proven remakes exist for either, and 010 and 017 stayed with followers (L58). · *Check:* `node reels/tools/topic-scores.js
lwspune` prints "This week's core reels" and fails when a chapter has fewer than 2 ideas to make. · 📌 founder, measured by L68

**F33 · Probability and statistics are watched happening.** ⏸ paused 2026-11-02 (F41). The chance is something you see: balls, darts, dice, tosses
or marks doing it on screen, many times, and the answer read off the picture (a share of an area, a pile's height, a line
settling, a seesaw levelling). The formula comes last, as the name for what was just seen. No word cards, no
formula-first walk-throughs. · *Why:* the founder (2026-10-24: "there are beautiful ways to visualize probability … you are
not able to make probability as much visual"). Our own: 017 (word cards on a map) was watched 3.5 s, the lowest of any
recent reel, and 016 (formula-led) was rejected as "confusing"; 010, the one with 360 real rolls racing, was watched 8.0 s.
Other accounts: simulations travelled (Monte Carlo darts 2.9×, Monopoly dice 4×), explainers flopped (bell curve 0.6×,
Bayes 0.1×, mean/median/mode 0.3×). · *Check:* the topic-score tool refuses a core idea with vivid under 2 or no concept
live; the storyboard's frame 0 shows the objects, not a sentence. · 📌 founder, measured by L68

**F34 · 3D reels only.** Every new @lws.pune reel is made in real 3D (Remotion + three.js): the idea's objects as real
things with depth and light (`RealLight`), moving from frame 0, opening on the orbit (F22), with physics where things
fall, roll or collide (Rapier, scripted where an honest rule decides: runbook → "Scripted flight + physics piles"). A
graph or a flat diagram becomes an object in space (a curve as a tube or a ribbon, an area as a slab, a matrix's grid as
a plane that tilts). Template: `remotion/src/Reel025.tsx` + `src/lib/reel025.ts` (+ `reel025Physics.ts`). · *Why:* the
founder (2026-10-24, after the 2D Galton board, "bland and 2D, hardly any movements", and its 3D remake: "lets make 3D
reels only for lwspune"). · *Check:* the reel's component renders a `ThreeCanvas`; its tests check the orbit (F22) and
that the board / figure stays in frame. · 📌 founder, measured by L69

## Hook (the first 3 seconds)

**F4 · Show, don't quiz (since 2026-11-03).** NDA life, defence and SSB reels are **showcases**: frame 0 promises what the
reel shows ("4 fighter jets of the Indian Air Force", "6 places every NDA cadet knows"), with a count the viewer watches
tick through (`TourHeader`'s dots), and each thing is named with one true line. No A/B/C, no "comment your guess", no ✗/✓,
unless the founder asks for a quiz. The caption can still invite a comment. · *Why:* the founder, 2026-11-03: "Why are we
making it as a quiz question … We need to move out of quiz mindset", after the campus tour replaced a quiz version. ·
*Check:* frame 0 has a promise and a count, no options. · 📌 founder. *The rule it replaces, kept for the record (and for
maths reels if they return):* **Ask first (predict-first), one question only.** Frame 0 asks a question the viewer can answer in two seconds, with
A/B/C and "comment your guess 👇" (`PredictHeader`); the picture settles it and the right option lights. The caption's
first line repeats it. Never two questions in one reel (founder's rule, 2026-10-14). · *Why:* comments are rare here
(L7: median ~1); an ask only works before people leave (L5); on @pyqvault_ the account that asks gets 3.3 comments per
1,000 views (L28). · *Check:* the question + options are on the first frame. · 🧪 L38

**F5 · Question in front, picture already moving behind it.** No still frames in the first 3 s: no title card, no
countdown over a still page. · *Why:* our viewers leave at 5–7 s, and in 008 that was inside a 6 s still countdown (L3);
motion from frame 0 (founder, L11). · *Check:* a test that something changes on every frame of the first 3 s. · 🧪 L3, L38

**F6 · The cover never gives the answer away, and works in the grid.** Take it before the reveal; cover text mid-page so
the profile grid's 3:4 crop keeps it (nothing important in the top or bottom 240 px). · *Why:* the guess is the hook; the
grid crops reels to 3:4 (house settings). · *Check:* cover time is before the answer lights; the cover's text sits
between y ≈ 240 and 1680. · 📌 house + 🧪 L38

## Picture

**F7 · More picture, less text.** Short labels, one line at a time, ≤ 7 words; no derivations or formula walls on screen
(the working goes in the caption). Live numbers count as picture. · *Why:* the picture carries the idea in a 3-second
decision; @ubilumapp's reels have almost no on-screen text (L16). This replaces the old "steps as on-screen text" format
for new reels. · *Check:* the reel's tests count words per caption line. · 🧪 L38

**F8 · Rounded shapes, soft edges.** No sharp corners where we can avoid them (`RoundBox`, round-ended bars and pills);
a 3D or zoomed area fades into the board (`softEdges`) instead of a hard crop line. · *Why:* soft shapes look friendlier
and more premium (founder, 2026-10-20); a straight crop line shows as soon as the camera zooms. · *Check:* no
`boxGeometry` in the reel's file; the frame strip shows no hard edge. · 🧪 L38

**F24 · Bright objects.** Every key object (the curve being drawn, the strips, the points, a 3D figure) takes a colour
from `VIVID` (`remotion/src/lib/palette.ts`, the white set on the white board); things the viewer must tell apart get
different colours; no grey or beige objects we invent. An everyday object people know by its material keeps it (a steel
spoon stays steel). Text, axes and grid keep the WHITE palette, so words keep their contrast. ·
*Why:* founder, 2026-10-21: "more vivid colour objects". Our busiest, most colourful reels did best (L30), and on the white board pale objects vanish: Physics #8's first cream candle and its image were nearly invisible (the same rule as @pyqvault_'s F24). · *Check:* `remotion/tests/palette.test.ts` (each VIVID colour saturated ≥ 0.65, ≥ 3:1 on its board, ≥ 20° of hue from the others); the beat table names each key object's VIVID colour (runbook step 1); the stills sheet shows nothing grey or washed out. · 🧪 L47

**F9 · Zoom in and out at 3–4 moments, on the picture.** A slow push in while something builds, a quick **punch-in on the
big moment**, a zoom out to show the result (`CAMERA` keys, `tween` in `motion.ts`). **Zoom the picture, not text:** keep
the question and labels still. · *Why:* a change of view restarts attention (founder); text under a slow zoom shimmers
and looked jerky to the founder (L11). · *Check:* tests: at least 2 zooms in and 1 out, no jump between frames, a
punch-in on the big moment. · 🧪 L38

**F22 · The orbit is the hook: every 3D reel opens with one.** From frame 0 the camera goes **all the way round the object, a full 360°** (front, side, back, side, front), eased in and out with no whoosh, while the question is up, and it **ends back at the front, the explaining view, by 4 s** (was 3 s; F2's pacing floor, v1.16), before anything is explained. One orbit per reel, in the opening only (no closing orbit, never during a punch-in). Written as a third camera value (orbit angle) on the same `CAMERA` keys. **Not for 2D reels** (founder, 2026-10-20: tried on @lws.pune 016, "doesn't look good"): a flat reel opens with its picture building from frame 0 instead (F5). Since F34 (2026-10-24) every new @lws.pune reel is 3D, so every new reel opens with the orbit. · *Why:* the founder (2026-10-20): the orbit
is the hook, so it belongs in the first 3 s; it shows the 3D's depth and gives motion from frame 0 (reel 014 opens
with one, L25). Back at the front by 3 s because an angle or a slope only reads from one view. · *Check:* the reel's
tests (the orbit starts at frame 0, turns exactly 360°, ends at the front by 4 s, no jumps, no other orbit). · 📌 founder,
measured by L38

**F10 · Honest.** The maths is re-derived in the reel's tests; a PYQ named in the caption has its answer re-derived from
the question bank (read-only); no made-up numbers ("90% get this wrong"); label any scale change. · *Why:* a wrong reel on
an exam account costs trust we can't buy back; the no-slop rule. · *Check:* the tests re-derive the answer. · 📌 founder

**F11 · Smooth, frame-exact video (Remotion).** New reels are made in `remotion/`: timeline as pure functions of t in
`src/lib/<reel>.ts`, tests first. Template: `remotion/src/Reel025.tsx` + `src/lib/reel025.ts` (3D, F34); `Reel015.tsx` (2D) for older reels only.
Reels made with `engine.js` (001–013) stay as they are. · *Why:* the engine's 005 averaged 29.2 fps with gaps up to
0.4 s in the first second; the founder judged Remotion "far better" (L25). · *Check:* rendered by `npm run render:<reel>`.
· 📌 founder, 2026-10-18

**F12 · White board.** The soft white board (`WHITE` palette: slate ink, one indigo maths colour, one accent for the answer).
Dark isn't tried here yet: it switches only if @pyqvault_'s dark-vs-white test (L22) is called clearly for dark, and
then as a test here first. · *Why:* @lws.pune has always been white; running the same test on both handles at once would
leave each with half the evidence. A map reel's two flips to the indigo board (F28) are pattern breaks, not a second board. · *Check:* the background goes in the Background column of the results table. · 📌
house, logged (L40)

## Sound

**F13 · Music from the Pixabay shelf (since 2026-11-02).** Every new @lws.pune reel uses a licensed Pixabay track from
`reels/music-shelf.json` (`{ "music": { "track": "<id>", "from": s } }`; `epic` or other cinematic, orchestral tracks for NDA life and defence; **not** `patriotic-india`, upbeat and "kiddish"
under NDA reels, v1.16), not music made in code; still never the same track twice in a row; effects and the mix as F14–F16.
· *Why:* the founder (2026-11-02: "you can use pixabay patriotic music for background … going forward start using pixabay
music"; 2026-11-03, on "Indian Patriotic" under NDA Life #1: "seems kiddish"). · *Check:*
`music/<reel>.json` names a shelf track; the track goes in the Music column of the results table. · 📌 founder, measured by
L40. *The rule it replaces, kept for the record:* Music made in code, a different style each reel. Never the same style twice in a row, picked by mood: calm
`lofi` (the house default) or `calm` for slow builds, `cinematic` for a reveal, `drive` or `synthwave` for motion, `bright`
for light topics. 1–3 `music.hits` on the big beats. No voice. · *Why:* no licence risk; the founder asked for a
different music per reel (L17); which style holds viewers is measured, not assumed. · *Check:* `music/<reel>.json`; the
style goes in the Music column of the results table. · 🧪 L40

**F14 · The picture's own sound.** Effects for what's on screen, made in code from the reel's `SOUND` score
(`src/lib/sfx.ts`): e.g. a soft click as a point crosses each grid line (pitch following the slope), a thunk when the
answer lights, a tap per strip as an area fills. **Only what the picture shows.** · *Why:* sound in sync makes the
picture feel real (founder). · *Check:* tests put each sound on its event. · 🧪 L38

**F15 · A whoosh only on fast zooms** (≤ 0.9 s): rising for in, falling for out; slow drifts stay silent. · *Why:* a whoosh
on every move is noise (founder: "if appropriate"). · *Check:* `whooshesFor`, tested. · 🧪 L38

**F16 · The mix.** The music dips under the effects and comes back; effects sit 5–10 dB under the music's body; peak
≤ −3 dB. · *Why:* the effects are heard without fighting the music; one level for every reel. · *Check:* `npm run
mix:<reel>`; `check-video.mjs` on the MP4. · 📌 house standard

**F17 · It still works with the sound off.** Every idea is on screen. · *Why:* many people scroll muted; the account is
faceless and silent-first (CLAUDE.md). · *Check:* watch it muted. · 📌 founder

## Shape

**F18 · Short.** ≤ 25 s for predict-first reels; up to ~45 s for a "why" build that never stands still. · *Why:* viewers
leave at 5–7 s whatever the length (L3), and @ubilumapp shows length isn't the problem, still moments are (L13). ·
*Check:* the reel's tests. · 🧪 L3, L13

**F19 · Name the exam and chapter, in a numbered series.** On screen: `NDA MATHS · <CHAPTER>`; caption's first line: `NDA
Maths · <Chapter>`, then the question. Concept reels continue the "Why? #N" count in the caption kit. · *Why:* students share
what's on their syllabus, named up front (@mathsy.uk, L23); a numbered series gives a reason to follow (L14). · *Check:*
the header and the caption's first line. · 🧪 L14, L23

**F20 · End on the idea, then "Follow for more".** One takeaway line + the call to action, on the same soft board; no
handle and no website on screen (viewers tap the name), no exam question at the end: the PYQ lives in the caption. ·
*Why:* founder's calls (12 Oct: no handle, no extra lines; 13 Oct: the white end card fades into the board); an MCQ at the
end felt like homework (founder, on @pyqvault_). · *Check:* the end card. · 📌 founder

---

## Map reels (a series, on test)

**F28 · A whole chapter on one map, ending on a frame worth a screenshot.** ⏸ paused 2026-11-02 (F41). For the chapter with the most NDA maths
questions now (the PYQ Vault guide's trends: the last 3 papers), not by topic score (F21). Frame 0: the question of
which chapter (F4) over the map already up and small: a hub with **?**, one spoke and one empty card per idea, each in
its own VIVID colour (F24). The answer lands on the hub; then the camera goes close on each card in turn while its formula
writes in, with a one-line "when to use it" caption (F7). **Two flips** to the indigo board with a real number or a real
trap, at most 1.5 s each. Then the zoom out to the **whole map, every card written, held ≥ 3 s** with "Screenshot this" and
"Follow for more" in place of the question (F20), and in the last 0.5 s the cards empty and the camera returns to frame
0's view, so the reel **loops**. Every formula is tested (F10); ≤ 25 s (F18). Replaces F3's moving graph: the motion is
the camera between cards. Template: `remotion/src/Reel017.tsx` + `src/lib/reel017.ts`. · *Why:* the founder
(2026-10-21: "the most important NDA maths topic", after studying a formula-map reel). Saves are our weakest number
(typical 3) and a whole chapter on one frame is made to be saved; the studied reel held its full map 3.4 s with
"Screenshot this", flipped to black at its two "but…" moments, and opened on its own end frame with the labels hidden.
· *Check:* `tests/reel017.test.ts` (the chapter count re-derived from the snapshot, each paper = 120; each formula by
counting dice outcomes; cards never overlap or crop while explained; the hold ≥ 3 s; last frame = frame 0). · 🧪 L57

---

## Changing the framework

1. **Every change has a reason.** Add, change or drop a point only with a line in the change log below: what changed,
   why (our numbers with their L-number, an account we studied, or the founder's call), and which lesson measures it.
2. **A founder's call goes in at once** (📌 or 🧪) and gets a lesson in `learnings.md` that measures it.
3. **Our numbers decide.** A 🧪 point becomes ✅ when at least 3 @lws.pune reels that follow it beat the typical reel on its
   measure at 48 h; it's dropped (and logged here) when at least 3 reels show no gain. Read after every 48 h update. A
   result on @pyqvault_ is a reason to try a change here, never proof on its own.
4. Points keep their number when others are dropped. A new point that's the same idea as a @pyqvault_ point takes that
   number; a point only this account has takes the next number free on **both** (so they never clash).

## Change log

| Version | Date | Change | Why |
|---|---|---|---|
| v1.20 | 2026-11-16 | F45 rewritten: one template for the series in the founder's new order (the hook "asked in N NDA papers" at the centre with the papers popping, then the question and options at the centre, "Pause and solve", the question to the top, the steps); no graph per reel; voice on the hook and the pause; F31 and F38 once on the template. | Founder, 2026-11-16, after the first version of #1: "lets keep it lean, and scalable", with that order. |
| v1.19 | 2026-11-16 | F45 added: Most-asked NDA PYQ, one maths reel a week inside the F41 pause, in the founder's format (count + papers + question and options on frame 0, steps drawn on the picture, white board 2D). | Founder, 2026-11-16, after seeing that PYQ Vault's repeat analysis ranks NDA question types by papers. First: #1 angle between two lines (8 papers). Measured by L82. |
| v1.18 | 2026-11-05 | F44 added: the miniature look (`remotion/src/miniature.tsx`) on every 3D diorama reel. | Founder, 2026-11-04: "we need to keep improving the quality of reels"; on 2026-11-05 chose NDA Life #2's new look over the old one (before/after pair). |
| v1.14 | 2026-11-02 | F13: music from the Pixabay shelf (`reels/music-shelf.json`, patriotic for NDA life and defence) instead of music made in code. | Founder, 2026-11-02: "you can use pixabay patriotic music for background … going forward start using pixabay music". |
| v1.15 | 2026-11-03 | F2: a pacing floor: captions ≥ 1.4 s on screen, glides ≥ 1.5 s, a 3D opening turn ≥ 4 s. | Founder, 2026-11-03, on NDA Life #1's first cut (17.6 s, glides 0.8–1.2 s, two captions under 1 s): "seems fast". Re-cut at 24.6 s. L80. |
| v1.17 | 2026-11-03 | F4: show, don't quiz: NDA life, defence and SSB reels are showcases with a promise and a count on frame 0, no A/B/C or ✗/✓; the old predict-first rule kept for maths reels. | Founder, 2026-11-03, on Defence #2 built as "Which one is the Rafale?": "Why are we making it as a quiz question. It can be as a different fighter jets of Indian Air Force edutainment reel. We need to move out of quiz mindset". |
| v1.16 | 2026-11-03 | F13: cinematic or orchestral shelf tracks (`epic`) for NDA life and defence, not the upbeat `patriotic-india`. F22: the orbit is back at the front by 4 s, not 3 s, to match F2's floor (v1.15). | Founder, 2026-11-03, on NDA Life #1's music: "music can be better. currently seems kiddish". F22: the 4 s turn was part of the approved re-cut ("seems fast"); the storyboard review found F22 and F2 disagreeing. |
| v1.13 | 2026-11-02 | F41 added: NDA life first (4 a week), then defence knowledge (2) and SSB / syllabus (1); maths reels paused, with F1, F21, F28, F32 and F33 (⏸, kept as written). F42 added: every fact sourced, our own faceless 3D. F43 added: one line back to the written exam. Ideas move to `lwspune-ideas.md`. This also sets aside L6's "keep maths as the core of the mix" for now. | Founder, 2026-11-02: "we can pause maths for now. lets focus more on nda life", after the two defence reels beat the maths reels on views, watch time and likes (One Day 2,103 at 48 h; Army ranks 1,876 in 13 h) while maths sat under ~1,950 (L74). Measured by L79. |
| v1.12 | 2026-10-26 | F38's pass rule, as @pyqvault_ v1.32: no defect left; scores logged, not a gate; at most two passes. | Founder, after Chemistry #11's three passes (5, 5, 6 → 6, 6, 6) and critics contradicting each other. |
| v1.11 | 2026-10-26 | F38 added: the review panel, the same point and number as @pyqvault_'s (v1.31): four critics read every new reel before it's queued (`reels/review-panel.md`). F31's storyboard review stays first. | Founder, 2026-10-26: "there should be agents to review dramatic effect, colors, motions, sound effects" (after @pyqvault_ Chemistry #11 passed every check and was still bland). Measured by L73. |
| v1.10 | 2026-10-24 | F34 added: 3D reels only (template Reel025); F11's template and F22's scope follow. Reels 018–023, already made in 2D and not yet posted, are a backfill question (SUGGESTIONS.md), not changed here. | Founder, 2026-10-24: "lets make 3D reels only for lwspune", after the 2D Galton board ("bland and 2D, hardly any movements") was remade in 3D. Measured by L69. |
| v1.9 | 2026-10-24 | F32 added: one Probability and one Statistics reel every week, picked within the chapter (F21's second exception, after F28). F33 added: probability and statistics are watched happening, the formula last. 11 core ideas added to `remake-backlog.md` (W18–W28); the topic-score tool prints the week's core picks and checks both points. | Founder, 2026-10-24: "add probability and statistics … they are most imp nda maths topics"; "there are beautiful ways to visualize probability. i think you are not able to make probability as much visual". Measured by L68. |
| v1.8 | 2026-10-23 | F31 added: a written storyboard (`reels/<slug>.storyboard.md`, template in `lwspune-storyboard.md`) before any code, reviewed by one independent agent; every blocker fixed or declined in writing before the build. | Founder, 2026-10-23: "for future reels storyboarding for lwspune be better. one independent agent should review the story." Seven faults in 018–020 were found only after building; one of them (020's question matrix not on frame 0) made the question unanswerable. Measured by L63. |
| v1.7 | 2026-10-21 | F28 added: map reels, a series picked by exam weight (F21's exception), a whole chapter on one map in place of F3's moving graph, two indigo flips (noted under F12), the full map held for a screenshot and looping to frame 0 in place of the end card. First: 017, Probability (41 of the last 360). | Founder, 2026-10-21: a reel like a studied formula map, "for the most important NDA maths topic", approved with these three changes. Measured by L57 (saves). |
| v1.6 | 2026-10-21 | F24: an everyday object people know by its material keeps it; the rest stays vivid (as @pyqvault_ v1.13). | Founder, 2026-10-21, comparing Physics #8's two versions: "original spoon colour was better, rest vivid is better". A steel spoon in cyan stopped looking like a spoon; the bright candle, rays and graph read better. |
| v1.5 | 2026-10-21 | F24 added: bright objects from the `VIVID` set, as on @pyqvault_ (v1.12). | Founder: "more vivid colour objects", for both handles. Measured by L47. |
| v1.4 | 2026-10-20 | F21: a known flop (under 1× their typical reel) scores −1 and loses a tie to an untested idea (the same tool as @pyqvault_ v1.10). No @lws.pune row changes. | Founder, 2026-10-20: the Ray Optics search found ideas that flopped for other accounts (prism 0.5×, mirage 0.4×, sliced lens 0.9×) scoring the same as untested ones, and winning ties against them. A flop is evidence against, so it costs a point; in a tie, no evidence counts as 1×. |
| v1.3 | 2026-10-20 | F22: the orbit stays for 3D reels only; 2D reels open with their picture building from frame 0. | Founder: a 3D opening (360° turn settling into the flat grid) was built for @lws.pune 016 and dropped the same day: "doesn't look good". |
| v1.2 | 2026-10-20 | F22: the orbit is the hook. Every 3D reel opens with a full 360° orbit, from frame 0, ending at the explaining view by 3 s; no closing orbits. From 🧪 to 📌. | Founder: "orbit is hook and should be there in first 3 sec", for @pyqvault_ and @lws.pune; "make it 360 degree orbit" (was 60–120°). Reels already made are left as they are (founder). |
| v1.1 | 2026-10-20 | F21: ties go to the bigger views multiple, then the concept shown live, then table order (the same tool as @pyqvault_). | Same reason as @pyqvault_ v1.6: a tie with equal proof was settled by table order. |
| v1 | 2026-10-20 | Framework created: @pyqvault_'s v1.4 points, numbered the same, adapted to @lws.pune: F1 concepts first (a PYQ in the caption when one fits), F21 with the NDA-chapter gate, F9 zoom the picture not text, F12 white kept, F13 a different style each reel, F18 up to ~45 s for "why" builds, F19 exam + chapter label, F20 "Follow for more" with no website. Rules that already stood (one question per reel, no made-up numbers, faceless, Remotion, the 3:4 cover) folded in. | Founder: "make similar things for @lws.pune". Each adaptation comes from this account's own lessons (L3, L5–L7, L11, L13, L14, L17, L23, L25) or the founder's call (concepts first, 20 Oct). First reel already made this way: 015 (f and f′ together). |
