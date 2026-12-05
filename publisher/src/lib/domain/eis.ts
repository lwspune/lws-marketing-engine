import { isOwnNumber, mobilesIn } from "./leads";

// Leads already in EIS (founder, 2026-12-05; migration 0033). EIS is LWS's institute software, where staff enter
// enquiries; its Enquiry List is read in a Claude Code chat and every GoPost lead whose number is there leaves the list.

/** The +91 numbers in EIS Contact cells (each once, in order), and the non-empty cells that held no mobile at all. */
export function eisContacts(cells: string[]): { contacts: string[]; unusable: string[] } {
  const contacts = new Set<string>();
  const unusable: string[] = [];
  for (const cell of cells) {
    const text = String(cell ?? "").trim();
    if (!text) continue;
    const found = mobilesIn(text);
    if (!found.length) unusable.push(text);
    for (const m of found) if (!isOwnNumber(m)) contacts.add(m);
  }
  return { contacts: [...contacts], unusable };
}
