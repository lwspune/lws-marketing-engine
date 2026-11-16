// Most-asked NDA PYQ (framework F45): rank PYQ Vault's NDA maths question groups by papers, and draft a reel's data file.
//
//   node reels/tools/most-asked-draft.mjs --list [--top=15]
//       the published nda-maths plan's groups, most papers first (exact repeats before types on a tie); [made] marks the
//       groups that already have a reel in remotion/src/most-asked/
//   node reels/tools/most-asked-draft.mjs --group=203 --paper="NDA 1 2020" --n=1 --chapter="Straight Lines" --slug=angle-lines
//       writes remotion/src/most-asked/001.ts: the group's papers, the paper's question and options, the bank's answer and
//       solution, with maths kept in the bank's \( … \) (the stories' segments() reads it). A DRAFT: write the steps
//       (2–5, one line each, \ans{…} marks the answer) and the takeaway, re-derive the answer (the reel's own test), set
//       the music cut, then `npm test` in remotion/ checks the limits (tests/mostAsked.test.ts).
//
// Reads PYQ Vault's question bank with the public anon key (read-only; never writes), as stories/pick.mjs does.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const DATA = join(here, '..', '..', 'remotion', 'src', 'most-asked');
const flag = (name, dflt) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? dflt;
const has = name => process.argv.includes(`--${name}`);

function bankEnv() {
  for (let d = here; d !== dirname(d); d = dirname(d)) {
    const f = join(dirname(d), 'Question_Bank', '.env.local');
    if (existsSync(f)) {
      return Object.fromEntries(readFileSync(f, 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l))
        .map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]));
    }
  }
  throw new Error('Could not find ../Question_Bank/.env.local');
}
const env = bankEnv(), base = env.NEXT_PUBLIC_SUPABASE_URL, key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
async function get(path) {
  const res = await fetch(`${base}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`question bank ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
// Spaces tidied; a degree sign inside maths becomes ^\circ (KaTeX sets a bare ° with a gap: "105 °").
const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim()
  .replace(/\\\((.*?)\\\)/g, (_, inner) => `\\(${inner.replace(/°/g, '^\\circ')}\\)`);

const [plan] = await get('homework_plans?select=id,slug&slug=eq.nda-maths&published=eq.true');
if (!plan) throw new Error('the nda-maths plan is not published');
const made = new Set((existsSync(DATA) ? readdirSync(DATA) : []).filter(f => /^\d{3}\.ts$/.test(f))
  .map(f => Number(/group: \{[^}]*?\bn: (\d+)/s.exec(readFileSync(join(DATA, f), 'utf8'))?.[1])));

if (has('list')) {
  const groups = await get(`homework_plan_groups?select=n,tier,label,sittings&plan_id=eq.${plan.id}`);
  const rank = g => (g.tier === 'repeat' ? 0 : 1);
  groups.sort((a, b) => b.sittings.length - a.sittings.length || rank(a) - rank(b) || a.n - b.n);
  for (const g of groups.slice(0, Number(flag('top', '15')))) {
    console.log(`${String(g.sittings.length).padStart(2)} papers · #${g.n} ${g.tier.padEnd(6)} ${made.has(g.n) ? '[made] ' : ''}${g.label}`);
  }
  process.exit(0);
}

const n = Number(flag('n')), groupN = Number(flag('group')), paper = flag('paper'), chapter = flag('chapter'), slug = flag('slug');
if (!n || !groupN || !paper || !chapter || !slug) {
  console.error('usage: --list | --group=<n> --paper="NDA 1 2020" --n=<series number> --chapter="<Chapter>" --slug=<topic>');
  process.exit(1);
}
const [group] = await get(`homework_plan_groups?select=n,tier,label,sittings&plan_id=eq.${plan.id}&n=eq.${groupN}`);
if (!group) throw new Error(`no group #${groupN}`);
const members = await get(`homework_plan_group_questions?select=sitting,question_id&plan_id=eq.${plan.id}&n=eq.${groupN}&order=position`);
const member = members.find(m => m.sitting.replace(/\*$/, '') === paper);
if (!member) throw new Error(`group #${groupN} has no question from ${paper}: ${members.map(m => m.sitting).join(', ')}`);
const [q] = await get(`questions?select=id,text,solution,question_number,options(label,text,is_correct)&id=eq.${member.question_id}`);
const opts = [...q.options].sort((a, b) => a.label.localeCompare(b.label));
const [, sit, year] = paper.split(' ');
const nnn = String(n).padStart(3, '0');
const spec = {
  n, slug: `nda-pyq-${nnn}-${slug}`, chapter,
  group: { plan: 'nda-maths', n: group.n, tier: group.tier, label: group.label, sittings: group.sittings.map(s => s.replace(/\*$/, '')) },
  paper: `NDA ${year} (${sit === '1' ? 'I' : 'II'})`, q: Number(q.question_number), questionId: q.id,
  question: tidy(q.text),
  options: opts.map(o => tidy(o.text)),
  answer: opts.findIndex(o => o.is_correct),
  steps: ['TODO: 2–5 steps, one line each; maths in \\( … \\); \\ans{…} marks the answer'],
  takeaway: ['TODO: the rule, line 1', 'line 2'],
  music: { track: 'motivational-sunrise', from: 0 },
  bankSolution: tidy(q.solution),
};
mkdirSync(DATA, { recursive: true });
const file = join(DATA, `${nnn}.ts`);
if (existsSync(file) && !has('force')) throw new Error(`${file} exists (--force to overwrite)`);
const body = JSON.stringify(spec, null, 2).replace(/^(\s*)"([a-zA-Z]+)":/gm, '$1$2:');
writeFileSync(file, `// Most-asked NDA PYQ #${n} (framework F45). Drafted by reels/tools/most-asked-draft.mjs from PYQ Vault; steps, takeaway\n// and music by hand; the answer re-derived in tests/mostAsked${nnn}.test.ts.\nimport { build, type Spec } from '../lib/mostAsked.ts';\n\nexport const SPEC: Spec = ${body};\n\nexport const REEL = build(SPEC);\nexport const { DURATION, SOUND, VOICE } = REEL;\n`);
console.log(`wrote ${file}: ${group.sittings.length} papers (${group.tier}), ${spec.paper} Q${spec.q}, answer (${'abcd'[spec.answer]})`);
