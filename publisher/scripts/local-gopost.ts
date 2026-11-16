// Run GoPost on this laptop while the Vercel copy is down (founder, 2026-11-16: "down for 2 more weeks").
//
//   npm run local                 → http://localhost:3005, plus the scheduled jobs below
//   npm run local -- --build      → rebuild first (after pulling new code); --port=3006 for another port
//
// It starts a production build of the app (`next start`, built once if missing) and does what pg_cron does on
// Vercel, at the same times (src/lib/domain/localSchedule.ts): publish what's due + take the 48 h / 7 d snapshots
// every minute, the leads job hourly, Insights daily at 03:00 IST. Meta's webhook can't reach a laptop, so it also
// pulls Instagram and Facebook chats hourly (messages-backfill.ts, same rules: only the accounts named below).
// Jobs missed while the laptop slept run once on waking. WhatsApp messages can't be pulled after the fact, so
// GoPost doesn't see them until Vercel is back.
//
// Started at sign-in by the Windows task "GoPost local" (see CLAUDE.md → Publisher); its output goes to
// %TEMP%\gopost-local\run.log. Run it from a checkout of its own (not the one `next dev` uses): both write .next.
// Run it from a path starting "C:\" (upper case): from "c:\" Next and vitest load two copies of their packages.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { dueJobs, type LocalJobName } from "../src/lib/domain/localSchedule";
import { flags, run } from "./lib";

const ORG = "lws-pune";
// The Inbox's live accounts (CLAUDE.md → Inbox). Sound Mind isn't connected: its chats need Shivani's OK.
const CHAT_ACCOUNTS = "@lws.pune,@pyqvault_", CHAT_PAGES = "LWS Pune";
// Chats per account: the first pull catches up, later ones only need the newest. Meta answered 300 for @lws.pune
// with "500, code 1" (too much at once) on 2026-11-16; 150 worked.
const FIRST_CHATS = 150, HOURLY_CHATS = 40;
const CHECK_EVERY_MS = 10_000, JOB_TIMEOUT_MS = 5 * 60_000;

const f = flags();
const port = Number(f.port ?? 3005);
const base = `http://localhost:${port}`;
const root = path.resolve(__dirname, "..");
const node = process.execPath;
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const tsxBin = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const logDir = path.join(tmpdir(), "gopost-local"), logFile = path.join(logDir, "run.log");

function log(line: string) {
  const stamped = `${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false })}  ${line}`;
  process.stdout.write(stamped + "\n");
  try {
    mkdirSync(logDir, { recursive: true });
    if (existsSync(logFile) && statSync(logFile).size > 2_000_000) renameSync(logFile, logFile.replace(/\.log$/, ".old.log"));
    appendFileSync(logFile, stamped + "\n");
  } catch { /* the console line is enough */ }
}

async function answers(url: string, init?: RequestInit): Promise<number> {
  try {
    return (await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) })).status;
  } catch {
    return 0;
  }
}

function killTree(child: ChildProcess | null) {
  if (child?.pid && child.exitCode === null) spawnSync("taskkill", ["/T", "/F", "/PID", String(child.pid)], { stdio: "ignore" });
}

let server: ChildProcess | null = null, stopping = false;

function startServer() {
  server = spawn(node, [nextBin, "start", "-p", String(port)], { cwd: root, stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  server.stderr?.on("data", (d) => log(`server: ${String(d).trim().slice(0, 300)}`));
  server.on("exit", (code) => {
    if (stopping) return;
    log(`server stopped (code ${code}); starting it again in 10 s`);
    setTimeout(() => { if (!stopping) void startServer(); }, 10_000);
  });
}

/** Up = the login page loads and a cron route without the secret is refused (401, not 404: memory, 2026-11-04). */
async function waitUntilUp(): Promise<boolean> {
  for (let i = 0; i < 60; i++) {
    const [page, cron] = [await answers(`${base}/login`), await answers(`${base}/api/cron/publish`, { method: "POST" })];
    if (page === 200 && cron === 401) return true;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

async function callCron(job: "publish" | "leads" | "insights"): Promise<string | null> {
  const res = await fetch(`${base}/api/cron/${job}`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
    signal: AbortSignal.timeout(JOB_TIMEOUT_MS),
  });
  const body = await res.json().catch(() => null) as { ok?: boolean; data?: Record<string, unknown>; error?: { message?: string } } | null;
  if (!res.ok || !body?.ok) throw new Error(`HTTP ${res.status}: ${body?.error?.message ?? "no answer"}`);
  const data = body.data ?? {};
  if (job === "publish") { // every minute: only worth a line when something happened
    const m = (data.metrics ?? {}) as { due?: number; recorded?: number; errors?: number };
    if (!data.claimed && !data.errors && !m.due) return null;
    return `published ${data.recorded}/${data.claimed} (errors ${data.errors}); snapshots ${m.recorded}/${m.due} (errors ${m.errors})`;
  }
  return JSON.stringify(data).slice(0, 400);
}

let chatsPulled = false;
function pullChats(): Promise<string> {
  const max = chatsPulled ? HOURLY_CHATS : FIRST_CHATS;
  return new Promise((resolve, reject) => {
    const child = spawn(node, [tsxBin, "scripts/messages-backfill.ts", `--org=${ORG}`, `--accounts=${CHAT_ACCOUNTS}`,
      `--pages=${CHAT_PAGES}`, `--max=${max}`], { cwd: root, windowsHide: true });
    let out = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { out += d; });
    const timer = setTimeout(() => killTree(child), JOB_TIMEOUT_MS);
    child.on("exit", (code) => {
      clearTimeout(timer);
      const summary = out.trim().split(/\r?\n/).slice(-4).join(" | ").slice(0, 400);
      if (code === 0) { chatsPulled = true; resolve(summary); } else reject(new Error(summary || `exit ${code}`));
    });
  });
}

const lastStarted: Partial<Record<LocalJobName, Date>> = {};
const running = new Set<LocalJobName>();

async function runJob(job: LocalJobName) {
  running.add(job);
  lastStarted[job] = new Date();
  try {
    const line = job === "messages" ? await pullChats() : await callCron(job);
    if (line) log(`${job}: ${line}`);
  } catch (e) {
    log(`${job} FAILED: ${(e as Error).message}`);
  } finally {
    running.delete(job);
  }
}

run(async () => {
  if (!process.env.CRON_SECRET) throw new Error("Set CRON_SECRET in .env.local first.");
  if (await answers(`${base}/login`)) throw new Error(`Something already answers on port ${port}: is GoPost local already running?`);
  if ("build" in f || !existsSync(path.join(root, ".next", "BUILD_ID"))) {
    log("building GoPost (a few minutes)…");
    const b = spawnSync(node, [nextBin, "build"], { cwd: root, stdio: "inherit", windowsHide: true });
    if (b.status !== 0) throw new Error("next build failed.");
  }
  startServer();
  if (!(await waitUntilUp())) {
    log("server didn't come up properly; starting it once more");
    stopping = true; killTree(server); stopping = false;
    startServer();
    if (!(await waitUntilUp())) { stopping = true; killTree(server); throw new Error("GoPost didn't start; see the log."); }
  }
  log(`GoPost is up at ${base}`);

  const stop = () => { stopping = true; killTree(server); log("stopped"); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  const loop = () => {
    for (const job of dueJobs(new Date(), lastStarted, running)) void runJob(job);
  };
  loop();
  setInterval(loop, CHECK_EVERY_MS);
});
