// F1 in the page (paperboat-ui docs/export.md): the docs window, on the docs the build made of docs/ (dist/docs). With
// the focus in a panel, a page or a dialog it comes to that one's page and heading, and with nothing that has one it
// shows or hides; a message's Learn more, Help › Malachite docs and Ctrl K's pages of the guide open it too, as does F1
// in Read mode. It never goes to a website: no new window opens and nothing is asked of another host. Needs the built
// page (npm run build) and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { standInCli } from "./standIn.ts";
import { skip, startApp, tempDir } from "./browser.ts";

const exported = (file: string) =>
  JSON.parse(fs.readFileSync(new URL(`../dist/docs/reader/${file}`, import.meta.url), "utf8"));
/** Where the docs window stands for a help id: the page and heading the build's export gives it. */
const place = (id: string) => {
  const at = exported("help.json").help[id] as string | undefined;
  assert.ok(at, `the export documents ${id}`);
  const [page, heading] = at.split("#");
  return `/docs/${page}.html${heading ? `#${heading}` : ""}`;
};

/** Waits until the docs window is open at `where`, its page loaded and in the app's colours. */
const stands = (page: Page, where: string) =>
  page
    .waitForFunction((where) => {
      const w = document.querySelector(".pb-docs-window"),
        f = w?.querySelector<HTMLIFrameElement>(".pb-docs-frame");
      if (!w || w.classList.contains("closed") || !f?.contentDocument?.getElementById("pb-app-look")) return false;
      return f.contentWindow!.location.pathname + f.contentWindow!.location.hash === where;
    }, where)
    .catch(async (e) => {
      const at = await page.evaluate(
        () => document.querySelector<HTMLIFrameElement>(".pb-docs-frame")?.contentWindow?.location.href,
      );
      throw new Error(`the docs window at ${where}; its frame is at ${at}\n${e.message}`);
    });
const closed = (page: Page) => page.locator(".pb-docs-window.closed").waitFor({ state: "attached" });
/** F1 with the keys in the window's own page, where its opening put them: it closes. */
const shut = async (page: Page) => {
  await page.keyboard.press("F1");
  await closed(page);
};

