// Who a History or Versions row is by: their disc (the top bar's own, in their colour), then their name; a small file in
// a square for changes made outside Malachite. The browser part needs the built page (npm run build) and a Chrome or
// Chromium: set CHROME, or have one where Linux keeps it. Skipped without either.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator } from "playwright-core";
import { CLOSED_CHANGES, History } from "../server/history.ts";
import { Hub } from "../server/hub.ts";
import { readCode, spoken } from "../server/shareCode.ts";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const NAME = "hub.test";
const here = skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it");

/** A row's person: the letters on the disc, its colour, and the name beside it. */
const who = (row: Locator) =>
  row.locator(".rowby").evaluate((e) => {
    const disc = e.querySelector(".pb-person") as HTMLElement;
    return {
      letters: disc.textContent,
      color: disc.style.getPropertyValue("--person"),
      filled: disc.classList.contains("here"),
      // the name is read out once: the disc is for the eye only
      silent: !!disc.closest('[aria-hidden="true"]'),
      name: e.querySelector("em")!.textContent,
    };
  });

test("a row has the person's disc before the name, in the top bar's colour, and keeps it when they are gone", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("mlc-rows-");
  const hub = makeHub(path.join(tmp, "hub"), { id: "h_furuta", name: "Furuta Lab" });
  const file = path.join(hub, "a.md");
  fs.writeFileSync(file, "# Balance test\n\nalpha line\n\nbeta line\n");
  const app = await startApp(hub, {
    tmp,
    share: { at: [{ ip: "127.0.0.2", name: NAME }], cells: false },
    args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`],
  });
  try {
    const url = app.share!.urls()[0];
    const person = async (name: string) => {
      const page = await (await app.browser.newContext()).newPage();
      await page.goto(url);
      await page.getByLabel("Your name").fill(name);
      await page.getByLabel("Code").fill(spoken(readCode(hub)!));
      await page.getByRole("button", { name: "Open the hub" }).click();
      await page.locator("header.bar").waitFor();
      await page.goto(`${url}?open=a.md`);
      await page.locator(".pm-doc").getByText("beta line").waitFor();
      return page;
    };
    const a = await person("Ada"),
      b = await person("Grace");
    for (const [page, line, words] of [
      [a, "alpha line", " from Ada"],
      [b, "beta line", " from Grace"],
    ] as const) {
      await page.locator(".pm-doc").getByText(line).click();
      await page.keyboard.press(END);
      await page.keyboard.type(words);
      await waitForFile(file, (s) => s.includes(line + words));
    }
    const top = a.locator('header.bar .pb-person[aria-label^="Grace"]');
    await top.waitFor();
    const color = await top.evaluate((e) => (e as HTMLElement).style.getPropertyValue("--person"));
    await b.context().close(); // she is gone: her rows look as before
    await a.evaluate(() =>
      fetch("/api/versions/checkpoint", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    await a.reload();
    const panel = a.locator('.panel[aria-label="Links"]');
    const grace = { letters: "G", color, filled: true, silent: true, name: "Grace" };
    const version = panel.locator(".ver").filter({ hasText: "Grace" }).first(),
      line = panel.locator(".lev > span").filter({ hasText: "Grace" }).first();
    await version.waitFor();
    assert.deepEqual(await who(version), grace);
    assert.deepEqual(await who(line), grace);
    await panel.getByRole("radio", { name: "Whole hub" }).click();
    await panel.getByText("The whole hub is restored only on the computer that shares it.").waitFor();
    assert.deepEqual(await who(version), grace);
    // Ada's own rows, and hers is another colour
    const ada = await who(panel.locator(".ver").filter({ hasText: "Ada" }).first());
    assert.deepEqual([ada.letters, ada.name, ada.color !== color], ["A", "Ada", true]);
  } finally {
    await app.close();
  }
});

test("changes made outside Malachite have a file in a square, a sign-in's colour stays with its version", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("mlc-outside-");
  const dir = makeHub(path.join(tmp, "hub"), { id: "h_furuta", name: "Furuta Lab" });
  const file = path.join(dir, "a.md");
  const was = process.env.PAPERBOAT_HOME;
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  let author: string;
  try {
    const hub = new Hub(dir),
      history = new History(hub);
    author = hub.author;
    const version = (text: string, ...by: Parameters<History["save"]>) => {
      fs.writeFileSync(file, `# Balance test\n\n${text}\n`);
      assert.ok(history.save(...by));
    };
    version("one");
    version("two", undefined, { name: "Nina", guest: "n1", color: 4 });
    version("three", CLOSED_CHANGES);
    assert.deepEqual(
      history.versions("a.md").map((v) => [v.what, v.author, v.color, v.outside]),
      [
        ["Edited", author, undefined, true],
        ["Edited", "Nina", 4, undefined],
        ["Added", author, undefined, undefined],
      ],
    );
  } finally {
    if (was === undefined) delete process.env.PAPERBOAT_HOME;
    else process.env.PAPERBOAT_HOME = was;
  }
  const app = await startApp(dir, { tmp });
  try {
    const page = await app.browser.newPage();
    await page.goto(`${app.url}?open=a.md`);
    const panel = page.locator('.panel[aria-label="Links"]'),
      rows = panel.locator(".ver");
    await rows.nth(2).waitFor();
    for (const list of ["This note", "Whole hub"]) {
      await panel.getByRole("radio", { name: list }).click();
      await rows.nth(2).waitFor();
      assert.equal(await rows.nth(0).getByRole("img", { name: "Outside Malachite" }).count(), 1, list);
      assert.equal(await rows.nth(0).locator(".rowby").count(), 0, list);
      // kept in the version: nobody is signed in here, and nothing else says Nina's colour
      assert.deepEqual(await who(rows.nth(1)), {
        letters: "N",
        color: "var(--person-4)",
        filled: true,
        silent: true,
        name: "Nina",
      });
      const own = await who(rows.nth(2));
      assert.deepEqual([own.name, own.letters, own.color], [author, author[0].toUpperCase(), "var(--person-1)"]);
    }
  } finally {
    await app.close();
  }
});
