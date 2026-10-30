# @lws.pune · poem reel #2: "नर हो, न निराश करो मन को"

**Handle:** @lws.pune (`pyq-vault`) · **Asked by the founder** (2026-10-30, "both yes"): the first reel on the music shelf, a
public-domain poem in our own voice, posting through GoPost everywhere · **Length:** 44.8 s · **Made in Remotion**
(`remotion/src/LwsPoem002.tsx`; timeline in `src/lib/poem002.ts`; tests `tests/poem002.test.ts`) · **Everything ours or
licensed:** posts to Instagram, Facebook and YouTube from GoPost, nothing added on the phone.

## The poem (public domain)

Maithili Sharan Gupt died on 12 December 1964; Indian copyright lasts 60 years from the year after the author's death, so
his poems are free from 1 January 2025. Recited: the first and the last stanza (14 lines), each line on screen while it is
spoken (works muted).

**Founder: please check the wording before approving.** I wrote the lines from memory of the published text:

| # | Line |
|---|---|
| 1 | नर हो, न निराश करो मन को |
| 2 | कुछ काम करो, कुछ काम करो |
| 3 | जग में रह कर कुछ नाम करो |
| 4 | यह जन्म हुआ किस अर्थ अहो |
| 5 | समझो जिसमें यह व्यर्थ न हो |
| 6 | कुछ तो उपयुक्त करो तन को |
| 7 | नर हो, न निराश करो मन को |
| 8 | करके विधि वाद न खेद करो |
| 9 | निज लक्ष्य निरन्तर भेद करो |
| 10 | बनता बस उद्यम ही विधि है |
| 11 | मिलती जिससे सुख की निधि है |
| 12 | समझो धिक् निष्क्रिय जीवन को |
| 13 | नर हो, न निराश करो मन को |
| 14 | कुछ काम करो, कुछ काम करो |

## Sound

- **Voice:** Indic Parler-TTS (AI4Bharat, Apache 2.0, offline), speaker Rohit, slow and expressive; one line per clip
  (`public/voice/poem002/`, git-ignored), trimmed, levelled together, placed by `tools/recite.ts`.
- **Music:** music shelf `patriotic-vande-violin`, "Vande Matram (violin)" by DKFILMS (Pixabay Content License), from 0.5 s,
  3 dB down and ducked under the voice (~8 dB clear). One soft shimmer as the poet's name rises.

## Picture

Poem reel #1's red soldier scenes (licensed photos, credits in `nda-poem-001-atal-raho.md`), cut on line starts: the snow
(lines 1–3), "follow me" (4–7), the aim (8–10), the commandos (11–14), then the poet's name with LWS Pune.

## Files

- `nda-poem-002-nar-ho.mp4` · `nda-poem-002-nar-ho-cover.png`
- Re-make: `cd remotion && npm test && npm run music:poem002 && npm run voice:poem002 && npm run mix:poem002 && npm run render:poem002 && npm run cover:poem002`
  (the voice clips come from `tools/parler.py` with the job made from the lib's lines; the photos and the shelf MP3s are
  git-ignored: re-fetch from their pages)
