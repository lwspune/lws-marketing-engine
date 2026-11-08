# Animation styles: what we take for our three accounts

Study notes, read 2026-11-08. Source: Shaan Johari's public Notion page *Animation styles you can build with Claude (or
Codex)* (@viashaan), <https://ruby-cotija-fb5.notion.site/Animation-styles-you-can-build-with-Claude-or-Codex-3fa28691eca3814ebb34c73a7cc261bf>.
It has 46 style cards in five parts, plus a bonus list. Each card gives the look (hex colours, free fonts, layout,
texture), how it moves, a "Never" list and a paste-in prompt.

- **Full copy for private study:** `study/animation-styles/animation-styles-shaan-johari.md`, with every card and
  prompt. `study/` is git-ignored: it is someone else's material, so keep it there and never repost it.
- **These notes** are in our own words. They pick out what fits @lws.pune, @pyqvault_ and @soundmindwithshivani, checked
  against the frameworks on `main` (@lws.pune v1.18, @pyqvault_ v1.38, Sound Mind v1.9).
- **Nothing here changes a framework yet.** Each idea below is a candidate. It becomes a rule only through that
  framework's change log, after a test reel and the founder's OK.

## 1. Craft rules that run through every card

The cards are 46 different looks, but they share the same craft. This part matters most to us, because it applies to
whatever look a reel uses.

| # | Rule | What we have now | Take it? |
|---|---|---|---|
| A | **Frame one already reads and is already moving.** It never builds up from an empty screen. | F5 on both science accounts, S11 / S20 on Sound Mind | Already ours ✔ |
| B | **Nothing fades in.** Things rise out of a mask, pop, draw on as a stroke, spring, slide or change shape. No crossfades. Ink spreads from an edge and paper drops in with weight. "Fades" is the word that makes a reel look like a template. | Not a rule. Our kits use opacity fades in places (to be checked). | **Yes, for the science accounts.** Sound Mind's dissolves are intentional (S22, see the clashes below). |
| C | **Springs are measured.** An entrance overshoots by about 10%, a big change of shape by about 5%, and the contents follow their container about 3 frames late. **Bounce only at the moment that matters**, not on everything. | F9 covers zooms only | Yes. This is a number a test can check. |
| D | **Counters use fixed-width (tabular) digits.** The count steps once per event (one step per brick, landing or slice). It never runs ahead of the picture and never overshoots the true figure. An odometer goes slow, then fast, then slow, and the last few steps each land as a beat. | F3 "live numbers", with no rule on how they move | Yes. Every @pyqvault_ reel has live numbers. |
| E | **The number is the line.** On a graph that draws itself, the big number always shows the value under the moving tip. It creeps while the line is flat and takes off when the line does. | F3 says "a graph that draws itself" | **Yes. This is the best single idea for @pyqvault_** (see part 3). |
| F | **Labels: dot, then hairline, then word.** A dot pops on the part, a thin line shoots out in a few frames, and the word rises out of a mask. At most 3–4 labels. Never on top of the bright object, never in the frame's corners, and no boxes or arrows around them. | F7 (≤ 7 words) | Yes, as the label style in the shared kits. |
| G | **One story colour.** Everything is calm or neutral except one colour, kept for the single thing the reel is about (the red truck, the green winning slice, the orange line after the event). | @lws.pune F12 (one accent for the answer) ✔. @pyqvault_ F24 wants vivid variety. | Yes on @lws.pune. On @pyqvault_ it clashes with F24 (see below). |
| H | **Fast moves get motion blur, and anything held is sharp.** Blur scales with each object's speed. | Not a rule | Yes, where Remotion can do it cheaply. Try it on one reel first. |
| I | **Camera: one long eased move.** It moves like a dolly, never a linear zoom. Near layers slide faster than far ones. No shake, no lens flares, no wobble at the end. | F9 (3–4 zoom moments), F22 (orbit hook) | Partly. Our punch-ins stay, but every move gets an ease-in and an ease-out. |
| J | **Gradients get grain or dither** so they don't break into bands in the H.264 export. | Unknown. Worth checking our renders of the soft studio (F36) and the dusk scenes. | Yes. It's cheap and fixes a real fault. |
| K | **Keep the bottom fifth empty** (Instagram puts its own buttons there). | Safe-band rules exist (S13, F6) | Already ours ✔ |
| L | **Every look has a "Never" list.** The card's own words become the notes you give on a first draft. | Storyboards (F31) have no "Never" section | Yes. Add a "Never" line to the storyboard template. |
| M | **The last second holds completely still.** | Clashes with F27 (every @pyqvault_ reel loops) and S20 (pause reels loop) | **No for looping reels.** Yes for @lws.pune end cards. |

