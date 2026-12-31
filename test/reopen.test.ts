// Browser fixture test for one-key "Update and open" (--reopen) across Malachite's useHubFlow and useHubNeeds:
// - dry-run returning `ends` + working=true -> "Update and open", reopen sentence, working warning, and ends line
// - older Paperboat (no `ends` / error) -> falls back to "Open Launcher"
// - guest in a shared hub (data-shared / /h/demo/malachite) -> no reopen key and no dry-run request
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { chrome, skip } from "./browser.ts";

const NEEDS_APP = {
  app: "malachite",
  label: "Malachite",
  needed: "0.99.0",
  have: "0.22.1",
  action: "update",
  example: "Tank notes",
};
const ENDS = [{ kind: "people", words: "2 people are in Lab; what runs there ends" }];

test("useHubFlow and useHubNeeds: Update and open with working warning, old-CLI fallback, and no key for guests", {
  skip,
  timeout: 90_000,
}, async () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mlc-reopen-"));
  const fixture = path.join(scratch, "fixture.tsx");
  const bundle = path.join(scratch, "fixture.js");
  fs.writeFileSync(
    fixture,
    `
import { useRef } from "react";
import { createRoot } from "react-dom/client";
import { useHubFlow } from ${JSON.stringify(path.resolve(import.meta.dirname, "../client/hubFlow.ts"))};
import { NEEDS, useHubNeeds } from ${JSON.stringify(path.resolve(import.meta.dirname, "../client/hubNeeds.ts"))};
import { PageProvider } from ${JSON.stringify(path.resolve(import.meta.dirname, "../client/state/context.tsx"))};

function Inner() {
  const workingRef = useRef(document.documentElement.dataset.working === "1");
  const draft = useRef(null);
  const flush = useRef(async () => {});
  const wsRef = useRef(null);
  const switching = useRef(false);
  const flow = useHubFlow({
    closeTabs: () => {},
    current: null,
    draft,
    drawn: () => undefined,
    dropDraft: () => {},
    saveAll: async () => true,
    savingOf: () => undefined,
    unsavedFiles: () => [],
    held: () => false,
    setAside: () => {},
    example: undefined,
    exampleName: undefined,
    examples: [],
    fail: () => 1,
    flush,
    home: undefined,
    hubs: [],
    loadRecent: async () => {},
    locked: undefined,
    note: undefined,
    open: () => {},
    opener: { start: () => {}, stop: () => {}, busy: false } as never,
    pending: { current: null },
    recent: [],
    reload: async () => {},
    setExamples: () => {},
    setWs: () => {},
    show: () => 1,
    working: () => workingRef.current,
    ws: null,
    wsRef,
    switching,
    leave: () => {},
  } as never);
  const hubNeeds = useHubNeeds({ fail: () => 1, show: () => 1, working: () => workingRef.current });
  const row = {
    kind: "toolkit",
    name: "control",
    range: "^0.3.1",
    state: "missing",
    have: null,
    from: null,
    install: { package: "control", version: "0.3.1", update: false },
  };
  return (
    <main>
      <button type="button" onClick={() => void flow.openExample("malachite/tank")}>Open example</button>
      <button type="button" onClick={() => void hubNeeds.needs.install(NEEDS, [row as never])}>Install need</button>
      {flow.offer}
      {hubNeeds.needs.offer}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<PageProvider><Inner /></PageProvider>);
`,
  );
  await build({
    entryPoints: [fixture],
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    outfile: bundle,
    jsx: "automatic",
    nodePaths: [path.resolve(import.meta.dirname, "../node_modules")],
    loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    logLevel: "silent",
  });

  const asked: string[] = [];
  let mode: "reopen" | "old" = "reopen";
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const isGuest = url.pathname.startsWith("/h/demo/malachite");
    const route = isGuest ? url.pathname.slice("/h/demo/malachite".length) || "/" : url.pathname;
    if (route === "/fixture.js") {
      res.writeHead(200, { "content-type": "text/javascript" });
      res.end(fs.readFileSync(bundle));
      return;
    }
    if (route === "/" || route === "/working" || route === "/guest") {
      const working = route === "/working" ? "1" : "0";
      const guestAttrs = isGuest ? ` data-guest="no-cells" data-base="/h/demo/malachite"` : "";
      res.writeHead(200, { "content-type": "text/html" });
      res.end(
        `<!doctype html><html data-working="${working}"${guestAttrs}><body><div id="root"></div><script src="/fixture.js"></script></body></html>`,
      );
      return;
    }
    if (route.startsWith("/api/")) {
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        asked.push(`${route} ${body}`);
        if (route === "/api/examples/open") {
          res.writeHead(409, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "needs a newer Malachite", needs_app: NEEDS_APP }));
          return;
        }
        if (route === "/api/apps/reopen") {
          if (mode === "old") {
            res.writeHead(502, { "content-type": "application/json" });
            res.end(JSON.stringify({ error: "unknown flag --reopen" }));
            return;
          }
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ app: "malachite", ends: ENDS }));
          return;
        }
        if (route === "/api/hub/packages/install") {
          const parsed = JSON.parse(body || "{}");
          if (parsed.dry) {
            const appUpdates = [
              { app: "malachite", label: "Malachite", from: "0.22.1", to: "0.99.0", needed: "0.99.0" },
            ];
            res.writeHead(200, { "content-type": "application/json" });
            res.end(
              JSON.stringify(mode === "old" ? { app_updates: appUpdates } : { app_updates: appUpdates, ends: ENDS }),
            );
            return;
          }
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ handed: true }));
          return;
        }
        if (route === "/api/launcher") {
          res.writeHead(200, { "content-type": "application/json" });
          res.end("{}");
          return;
        }
        res.writeHead(404);
        res.end("not found");
      });
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const base = `http://127.0.0.1:${addr.port}`;
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    // 1. Example offer with --reopen and working=true
    asked.length = 0;
    mode = "reopen";
    await page.goto(`${base}/working`);
    await page.getByRole("button", { name: "Open example" }).click();
    const dialog = page.locator(".dialog");
    await dialog.waitFor();
    const text = (await dialog.textContent()) ?? "";
    assert.match(text, /Malachite saves your work, closes, updates and opens again where you were\./);
    assert.match(text, /Malachite is still working\. Closing now stops it; what it is doing or hasn't saved is lost\./);
    assert.match(text, /2 people are in Lab; what runs there ends\./);
    await dialog.getByRole("button", { name: "Update and open", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.ok(asked.some((l) => l.includes("/api/apps/reopen") && l.includes('"dry":true')));
    assert.ok(asked.some((l) => l.includes("/api/apps/reopen") && l.includes('"example":"malachite/tank"')));

    // 2. Example offer with older Paperboat -> falls back to Open Launcher
    asked.length = 0;
    mode = "old";
    await page.goto(`${base}/`);
    await page.getByRole("button", { name: "Open example" }).click();
    await dialog.waitFor();
    assert.doesNotMatch((await dialog.textContent()) ?? "", /is still working/);
    await dialog.getByRole("button", { name: "Open Launcher", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.ok(asked.some((l) => l.startsWith("/api/launcher")));

    // 3. Hub needs offer with --reopen and working=true
    asked.length = 0;
    mode = "reopen";
    await page.goto(`${base}/working`);
    await page.getByRole("button", { name: "Install need" }).click();
    await dialog.waitFor();
    const needText = (await dialog.textContent()) ?? "";
    assert.match(needText, /Malachite saves your work, closes, updates and opens again where you were\./);
    assert.match(
      needText,
      /Malachite is still working\. Closing now stops it; what it is doing or hasn't saved is lost\./,
    );
    assert.match(needText, /2 people are in Lab; what runs there ends\./);
    await dialog.getByRole("button", { name: "Update and open", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.ok(asked.some((l) => l.startsWith("/api/hub/packages/install") && l.includes('"reopen":true')));

    // 4. Hub needs offer with older Paperboat (no ends) -> falls back to Open Launcher
    asked.length = 0;
    mode = "old";
    await page.goto(`${base}/`);
    await page.getByRole("button", { name: "Install need" }).click();
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Open Launcher", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.ok(asked.some((l) => l.startsWith("/api/launcher")));

    // 5. Guest in a shared hub gets no reopen/launcher key and never requests dry run
    asked.length = 0;
    mode = "reopen";
    await page.goto(`${base}/h/demo/malachite/guest`);
    await page.getByRole("button", { name: "Open example" }).click();
    await dialog.waitFor();
    assert.equal(
      await dialog.getByRole("button", { name: /Update and open|Install and open|Open Launcher/ }).count(),
      0,
    );
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Install need" }).click();
    await page.waitForTimeout(200);
    assert.ok(
      !asked.some(
        (l) =>
          l.startsWith("/api/apps/reopen") || (l.startsWith("/api/hub/packages/install") && l.includes('"dry":true')),
      ),
      asked.join("\n"),
    );
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});
