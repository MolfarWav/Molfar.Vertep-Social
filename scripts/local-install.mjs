// Puts this working copy of Social into an installed app folder of a local Molfar Vertep, without a push.
//
//   node scripts/local-install.mjs <app dir>                                   a dry run: what would change
//   node scripts/local-install.mjs <app dir> --apply --backups <dir>           back the app up, then copy the code in
//   node scripts/local-install.mjs <app dir> --restore <backup> --backups <dir> [--keep-data]
//
// <app dir> is <dataRoot>/users/<user>/apps/social. The code is what git tracks here (with its uncommitted edits); data/, node_modules/ and
// dist/ are never written by --apply, and docs/concepts/ (design boards and their pictures) is not copied. A manifest keeps the installed
// copy's `origin` and `source`, so a new plugin arrives as "imported" and has to be allowed by the user, like any other imported one.
// The backup holds the whole app with data/: keep it outside this repository and outside the app. --apply and --restore refuse to run while
// the engine runs; --live lets --apply run anyway (the engine reloads plugins by itself, the page rebuilds on the next open).
// A file edited inside the app since the last --apply stops the next one (it is listed); --overwrite takes this repository's version.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const repo = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : "";
};
const fail = (text) => {
  console.error("local-install: " + text);
  process.exit(1);
};

const KEPT = ["node_modules", "dist"]; // never backed up, never written
const RECORD = ".local-install.json"; // what the last --apply left: {file: hash}, to see a file gone from the repository or edited in the app
const posix = (p) => p.split(path.sep).join("/");
const inside = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};
const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};

const target = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : fail("give the installed app folder first (…/users/<user>/apps/social)");
const installed = readJson(path.join(target, "manifest.json")) ?? fail(target + " has no readable manifest.json");
const own = readJson(path.join(repo, "manifest.json")) ?? fail("this repository has no manifest.json");
if (installed.name !== own.name) fail(`${target} is the app "${installed.name}", not "${own.name}"`);
if (inside(repo, target) || inside(target, repo)) fail("the installed app and this repository must be two different folders");

function engineRuns() {
  const lock = readJson(path.resolve(target, "../../../../engine.lock"));
  if (!lock?.pid) return false;
  try {
    process.kill(lock.pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}

/** Every file of an app folder, by relative path; node_modules, dist and .git are left out. */
function filesOf(dir, rel = "", out = []) {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const at = rel ? rel + "/" + e.name : e.name;
    if (e.isDirectory()) {
      if (!(rel === "" && KEPT.includes(e.name)) && e.name !== ".git" && e.name !== "node_modules") filesOf(dir, at, out);
    } else if (e.isFile()) out.push(at);
  }
  return out;
}

/** A file of the app removed, with the folders it leaves empty (a plugin folder without files would still be looked at). */
function removeFile(rel) {
  fs.rmSync(path.join(target, rel));
  for (let dir = path.dirname(path.join(target, rel)); dir !== target && inside(target, dir) && !fs.readdirSync(dir).length; dir = path.dirname(dir)) fs.rmdirSync(dir);
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

/** Stops here, before anything is changed, when a folder cannot be written (a sandboxed agent may write only inside its own workspace). */
function writable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, ".local-install-probe");
    fs.writeFileSync(probe, "");
    fs.rmSync(probe);
  } catch (e) {
    fail(`cannot write into ${dir} (${e.code}). Nothing was changed. If an agent runs this in a sandbox, run the same command in your own terminal.`);
  }
}

function backUp() {
  const dir = value("--backups");
  if (!dir) fail("--backups <dir> is needed: the app and its data are copied there first");
  const root = path.resolve(dir);
  if (inside(repo, root) || inside(target, root)) fail("the backup folder must be outside this repository and outside the app");
  writable(root);
  writable(target);
  const out = path.join(root, "social-" + new Date().toISOString().replaceAll(":", "-").replace(/\..*$/, ""));
  if (fs.existsSync(out)) fail(out + " already exists: run again");
  const files = filesOf(target);
  for (const f of files) copyFile(path.join(target, f), path.join(out, f));
  console.log(`backup: ${files.length} files in ${out}`);
  return out;
}

if (flag("--restore")) {
  const from = value("--restore") ? path.resolve(value("--restore")) : fail("--restore <backup folder>");
  if (readJson(path.join(from, "manifest.json"))?.name !== own.name) fail(from + " is not a backup of this app");
  if (engineRuns()) fail("Molfar Vertep is running: stop it first");
  backUp(); // the state being replaced is kept too
  const keep = (f) => flag("--keep-data") && f.startsWith("data/");
  const wanted = new Set(filesOf(from));
  let gone = 0;
  for (const f of filesOf(target)) {
    if (!wanted.has(f) && !keep(f)) {
      removeFile(f);
      gone++;
    }
  }
  let back = 0;
  for (const f of wanted) {
    if (keep(f)) continue;
    copyFile(path.join(from, f), path.join(target, f));
    back++;
  }
  console.log(`restored ${back} files, removed ${gone} that the backup does not have${flag("--keep-data") ? " (data/ left as it is now)" : ""}`);
  process.exit(0);
}

