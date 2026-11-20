import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asService, errorOf, fixture, TEST_DB_URL, withTx, type Q } from "../helpers/testdb";

// PYQ Vault's third feed (founder, 2026-11-20; migration 0032): Maharashtra SSC (Class 10) students who agreed to be
// contacted, read from /api/leads/defence?source=board with its own cursor, like the account and quiz feeds.

const MIGRATION = path.resolve(__dirname, "../../supabase/migrations/0032_board_feed.sql");

const withBoard = (fn: (q: Q) => Promise<void>) => withTx(async (q) => {
  const [{ applied }] = await q<{ applied: boolean }>(
    "select exists (select 1 from private.schema_migrations where name = '0032_board_feed.sql') as applied");
  if (!applied && existsSync(MIGRATION)) await q(readFileSync(MIGRATION, "utf8"));
  await fn(q);
});

const addFeed = async (q: Q, org: string, source: string, page: string) =>
  (await q<{ id: string }>("select public.add_lead_feed($1, $2, $3) as id", [org, source, page]))[0].id;

describe.skipIf(!TEST_DB_URL)("database: the PYQ Vault board feed", () => {
  it("registers the board feed beside the account feed, and still refuses unknown sources", () => withBoard(async (q) => {
    const f = await fixture(q);
    await asService(q);
    const board = await addFeed(q, f.org, "pyqvault_board", "PYQ Vault · MH SSC 10");
    expect(board).not.toBe(await addFeed(q, f.org, "pyqvault_account", "PYQ Vault · account"));
    expect(await errorOf(q, "select public.add_lead_feed($1, 'gmail', 'p')", [f.org])).not.toBeNull();
  }));
});
