# Most-asked NDA PYQ: the template storyboard (F31, reviewed once for the whole series)

Founder, 2026-11-16, after seeing #1's first version: "lets keep it lean, and scalable. first screen --> this qs was
asked in NDA 8 time in the middle of screen possibly with voice. then 8 years popping below it. then it becomes small and
go to top and then question and option comes at the center of screen. then ask to pause and solve. then question moves to
top and after that show step by step solution". Agreed the same day: one template for every reel of the series, each reel
a data file; this storyboard and the review panel run **once, on the template** (with #1 as its sample); each later reel
gets the automatic tests and Claude's own look at its frames. Replaces #1's first, hand-built version (graph per reel).

## 0. Framework points

As #1's first storyboard (`nda-pyq-001-angle-lines.storyboard.md` section 0), except (F45 rewritten for this format,
v1.20): the hook screen comes before the question (the founder's order: the count is the hook, the question at 3 s); no
graph (F3 set aside: the steps are the picture); voice on the hook and the pause only (words already on screen, the
offline Indian voice "Mary", a silent render too); F31/F38 once per template, not per reel (founder, 2026-11-16).

## 1. The idea (per reel, from its data)
- What the viewer learns: the method for the question type NDA asks most, on one real paper's question.
- End card: the reel's one-line rule (≤ 2 lines) + "Follow for #N+1".
- Data: `remotion/src/most-asked/NNN.ts`: series number, chapter, the PYQ Vault group (plan, number, tier, its papers),
  the paper + question number + bank id, the question and options (text with `$…$` maths, set by KaTeX 0.16.45, the
  version pyqvault.com uses, from `stories/vendor/katex`), the answer, 2–5 steps (one line each), the takeaway, the music
  cut. Drafted from PYQ Vault by `reels/tools/most-asked-draft.mjs`; the answer and every step are re-derived by Claude
  and in the reel's own test.
- **#1's sample (for the maths check):** NDA 2020 (I) Q59, "What is the obtuse angle between the lines whose slopes are
  2 − √3 and 2 + √3?" (a) 105° (b) 120° (c) 135° (d) 150°; bank answer (b). Steps: (1) tan θ = |(m₁ − m₂)/(1 + m₁m₂)|
  gives the acute angle; (2) m₁m₂ = 4 − 3 = 1, so 1 + m₁m₂ = 2; (3) |m₁ − m₂| = 2√3, so tan θ = 2√3/2 = √3, θ = 60°;
  (4) 60° isn't an option: obtuse = 180° − 60° = 120° (b). Group #203: 8 papers, NDA 2017 (I), 2017 (II), 2018 (I),
  2018 (II), 2019 (II), 2020 (I), 2021 (I), 2025 (II).

## 2. The viewer
An NDA aspirant scrolling, often muted. The hook is proof the question matters ("NDA keeps asking this"), the pause is
the challenge, the steps are the payoff worth saving.

## 3. The question
- Shown at the centre at 3 s, then kept at the top for the whole solution, so it is always readable.
- Options in a 2 × 2 grid, lettered (a)–(d) as in the paper.
- Sizes and limits (tested on every data file): question at 48 px, ≤ 3 lines, ≤ 105 visible characters; options at
  42 px in 440 px boxes, ≤ 16 visible characters each; steps at 46 px, ≤ 34 visible characters; at the top the question
  block is scaled 0.78 (options 33 px). "Visible characters" counts a `$…$` by what it shows, not its source (the stories'
  `visibleLength`). Every `$…$` is rendered by KaTeX in the tests (throwOnError).
- N (papers) ≤ 12, 2 ≤ steps ≤ 5.

## 4. Frame 0 and the cover
- Frame 0: the hook full size at the centre, "QUESTIONS LIKE THIS WERE / asked in **1** NDA paper" with the first chip
  popping; the count runs 1 → N with the chips (singular at 1). Something changes every frame to 1.9 s.
- Cover (t = hook end − 0.3): every chip in, the solved paper's chip lit, the hook reading "asked in **8** NDA papers";
  a teaser line under the chips, "Can you solve it? 👇", placed from N's row count. Nothing of the answer.

## 5. Beats (for N papers and S steps; #1: N = 8, S = 4)
| time | screen | words | sound |
|---|---|---|---|
| 0–2.5 | centre: the hook; the count runs 1 → N as the chips pop (one every 0.14 s from 0.3; N ≤ 12 → done by 1.84); at 2.0 the solved paper's chip lights pink | QUESTIONS LIKE THIS WERE / asked in **8** NDA papers · 2017 · I … | voice reads the hook (or THIS QUESTION WAS for an exact repeat); a soft rising tick per chip |
| 2.5–3.1 | the hook shrinks to a header at the top; chips fade | MOST-ASKED NDA PYQ #1 · STRAIGHT LINES / Questions like this: 8 NDA papers | whoosh |
| 3.0–3.5 | question block (paper line, question, options) rises in at the centre | NDA 2020 (I) · Maths · Q59 · question · (a)–(d) | snap |
| 3.6–5.6 | "⏸ Pause and solve" pill under the options; the four options pulse in turn (0.5 s each) | Pause and solve | voice; a tick per pulse |
| 5.6–6.2 | the question block shrinks (0.78) and slides up under the header | | whoosh |
| 6.3 → | steps write in one at a time, numbered; each holds 1.5–2.4 s by its length; maths by KaTeX; the last step's key value in the answer colour | step 1 … step S | a tap per step |
| last step + 0.7 | the right option fills solid pink, the others dim | | thunk + bright ping (the music's swell cut to land here) |
| + 1.4 → + 2.2 | end card | the rule / **Follow for #N+1** | snap |

Length = 6.3 + Σ holds + 0.7 + 1.4 + 2.2 ≤ 6.3 + 5 × 2.4 + 4.3 = 22.6 s (tested ≤ 25). #1: about 17–18 s.

## 6. Layout map (1080 × 1920)
| zone | y range | per beat |
|---|---|---|
| hook (centre) | 600 – 1240 | 0–2.5: small caps 600–640, "asked in" 660–760, "**8** NDA papers" 780–930, chips from 990, rows of 4 (200 × 56) every 70 px (≤ 3 rows → ≤ 1186); teaser (cover only) 60 px under the last row |
| header (top) | 120 – 230 | from 3.1: series label 120–154, hook one-liner 168–228 |
| question block | centre 620 – 1110 → top 250 – 632 | paper line 32 px, question 48 px × ≤ 3 lines (62 px apart), options 2 × 2 (440 × 84, gap 20); at the top scaled 0.78 from its top centre |
| pause pill | 1160 – 1250 | 3.6–5.6 |
| steps | 700 – 1330 | from 6.3: S ≤ 5 rows, 150 px apart (≥ 68 px below the block's 632) |
| end card | house EndCard | |
| nothing important | > 1680; < 240 on the cover | |
Text never overlaps: the hook is gone (faded) before the question block rises; the question block at the top ends at
632 and the steps start at 700; the pause pill sits under the centred block (1110) and is gone before it moves.

## 7. The story without words
The picture is the text here (the founder's format). The count, the chips, the pulsing options and the lit answer
carry it muted.

## 8. Honest numbers
- N = the group's papers (tested equal to the data's `sittings`, one per paper); tier `repeat` → "THIS QUESTION WAS /
  asked in N NDA papers", tier `type` → "QUESTIONS LIKE THIS WERE / asked in N NDA papers" (tested). Never "times"
  (a type can come twice in one paper; the count is papers).
- The answer: each reel's own test re-derives it from the question; the data's answer must match the bank's.

## 9. Risks
- Long text overflows → the limits in section 3, tested on every data file; Claude still looks at the frames of each new
  reel (KaTeX width isn't measured in the tests).
- KaTeX fonts not loaded when a frame renders → the component holds the render until the KaTeX fonts are ready.
- The voice drifts from the screen words → the voice tool refuses a line that isn't the words on screen or runs past them.
- A text-only reel feels like a worksheet → big type, one thing moving at a time, the pulsing options, the solid answer,
  the music swell on the answer.

## 10. Review
Independent review (2026-11-16, one fresh agent, the F31 brief): **fix first**, 5 blockers.
1. *F45 still described the first format (question on frame 0, picture, ≤ 20 s).* → **Fixed:** F45 rewritten (v1.20)
   with the founder's words before the build.
2. *Length could reach 27–30 s.* → **Fixed:** S ≤ 5, holds 1.5–2.4 s, pause 2 s, end card 2.2 s → ≤ 22.6 s, tested ≤ 25.
3. *"8 times" counts papers, not times; "1 times" on frame 0.* → **Fixed:** "asked in **8** NDA papers" (singular at 1),
   the founder's wording made exact.
4. *More than 12 chips overflow.* → **Fixed:** N ≤ 12, tested.
5. *Character counts don't fix KaTeX widths; no font sizes.* → **Fixed in part:** sizes stated, visible-length limits
   (the stories' rule) tested, options ≥ 33 px at the top; KaTeX width can't be measured in node, so each new reel's
   frames are checked by eye (risk noted in 9).
Improvements taken: pause 2 s with the options pulsing in turn, no ring; the solved paper's chip lights; header at 120;
#1's question, steps and answer added (section 1). Declined: an optional trap line (lean: a trap goes in as a step when
it matters, like #1's "60° isn't an option"). Layout: block-to-steps gap now 68 px; the teaser's y follows N's rows.
