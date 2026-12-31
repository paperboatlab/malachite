// End to end in a browser: a results file (`.pbr`) a note embeds is drawn from Paperboat's pbr service, its first view or
// the one named; its head says its source, who made it and when, how the run ended, and that the source changed since.
// Needs the built page and a Chrome, as keys.test.ts. PB_SHOTS=<dir> keeps screenshots, light and dark.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp, tempDir } from "./browser.ts";
import { pbrService, resultsFile } from "./pbr.ts";

const FLOW = '{"flow":"motor"}\n';

test("results files in a note: the first view and a named one, stale once the source changes, edited, not there", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-pbr-");
  const hub = path.join(tmp, "hub"),
    shots = process.env.PB_SHOTS,
    bin = path.join(tmp, "paperboat");
  const source = { path: "flows/motor.psf", text: FLOW };
  const files: Record<string, string | Buffer> = {
    ".paperboat/hub.toml": 'id = "h_pbrtest"\nname = "results"\nschema = 3\n',
    "a.md":
      "# Motor\n\n![[runs/motor.pbr]]\n\n![[runs/motor.pbr#command]]\n\n![[runs/motor.pbr#Nope]]\n\n![[runs/edited.pbr]]\n\n![[runs/stopped.pbr]]\n\n![[runs/broken.pbr]]\n\n![[runs/none.pbr]]\n\n![[runs/matrix.pbr]]\n",
    "flows/motor.psf": FLOW,
    "runs/motor.pbr": await resultsFile({ source, guaranteed: true }),
    "runs/edited.pbr": await resultsFile({ source, guaranteed: true, edited: "Changed 3 values of motor.w" }),
    "runs/stopped.pbr": await resultsFile({ status: "stopped", app: "script" }),
    "runs/broken.pbr": "PK",
    // an element of an imported matrix: an id holds no square brackets
    "runs/matrix.pbr": await resultsFile({ signals: [{ id: "R(1,1)", name: "R[1,1]", unit: "m" }] }),
  };
  for (const [f, t] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(hub, f)), { recursive: true });
    fs.writeFileSync(path.join(hub, f), t);
  }
  fs.writeFileSync(
    bin,
    `#!/bin/sh\ncase "$1 $2" in\n  "app list") echo '[{"name":"simplicial","label":"Simplicial","installed":true,"opens":["psf"],"views":["pbr"]}]';;\n  *) echo '[]';;\nesac\n`,
    { mode: 0o755 },
  );
  const service = await pbrService(path.join(tmp, "pbr.sock"));
  const { browser, url, close } = await startApp(hub, { tmp, bin, sock: path.join(tmp, "control.sock") });
  try {
    const page: Page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
    const raws: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/raw")) raws.push(decodeURIComponent(r.url()));
    });
    await page.goto(url);
    await page.getByRole("treeitem", { name: /^a\.md/ }).click();
    await page.locator(".pm-doc > h1", { hasText: "Motor" }).waitFor();
    const card = (name: string) => page.getByRole("group", { name: `Embed ${name}`, exact: true });
    const head = async (name: string) => (await card(name).locator(".chd").innerText()).replace(/\s+/g, " ");
    const shoot = async (name: string, which: string) => {
      if (!shots) return;
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(400);
        await card(name).screenshot({ path: path.join(shots, `results-${which}-${scheme}.png`) });
      }
    };

    // the first view: its signal and no other, under what the file was made of
    const first = card("runs/motor.pbr");
    await first.locator(".pb-results-figure canvas").first().waitFor();
    assert.match(await first.locator(".pb-results-figure").innerText(), /Motor speed/);
    assert.doesNotMatch(await first.locator(".pb-results-figure").innerText(), /Command/);
    assert.match(
      await head("runs/motor.pbr"),
      /runs\/motor\.pbr results flows\/motor\.psf · Simplicial 0\.17\.0 · .*\d\d:\d\d guaranteed Open in Simplicial/,
    );
    assert.doesNotMatch(await head("runs/motor.pbr"), /stale/);
    await shoot("runs/motor.pbr", "first");

    // under the pointer an element is named as on its button
    const matrix = card("runs/matrix.pbr");
    await matrix.locator(".u-over").hover();
    const readout = matrix.getByLabel("Readout", { exact: true });
    await readout.waitFor();
    assert.match(await readout.innerText(), /R\[1,1\] /);
    assert.doesNotMatch(await readout.innerText(), /R\(1,1\)/);

    // a view by its name, in any case; one it hasn't: the ones it has
    await card("runs/motor.pbr#command").locator(".pb-results-figure canvas").first().waitFor();
    assert.match(await card("runs/motor.pbr#command").locator(".pb-results-figure").innerText(), /Command/);
    assert.doesNotMatch(await card("runs/motor.pbr#command").locator(".pb-results-figure").innerText(), /Motor speed/);
    assert.match(
      (await card("runs/motor.pbr#Nope").innerText()).replace(/\s+/g, " "),
      /runs\/motor\.pbr has no view “Nope”\. It has: Speed Command/,
    );

    // edited since the run: the plot's bar says so, and the head no more that it is guaranteed
    await card("runs/edited.pbr").getByRole("button", { name: "Edited", exact: true }).waitFor();
    assert.doesNotMatch(await head("runs/edited.pbr"), /guaranteed/);
    // stopped before its end, by a script: no app opens it
    await card("runs/stopped.pbr").locator(".pb-results-figure canvas").first().waitFor();
    assert.match(await head("runs/stopped.pbr"), /script · .* stopped/);
    await card("runs/stopped.pbr").getByRole("button", { name: "Open the file" }).waitFor();
    // one that is no results file says so, and one that isn't there is named
    await card("runs/broken.pbr").locator(".nudge").waitFor();
    assert.match(
      await card("runs/broken.pbr").innerText(),
      /Can't show runs\/broken\.pbr: it isn't a results file, or it is damaged\./,
    );
    await page.locator(".pm-doc").getByText("runs/none.pbr").first().waitFor();
    await shoot("runs/edited.pbr", "edited");

    // a click in the plot is the plot's: it picks nothing else to embed
    await first.locator(".pb-results-canvas").click();
    assert.equal(await page.locator(".embed-pick, [role=listbox]").count(), 0);

    // the source changes: every card of the file says it, the plot as it was
    await page.evaluate(() => {
      (window as any).kept = document.querySelector(".pb-results-figure canvas");
    });
    fs.writeFileSync(path.join(hub, "flows/motor.psf"), '{"flow":"motor","gain":2}\n');
    await first.getByText("stale · source changed").waitFor();
    await card("runs/motor.pbr#command").getByText("stale · source changed").waitFor();
    assert.ok(await page.evaluate(() => (window as any).kept.isConnected), "the plot was drawn anew");
    await shoot("runs/motor.pbr", "stale");
    // the run is made again: the card shows the new file
    fs.writeFileSync(
      path.join(hub, "runs/motor.pbr"),
      await resultsFile({ source: { path: "flows/motor.psf", text: '{"flow":"motor","gain":2}\n' }, status: "failed" }),
    );
    await first.locator(".pb-results-state.error", { hasText: "failed" }).waitFor();
    assert.doesNotMatch(await head("runs/motor.pbr"), /stale/);
    fs.rmSync(path.join(hub, "flows/motor.psf"));
    await first.getByText("source not here").waitFor();

    // in a tab of its own
    await page.getByRole("treeitem", { name: /^runs/ }).click();
    await page.getByRole("treeitem", { name: /^motor\.pbr/ }).click();
    await page.locator(".fileview .pb-results-figure canvas").first().waitFor();
    await page.locator(".fileview").getByRole("button", { name: "Open in Simplicial" }).waitFor();
    if (shots) await page.screenshot({ path: path.join(shots, "results-tab.png") });

    assert.deepEqual(raws, [], "the page fetches no results file itself");
    if (!process.env.PB_PBR)
      assert.deepEqual([...new Set(service.asked.filter((a) => a.startsWith("root")))], ["root read"]);
  } catch (e) {
    if (shots)
      for (const [i, c] of browser.contexts().entries())
        for (const p of c.pages())
          await p.screenshot({ path: path.join(shots, `results-failed-${i}.png`), fullPage: true }).catch(() => {});
    throw e;
  } finally {
    await close();
    await service.close();
  }
});
