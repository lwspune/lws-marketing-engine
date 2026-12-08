// Pausing lead sources (founder, 2026-12-08; migration 0034). Names a pause takes: a PYQ Vault feed source, a lead
// sheet kind, or "pyqvault" for all three PYQ Vault feeds.

const GROUPS: Record<string, string[]> = {
  pyqvault: ["pyqvault_account", "pyqvault_quiz", "pyqvault_board"],
};
const SOURCES = new Set(["pyqvault_account", "pyqvault_quiz", "pyqvault_board", "age_calculator", "popup_form"]);

/** "pyqvault,age_calculator" → the feed sources and sheet kinds pause_lead_sources takes. Throws on an unknown name. */
export function pauseSources(arg: string): string[] {
  const names = arg.split(",").map((s) => s.trim()).filter(Boolean);
  if (names.length === 0) throw new Error("Name at least one source: pyqvault, age_calculator, popup_form or a PYQ Vault feed.");
  const out: string[] = [];
  for (const n of names) {
    const expanded = GROUPS[n] ?? (SOURCES.has(n) ? [n] : null);
    if (!expanded) throw new Error(`Unknown source "${n}": use pyqvault, age_calculator, popup_form or a PYQ Vault feed.`);
    for (const s of expanded) if (!out.includes(s)) out.push(s);
  }
  return out;
}

/** The Leads page's line: each paused source by its label, PYQ Vault's feeds as one. Null when nothing is paused. */
export function pausedNotice(sources: { label: string; paused_at: string | null }[]): string | null {
  const labels: string[] = [];
  for (const s of sources) {
    if (!s.paused_at) continue;
    const label = s.label.startsWith("PYQ Vault") ? "PYQ Vault" : s.label;
    if (!labels.includes(label)) labels.push(label);
  }
  labels.sort((a, b) => (a === "PYQ Vault" ? -1 : b === "PYQ Vault" ? 1 : 0));
  return labels.length ? labels.join(", ") : null;
}
