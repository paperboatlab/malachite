// Ctrl K and the "/" menu in the built page: what Ctrl K starts with, also what was used lately, a command found by another word than its name, why
// one can't run, Search… first in Help; and "/" finds a kind of block by another word and inserts it. The words
// themselves: searchWords.test.ts. Needs the built page and a Chrome, as keys.test.ts. PB_SHOTS=<dir> keeps pictures.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fakeDaemon } from "./fakes.ts";
import { standInCli } from "./standIn.ts";
import { makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const NOTE = "---\ntags: [tank]\n---\n\n# Tank fill\n\nThe level against the time.\n\nx\n";

test("Ctrl K finds a command by another word and says why one can't run; / finds a block and inserts it", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-search-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_search", name: "Furuta Lab" });
  fs.writeFileSync(path.join(hub, "Tank fill.md"), NOTE);
  fs.writeFileSync(path.join(hub, "Lab log.md"), "# Lab log\n\nNothing yet.\n");
  const sock = path.join(tmp, "control.sock"),
    daemon = fakeDaemon(sock, tmp, { calls: [] }); // the computer's runtimes, for the cell it inserts
  const { browser, url, close } = await startApp(hub, { tmp, bin: standInCli(tmp), sock });
  const shots = process.env.PB_SHOTS;
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const shoot = async (name: string) => {
      if (!shots) return;
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(shots, `mal-${name}-${scheme}.png`) });
      }
      await page.emulateMedia({ colorScheme: "light" });
    };
    const field = page.getByRole("combobox"),
      rows = page.locator("#pb-search-list [role=option]"),
      // each row's name, without the word that found it or the detail beside it
      names = () =>
        rows.evaluateAll((els) =>
          els.map((e) => {
            const name = e.children[1].cloneNode(true) as Element;
            for (const s of name.querySelectorAll("small")) s.remove();
            return name.textContent!.trim();
          }),
        ),
      // the names of the rows under a heading
      under = (heading: string) =>
        page.locator("#pb-search-list").evaluate((list, heading) => {
          const out: string[] = [];
          let on = false;
          for (const e of list.querySelectorAll(".search-group, [role=option]"))
            if (e.matches(".search-group")) on = e.textContent === heading;
            else if (on) out.push(e.children[1].firstChild!.textContent!.trim());
          return out;
        }, heading);

    await page.goto(url);
    await page.getByRole("treeitem", { name: /^Tank fill/ }).click();
    await page.locator(".pm-doc", { hasText: "The level against the time." }).waitFor();

    await page.keyboard.press("ControlOrMeta+k");
    await field.waitFor();
    assert.deepEqual(await names(), ["New note", "Insert Julia cell", "Open in reader", "Malachite docs"]);
    await shoot("first");
    await field.fill("delete note");
    assert.equal((await names())[0], "Move to trash");
    await page.getByText("It can be put back from the trash.").waitFor();
    await shoot("delete-note");
    // the note has no cells: Run all cells is there, greyed, and says so
    await field.fill("run notebook");
    assert.equal((await names())[0], "Run all cells");
    await page.getByText("the note has no cells").waitFor();
    await shoot("run-notebook");
    // the File menu's commands have the kit's words
    await field.fill("duplicate");
    assert.equal((await names())[0], "Save as…");
    await field.fill("close tab");
    assert.equal((await names())[0], "Close file");
    // what was chosen comes back, also in a window opened anew
    await field.fill("graph");
    const [used] = await names();
    await page.keyboard.press("Enter");
    await field.waitFor({ state: "detached" });
    await page.goto(url);
    await page.getByRole("treeitem", { name: /^Tank fill/ }).click();
    await page.locator(".pm-doc", { hasText: "The level against the time." }).waitFor();
    await page.keyboard.press("ControlOrMeta+k");
    await field.waitFor();
    assert.deepEqual(await under("Lately"), [used]);
    await shoot("lately");
    await page.keyboard.press("Escape");

    await page.getByRole("menuitem", { name: "Help", exact: true }).click();
    assert.match(await page.getByRole("menu").last().getByRole("menuitem").first().innerText(), /^Search…/);
    await page.keyboard.press("Escape");

    await page.locator(".pm-doc p", { hasText: /^x$/ }).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" /");
    await page.locator(".search.line .search-field").waitFor();
    await shoot("slash");
    await field.fill("checkbox");
    assert.equal((await names())[0], "To-do");
    await shoot("slash-checkbox");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Empty the tank");
    await waitForFile(path.join(hub, "Tank fill.md"), (s: string) => /- \[ \] .*Empty the tank/.test(s), 10_000);
    assert.deepEqual(errors, []);
  } finally {
    await close();
    daemon.close();
  }
});
