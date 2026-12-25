// A card's ⋯, shown at its corner while the pointer is on it, leaves the keys of the card's header clear: Open in Julix
// stays whole. A stand-in CLI that has Julix, and a results file Julix made (test/pbr.ts). Needs the built page and a
// Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp, tempDir } from "./browser.ts";
import { pbrService, resultsFile } from "./pbr.ts";

test("a card's ⋯ covers no part of Open in Julix", { skip, timeout: 90_000 }, async () => {
  const tmp = tempDir("mlc-cardmenu-");
  const hub = path.join(tmp, "hub"),
    bin = path.join(tmp, "paperboat");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h_cardmenu"\nname = "cardmenu"\nschema = 3\n');
  fs.writeFileSync(path.join(hub, "step.pbr"), await resultsFile({ app: "julix" }));
  fs.writeFileSync(path.join(hub, "tank.md"), "# Tank\n\n![[step.pbr]]\n\nEnd.\n");
  fs.writeFileSync(
    bin,
    `#!/bin/sh\ncase "$1 $2" in\n  "app list") echo '[{"name":"julix","label":"Julix","installed":true,"opens":["jl"],"views":["pbr"]}]';;\n  *) echo '[]';;\nesac\n`,
    { mode: 0o755 },
  );
  const service = await pbrService(path.join(tmp, "pbr.sock"));
  const { browser, url, close } = await startApp(hub, { tmp, bin, sock: path.join(tmp, "control.sock") });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    await page.goto(`${url}?open=tank.md`);
    const card = page.getByRole("group", { name: "Embed step.pbr", exact: true });
    const open = card.getByRole("button", { name: "Open in Julix" });
    await open.waitFor();
    await card.locator("svg").first().waitFor();
    await card.hover();
    const menu = page.locator(".pm-doc .pm-embed .pm-eacts button");
    await menu.waitFor();
    const a = (await open.boundingBox())!,
      b = (await menu.boundingBox())!;
    assert.ok(a.x + a.width <= b.x || b.y + b.height <= a.y, `${JSON.stringify(a)} under ${JSON.stringify(b)}`);
    if (process.env.PB_SHOTS)
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(500);
        await card.hover();
        await card.locator(".chd").screenshot({ path: path.join(process.env.PB_SHOTS, `card-${scheme}.png`) });
      }
  } finally {
    await close();
    await service.close();
  }
});