**The page's "stop it looking AI-made" list** (it says the most-liked AI motion prompts all say what *not* to do). Add
these to the end of any reel prompt or storyboard: no neon glow unless the look is built on glow · no particle bursts or
sparkles · no crossfades · bounce at one moment only · no camera shake or lens flares · no glowing grid floors · no text
in the corners · nothing that looks like a template.

## 2. @lws.pune: NDA life, defence, SSB (3D miniature showcases, F41–F44)

These cards are **3D, faceless, a count or promise on frame 0 (F4), and full of facts we can source (F42)**. The best
fits:

| Card | Our reel | Why it fits | Watch out for |
|---|---|---|---|
| **Isometric flow** (process steps rise out of a slab, numbered pills, a vehicle travels the road between them) | SSB #N / NDA life: *the road to NDA*: written exam → SSB (5 days) → medical → merit list → NDA → the academy after it | It's already a miniature diorama (F44), it carries a count (F4) and it ends on the exam (F43) | Use an orthographic camera so it reads like a diagram. One word and one time per pill. Every step needs a source (F42). |
| **Scale lineup** (objects rise smallest → biggest during one pull-back, one label each) | Defence #N: *how big is it*: a cadet → a jeep → a tank → a fighter jet → a warship | A showcase with a count that ends on something huge. Sizes come from public specs. | One camera move in one direction, never chasing each object. All labels on one baseline. Generic shapes, no copied markings. |
| **Donut breakdown** (a ring fills slice by slice while the total counts up, then the hero slice lifts out) | SSB / syllabus: *the NDA written exam is 900 marks*: Maths 300, GAT 600, then the Maths slice lifts out | It is F43's line ("maths is 300 of 900 marks") as a picture | The total counts up with the slices. The accent goes only on the Maths slice. |
| **Versus** (tale of the tape: two sides, bars growing out from the middle, a check per row) | SSB / defence: *NDA vs CDS* (age, qualification, training, commission), *Army vs Navy vs Air Force wing at NDA* | Settles a question aspirants actually ask, in about 5 s | At most 4 rows, every row sourced (F42), one colour per side and nothing else |
| **Timeline on the floor** (cards stand up off a line as a playhead passes their year, ending on a NOW card) | NDA life: *3 years at NDA, term by term* or *the road after NDA* (NDA → IMA / AFA / INA → commission) | Covers years in seconds, and each milestone is one beat with a click sound | The line never fills at a steady speed. The NOW card lands last. |
| **Blue Grid** (a clay cutaway of a machine on an engineering grid, with glowing airflow lines) | Defence #N: *how a fighter jet's engine works*. The card's own example is a turbofan. | A real "how it works" showcase in 3D clay, not a quiz | A generic engine, no real aircraft markings. The cutaway stays fixed: no exploding parts. |
| **Hologram** (a whole place as an ice-blue hologram, one red route) | Defence: *how a base / airfield / parade ground is laid out* | Shows where things are | It's a different look from F44's miniature, so it needs a test reel and the founder's choice first |

Skip for @lws.pune: Text thread (no made-up messages from cadets or students), Milestone trophy (no copied medals or
emblems, F42), Red Relief maps of real battles (only with sourced facts and great care; not a first pick).

## 3. @pyqvault_: physics, chemistry and maths visualised (white soft studio F36, loops F27, imitate proven F40)

| Card or idea | Our use | Why |
|---|---|---|
| **"The number is the line"** (craft rule E) | Every reel with a graph: velocity–time, charging capacitor, radioactive decay, titration curve. The big readout always equals the value at the tip, and the line changes colour at the moment the law kicks in. | F3 asks for live numbers plus a graph. This joins them into one thing the eye can follow. |
| **Oscilloscope** (one continuous trace: a sine wave becomes a 2:3 Lissajous figure, rings down like a damped oscillation, then letters rise out of the line) | Physics: SHM, damped oscillations, superposition, beats, Lissajous figures (in the syllabus). The physics *is* the animation. | Highly visual and needs no words (F29). Put the scope screen inside the white studio as an object (F36). |
| **Scale lineup** | *How small is it*: a cell → a virus → a molecule → an atom → a nucleus, or the reverse | Size-comparison reels are a proven viral format (F40). One pull-back, one label each. |
| **Blue Grid cutaway, done in the white studio** | Physics "how it works": a motor, a transformer, an AC generator, a cell or battery. A fixed cutaway, a handful of flow lines with bright tips, pulses running along them, 3 callouts. | Matches F2 and F3. Keep the warm colour only for what moves: the current, the heat, the field. |
| **Exploded teardown** (layers lift off one at a time, each labelled as it lands, a steady rhythm) | Chemistry / physics: *what's inside a dry cell, a capacitor, an atom's shells* | Each beat has room for a click sound (F14) |
| **Pencil to blueprint** (a graphite sketch on graph paper floods into a white-on-blue drawing, then dimensions land) | Maths: a geometry or coordinate problem that becomes exact, e.g. a projectile path with its range and height dimensioned | A clean "it all clicks" shape for maths reels (F19: maths is back). It is a 2D look, so it needs a test. |
| **Ranking bars** (a bar-chart race, one hero bar) | Chemistry periodic trends: atomic radius or electronegativity across a period | Medium fit. Only if a proven reel like it exists (F40). |

