// End to end in a browser: in Blocks, Run is offered where the server finds a cell, and nowhere else (the rule is
// shared/cells.ts's; cells.test.ts has each place). A code block in another place keeps its colours. Needs the built
// page and a Chrome, as blocks.test.ts. PB_SHOTS=<dir> keeps screenshots, light and dark.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const NOTE = `# Where a cell stands

\`\`\`julia
a = 1 # at the start of its line
\`\`\`

  \`\`\`julia
  b = 2 # indented
  \`\`\`

- In a list:

  \`\`\`julia
  c = 3 # in a list
  \`\`\`

> In a quote:
>
> \`\`\`julia
> d = 4 # in a quote
> \`\`\`
`;

test("Blocks: Run is on the cells the server finds, and on no other code block", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-run-cells-"),
    hub = path.join(tmp, "hub"),
    file = path.join(hub, "notes", "cells.md"),
    shots = process.env.PB_SHOTS;
  makeHub(hub, { id: "h_runcells", name: "Furuta Lab" });
  fs.mkdirSync(path.join(hub, "notes"));
  fs.writeFileSync(file, NOTE);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${url}?open=notes/cells.md&mode=blocks`);
    const blocks = page.locator(".pm-doc .pm-code");
    await blocks.first().getByRole("button", { name: "Run" }).waitFor();
    await page.waitForTimeout(600);
    if (shots)
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(500);
        await page.locator(".pm-doc").screenshot({ path: path.join(shots, `run-cells-${scheme}.png`) });
      }
    const runs = () =>
      blocks.evaluateAll((all) =>
        all.map((b) => [...b.querySelectorAll(".pm-code-out button")].some((k) => k.textContent?.trim() === "Run")),
      );
    assert.deepEqual(await runs(), [true, false, false, false]);
    for (let i = 0; i < 4; i++)
      assert.ok(await blocks.nth(i).locator(".pm-code-src span").count(), `block ${i + 1} has its colours`);
    assert.equal(fs.readFileSync(file, "utf8"), NOTE, "looking changes nothing");

    // the indented block, edited, is written at the start of its line: the server has a cell there, and Run comes
    await blocks.nth(1).locator(".pm-code-src").click();
    await page.keyboard.press(END);
    await page.keyboard.type("!");
    await waitForFile(file, NOTE.replace("  ```julia\n  b = 2 # indented\n  ```", "```julia\nb = 2 # indented!\n```"));
    await blocks.nth(1).getByRole("button", { name: "Run" }).waitFor();
    assert.deepEqual(await runs(), [true, true, false, false]);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