test("F1: the docs window at the focused panel or dialog's page; Learn more, the Help menu and Ctrl K", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-f1-");
  const hub = path.join(tmp, "hub");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat", "hub.toml"), 'id = "h_f1test"\nname = "f1"\nschema = 3\n');
  fs.writeFileSync(path.join(hub, "pump.md"), "# Pump\n\nThe rate is 42.\n");
  const { browser, url, close } = await startApp(hub, { tmp, bin: standInCli(tmp, []) });
  try {
    const context = await browser.newContext();
    const asked: string[] = [];
    context.on("request", (r) => asked.push(r.url()));
    const page = await context.newPage();
    // a new window would be a website: what asks for one is written down
    await page.addInitScript(() => {
      (window as any).opened = [];
      window.open = ((u: string) => {
        (window as any).opened.push(String(u));
        return null;
      }) as typeof window.open;
    });
    await page.goto(url);
    const item = page.getByRole("treeitem", { name: /^pump/ }).first();

    // no Help or Docs key at the window's edge or in the bar; F1 with nothing focused shows the docs' first page
    const rail = page.getByRole("navigation", { name: "Malachite pages" });
    await rail.getByRole("button", { name: /^Settings/ }).waitFor();
    assert.equal(await page.getByRole("button", { name: /^(Help|Docs)$/ }).count(), 0, "no key for the docs");
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true, "nothing has the focus");
    await page.keyboard.press("F1");
    await stands(page, `/docs/${exported("contents.json").contents.root.id}.html`);
    await shut(page);

    // the Files panel
    await item.focus();
    await page.keyboard.press("F1");
    await stands(page, place("malachite.panel.files"));
    await shut(page);

    // the note
    await item.click();
    await page.locator(".pm-doc", { hasText: "The rate is 42" }).click();
    await page.keyboard.press("F1");
    await stands(page, place("malachite.panel.note"));
    await shut(page);

    // a dialog: Settings (Ctrl ,), over the note that had the focus; closing the docs gives the dialog its keys back
    await page.keyboard.press("ControlOrMeta+Comma");
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.waitFor();
    await settings.locator("button").first().focus();
    await page.keyboard.press("F1");
    await stands(page, place("malachite.dialog.settings"));
    await shut(page);
    // Settings › Shortcuts says what F1 does
    await settings.getByRole("button", { name: "Shortcuts" }).click();
    const f1Row = page.locator(".key-row", { has: page.locator("kbd", { hasText: /^F1$/ }) });
    assert.match(await f1Row.innerText(), /at the page of the panel or dialog with the focus/);
    await page.keyboard.press("Escape");
    await settings.waitFor({ state: "detached" });

    // Ctrl K, the kit's Search
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.locator("[role=dialog] input, [role=combobox]").first();
    await box.waitFor();
    await box.focus();
    await page.keyboard.press("F1");
    await stands(page, place("malachite.dialog.search"));
    await shut(page);
    // its row of a page of the guide opens the window at that page
    await box.fill("troubleshooting");
    await page.getByRole("option", { name: /^Troubleshooting/ }).click();
    await stands(page, "/docs/troubleshooting.html");
    await shut(page);

    // Help › Malachite docs: the window where it was left
    await page
      .getByRole("button", { name: "Help", exact: true })
      .or(page.getByRole("menuitem", { name: "Help" }))
      .click();
    await page.getByRole("menuitem", { name: /^Malachite docs/ }).click();
    await stands(page, "/docs/troubleshooting.html");
    await shut(page);

    // an AskDialog (Rename, F2 in Files), and a refusal from the server: its toast's Learn more is its message's page
    await item.focus();
    await page.keyboard.press("F2");
    const ask = page.getByRole("dialog", { name: "Rename" });
    await ask.waitFor();
    await ask.locator("input").focus();
    await page.keyboard.press("F1");
    await stands(page, place("malachite.dialog.rename"));
    await shut(page);
    await ask.locator("input").fill("../outside.md");
    await page.keyboard.press("Enter");
    const more = page.locator(".toast", { hasText: "outside the hub" }).locator("button.toast-more");
    await more.click();
    await stands(page, place("malachite.msg.outside-hub"));
    await shut(page);

    // a kit toast (Files' undo history: the rename) has Learn more too: its message's page of the export, with the
    // reader's bar, so Contents leads on from it to the rest of the docs
    if (await ask.isVisible()) await page.keyboard.press("Escape");
    await item.focus();
    await page.keyboard.press("F2");
    await ask.waitFor();
    await ask.locator("input").fill("pumps.md");
    await page.keyboard.press("Enter");
    await page
      .locator(".toast", { hasText: /Renamed pump\.md to pumps\.md/ })
      .locator("button.toast-more")
      .click();
    await stands(page, "/docs/help/kit.msg.renamed.html");
    const shown = page.frameLocator(".pb-docs-frame");
    await shown.getByRole("heading", { name: "Renamed the old name to the new name" }).waitFor();
    // the path above the page: its first parts go where it doesn't fit the window, the page's name stays
    const whole = `${exported("contents.json").contents.root.title} / Messages / Renamed the old name to the new name`,
      trail = await shown.locator(".pb-reader-trail").innerText();
    assert.ok(whole.endsWith(trail) && trail.endsWith("Renamed the old name to the new name"), trail);
    await shown.getByRole("button", { name: "Contents" }).click();
    await shown.getByRole("navigation", { name: "Contents" }).getByRole("button", { name: "Troubleshooting" }).click();
    await stands(page, "/docs/troubleshooting.html");
    await shut(page);

    // Read mode: F1 opens the same docs at the reader's page of them
    await page.goto(`${url}reader/`);
    await page.locator(".pb-reader .bar button").first().focus();
    await page.keyboard.press("F1");
    await stands(page, place("malachite.page.reader"));
    await shut(page);

    assert.deepEqual(await page.evaluate(() => (window as any).opened), [], "no new window");
    const origin = new URL(url).origin;
    assert.deepEqual(
      asked.filter((u) => !u.startsWith(`${origin}/`) && !u.startsWith("data:") && !u.startsWith("blob:")),
      [],
      "nothing from another host",
    );

    // a copy without docs (a build that made none): it says how to make them, with the keyboard shortcuts under it
    const bare = await context.newPage();
    await bare.route("**/docs/**", (r) => r.fulfill({ status: 404 }));
    await bare.goto(url);
    await bare
      .getByRole("treeitem", { name: /^pumps/ })
      .first()
      .waitFor();
    await bare.keyboard.press("F1");
    const docs = bare.locator(".pb-docs-window");
    await docs.getByRole("alert").waitFor();
    assert.match(await docs.getByRole("alert").innerText(), /This copy has no docs\.\s*Make them with npm run build\./);
    await docs.getByRole("button", { name: "Keyboard shortcuts" }).click();
    await bare.getByRole("dialog", { name: "Settings" }).locator(".key-row").first().waitFor();
    await closed(bare);
  } finally {
    await close();
  }
});
