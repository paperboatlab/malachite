// What the browser tests share: the Chrome to drive, why a test is skipped without one, a temporary folder and hub, and the
// app itself (the server on a free port, its environment kept inside the test's folder, and a browser).
// A browser test needs the built page (npm run build) and a Chrome or Chromium: set CHROME, or have one where Linux
// or macOS keeps it. Without either it is skipped.
import "./ownFolders.ts";
import assert from "node:assert/strict";
import fs from "node:fs";
import type http from "node:http";
import os from "node:os";
import path from "node:path";
import { type Browser, chromium, type Page } from "playwright-core";
import { Control } from "../server/control.ts";
import type { LiveTimes } from "../server/live.ts";
import { serve } from "../server/main.ts";
import { cliIdle } from "../server/paperboatCli.ts";
import type { Share, ShareTo } from "../server/share.ts";
import { standInCli } from "./standIn.ts";

/** The Chrome to drive: CHROME, else the first Chrome or Chromium found where Linux or macOS keeps it. The browser
 *  itself, not a wrapper script that outlives close() (Fedora's /usr/bin/chromium-browser). */
export function findChrome(
  env: NodeJS.ProcessEnv = process.env,
  exists: (p: string) => boolean = fs.existsSync,
): string | undefined {
  return [
    env.CHROME,
    "/usr/bin/google-chrome",
    "/usr/lib64/chromium-browser/chromium-browser",
    "/usr/lib/chromium/chromium",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ].find((p) => p && exists(p));
}
export const chrome = findChrome();
const { PATH } = process.env; // before any test changes it
const built = fs.existsSync(new URL("../dist/main.js", import.meta.url));

/** A line's start and end keys: Home and End, on a Mac Cmd ← and Cmd → (there Home and End scroll the page, and Shift
 *  End selects to the note's end). */
export const HOME = process.platform === "darwin" ? "Meta+ArrowLeft" : "Home";
export const END = process.platform === "darwin" ? "Meta+ArrowRight" : "End";

/** Why a browser test can't run here, or false when it can: the `skip` option of `test`. */
export const skip = !built ? "no dist/ (npm run build)" : !chrome && "no Chrome (set CHROME)";

/** The window keys of a Paperboat window, for `addInitScript`: the page then draws its own minimise, maximise and close. */
export const PAPERBOAT_WINDOW = `window.paperboatWindow = { platform: "linux", minimize() {}, toggleMaximize() {}, close() {}, setZoom() {}, onMaximized(fn) { fn(false); return () => {}; } };`;

/** A Paperboat window that keeps what it is told is unsaved, and how to save that. */
export const TOLD = `${PAPERBOAT_WINDOW} window.paperboatWindow.unsaved = (names, save) => Object.assign(window, { named: names, saveNamed: save });`;
export type Told = { named?: string[]; saveNamed: () => Promise<unknown> };

/** A new empty folder under the system's temporary folder, by its real path (the server compares real paths). */
export const tempDir = (prefix: string) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));

/** Why a test of a name that changes only in case can't run here, or false on a disk that takes `A` and `a` for one
 *  name, as a Mac's does: the `skip` option of `test`. */
export const twoCases = (() => {
  const dir = tempDir("case-");
  fs.writeFileSync(path.join(dir, "a"), "");
  const one = fs.existsSync(path.join(dir, "A"));
  fs.rmSync(dir, { recursive: true });
  return !one && "this disk has tank.md and Tank.md as two files";
})();

/** An empty hub at `dir`, folders made: its `.paperboat/hub.toml`, schema 3. */
export function makeHub(dir: string, o: { id: string; name: string }) {
  fs.mkdirSync(path.join(dir, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".paperboat", "hub.toml"), `id = "${o.id}"\nname = "${o.name}"\nschema = 3\n`);
  return dir;
}

/** The hub at `root` on the list of hubs in `home` (a PAPERBOAT_HOME), as `paperboat hub add` puts it there. */
export function listHub(home: string, id: string, root: string) {
  fs.mkdirSync(home, { recursive: true });
  const row = `\n[[hub]]\nid = ${JSON.stringify(id)}\npath = ${JSON.stringify(root)}\nplace = "local"\n`;
  fs.appendFileSync(path.join(home, "hubs.toml"), row);
}

export interface App {
  server: http.Server;
  browser: Browser;
  /** The page's address, ending in "/". */
  url: string;
  /** The hub shared with others, when `share` asked for it. */
  share?: Share;
  /** Closes the browser and the server, waits for the CLI calls still running, puts the environment back and deletes `tmp`. */
  close(): Promise<void>;
}