**Clash to settle before taking anything wholesale:** the cards keep one loud colour, while @pyqvault_ F24 asks for
"variety and contrast" in object colours. Keep F24 for the objects, and add one *story* colour that only the key quantity
gets (the line after the event, the current, the field).

## 4. @soundmindwithshivani: calm, painted 2D, faceless (S20–S23, S8 carousels)

| Card | Our use | Why |
|---|---|---|
| **Glow Orb** (one breathing light, thin circles drifting with parallax, one line of type rising letter by letter; on the exhale the rim lifts off as a ring) | A **breathe-with-me** pause reel, or the "one slow breath" ending of a racing-mind reel (S23). The orb's breathing sets the viewer's pace. | It's calm, it loops, it works muted, and it fits "one feeling, said plainly" (S1). Recolour it into the painted palette (S21). Never flood the frame with colour. |
| **Neon Silhouette lighting** (two light sources: low sun or window behind, a lamp cone with dust floating in it; a thin rim light; an out-of-focus plant in front of the lens; letterbox bars; film grain) | The lighting recipe for night and evening scenes, e.g. the 1 a.m. thoughts (S23). Its **flip clock** (21:59 → 22:00, a tiny hop on each flip) is a ready-made "late night" beat. | It's the "mood light" S21 already asks for, in exact steps. Keep our own character (S21, the early-20s woman), not a silhouette with white eyes. |
| **Handwriting that writes along its strokes** (from Magazine layout: about 8 letters a second, pen lifts between words, the i-dots and full stop added last, an arrow with a small loop) | Reminder reels (S22) and carousel cover lines: her line writes itself on, as if by hand | It looks hand-made, which fits the brand, unlike a typewriter or wipe reveal |
| **Human-paced typing** (from Frosted glass: about 1.3 frames per character with small jitter and a pause between words; the caret blinks only when idle) | A racing-mind hook: a search typed at 2 a.m. ("why can't I switch off") | A strong scroll-stopper, and the line is our own (S3) |

Skip for Sound Mind: Ink Wash (a Chinese and Japanese landscape tradition, wrong for an Indian audience), POV Doodle and
Ink Doodle (outlined doodle looks, which S21 moved away from), Text thread (it would read as invented messages, S3).

**Clash:** "nothing fades, no crossfades" (rule B) doesn't apply to Sound Mind's reminder reels, where painted scenes
*dissolve* on purpose (S22). The calm comes from that. Keep the dissolves. Use rule B for text and objects inside a scene.

## 5. Ideas for how we work

- **Save a style as a command.** The page suggests turning a card's prompt into a slash command. We already do this
  with skills (`.claude/skills/visual-reel`). A look we adopt (say Isometric flow for @lws.pune) should become a kit in
  `remotion/src/` plus a section in `visual-reel-workflow.md`, the way the miniature look did (F44).
- **Write the "Never" list first.** When a draft looks wrong, the fix is usually one of rules A–M. Put the account's
  Never list in each storyboard (F31) so the four critics (F38) check against it.

## 6. Backfill candidates (shipped work: don't rework without a 360 review and the founder's OK)

To copy into `SUGGESTIONS.md` → Backfill ledger when this lands on `main`:

1. **Fades in shared kits** (rule B): check whether `TourHeader`, the end cards and the miniature kit's labels fade in.
   If they do, they could rise or pop instead. That only affects new reels; posted reels stay as they are.
2. **Banding in gradients** (rule J): check the soft studio (F36) and the dusk scenes in the H.264 files for banding.
   Add dither if it shows.
3. **Counters** (rule D): check that live readouts use tabular figures and step with the picture.