/** A file as it is compared and written: text with LF line endings, anything with a NUL byte as it is. */
const bytes = (file) => {
  const raw = fs.readFileSync(file);
  return raw.includes(0) ? raw : Buffer.from(raw.toString("utf8").replaceAll("\r\n", "\n"), "utf8");
};
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

const tracked = execFileSync("git", ["-C", repo, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .split("\0")
  .filter((f) => f && !f.startsWith("data/") && !f.startsWith("docs/concepts/") && fs.existsSync(path.join(repo, f)));

const added = [];
const changed = [];
const writes = new Map();
for (const f of tracked) {
  const to = path.join(target, f);
  const there = fs.existsSync(to);
  let next;
  if (/^(plugins\/[^/]+\/)?manifest\.json$/.test(f)) {
    const mine = readJson(path.join(repo, f)) ?? fail(f + " is not readable JSON");
    const old = there ? readJson(to) : null;
    // what the engine stamped on the installed copy stays; a plugin that is new to it is stamped the same way
    const origin = old?.origin ?? (installed.origin === "imported" ? "imported" : mine.origin);
    const source = old?.source ?? (installed.source ? { git: installed.source.git, head: installed.source.head } : undefined);
    const merged = { ...mine, ...(origin ? { origin } : {}), ...(source ? { source } : {}) };
    if (old && same(old, merged)) continue;
    next = Buffer.from(JSON.stringify(merged, null, 2) + "\n", "utf8");
  } else {
    next = bytes(path.join(repo, f));
    if (there && bytes(to).equals(next)) continue;
  }
  (there ? changed : added).push(f);
  writes.set(f, next);
}
const hash = (data) => createHash("sha1").update(data).digest("hex");
const isManifest = (f) => /^(plugins\/[^/]+\/)?manifest\.json$/.test(f); // the engine rewrites those itself
const before = readJson(path.join(target, RECORD))?.files ?? {};
const edited = changed.filter((f) => before[f] && !isManifest(f) && hash(bytes(path.join(target, f))) !== before[f]);
const now = new Set(tracked);
const removed = Object.keys(before).filter((f) => !now.has(f) && !f.startsWith("data/") && fs.existsSync(path.join(target, f)));
const others = filesOf(target).filter((f) => !now.has(f) && !removed.includes(f) && !f.startsWith("data/") && !f.startsWith("docs/concepts/") && f !== RECORD);

/** Plugins of the app that ask for something the user has not allowed (read only; the engine's settings are never written here). */
function waiting() {
  const grants = readJson(path.resolve(target, "../../settings.json"))?.pluginGrants ?? {};
  const out = [];
  for (const id of fs.readdirSync(path.join(repo, "plugins"))) {
    const m = readJson(path.join(repo, "plugins", id, "manifest.json"));
    if (!m) continue;
    const have = grants[`${path.basename(target)}__${id}`] ?? [];
    const need = (m.permissions ?? []).filter((x) => x !== "hooks" && !have.includes(x));
    if (need.length) out.push({ id: `${path.basename(target)}__${id}`, need });
  }
  return out;
}

function report() {
  const short = (list) => (list.length > 12 ? [...list.slice(0, 12), `… ${list.length - 12} more`] : list);
  for (const [title, list] of [["new", added], ["changed", changed], ["removed", removed], ["only in the app, left alone", others], ["edited inside the app since the last install", edited]]) {
    console.log(`${title}: ${list.length}`);
    for (const f of short(list.map(posix))) console.log("  " + f);
  }
  const ask = waiting();
  if (ask.length && installed.origin === "imported") {
    console.log("\nPlugins that need the user's permission (the user runs this in the browser console of the Molfar Vertep tab, after starting it):");
    for (const p of ask) console.log(`  ${p.id}: ${p.need.join(", ")}`);
    console.log(`\nfor (const id of ${JSON.stringify(ask.map((p) => p.id))}) console.log(id, await (await fetch("/v1/plugins/" + id + "/approve", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).json());`);
  }
}

if (!flag("--apply")) {
  report();
  console.log("\nA dry run: nothing was written. Add --apply --backups <dir> to do it.");
  process.exit(0);
}
if (engineRuns() && !flag("--live")) fail("Molfar Vertep is running: stop it first (or --live, for a later update while it runs)");
if (edited.length && !flag("--overwrite")) fail("edited inside the app since the last install: " + edited.join(", ") + ". Bring those edits into the repository first, or add --overwrite to lose them.");
const saved = backUp();
for (const [f, data] of writes) {
  const to = path.join(target, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, data);
}
for (const f of removed) removeFile(f);
const left = Object.fromEntries(tracked.map((f) => [f, hash(bytes(path.join(target, f)))]));
fs.writeFileSync(path.join(target, RECORD), JSON.stringify({ at: new Date().toISOString(), files: left }, null, 2) + "\n", "utf8");
report();
console.log(`\ndone. To go back: node scripts/local-install.mjs "${target}" --restore "${saved}" --backups "${path.dirname(saved)}"`);
