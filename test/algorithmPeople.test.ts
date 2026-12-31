// Two people in one algorithm block (client/editor/algorithmCard.tsx, malachite#718), each in a browser of their own on
// a shared hub: both in one field, one in the card and one in the text, one who takes the step away that the other types
// in, one who moves it, a character being put together while the other writes beside it, and undo on each side; and each
// sees where the other writes. Needs the build and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { readCode, spoken } from "../server/shareCode.ts";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const MOD = process.platform === "darwin" ? "Meta" : "Control";
const here = skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it");
const STEPS = `Algorithm: Bisection
Input: a function f

while b - a > tol
  c <- (a + b) / 2
  if f(a) * f(c) < 0
    b <- c
return c`;
const note = (steps: string) => `# Shared\n\nBefore it.\n\n\`\`\`algorithm\n${steps}\n\`\`\`\n\nAfter it.\n`;

/** Ada and Grace, signed in, with the note open. */
async function people(steps = STEPS) {
  const tmp = tempDir("mlc-algorithm-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_shared", name: "lab" }),
    file = path.join(hub, "a.md");
  fs.writeFileSync(file, note(steps));
  const app = await startApp(hub, {
      tmp,
      share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false },
      args: ["--host-resolver-rules=MAP hub.test 127.0.0.2"],
    }),
    url = app.share!.urls()[0],
    errors: string[] = [];
  const person = async (name: string, late = 0) => {
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    // what is typed in this window reaches the others later
    await page.addInitScript((ms) => {
      window.WebSocket = class extends WebSocket {
        override send(data: Parameters<WebSocket["send"]>[0]) {
          setTimeout(() => this.readyState === WebSocket.OPEN && super.send(data), ms);
        }
      };
    }, late);
    page.setDefaultTimeout(10_000);
    page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
    await page.goto(url);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Code").fill(spoken(readCode(hub)!));
    await page.getByRole("button", { name: "Open the hub" }).click();
    await page.locator("header.bar").waitFor();
    await page.goto(`${url}?open=a.md`);
    await page.locator(".pm-algo-paper .algo").waitFor();
    return page;
  };
  const [ada, grace] = await Promise.all([person("Ada", 300), person("Grace")]);
  return { ...app, file, errors, ada, grace, saved: (s: string) => waitForFile(file, note(s)) };
}
/** The card opened by a click on the line that says `words`, the caret at its end. */
async function card(page: Page, words: string) {
  await page.locator(".pm-algo-paper [data-line]", { hasText: words }).click();
  await page.locator(".pm-ac").waitFor();
}
const field = (page: Page, label: string) => page.locator(".pm-ac").getByLabel(label, { exact: true });
const holds = (page: Page, label: string, value: string) =>
  page.waitForFunction(
    ([l, v]) => document.querySelector<HTMLInputElement>(`.pm-ac [aria-label="${l}"]`)?.value === v,
    [label, value],
  );
const begins = (page: Page, label: string, words: string) =>
  page.waitForFunction(
    ([l, w]) => document.querySelector<HTMLInputElement>(`.pm-ac [aria-label="${l}"]`)?.value.startsWith(w),
    [label, words],
  );
/** What has the focus, and the caret in it. */
const at = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLInputElement;
    return e.matches(".pm-ac-f") ? [e.getAttribute("aria-label"), e.value, e.selectionStart] : e.className;
  });
const undo = (page: Page) => page.keyboard.press(`${MOD}+z`);
/** Ctrl Z as often as it takes (how much goes at once depends on how fast it was typed) until the page has `value`. */
async function undoTo(page: Page, read: () => Promise<string | null>, value: string) {
  for (let i = 0; i < 40 && (await read()) !== value; i++) await undo(page);
  assert.equal(await read(), value);
}
const type = (page: Page, text: string) => page.keyboard.type(text, { delay: 25 });
/** The block as it is written, the caret at the end of its last line. */
async function asWritten(page: Page) {
  await page.locator(".pm-doc").getByText("After it.").click();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowUp");
  await page.locator(".pm-algo.pm-editing").waitFor();
  await page.keyboard.press(END);
}
/** The caret in the block as it is written, taken by the arrows to the place before `words`. An arrow pressed just as the
 *  other's caret comes can do nothing, so where it is is looked at after each. */
