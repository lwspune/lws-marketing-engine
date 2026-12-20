// The assistant's fact sheet and modes (migration 0045), kept apart from aiReplies.ts with no server-only imports: the
// Inbox's AI assistant box runs in the browser and uses these (tests/content/clientImports.test.ts).

export const AI_MAX_FACTS = 6000;

export type AiMode = "off" | "practice" | "live";
export const AI_MODES: AiMode[] = ["off", "practice", "live"];

/** Live needs a fact sheet with every [ ] line filled in or deleted (the database checks the same). */
export const factsReady = (facts: string): boolean => facts.trim().length > 0 && !/\[[^\]]*\]/.test(facts);

/** The draft fact sheet shown until the owner saves one. Its [ ] lines must be dealt with before Live. No prices,
 *  fees, timings or dates: those are always the counsellor's. */
export const DEFAULT_FACTS = `[Check every line below, correct it, then delete this line]
Name: LWS Pune Defence Academy (LWS Pune)
Address: Sagar Arcade, FC Road, Pune. [add the office number and a landmark]
Office hours: [fill in, or delete this line]
Courses:
- NDA 2 Year + SSB: for students in Class 11 and 12 preparing for the NDA exam and the SSB interview.
- NDA 1 Year: for students in Class 12 or who have passed Class 12.
- NDA Foundation: for Class 10 students who want to start early for NDA.
- SPI Crash Course and SPI mock tests: for the Services Preparatory Institute entrance.
- CDS, AFCAT and CAPF: for graduates and final-year college students.
PYQ Vault (www.pyqvault.com): our app with past NDA papers and solutions.
Fees, class timings and batch dates: a counsellor shares these on a call.`;
