// Every way into a callout, in a browser, with the saved file: `[!` at a line's start and its list of kinds, `[!tip]`
// typed to its end, and Insert callout from Ctrl K and the Note menu. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { readCode, spoken } from "../server/shareCode.ts";
import { CTRL, END, HOME, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const MOD = CTRL === "⌘" ? "Meta" : "Control";
async function setup(share = false) {
  const tmp = tempDir("mlc-callouts-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_callouts", name: "Furuta Lab" });
  const app = await startApp(hub, {
    tmp,
    ...(share && {
      share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false },
      args: ["--host-resolver-rules=MAP hub.test 127.0.0.2"],
    }),
  });
  const errors: string[] = [],
    file = (name: string) => path.join(hub, name);
  /** `name` with `text` in it, open in a window of its own. */
  const open = async (name: string, text: string) => {
    fs.writeFileSync(file(name), text);
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 860 } })).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${app.url}?open=${name}`);
    await page.locator(".pm-doc > *").first().waitFor();
    return page;
  };
  /** `run` with `name` holding `text` open; no error on the page after it. */
  const on = async (
    name: string,
    text: string,
    run: (page: Page, saved: (want: string) => Promise<void>) => unknown,
  ) => {
    const page = await open(name, text);
    await run(page, (want) => waitForFile(file(name), want));
    assert.deepEqual(errors, []);
  };
  return { ...app, hub, errors, file, open, on };
}
/** The caret at the end of the line that reads `words`. */
async function at(page: Page, words: string) {
  await page.locator(".pm-doc p, .pm-doc h1").getByText(words, { exact: true }).click();
  await page.keyboard.press(END);
}
/** The caret at the start of the note's one line. ProseMirror takes a jump to the note's very start within 200ms of
 *  the first focus for Chrome's own, and undoes it: the Home waits that out. */
async function atStart(page: Page) {
  await page.locator(".pm-doc p").click();
  await page.waitForTimeout(300);
  await page.keyboard.press(HOME);
}
/** An empty line under the line that reads `words`. */
async function newLine(page: Page, words = "start") {
  await at(page, words);
  await page.keyboard.press("Enter");
}
const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 15 });
const field = (page: Page) => page.getByPlaceholder("Type to filter kinds");
const rows = (page: Page) => page.locator(".search [role=option]");
/** The list's row that Enter takes. */
const chosen = (page: Page) => page.locator('.search [role=option][aria-selected="true"]');
const callouts = (page: Page) => page.locator(".pm-doc blockquote.pm-callout");
const kinds = (page: Page) => callouts(page).evaluateAll((all) => all.map((c) => c.getAttribute("data-callout")));
/** `[!` typed, and the list there. */
async function openList(page: Page) {
  await type(page, "[!");
  await field(page).waitFor();
}
/** The list gone and the note with the keys again. */
async function closed(page: Page) {
  await field(page).waitFor({ state: "detached" });
  await page.waitForFunction(() => document.activeElement?.classList.contains("pm-doc"));
}
/** Ctrl K, `words`, and its Insert callout run by Enter. */
async function ctrlK(page: Page, words = "add callout") {
  await page.keyboard.press(`${MOD}+k`);
  const search = page.getByRole("dialog", { name: "Search" });
  await search.locator("input").fill(words);
  await chosen(page).filter({ hasText: "Insert callout" }).waitFor();
  await page.keyboard.press("Enter");
  await field(page).waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute("placeholder") === "Type to filter kinds");
}
/** A slow computer from here on (editorKeys.test.ts): timers and React's own turns to draw come late. */
const slow = (page: Page) =>
  page.evaluate(() => {
    const soon = window.setTimeout.bind(window),
      post = MessagePort.prototype.postMessage;
    window.setTimeout = ((run: TimerHandler, ms = 0, ...args: unknown[]) =>
      soon(run, ms + 500, ...args)) as typeof window.setTimeout;
    MessagePort.prototype.postMessage = function (this: MessagePort, ...args: [unknown]) {
      soon(() => post.apply(this, args), 500);
    };
  });

const NAMES = "Note Abstract Info Todo Tip Success Question Warning Failure Danger Bug Example Quote".split(" ");

test("[! at a line's start lists the kinds; a name or another name narrows it; Enter or a click takes one", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    await t.on("a.md", "start\n", async (page, saved) => {
      await newLine(page);
      await openList(page);
      // the 13, each with its icon and name, in the order of the docs; the note keeps what was typed
      assert.deepEqual(
        await rows(page).evaluateAll((all) => all.map((r) => r.querySelector(".search-icon + span")?.textContent)),
        NAMES,
      );
      assert.equal(await page.locator(".search [role=option] .search-icon svg").count(), 13);
      assert.equal(await page.locator(".pm-doc p").nth(1).textContent(), "[!");
      await type(page, "hint");
      await chosen(page).filter({ hasText: "Tip" }).waitFor();
      await page.keyboard.press("Enter");
      await closed(page);
      assert.deepEqual(await kinds(page), ["tip"]);
      // the caret is in the title
      await type(page, "Warm water");
      await saved("start\n\n> [!tip] Warm water\n");
      // a click takes one too, after >
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await type(page, "between");
      await page.keyboard.press("Enter");
      await type(page, "> ");
      await openList(page);
      await rows(page).filter({ hasText: "Warning" }).click();
      await closed(page);
      await type(page, "Hot");
      await saved("start\n\n> [!tip] Warm water\n\nbetween\n\n> [!warning] Hot\n");
      assert.deepEqual(await kinds(page), ["tip", "warning"]);
    });
    // words that were on the line are the title
    await t.on("b.md", "Zero the sensor\n", async (page, saved) => {
      await atStart(page);
      await openList(page);
      await type(page, "bug");
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("> [!bug] Zero the sensor\n");
      await type(page, "Please ");
      await saved("> [!bug] Please Zero the sensor\n");
    });
  } finally {
    await t.close();
  }
});

test("[!tip] typed to its end is that callout without the list; an unknown word is a note", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    await t.on("a.md", "start\n", async (page, saved) => {
      await newLine(page);
      await type(page, "[!tip]");
      await closed(page);
      assert.deepEqual(await kinds(page), ["tip"]);
      await type(page, " Spaced");
      await saved("start\n\n> [!tip] Spaced\n");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      // the title typed right behind the mark: its space comes with it; a word is kept as typed
      await type(page, "[!Hint]Close");
      await saved("start\n\n> [!tip] Spaced\n\n> [!Hint] Close\n");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await type(page, "[!meeting]Monday");
      await saved("start\n\n> [!tip] Spaced\n\n> [!Hint] Close\n\n> [!meeting] Monday\n");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      // - right behind the mark folds, as in the file
      await type(page, "[!tip]-Shut");
      await saved("start\n\n> [!tip] Spaced\n\n> [!Hint] Close\n\n> [!meeting] Monday\n\n> [!tip]- Shut\n");
      assert.deepEqual(await kinds(page), ["tip", "tip", "note", "tip"]);
    });
    // at the start of a line with words, its space typed or not: one space
    await t.on("b.md", "Zero the sensor\n", async (page, saved) => {
      await atStart(page);
      await type(page, "[!tip] ");
      await saved("> [!tip] Zero the sensor\n");
    });
  } finally {
    await t.close();
  }
});

test("Esc, or a click elsewhere, closes the list and leaves what was typed as text", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    await t.on("a.md", "start\n", async (page, saved) => {
      await newLine(page);
      await openList(page);
      await type(page, "hi");
      await page.keyboard.press("Escape");
      await closed(page);
      await type(page, "gh five");
      await saved("start\n\n[!high five\n");
      assert.equal(await callouts(page).count(), 0);
      // after > the same
      await page.keyboard.press("Enter");
      await type(page, "> ");
      await openList(page);
      await type(page, "ti");
      await page.keyboard.press("Escape");
      await closed(page);
      await saved("start\n\n[!high five\n\n> [!ti\n");
      assert.equal(await callouts(page).count(), 0);
      // typed to its end after all: the callout
      await type(page, "p]");
      await saved("start\n\n[!high five\n\n> [!tip]\n");
      assert.deepEqual(await kinds(page), ["tip"]);
    });
    await t.on("b.md", "elsewhere\n\nstart\n", async (page, saved) => {
      await newLine(page);
      await openList(page);
      await type(page, "war");
      await page.locator(".pm-doc p").getByText("elsewhere", { exact: true }).click();
      await field(page).waitFor({ state: "detached" });
      await saved("elsewhere\n\nstart\n\n[!war\n");
      assert.equal(await callouts(page).count(), 0);
    });
  } finally {
    await t.close();
  }
});

test("Backspace right after, or one Ctrl Z, gives back what was typed", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    // taken from the list: the letters typed there too
    await t.on("a.md", "start\n", async (page, saved) => {
      await newLine(page);
      await openList(page);
      await type(page, "hin");
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("start\n\n> [!tip]\n");
      await page.keyboard.press("Backspace");
      await saved("start\n\n[!hin\n");
      assert.equal(await callouts(page).count(), 0);
    });
    await t.on("b.md", "start\n", async (page, saved) => {
      await newLine(page);
      await openList(page);
      await page.keyboard.press("Enter");
      await closed(page);
      await page.keyboard.press(`${MOD}+z`);
      await saved("start\n\n[!\n");
    });
    // typed whole: written \[, so it is read as the text it shows
    for (const back of ["Backspace", `${MOD}+z`])
      for (const [name, before] of [
        ["c.md", ""],
        ["d.md", "> "],
      ])
        await t.on(name, "start\n", async (page, saved) => {
          await newLine(page);
          await type(page, `${before}[!tip]`);
          await closed(page);
          assert.equal(await callouts(page).count(), 1);
          await page.keyboard.press(back);
          await saved(`start\n\n${before}\\[!tip]\n`);
          assert.equal(await callouts(page).count(), 0);
          await page.reload();
          await page.locator(".pm-doc p", { hasText: "[!tip]" }).waitFor();
          assert.equal(await callouts(page).count(), 0);
        });
    // with a title typed since, Ctrl Z takes the title first, then the callout; Backspace is the title's
    await t.on("e.md", "start\n", async (page, saved) => {
      await newLine(page);
      await type(page, "[!tip] Hot");
      await saved("start\n\n> [!tip] Hot\n");
      await page.keyboard.press("Backspace");
      await saved("start\n\n> [!tip] Ho\n");
      await page.keyboard.press(`${MOD}+z`);
      await page.keyboard.press(`${MOD}+z`);
      await page.waitForFunction(() => !document.querySelector(".pm-doc")!.textContent!.includes("H"));
      await saved("start\n\n> [!tip]\n");
      await page.keyboard.press(`${MOD}+z`);
      await saved("start\n\n\\[!tip]\n");
    });
  } finally {
    await t.close();
  }
});

test("a list item and a quote's line take it as they take #; code, a formula, a cell and a sentence don't", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    await t.on("a.md", "- one\n", async (page, saved) => {
      await newLine(page, "one");
      await type(page, "[!tip]In a list");
      await saved("- one\n- > [!tip] In a list\n");
    });
    await t.on("b.md", "> said\n", async (page, saved) => {
      await newLine(page, "said");
      await openList(page);
      await type(page, "bug");
      await page.keyboard.press("Enter");
      await closed(page);
      await type(page, "In");
      await saved("> said\n>\n> > [!bug] In\n");
    });
    // where the letters are only letters: no list, no callout
    const no = async (page: Page, what: string) => {
      await type(page, "[!");
      await page.waitForTimeout(300);
      assert.equal(await field(page).count(), 0, what);
      await type(page, "tip]");
      await page.waitForTimeout(100);
      assert.equal(await callouts(page).count(), 0, what);
    };
    await t.on("c.md", "start\n", async (page, saved) => {
      await at(page, "start");
      await type(page, " and ");
      await no(page, "in a sentence");
      await page.keyboard.press("Enter");
      await type(page, "[] ");
      await no(page, "in a to-do, as #");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await type(page, "## ");
      await no(page, "a heading's start");
      await page.keyboard.press("Enter");
      await type(page, "`");
      await no(page, "inline code");
      await page.keyboard.press("Enter");
      await type(page, "a");
      await page.keyboard.press("Shift+Enter");
      await no(page, "a line's middle, after a line break");
      await saved("start and [!tip]\n\n- [ ] [!tip]\n\n## [!tip]\n\n`[!tip]`\n\na\\\n[!tip]\n");
      await page.keyboard.press("Enter");
      await type(page, "```");
      await no(page, "a code block");
      await saved("start and [!tip]\n\n- [ ] [!tip]\n\n## [!tip]\n\n`[!tip]`\n\na\\\n[!tip]\n\n```\n[!tip]\n```\n");
    });
    const table = "| A | B |\n| - | - |\n| c | d |\n";
    await t.on("d.md", `${table}\nstart\n`, async (page, saved) => {
      await page.locator(".pm-doc td", { hasText: "c" }).click();
      await page.keyboard.press(HOME);
      await no(page, "a table's cell");
      await saved("| A       | B   |\n| ------- | --- |\n| [!tip]c | d   |\n\nstart\n");
      // a formula: inline, its popover's field; a block, its LaTeX
      await newLine(page);
      await type(page, "$[!tip]");
      assert.equal(await field(page).count(), 0, "a formula");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await type(page, "/equation");
      await page.keyboard.press("Enter");
      await no(page, "a formula's block");
      assert.equal(await callouts(page).count(), 0);
    });
  } finally {
    await t.close();
  }
});