async function goTo(page: Page, words: string) {
  const before = () =>
      page.evaluate(async () => {
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
        const { focusNode, focusOffset } = getSelection()!,
          range = document.createRange();
        range.setStart(document.querySelector(".pm-algo code")!, 0);
        range.setEnd(focusNode!, focusOffset);
        return range.toString().split("\n");
      }),
    text = (await page.locator(".pm-algo code").textContent())!,
    to = text.slice(0, text.indexOf(words)).split("\n");
  for (let i = 0; i < 60; i++) {
    const at = await before(),
      [line, column] = [at.length - to.length, at.at(-1)!.length - to.at(-1)!.length];
    if (!line && !column) return;
    await page.keyboard.press(line ? (line > 0 ? "ArrowUp" : "ArrowDown") : column > 0 ? "ArrowLeft" : "ArrowRight");
  }
  assert.fail(`the caret does not come to ${words}`);
}

test("two people in one field: both see what both type, and each undoes their own", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people(),
    VALUE = "Step 2: value";
  try {
    await Promise.all([card(ada, "c ←"), card(grace, "c ←")]);
    await ada.keyboard.press("Home");
    await Promise.all([type(ada, "one + two * "), type(grace, " + three + four")]);
    const both = "one + two * (a + b) / 2 + three + four";
    await Promise.all([ada, grace].map((p) => holds(p, VALUE, both)));
    // each caret is where its person writes
    assert.deepEqual(await at(ada), [VALUE, both, 12]);
    assert.deepEqual(await at(grace), [VALUE, both, both.length]);
    await saved(STEPS.replace("(a + b) / 2", both));
    // a selection stays on its words while the other types before it
    for (let i = 0; i < 4; i++) await grace.keyboard.press("Shift+ArrowLeft");
    await type(ada, "x");
    await holds(grace, VALUE, both.replace("* ", "* x"));
    await grace.keyboard.type("five");
    const now = both.replace("* ", "* x").replace("four", "five");
    await Promise.all([ada, grace].map((p) => holds(p, VALUE, now)));
    // back, each their own
    await undoTo(ada, () => field(ada, VALUE).inputValue(), "(a + b) / 2 + three + five");
    await Promise.all([ada, grace].map((p) => holds(p, VALUE, "(a + b) / 2 + three + five")));
    await undoTo(grace, () => field(grace, VALUE).inputValue(), "(a + b) / 2");
    await Promise.all([ada, grace].map((p) => holds(p, VALUE, "(a + b) / 2")));
    await saved(STEPS);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("one in the card and one in the text: each goes on where they are, and undoes their own", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people();
  try {
    await Promise.all([card(ada, "if"), asWritten(grace)]);
    await grace.keyboard.press("Enter");
    // a new step written letter by letter is many a line on its way: the field that Ada is in stays hers
    await Promise.all([type(ada, " and n < 9"), type(grace, "print the number of steps")]);
    const more = `${STEPS.replace("< 0", "< 0 and n < 9")}\nprint the number of steps`;
    await saved(more);
    assert.deepEqual(await at(ada), ["Step 3: condition", "f(a) * f(c) < 0 and n < 9", 25]);
    await holds(ada, "Step 6: what happens", "print the number of steps");
    // a line above it, and her line made another kind: she is still in its condition
    await goTo(grace, "while");
    await grace.keyboard.type("n <- 0\n");
    await holds(ada, "Step 1: value", "0");
    assert.deepEqual(await at(ada), ["Step 4: condition", "f(a) * f(c) < 0 and n < 9", 25]);
    await goTo(grace, "if");
    await grace.keyboard.type("else ");
    await ada.locator(".pm-ac-kind", { hasText: "else if" }).waitFor();
    await ada.keyboard.type("0");
    const all = more.replace("while", "n <- 0\nwhile").replace("if", "else if").replace("n < 9", "n < 90");
    await saved(all);
    assert.deepEqual(await at(ada), ["Step 4: condition", "f(a) * f(c) < 0 and n < 90", 26]);
    // Ada takes back what she typed, and nothing of Grace's; Grace hers
    await undoTo(ada, () => field(ada, "Step 4: condition").inputValue(), "f(a) * f(c) < 0");
    await saved(all.replace(" and n < 90", ""));
    const hers = all.replace(" and n < 90", "").replace("else if", "if");
    await undoTo(grace, () => grace.locator(".pm-algo code").textContent(), hers);
    await saved(hers);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a step that one takes away while the other types in it: the words go into no other step", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people();
  try {
    await Promise.all([card(ada, "c ←"), card(grace, "b ←")]);
    const going = STEPS.replace("  c <- (a + b) / 2\n", ""),
      line = (label: string) => grace.locator(".pm-ac-line", { has: grace.getByLabel(label, { exact: true }) });
    await line("Step 2: value").hover();
    const typing = type(ada, " + 1234567890 + 1234567890 + 1234567890");
    await begins(grace, "Step 2: value", "(a + b) / 2 + 123");
    await line("Step 2: value").getByRole("button", { name: "Remove the step" }).click();
    await typing;
    await saved(going);
    assert.equal(await at(ada), "pm-ac"); // in the card still, and in none of its fields
    await ada.keyboard.press("Enter");
    // she goes on in another one
    await field(ada, "Step 4: result").click();
    await ada.keyboard.press(END);
    await ada.keyboard.type(" + 1");
    await saved(going.replace("return c", "return c + 1"));
    // Grace brings the step back; Ada's caret stays
    await undo(grace);
    await field(ada, "Step 5: result").waitFor();
    assert.deepEqual(await at(ada), ["Step 5: result", "c + 1", 5]);
    // the last step, whose line has nothing after it: no letter stays on the line before
    const all = (await grace.locator(".pm-algo code").textContent()) ?? "", // the step has come back with Ada's words
      last = line("Step 5: result");
    await last.hover();
    const more = type(ada, "2345678901234567890");
    await begins(grace, "Step 5: result", "c + 123");
    await last.getByRole("button", { name: "Remove the step" }).click();
    await more;
    await saved(all.replace("\nreturn c + 1", ""));
    assert.equal(await at(ada), "pm-ac");
    await undo(grace);
    await field(ada, "Step 5: result").waitFor();
    // a step still to be written, with its first letter on the way: none stays before the next one
    const written = (await grace.locator(".pm-algo code").textContent()) ?? "";
    await field(ada, "Step 1: condition").click();
    await ada.locator(".pm-ac-kinds").getByRole("button", { name: "set", exact: true }).click();
    const fresh = line("Step 5: value");
    await fresh.hover();
    await ada.keyboard.press("z");
    await fresh.getByRole("button", { name: "Remove the step" }).click();
    await field(ada, "Step 6: result").waitFor({ state: "detached" });
    await saved(written);
    assert.match(written, /b <- c\nreturn c \+ 1\d*$/);
    assert.equal(await at(ada), "pm-ac");
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a step that one moves while the other types in it: the typing goes on, and each undoes their own", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people();
  try {
    const grip = (n: number) => grace.getByRole("button", { name: `Step ${n}: move`, exact: true }),
      moved = (n: number) => grace.waitForFunction((l) => document.activeElement?.ariaLabel === l, `Step ${n}: move`);
    await Promise.all([card(ada, "c ←"), card(grace, "return")]);
    await ada.evaluate(() => {
      const w = window as unknown as { left: number };
      w.left = 0;
      document.querySelector(".pm-ac")!.addEventListener("focusout", () => w.left++);
    });
    const typing = type(ada, " + 1234567890 + 1234567890 + 1234567890 + 1234567890");
    await begins(grace, "Step 2: value", "(a + b) / 2 + 123");
    await grip(2).focus();
    await grace.keyboard.press("ArrowDown"); // behind the choice
    await moved(4);
    await grace.keyboard.press("ArrowLeft"); // out of the loop
    await moved(4);
    await grace.keyboard.press("ArrowDown"); // behind the last
    await moved(5);
    await typing;
    const mine = "c <- (a + b) / 2 + 1234567890 + 1234567890 + 1234567890 + 1234567890",
      end = STEPS.replace("  c <- (a + b) / 2\n", "").replace("return c", `return c\n${mine}`);
    await saved(end);
    assert.deepEqual(await at(ada), ["Step 5: value", mine.slice(5), mine.length - 5]);
    // her field stood still as the lines went round it, and lost the focus only on its way out of the loop
    assert.equal(await ada.evaluate(() => (window as unknown as { left: number }).left), 1);
    // the loop, with nobody in it, and the step of the other in between
    await grip(1).focus();
    await grace.keyboard.press("ArrowDown");
    await moved(2);
    await type(ada, "!");
    await grace.keyboard.press("ArrowDown");
    await moved(3);
    const [head, steps] = STEPS.split("\n\n"),
      loop = steps.split("\n").filter((l) => !/c <- |return/.test(l));
    await saved([head, "", "return c", `${mine}!`, ...loop].join("\n"));
    // Grace's moves go back one by one, Ada's words stay; then those go
    for (let i = 0; i < 5; i++) await undo(grace);
    await saved(STEPS.replace("c <- (a + b) / 2", `${mine}!`));
    await holds(ada, "Step 2: value", `${mine}!`.slice(5));
    await undoTo(ada, () => field(ada, "Step 2: value").inputValue(), "(a + b) / 2");
    await saved(STEPS);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a step moved just as the other begins to type in it, and moved back after that, keeps every letter", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people();
  try {
    await Promise.all([card(ada, "while"), card(grace, "while")]);
    await grace.getByRole("button", { name: "Step 2: move", exact: true }).focus();
    await field(ada, "Step 2: value").click();
    await ada.keyboard.press(END);
    const typing = type(ada, " + 1234567890 + 1234567890");
    await grace.keyboard.press("ArrowDown"); // nothing of Ada's has come to this window yet
    await typing;
    const [mine, was] = ["  c <- (a + b) / 2 + 1234567890 + 1234567890", "  c <- (a + b) / 2\n"],
      value = mine.slice(7);
    await saved(STEPS.replace(was, "").replace("\nreturn", `\n${mine}\nreturn`));
    assert.deepEqual(await at(ada), ["Step 4: value", value, value.length]);
    // she typed since the move: back with it goes the step as it is now
    await undo(grace);
    await saved(STEPS.replace(was, `${mine}\n`));
    assert.deepEqual(await at(ada), ["Step 2: value", value, value.length]);
    await ada.keyboard.type("!");
    await saved(STEPS.replace(was, `${mine}!\n`));
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a character being put together stays whole while the other types in the same field", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people(),
    VALUE = "Step 2: value";
  try {
    await Promise.all([card(ada, "c ←"), card(grace, "c ←")]);
    const keys = await ada.context().newCDPSession(ada),
      compose = (text: string) =>
        keys.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
    await compose("k");
    await compose("か");
    await grace.keyboard.press("Home");
    await type(grace, "2 * ");
    await saved(STEPS.replace("(a + b)", "2 * (a + b)")); // what is not a character yet is told to nobody
    assert.equal(await field(ada, VALUE).inputValue(), "(a + b) / 2か");
    await compose("かん");
    await keys.send("Input.insertText", { text: "漢" });
    const both = "2 * (a + b) / 2漢";
    await Promise.all([ada, grace].map((p) => holds(p, VALUE, both)));
    assert.deepEqual(await at(ada), [VALUE, both, both.length]);
    await ada.keyboard.type("!");
    await saved(STEPS.replace("(a + b) / 2", `${both}!`));
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("each sees where the other writes: in the card, on paper, and in the text", {
  skip: here,
  timeout: 90_000,
}, async () => {
  const { ada, grace, errors, close } = await people();
  /** The other person's caret stands at the end of `words`, of what `where` finds. */
  const caretAt = (page: Page, where: string, end: number | null) =>
    page.waitForFunction(
      ([where, end]) => {
        const el = document.querySelector<HTMLElement>(where as string),
          caret = document.querySelector(".peer-caret")?.getBoundingClientRect();
        if (!el || !caret) return false;
        const box = el.getBoundingClientRect();
        let x = 0;
        if (el instanceof HTMLInputElement) {
          const pen = document.createElement("canvas").getContext("2d")!,
            style = getComputedStyle(el);
          pen.font = style.font;
          x = box.left + parseFloat(style.paddingLeft) + pen.measureText(el.value.slice(0, end as number)).width;
        } else {
          const range = document.createRange();
          range.selectNodeContents(el);
          x = range.getBoundingClientRect().right;
        }
        return Math.abs(caret.left - x) < 2 && caret.top >= box.top - 2 && caret.bottom <= box.bottom + 2;
      },
      [where, end],
    );
  try {
    const VALUE = '.pm-ac [aria-label="Step 2: value"]',
      step = (n: number) => `.pm-algo-paper [data-line="${n + 2}"] .algo-text`;
    await card(ada, "c ←");
    await caretAt(grace, step(2), null); // on paper: at the line's end
    await card(grace, "return");
    await caretAt(ada, '.pm-ac [aria-label="Step 5: result"]', 1);
    await caretAt(grace, VALUE, 11);
    for (let i = 0; i < 4; i++) await ada.keyboard.press("ArrowLeft");
    await caretAt(grace, VALUE, 7);
    await ada.keyboard.press("Shift+ArrowLeft");
    await grace.locator(".peer-selection").waitFor();
    const [chosen, letter] = await Promise.all([
      grace.evaluate(() => document.querySelector(".peer-selection")!.getBoundingClientRect().width), // it is drawn anew
      grace.locator(VALUE).evaluate((el) => {
        const pen = document.createElement("canvas").getContext("2d")!;
        pen.font = getComputedStyle(el).font;
        return pen.measureText(")").width;
      }),
    ]);
    assert.ok(Math.abs(chosen - letter) < 1, `${chosen} for ${letter}`);
    // Grace in the text: a caret like any other in it, and Ada's card shows it in the field
    await asWritten(grace);
    await caretAt(ada, '.pm-ac [aria-label="Step 5: result"]', 1);
    // read inside the page: the caret is drawn anew, and a locator's box of the one just taken out is null
    await grace.waitForFunction(() => (document.querySelector(".peer-caret")?.getBoundingClientRect().height ?? 0) > 8);
    // the language's field is no place in the text
    await grace.locator(".pm-algo .pm-lang").focus();
    await ada.locator(".peer-caret").waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
