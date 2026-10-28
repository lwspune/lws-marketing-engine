// The Leads page shows one page of leads at a time, newest first, with a search by name, email or number (2026-10-28):
// drawing every lead at once (~4,800, each an editable card) made the page slow. The download still has them all.

export const LEADS_PER_PAGE = 100;
const MAX_PAGE = 1000;

type Param = string | string[] | undefined;
const first = (v: Param): string => (Array.isArray(v) ? v[0] : v) ?? "";

/** The page (1 = newest), its row range and the search, from the address. The search keeps only what a name, email or number needs. */
export function leadListQuery(params: { page?: Param; q?: Param }): { page: number; from: number; to: number; search: string } {
  const raw = first(params.page);
  const page = /^\d+$/.test(raw) ? Math.min(Math.max(Number(raw), 1), MAX_PAGE) : 1;
  const search = first(params.q).normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}@.+_\- ]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return { page, from: (page - 1) * LEADS_PER_PAGE, to: page * LEADS_PER_PAGE - 1, search };
}

/**
 * The PostgREST `or` filter for a search from leadListQuery: a number (4+ digits) matches the contact by its digits, however
 * it was typed; anything else matches the name or contact. Values are quoted, and the search holds no quote, comma or bracket.
 */
export function leadSearchFilter(search: string): string | null {
  if (!search) return null;
  const digits = search.replace(/\D/g, "").replace(/^0+/, "");
  if (/^[+\d\s-]+$/.test(search) && digits.length >= 4) return `contact.ilike."%${digits}%"`;
  return `name.ilike."%${search}%",contact.ilike."%${search}%"`;
}

/** How many pages `total` leads make, and the older/newer page to link to from `page` (null: none). */
export function leadPages(total: number, page: number): { pages: number; older: number | null; newer: number | null } {
  const pages = Math.max(1, Math.ceil(total / LEADS_PER_PAGE));
  return { pages, older: page < pages ? page + 1 : null, newer: page > 1 ? Math.min(page - 1, pages) : null };
}

export function leadsHref({ page, search }: { page: number; search: string }): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/leads?${qs}` : "/leads";
}