test("typed without a pause, it all goes into the list and the title", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    await t.on("a.md", "start\n", async (page, saved) => {
      await newLine(page);
      await slow(page);
      // no pause between the keys
      await page.keyboard.type("[!hint");
      await page.keyboard.press("Enter");
      await page.keyboard.type("Fast");
      await saved("start\n\n> [!tip] Fast\n");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await page.keyboard.type("[!bug]Faster");
      await saved("start\n\n> [!tip] Fast\n\n> [!bug] Faster\n");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await page.keyboard.type("[!qu");
      await page.keyboard.press("Escape");
      await page.keyboard.type("ick");
      await saved("start\n\n> [!tip] Fast\n\n> [!bug] Faster\n\n[!quick\n");
    });
  } finally {
    await t.close();
  }
});

test("Ctrl K has Insert callout, at the caret with the list of kinds; one Ctrl Z takes it away", {
  skip,
  timeout: 90_000,
}, async () => {
  const t = await setup();
  try {
    const was = "start\n\nwords\n\nlast\n";
    await t.on("a.md", was, async (page, saved) => {
      // found by "add callout" and by each kind's name
      await at(page, "words");
      await page.keyboard.press(`${MOD}+k`);
      const search = page.getByRole("dialog", { name: "Search" });
      for (const q of ["callout", "insert callout", ...NAMES.map((n) => n.toLowerCase())]) {
        await search.locator("input").fill(q);
        await search.getByRole("option", { name: /Insert callout/ }).waitFor();
      }
      await page.keyboard.press("Escape");
      await search.waitFor({ state: "detached" });
      // on a line with words: under it
      await at(page, "words");
      await ctrlK(page);
      assert.equal(await rows(page).count(), 13);
      assert.deepEqual(await kinds(page), ["note"]);
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("start\n\nwords\n\n> [!note]\n\nlast\n");
      await page.keyboard.press(`${MOD}+z`);
      await saved(was);
      // another kind, its title typed; one Ctrl Z right after takes all of it
      await ctrlK(page);
      await type(page, "warn");
      await page.keyboard.press("Enter");
      await closed(page);
      assert.deepEqual(await kinds(page), ["warning"]);
      await page.keyboard.press(`${MOD}+z`);
      await saved(was);
      assert.equal(await callouts(page).count(), 0);
      await ctrlK(page);
      await type(page, "hint");
      await page.keyboard.press("Enter");
      await closed(page);
      await type(page, "Look");
      await saved("start\n\nwords\n\n> [!tip] Look\n\nlast\n");
      // on an empty line: the line becomes it. Esc keeps it, a note
      await newLine(page, "last");
      await ctrlK(page);
      await type(page, "zz");
      await page.keyboard.press("Escape");
      await closed(page);
      await type(page, "Kept");
      await saved("start\n\nwords\n\n> [!tip] Look\n\nlast\n\n> [!note] Kept\n");
      // a kind typed to its end in the field
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      await ctrlK(page);
      await type(page, "quote]");
      await closed(page);
      await type(page, "Said");
      await saved("start\n\nwords\n\n> [!tip] Look\n\nlast\n\n> [!note] Kept\n\n> [!quote] Said\n");
    });
  } finally {
    await t.close();
  }
});

