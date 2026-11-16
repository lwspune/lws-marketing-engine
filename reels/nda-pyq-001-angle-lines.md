# @lws.pune · Most-asked NDA PYQ #1: angle between two lines (8 NDA papers)

**Handle:** @lws.pune (project `pyq-vault`, post slug `nda-pyq-001-angle-lines`; Instagram + Facebook + YouTube) ·
**Series:** Most-asked NDA PYQ (framework F45), one a week next to the NDA life / defence / SSB mix (F41) · **Made from the
template** (founder, 2026-11-16: "lets keep it lean, and scalable"): data `remotion/src/most-asked/001.ts`, drawn by
`remotion/src/MostAsked.tsx` (timeline, layout, sound and voice from `src/lib/mostAsked.ts`); template storyboard
[most-asked-template.storyboard.md](most-asked-template.storyboard.md), independently reviewed once for the series (F31;
5 blockers fixed); review panel once on the template (F38; `review-panel.md` → Log). The first, hand-built version (a
graph per reel) was replaced the same day; its storyboard [nda-pyq-001-angle-lines.storyboard.md](nda-pyq-001-angle-lines.storyboard.md)
is kept as the record · **Look:** white board, KaTeX maths (pyqvault.com's version) · **Music:** Pixabay shelf
`motivational-sunrise` from 25.1 s (its swell lands on the answer) · **Voice:** two versions, the founder picks: silent,
and "Mary" (offline Indian voice) on the hook and the pause only · **Length:** 20.2 s.

## Why this question

PYQ Vault's NDA maths repeat analysis (published homework plan `nda-maths`; `node reels/tools/most-asked-draft.mjs
--list`) groups past questions that are the same question or the same type. Group #203, **"Angle between two given lines
(tan formula)"**, a *type* group, is joint first: asked in **8 papers**, NDA 2017 (I), 2017 (II), 2018 (I), 2018 (II),
2019 (II), 2020 (I), 2021 (I), 2025 (II). Because it is a type (new numbers each time), the reel says "QUESTIONS LIKE THIS
WERE asked in 8 NDA papers", never "this question"; and it counts papers, not "times".

## The maths (checked, and tested in `tests/mostAsked001.test.ts`)

- **NDA 2020 (I) Q59** (bank id `1265efbd-5451-4221-94ad-93262c7ee25d`): "What is the obtuse angle between the lines whose
  slopes are 2 − √3 and 2 + √3?" (a) 105° (b) 120° (c) 135° (d) 150°.
- m₁m₂ = (2 − √3)(2 + √3) = 4 − 3 = 1, so 1 + m₁m₂ = 2; |m₁ − m₂| = 2√3; tan θ = 2√3/2 = √3 → θ = 60°: the formula always
  gives the **acute** angle.
- 60° isn't an option; the obtuse angle is 180° − 60° = **120° → (b)**. Matches the bank.
- Check: 2 − √3 = tan 15°, 2 + √3 = tan 75°; 75° − 15° = 60°.
- **Traps:** (a) 105° = 90° + 15°; (c) 135°, a guess; (d) 150° = 180° − 30°; stopping at 60°.

## On screen

| Time | Screen | Voice (voiced version) |
|---|---|---|
| 0–3.5 s | centre: **Angle between two lines** / QUESTIONS LIKE THIS WERE / asked in **1 → 8** NDA papers, the 8 papers popping into empty slots from frame 0 (2017 · I … 2025 · II); 2020 · I lights pink with a ring at 2.2 s | "Questions like this were asked in eight NDA papers." |
| 3.5–4.1 s | the count line travels up into the header: MOST-ASKED NDA PYQ #1 · STRAIGHT LINES / Questions like this: 8 NDA papers | |
| 4.0–4.5 s | the question and its options rise in at the centre (NDA 2020 (I) · Maths · Q59) | |
| 4.6–6.6 s | **⏸ Pause and solve**, its bar draining over 2 s; the four options pulse in turn | "Pause and solve." |
| 6.6–7.2 s | the question block shrinks and slides to the top | |
| 7.3–15.5 s | 5 steps write in (7.3, 9.3, 11.5, 13.2, 15.5), the newest in full ink and the rest dimmed: Acute: tan θ = \|(m₁ − m₂)/(1 + m₁m₂)\| · m₁m₂ = 4 − 3 = 1, so 1 + m₁m₂ = 2 · \|m₁ − m₂\| = 2√3 ⇒ tan θ = √3 · ✗ θ = 60°: not an option! (shakes) · Obtuse = 180° − 60° = **120°** | |
| 16.4 s | **(b) 120°** fills pink and punches up with a ring, the others dim (on the music's swell) | |
| 18.0–20.2 s | end card: tan θ gives the acute angle. / Obtuse = 180° − acute. / **Follow for #2** (YouTube: Subscribe for #2) | |

**Cover:** the hook screen (the topic, all 8 papers in, 2020 · I lit) with "Can you solve it? 👇" under them; nothing of
the answer.

## Sound

A rising tick per paper, a bright ping as 2020 · I lights, a whoosh as the hook moves up, a snap as the question arrives,
a tick per option pulse, a whoosh as it moves up, a tap per step, a low hit on the trap, a thunk + bright ping on the
answer (the loudest hit, on the music's swell), a snap into the end card. Effects sit ~8 dB under the music; the music
is ~4 dB lower under the hook and a little lower under the pause.

## Founder checklist (on your phone, before it goes out)

- [ ] Watch both: `nda-pyq-001-angle-lines.mp4` (silent) and `nda-pyq-001-angle-lines-voice.mp4` (Mary on the hook and the
      pause). Pick one.
- [ ] Muted: the count, the papers, the question, each step and the 120° all read.
- [ ] Caption: paper list, the steps, "Follow @lws.pune for Most-asked NDA PYQ #2".
- [ ] Approve in GoPost (Instagram + Facebook + YouTube; YouTube gets the "Subscribe for #2" copy).

## Files

- `nda-pyq-001-angle-lines.mp4` (silent) · `nda-pyq-001-angle-lines-voice.mp4` (voiced) · `nda-pyq-001-angle-lines-yt.mp4`
  · `nda-pyq-001-angle-lines-cover.png` · `nda-pyq-001-angle-lines.post.json`
