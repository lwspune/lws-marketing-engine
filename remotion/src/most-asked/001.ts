// Most-asked NDA PYQ #1 (framework F45). Drafted by reels/tools/most-asked-draft.mjs from PYQ Vault; steps, takeaway
// and music by hand; the answer re-derived in tests/mostAsked001.test.ts.
import { build, type Spec } from '../lib/mostAsked.ts';

export const SPEC: Spec = {
  n: 1,
  slug: "nda-pyq-001-angle-lines",
  chapter: "Straight Lines",
  topic: "Angle between two lines",
  group: {
    plan: "nda-maths",
    n: 203,
    tier: "type",
    label: "Angle between two given lines (tan formula)",
    sittings: [
      "NDA 1 2017",
      "NDA 2 2017",
      "NDA 1 2018",
      "NDA 2 2018",
      "NDA 2 2019",
      "NDA 1 2020",
      "NDA 1 2021",
      "NDA 2 2025"
    ]
  },
  paper: "NDA 2020 (I)",
  q: 59,
  questionId: "1265efbd-5451-4221-94ad-93262c7ee25d",
  question: "What is the obtuse angle between the lines whose slopes are \\(2-\\sqrt{3}\\) and \\(2+\\sqrt{3}\\)?",
  options: [
    "\\(105^\\circ\\)",
    "\\(120^\\circ\\)",
    "\\(135^\\circ\\)",
    "\\(150^\\circ\\)"
  ],
  answer: 1,
  steps: [
    "Acute: \\(\\tan\\theta=\\left|\\dfrac{m_1-m_2}{1+m_1m_2}\\right|\\)",
    "\\(m_1m_2=4-3=1\\), so \\(1+m_1m_2=2\\)",
    "\\(|m_1-m_2|=2\\sqrt3\\Rightarrow\\tan\\theta=\\sqrt3\\)",
    "\\(\\theta=60^\\circ\\): not an option!",
    "Obtuse \\(=180^\\circ-60^\\circ=\\ans{120^\\circ}\\)"
  ],
  trap: 3,
  takeaway: [
    "tan θ gives the acute angle.",
    "Obtuse = 180° − acute."
  ],
  music: {
    track: "motivational-sunrise",
    from: 25.1
  },
  bankSolution: "Slopes \\(m_1=2-\\sqrt{3}\\), \\(m_2=2+\\sqrt{3}\\). \\(m_1 m_2=(2)^2-(\\sqrt{3})^2=4-3=1\\), so \\(1+m_1 m_2=2\\). \\(m_1-m_2=-2\\sqrt{3}\\). \\(\\tan\\phi=\\left|\\frac{m_1-m_2}{1+m_1 m_2}\\right|=\\left|\\frac{-2\\sqrt{3}}{2}\\right|=\\sqrt{3}\\). Acute angle \\(=60°\\), obtuse angle \\(=180°-60°=120°\\). Matches option B: \\(120°\\)."
};

export const REEL = build(SPEC);
export const { DURATION, SOUND, VOICE } = REEL;
