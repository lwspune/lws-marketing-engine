// Copy the vendored KaTeX (script, stylesheet, fonts) (stories/vendor/katex, pyqvault.com's version) into public/katex/, where
// MostAsked.tsx loads them with staticFile (git-ignored: the copy is made, not kept). Run by the most-asked render scripts.
import { cpSync, mkdirSync } from 'node:fs';
const from = '../stories/vendor/katex', to = 'public/katex';
mkdirSync(to, { recursive: true });
cpSync(`${from}/katex.min.css`, `${to}/katex.min.css`);
cpSync(`${from}/katex.min.js`, `${to}/katex.min.js`);
cpSync(`${from}/fonts`, `${to}/fonts`, { recursive: true });
console.log(`KaTeX script, stylesheet + fonts → ${to}`);