test("with lines chosen, Insert callout takes them into one", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    const was = "one\n\ntwo\n\nthree\n";
    await t.on("a.md", was, async (page, saved) => {
      // blocks chosen
      await at(page, "one");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Shift+ArrowDown");
      await ctrlK(page);
      await type(page, "tip");
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("> [!tip]\n> one\n>\n> two\n\nthree\n");
      await page.keyboard.press(`${MOD}+z`);
      await saved(was);
      // text chosen across two lines
      await page.locator(".pm-doc p").getByText("two", { exact: true }).click();
      await page.keyboard.press(HOME);
      await page.keyboard.press("Shift+ArrowDown");
      await page.keyboard.press(`Shift+${END}`);
      await ctrlK(page);
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("one\n\n> [!note]\n> two\n>\n> three\n");
      // the title is where the caret is
      await type(page, "Both");
      await saved("one\n\n> [!note] Both\n> two\n>\n> three\n");
    });
    // a list, a heading and a quote become the body; code stays as it is, as Turn into leaves it
    await t.on("b.md", "- a\n- b\n\n## head\n\n> said\n", async (page, saved) => {
      await at(page, "said");
      await page.keyboard.press(`${MOD}+a`);
      await page.keyboard.press(`${MOD}+a`);
      await ctrlK(page);
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("> [!note]\n>\n> - a\n> - b\n>\n> ## head\n\n> [!note]\n> said\n");
    });
  } finally {
    await t.close();
  }
});