/** Malachite's server on `hub` (null: no hub) and a browser to drive it. Paperboat's home and the settings folder are
 *  `tmp/home` and `tmp/config` unless given, `bin` is the paperboat CLI it runs (a stand-in unless given, never the one
 *  on the machine's PATH: it writes its cache into the home after the test has gone), and `sock` the daemon's socket
 *  (`tmp/none.sock`, where nothing answers, unless given). `share`: the hub also on another address; `args`: the
 *  browser's own. */
export async function startApp(
  hub: string | null,
  o: {
    tmp: string;
    home?: string;
    config?: string;
    bin?: string;
    sock?: string;
    ask?: string;
    share?: ShareTo;
    live?: LiveTimes;
    args?: string[];
  },
): Promise<App> {
  const home = o.home ?? path.join(o.tmp, "home");
  const set: Record<string, string> = {
    PAPERBOAT_HOME: home,
    XDG_CONFIG_HOME: o.config ?? path.join(o.tmp, "config"),
    PAPERBOAT_BIN: o.bin ?? standInCli(o.tmp, [], home),
  };
  const before = Object.fromEntries(Object.keys(set).map((k) => [k, process.env[k]]));
  Object.assign(process.env, set);
  const { server, share } = serve(hub, 0, new Control(o.sock ?? path.join(o.tmp, "none.sock"), false), o.ask, {
    share: o.share,
    live: o.live,
  });
  await new Promise((r) => server.once("listening", r));
  await share?.listen((server.address() as { port: number }).port);
  const env = { ...process.env, PATH }; // Chrome's own script needs it, also where a test has the server find no Git
  const browser = await chromium.launch({ executablePath: chrome, args: o.args, env }).catch((e) => {
    server.close(); // else the run never ends
    throw e;
  });
  return {
    server,
    share,
    browser,
    url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`,
    async close() {
      await browser.close();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
      // a CLI call the page started may outlive its answer (or the test that waited for it), and writes to the home
      await cliIdle();
      for (const [k, v] of Object.entries(before))
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      // the server (and its home: settings, recent files) may still be writing for a moment after it closes, and rmdir
      // fails with ENOTEMPTY while a file lands: ten retries, each 200 ms longer than the last (up to 11 s in all)
      fs.rmSync(o.tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** Waits up to `ms` for `file` to read as `want` (or to pass it, a test), then asserts it does. */
export async function waitForFile(file: string, want: string | ((text: string) => boolean), ms = 8000) {
  const read = () => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
  const ok = (t: string) => (typeof want === "string" ? t === want : want(t));
  const end = Date.now() + ms;
  while (!ok(read()) && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
  if (typeof want === "string") assert.equal(read(), want);
  else assert.ok(ok(read()), read());
}

/** Waits until nothing typed or pressed is still to be saved, so that a file then read is as the page leaves it: a
 *  press that changes nothing has no saved text to wait for. */
export async function settled(page: Page) {
  // the page draws what the last key did first: only then does its "saved" speak for that key
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.locator(".crumb .row-end > span").getByText("saved", { exact: true }).waitFor();
}

/** An item of the Files head's ⋯ menu (paperboat-ui#381): opens it, clicks the item named `name` (Trash, Collapse all, Important files only…). */
export async function filesMore(page: Page, name: string | RegExp) {
  await page.getByRole("button", { name: /^More in Files/ }).click();
  await page
    .getByRole("menu", { name: "Files" })
    .getByRole("menuitem", { name })
    .or(page.getByRole("menu", { name: "Files" }).getByRole("menuitemcheckbox", { name }))
    .click();
}

/** The kit's NOTCH_GUARD_MS (paperboat-ui#548), which it doesn't export. */
const NOTCH_GUARD_MS = 300;

/** Opens the note's notch as a person does, so that a press on its keys counts: one that comes with the pointer's
 *  arrival only keeps it open. */
export async function openNotch(page: Page) {
  const peek = page.locator(".note .notch-peek");
  // open already: the resting key takes no pointer, and there is no arrival to wait out
  if ((await peek.getAttribute("aria-expanded")) !== "true") {
    await peek.hover();
    await page.waitForTimeout(NOTCH_GUARD_MS);
  }
  await page.locator(".note .notch[data-open] .notch-full:not([inert])").waitFor();
}

/** Ctrl as the page shows it: ⌘ on a Mac (paperboat-ui's describe, malachite#243). */
export const CTRL = process.platform === "darwin" ? "⌘" : "Ctrl";
