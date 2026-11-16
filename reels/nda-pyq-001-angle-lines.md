# @lws.pune · Most-asked NDA PYQ #1: angle between two lines (8 NDA papers)

**Handle:** @lws.pune (project `pyq-vault`, post slug `nda-pyq-001-angle-lines`; Instagram + Facebook + YouTube) ·
**Series:** Most-asked NDA PYQ (founder, 2026-11-16: "like this or similar pyq was asked 8 times in NDA Maths paper. then
pyq q and options. then their step by step solution"), one a week next to the NDA life / defence / SSB mix (F41) ·
**Storyboard:** [nda-pyq-001-angle-lines.storyboard.md](nda-pyq-001-angle-lines.storyboard.md), reviewed by an
independent agent before any code (F31; 4 blockers fixed) · **Review panel:** pass 1 on the stills reworked the picture
(below); pass 2 on the MP4 · **Look:** white board, 2D (the founder chose the board for this series; F34's 3D is not used)
· **Music:** Pixabay shelf `motivational-sunrise` (orchestral) · **Length:** 18.0 s · **Made in Remotion**
(`remotion/src/NdaPyq001.tsx`; timeline, labels and sound in `src/lib/ndaPyq001.ts`; tests in `tests/ndaPyq001.test.ts`).

## Why this question

PYQ Vault's NDA maths repeat analysis (published homework plan `nda-maths`) groups past questions that are the same
question or the same type. Group #203, **"Angle between two given lines (tan formula)"**, a *type* group, is joint first:
asked in **8 papers**, NDA 2017 (I), 2017 (II), 2018 (I), 2018 (II), 2019 (II), 2020 (I), 2021 (I), 2025 (II). (Tied with
#228, "order of a matrix product", which is next week's candidate.) Because it is a type group, the reel says
"Questions like this", never "this question": PYQ Vault's own repeat line words it the same way.

## The maths (checked, and tested)

- **NDA 2020 (I) Q59** (bank id `1265efbd-5451-4221-94ad-93262c7ee25d`): "What is the obtuse angle between the lines whose
  slopes are 2 − √3 and 2 + √3?" (a) 105° (b) 120° (c) 135° (d) 150°.
- m₁m₂ = (2 − √3)(2 + √3) = 4 − 3 = 1, so 1 + m₁m₂ = 2; |m₁ − m₂| = 2√3.
- tan θ = |(m₁ − m₂)/(1 + m₁m₂)| = 2√3/2 = √3 → θ = 60°: the formula always gives the **acute** angle.
- 60° isn't an option; the obtuse angle is 180° − 60° = **120° → (b)**. Matches the bank.
- Check: 2 − √3 = tan 15°, 2 + √3 = tan 75°; 75° − 15° = 60°.
- On screen the lines are drawn at 15° and 75° on an equal-scale grid, so every angle shown is true; the run-1 rise
  between the lines is (m₂ − m₁) × run = 2√3 × run (tested).
- **Traps:** (a) 105° = 90° + 15°; (c) 135°, a guess; (d) 150° = 180° − 30° (tan √3 mixed up with tan 1/√3); stopping at 60°.

## On screen

| Time | Picture | Text |
|---|---|---|
| 0 s → | both lines swing in to their slopes and shoot out from P, big, on a light grid | **MOST-ASKED NDA PYQ #1 · STRAIGHT LINES** · *Questions like this: **8** NDA papers* · `NDA 2020 (I) · Maths · Q59` · the question (slopes in the lines' colours) · 105° 120° 135° 150° · comment your guess 👇 |
| 0.15–1.2 s | the 8 paper chips pop in | 2017 · I … 2025 · II |
| 0.75–1.25 s | a pink "?" wedge sweeps open in the obtuse gap, then breathes | **?** |
| 1.1–1.2 s | slope labels on the lines | m₁ = 2 − √3 · m₂ = 2 + √3 |
| 1.5–2.1 s | the steps card slides up with step 1 writing; the graph slides up with it | tan θ = \|m₁ − m₂\| / \|1 + m₁m₂\| |
| 2.6 s | the m₁ / m₂ in step 1 take the lines' colours; the lines pulse | |
| 3.4 s | step 2; the 2 glows | m₁m₂ = 4 − 3 = 1 ⇒ 1 + m₁m₂ = 2 |
| 4.6–6.3 s | push in; a run of 1 from P and the rise between the lines draws | \|m₁ − m₂\| = 2√3 |
| 6.0 s | step 3; the acute arc sweeps (teal) | tan θ = 2√3 / 2 = √3 ⇒ θ = 60° |
| 7.7 s | pull back; the twist (a dull clang, the music dips) | **60°** · *not an option!* |
| 8.9–10.6 s | step 4; a 1.6 s push into the obtuse angle; the pink arc sweeps over the "?" | Obtuse = 180° − 60° = 120° |
| 10.6 s | **answer**, on the music's swell: the 120° chip fills pink, the others dim; a big **120°** in the wedge, pulsing at 11.0 | |
| 11.7–14.0 s | zoom out; a horizontal through P; 15° and 75° arcs with their lines; the 60° wedge flashes back | CHECK · 2 − √3 = tan 15° · 2 + √3 = tan 75° · 75° − 15° = 60° ✓ |
| 15.4–18.0 s | the picture fades; end card | MOST-ASKED NDA PYQ #1 · tan θ gives the acute angle. · Obtuse = 180° − acute. · **Follow for #2** (YouTube: Subscribe for #2) |

**Cover:** t = 1.45 s (both lines, the "?" wedge, the 8 papers, no step and no answer), caption "This type came in 8 NDA
papers" mid-page so the 3:4 grid crop keeps it.

## Sound (F14–F16)

A rising tick per paper chip, a snap as the "?" pops, taps for the slope labels and each step, a soft whump as the card
lands, a tick as the formula tints, a tap as the rise draws, shimmers under both arcs, a snap on the twist, a thunk on the
answer with a bright ping (cut so the music's swell lands on it: the loudest moment of the mix), taps for the check lines and a chime on the ✓, a falling whoosh on the zoom out. Also a whoosh as the lines swing in, a riser into the push, and a dull low clang on the twist with the music dipping under it.

## Review panel (F38)

Pass 1 on the stills (Drama 4/10, Colour 5/10, Motion 5/10) found the first cut too small and too quiet. Taken: graph
twice as big from frame 0 with the lines full by 0.7 s and a lighter grid; the "?" wedge from 0.3 s, kept until the 120°
arc sweeps over it; slopes coloured in the question; steps every 1.2–1.8 s (was 2.8); step 2b drawn on the graph (the
rise 2√3 at run 1); the 60°-isn't-an-option twist as its own beat; a 1.6 s push that moves P so it shows (the old
punch-in zoomed about P and lines through P look the same at any zoom); a solid answer chip with the others dimmed on the
same frame and a big 120°; the check cut to 3 s, stroke arcs only, lines popping whole; a 2.6 s end card; the acute arc in
the house teal (green against the orange line was a colour-blind risk); the 8 in red. Declined: a darker board (F12, the
house white board); ending on the graph instead of the end card (F20's end card); dropping the check (it is the
save-worthy trick). Pass 2 on the MP4 (Motion 5/10, Sound 5/10) reworked the opening and the sound: the lines swing in, the card arrives at 1.5 s with step 1, a push on the rise, the answer on the music's swell, a "wrong" clang on the twist; 18.0 s. Details: `review-panel.md` → Log.

## Founder checklist (on your phone, before it goes out)

- [ ] Watch it muted: the question, the 8 papers, each step and the 120° all read.
- [ ] The cover in the grid shows "This type came in 8 NDA papers".
- [ ] Caption: paper list, the four steps, "Follow @lws.pune for Most-asked NDA PYQ #2".
- [ ] Approve in GoPost (Instagram + Facebook + YouTube; YouTube gets the "Subscribe for #2" copy).

## Files

- `nda-pyq-001-angle-lines.mp4` · `nda-pyq-001-angle-lines-yt.mp4` · `nda-pyq-001-angle-lines-cover.png` ·
  `nda-pyq-001-angle-lines.post.json`