test("the Note menu has it too, and a callout's kind has no menu of its own", { skip, timeout: 90_000 }, async () => {
  const t = await setup();
  try {
    await t.on("a.md", "start\n\n> [!tip] Old\n", async (page, saved) => {
      await at(page, "start");
      await page.locator(".pm-doc p", { hasText: "start" }).click({ button: "right" });
      await page.locator(".pop-float").getByRole("menuitem", { name: "Insert callout" }).click();
      await field(page).waitFor();
      await page.waitForFunction(() => document.activeElement?.getAttribute("placeholder") === "Type to filter kinds");
      await type(page, "done");
      await page.keyboard.press("Enter");
      await closed(page);
      await saved("start\n\n> [!success]\n\n> [!tip] Old\n");
    });
  } finally {
    await t.close();
  }
});

test("in a shared hub the same, and the list keeps its place while another person types above", {
  skip: skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it"),
  timeout: 90_000,
}, async () => {
  const t = await setup(true);
  try {
    const own = await t.open("a.md", "# Shared\n\nfirst\n\nlast\n"),
      url = t.share!.urls()[0],
      ada = await (await t.browser.newContext()).newPage();
    ada.on("pageerror", (e) => t.errors.push(String(e)));
    await ada.goto(url);
    await ada.getByLabel("Your name").fill("Ada");
    await ada.getByLabel("Code").fill(spoken(readCode(t.hub)!));
    await ada.getByRole("button", { name: "Open the hub" }).click();
    await ada.locator("header.bar").waitFor();
    await ada.goto(`${url}?open=a.md`);
    await newLine(ada, "last");
    await openList(ada);
    await at(own, "first");
    await type(own, " and more");
    await ada.locator(".pm-doc p").getByText("first and more", { exact: true }).waitFor();
    await type(ada, "tip");
    await ada.keyboard.press("Enter");
    await closed(ada);
    await type(ada, "Hers");
    await own.locator(".pm-doc .pm-callout").waitFor();
    await waitForFile(t.file("a.md"), "# Shared\n\nfirst and more\n\nlast\n\n> [!tip] Hers\n");
    // Insert callout, a kind picked after the other's typing: her one Ctrl Z takes her callout, not their words
    await ada.keyboard.press("Enter");
    await ada.keyboard.press("Enter");
    await ctrlK(ada);
    await type(own, " still");
    await ada.locator(".pm-doc p").getByText("first and more still", { exact: true }).waitFor();
    await type(ada, "bug");
    await ada.keyboard.press("Enter");
    await closed(ada);
    await waitForFile(t.file("a.md"), "# Shared\n\nfirst and more still\n\nlast\n\n> [!tip] Hers\n\n> [!bug]\n");
    await ada.keyboard.press(`${MOD}+z`);
    await waitForFile(t.file("a.md"), (s) => s.includes("first and more still") && !s.includes("[!bug]"));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
