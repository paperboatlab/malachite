// The card of an algorithm block (client/editor/algorithmCard.tsx, malachite#718), end to end in a browser: the two
// algorithms of the design made with the keyboard alone; opening and closing it writes nothing; a click opens it at the
// line clicked; its keys and menus change only the lines they are for, each one undo step of the note; a step is dragged
// by its grip, or moved with the arrow keys; and it takes what changes the file outside, also while one writes in it.
// Needs the build.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const BISECTION = `Algorithm: Bisection
Input: a function f, an interval [a, b] with a change of sign, a tolerance tol
Output: a zero of f

while b - a > tol
  c <- (a + b) / 2
  if f(a) * f(c) < 0  // the zero is at the left
    b <- c
  else
    a <- c
return (a + b) / 2`;
const PATHS = `Algorithm: Shortest paths
Input: a graph G with a length w(u, v) for each edge, a start s
Output: the distance d(v) of every node v from s

for each v in G
  d(v) <- inf
d(s) <- 0
Q <- all nodes of G
while Q is not empty
  u <- the node in Q with the smallest d(u)
  remove u from Q
  for each v in the neighbours of u
    if d(u) + w(u, v) < d(v)  // a shorter way
      d(v) <- d(u) + w(u, v)
return d`;
const fence = (algorithm: string) => `\`\`\`algorithm\n${algorithm}\n\`\`\``;
const MOD = process.platform === "darwin" ? "Meta" : "Control";

/** A hub with one note, open in the app. */
async function open(name: string, text: string, hasTouch = false) {
  const tmp = tempDir(`malachite-card-${name}-`),
    hub = path.join(tmp, "hub"),
    file = path.join(hub, "Methods.md");
  makeHub(hub, { id: `h_card${name}`, name: "Furuta Lab" });
  fs.writeFileSync(file, text);
  const app = await startApp(hub, { tmp }),
    page = await (await app.browser.newContext({ viewport: { width: 1300, height: 1000 }, hasTouch })).newPage(),
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${app.url}?open=Methods.md&mode=blocks`);
  await page.locator(".pm-doc").waitFor();
  return { ...app, page, file, errors, read: () => fs.readFileSync(file, "utf8") };
}
/** The field with the focus: what it asks for, what is in it, and the caret. */
const at = (page: Page) =>
  page.evaluate(() => {
    const e = document.activeElement as HTMLInputElement;
    return e.matches?.(".pm-ac-f") ? [e.getAttribute("aria-label"), e.value, e.selectionStart] : e.className;
  });

test("the two algorithms of the design are made with the keyboard alone", { skip, timeout: 120_000 }, async () => {
  const { page, file, errors, close } = await open("keys", "# Methods\n\nTwo of them.\n");
  try {
    const { keyboard } = page,
      doc = page.locator(".pm-doc");
    const algorithm = async () => {
      await keyboard.type("/");
      await page.locator(".search.line").waitFor();
      await keyboard.type("algorithm");
      await page.getByRole("option", { name: /Algorithm/ }).waitFor();
      await keyboard.press("Enter");
      await page.locator(".pm-ac").waitFor();
      assert.deepEqual(await at(page), ["Title", "", 0]);
    };
    /** Each line typed, and Enter as often as it takes. */
    const write = async (...lines: (string | [string, number])[]) => {
      for (const line of lines) {
        const [words, enters] = typeof line === "string" ? [line, 1] : line;
        await keyboard.type(words);
        for (let i = 0; i < enters; i++) await keyboard.press("Enter");
      }
    };
    await doc.getByText("Two of them.").click();
    await keyboard.press(END);
    await keyboard.press("Enter");
    await algorithm();
    await write(
      "Bisection",
      "a function f, an interval [a, b] with a change of sign, a tolerance tol",
      "a zero of f",
      "while b - a > tol",
      "c <- (a + b) / 2",
      "if f(a) * f(c) < 0 // the zero is at the left",
      ["b <- c", 2], // a second Enter goes out of the choice
      "else",
      ["a <- c", 3],
      ["return (a + b) / 2", 0],
    );
    assert.deepEqual(await at(page), ["Step 7: result", "(a + b) / 2", 11]);
    await keyboard.press("Escape");
    await page.locator(".pm-algo-paper .algo").waitFor();
    assert.equal(await page.locator(".pm-ac").count(), 0);
    await waitForFile(file, `# Methods\n\nTwo of them.\n\n${fence(BISECTION)}\n`);

    await algorithm(); // the caret is after the first one
    await write(
      "Shortest paths",
      "a graph G with a length w(u, v) for each edge, a start s",
      "the distance d(v) of every node v from s",
      "for each v in G",
      "d(v)", // Enter goes to the next field too
      ["inf", 2],
      "d(s) <- 0",
      "Q <- all nodes of G",
      "while Q is not empty",
      "u <- the node in Q with the smallest d(u)",
      "remove u from Q", // a step in words
      "for each v in the neighbours of u",
      "if d(u) + w(u, v) < d(v) // a shorter way",
      ["d(v) <- d(u) + w(u, v)", 4],
      ["return d", 0],
    );
    assert.match(await page.locator(".pm-ac").getAttribute("aria-label").then(String), /Algorithm 2/);
    await keyboard.press("Escape");
    await waitForFile(file, `# Methods\n\nTwo of them.\n\n${fence(BISECTION)}\n\n${fence(PATHS)}\n`);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("a card opens at the line clicked, and opening and closing it writes nothing", {
  skip,
  timeout: 120_000,
}, async () => {
  const NOTE = `# Methods\n\nAbove it.\n\n${fence(PATHS)}\n\nBelow it.\n`,
    { page, read, errors, close } = await open("click", NOTE);
  try {
    const doc = page.locator(".pm-doc"),
      paper = page.locator(".pm-algo-paper"),
      card = page.locator(".pm-ac");
    const line = async (words: string, field: unknown[]) => {
      await paper.locator("[data-line]", { hasText: words }).click();
      await card.waitFor();
      assert.deepEqual(await at(page), field);
      assert.equal(await paper.isVisible(), false);
    };
    await line("remove", ["Step 7: what happens", "remove u from Q", 15]);
    await page.keyboard.press("Escape");
    assert.equal(await card.count(), 0);
    await line("a shorter way", ["Step 9: remark", "a shorter way", 13]);
    await card.getByRole("button", { name: "Done" }).click();
    assert.equal(await card.count(), 0);
    await line("Output:", ["Output", "the distance d(v) of every node v from s", 40]);
    // the note under it moves up as the card closes, and only after the press: the caret is where it was put
    await doc.getByText("Below it.").click();
    await card.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => getSelection()?.focusNode?.textContent), "Below it.");
    // a press on the note's empty margin
    await line("Shortest paths", ["Title", "Shortest paths", 14]);
    const box = (await doc.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + 4);
    await card.waitFor({ state: "detached" });
    // Edit, with the keyboard too
    await paper.hover();
    await page.getByRole("button", { name: "Edit", exact: true }).focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await at(page), ["Title", "Shortest paths", 0]);
    // each field in turn, by Tab and by Enter, and out
    for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(700);
    assert.equal(read(), NOTE);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("`//` typed in the title, the input or the output opens that line's remark, and no letter is lost", {
  skip,
  timeout: 120_000,
}, async () => {
  const { page, file, errors, close } = await open("remarks", "# Methods\n\nOne.\n\nTwo.\n");
  try {
    const { keyboard } = page,
      doc = page.locator(".pm-doc"),
      card = page.locator(".pm-ac"),
      drawn = doc.locator(".pm-algo-paper");
    const algorithmAfter = async (words: string) => {
      await doc.getByText(words).click();
      await keyboard.press(END);
      await keyboard.press("Enter");
      await keyboard.type("/");
      await page.locator(".search.line").waitFor();
      await keyboard.type("algorithm");
      await page.getByRole("option", { name: /Algorithm/ }).waitFor();
      await keyboard.press("Enter");
      await card.waitFor();
    };
    const done = async () => {
      await card.getByRole("button", { name: "Done" }).click();
      await card.waitFor({ state: "detached" });
    };
    const has = (lines: string) => waitForFile(file, (text) => text.includes(lines));

    // letter by letter, in each of the three
    await algorithmAfter("One.");
    for (const name of ["Title", "Input", "Output"]) {
      assert.deepEqual(await at(page), [name, "", 0]);
      await keyboard.type("Speed // of the cart");
      assert.deepEqual(await at(page), [`${name}: remark`, " of the cart", 12]);
      await keyboard.press("Enter");
    }
    const three = ["Algorithm", "Input", "Output"].map((part) => `${part}: Speed  // of the cart\n`).join("");
    await has(`\`\`\`algorithm\n${three}\n… <- …\n\`\`\``);
    await done();
    assert.deepEqual(
      (await drawn.locator(".algo-remark").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")),
      Array(3).fill("▷ of the cart"),
    );

    // the remark of a head line, all of it taken out and written anew
    await drawn.locator(".algo-io p", { hasText: "Input:" }).click();
    assert.deepEqual(await at(page), ["Input: remark", "of the cart", 11]);
    for (let i = 0; i < 11; i++) await keyboard.press("Backspace");
    await keyboard.type("per second");
    await has("Input: Speed  // per second\nOutput: Speed  // of the cart\n");
    // and with its last letter gone, another Backspace is back in the line's field
    for (let i = 0; i < 10; i++) await keyboard.press("Backspace");
    await keyboard.press("Backspace");
    assert.deepEqual(await at(page), ["Input", "Speed", 5]);
    await has("Input: Speed\nOutput:");
    await done();

    // a title that is all remark, and `//` that came with pasted text
    await algorithmAfter("Two.");
    await keyboard.type("// a draft");
    await keyboard.press("Enter");
    await keyboard.insertText("x // the signal");
    await keyboard.type(", in volts");
    await has("```algorithm\nAlgorithm:  // a draft\nInput: x // the signal, in volts\n");
    await done();
    assert.match(await drawn.locator(".algo-title").nth(1).innerText(), /▷ a draft/);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("the card's keys and menus change the lines they are for, and each is one step to undo", {
  skip,
  timeout: 120_000,
}, async () => {
  const note = (algorithm: string) => `# Methods\n\n${fence(algorithm)}\n\nBelow it.\n`,
    { page, file, errors, close } = await open("mouse", note(BISECTION));
  try {
    const card = page.locator(".pm-ac"),
      step = (n: number) => card.locator(".pm-ac-line", { has: page.locator(`.pm-ac-n:text-is("${n}")`) }),
      saved = (text: string) => waitForFile(file, note(text)),
      undo = () => page.keyboard.press(`${MOD}+z`);
    await page.locator(".pm-algo-paper [data-line]", { hasText: "while" }).click();

    // the word of a step: another kind, what is written stays
    await step(1)
      .getByRole("button", { name: /^while/ })
      .click();
    const menu = page.getByRole("menu", { name: "Kind of step" });
    assert.equal(
      await menu
        .getByRole("menuitemcheckbox", { checked: true })
        .innerText()
        .then((t) => t.split("\n")[0]),
      "while",
    );
    await menu.getByRole("menuitemcheckbox", { name: /^repeat until/ }).click();
    assert.deepEqual(await at(page), ["Step 1: condition", "b - a > tol", 0]);
    await saved(BISECTION.replace("while", "repeat until"));
    await undo();
    await saved(BISECTION);

    // a remark: asked for, written, and gone with its last letter
    await step(2).hover();
    await step(2).getByRole("button", { name: "Add a remark" }).click();
    await page.keyboard.type("the middle");
    await saved(BISECTION.replace("/ 2\n  if", "/ 2  // the middle\n  if"));
    for (let i = 0; i < 10; i++) await page.keyboard.press("Backspace");
    await saved(BISECTION);
    await page.keyboard.press("Backspace"); // an empty remark: back to the field before
    assert.deepEqual(await at(page), ["Step 2: value", "(a + b) / 2", 11]);

    // a new step after the one worked on, at the end of a loop, and as the last; × takes one away with those inside
    await card.locator(".pm-ac-kinds").getByRole("button", { name: "do", exact: true }).click();
    assert.deepEqual(await at(page), ["Step 3: what happens", "", 0]);
    await page.keyboard.type("look at c");
    const more = BISECTION.replace("\n  if", "\n  look at c\n  if");
    await saved(more);
    await step(4).hover();
    await step(4).getByRole("button", { name: "Remove the step" }).click();
    await saved(more.replace(/ {2}if.*\n.*\n/, ""));
    await undo();
    await saved(more);
    await step(4).locator("xpath=..").hover();
    await step(4).locator("xpath=..").getByRole("button", { name: "+ step" }).click();
    await page.getByRole("menuitem", { name: /^return/ }).click();
    await page.keyboard.type("b");
    await saved(more.replace("b <- c\n", "b <- c\n    return b\n"));
    await undo(); // the letter, and the step, are two
    await undo();
    await saved(more);

    // an else goes after the choice one is in
    await step(5).locator(".pm-ac-f").first().click();
    await card.locator(".pm-ac-kinds").getByRole("button", { name: "else", exact: true }).click();
    assert.deepEqual(await at(page), ["Step 7: x", "", 0]);
    await saved(more.replace("b <- c\n", "b <- c\n  else\n    … <- …\n"));
    await page.keyboard.press("Backspace"); // it says nothing: gone
    await saved(more.replace("b <- c\n", "b <- c\n  else\n"));

    // undo from the menu bar goes on in the card, and redo takes it forward
    await undo();
    await undo();
    await saved(more);
    await page.keyboard.press(`${MOD}+Shift+z`);
    await saved(more.replace("b <- c\n", "b <- c\n  else\n    … <- …\n"));
    assert.equal(await card.count(), 1);
    await undo();

    // text of several lines pasted is one line in a field
    await step(3).locator(".pm-ac-f").first().click();
    await page.keyboard.press(END);
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.setData("text/plain", " and\n  at f(c)\n");
      document.activeElement!.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    });
    await saved(more.replace("look at c", "look at c and at f(c)"));
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("an open card takes what changes the file, and what one is writing stays", {
  skip,
  timeout: 120_000,
}, async () => {
  const note = (algorithm: string) => `# Methods\n\n${fence(algorithm)}\n\nBelow it.\n`,
    { page, file, errors, close } = await open("outside", note(BISECTION));
  try {
    const card = page.locator(".pm-ac");
    await page.locator(".pm-algo-paper [data-line]", { hasText: "c ←" }).click();
    await page.keyboard.type(" + eps ");
    await waitForFile(file, note(BISECTION.replace("/ 2\n  if", "/ 2 + eps\n  if")));
    assert.deepEqual(await at(page), ["Step 2: value", "(a + b) / 2 + eps ", 18]); // the space is on its way to a word
    // a program adds a step above and changes a line below
    const changed = BISECTION.replace("/ 2\n  if", "/ 2 + eps\n  if")
      .replace("while", "n <- 0\nwhile")
      .replace("else", "else  // the right");
    fs.writeFileSync(file, note(changed));
    await card.locator(".pm-ac-n", { hasText: "8" }).waitFor();
    assert.deepEqual(await at(page), ["Step 3: value", "(a + b) / 2 + eps ", 18]);
    assert.equal(await card.getByLabel("Step 6: remark").inputValue(), "the right");
    await page.keyboard.type("/ 2");
    await waitForFile(file, note(changed.replace("+ eps", "+ eps / 2")));
    // the block is taken out of the file: the card is gone, and the note goes on
    fs.writeFileSync(file, "# Methods\n\nBelow it.\n");
    await card.waitFor({ state: "detached" });
    await page.keyboard.type("Still here. ");
    await waitForFile(file, (t) => t.includes("Still here."));
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

/** The card open on BISECTION, and its steps by their numbers. */
async function steps(name: string, touch = false) {
  const note = (algorithm: string) => `# Methods\n\n${fence(algorithm)}\n\nBelow it.\n`,
    app = await open(name, note(BISECTION), touch),
    { page, file } = app,
    card = page.locator(".pm-ac"),
    line = (n: number) => card.locator(".pm-ac-line", { has: page.locator(`.pm-ac-n:text-is("${n}")`) });
  await page.locator(".pm-algo-paper [data-line]", { hasText: "while" }).click();
  await card.waitFor();
  return {
    ...app,
    card,
    line,
    grip: (n: number) => card.getByRole("button", { name: `Step ${n}: move`, exact: true }),
    /** The file, with these steps under the algorithm's head. */
    saved: (lines: string) => waitForFile(file, note(`${BISECTION.split("\n\n")[0]}\n\n${lines}`)),
    undo: () => page.keyboard.press(`${MOD}+z`),
  };
}
const AS_IT_WAS = BISECTION.split("\n\n")[1];

for (const touch of [false, true])
  test(`a step is dragged to its place by its grip, ${touch ? "with a finger" : "with the mouse"}`, {
    skip,
    timeout: 90_000,
  }, async () => {
    const { page, card, line, grip, saved, undo, errors, close } = await steps(touch ? "finger" : "drag", touch);
    try {
      const cdp = await page.context().newCDPSession(page),
        point = async (type: "Start" | "Move" | "End", x: number, y: number) => {
          if (touch) {
            const touchPoints = type === "End" ? [] : [{ x, y }];
            return cdp.send("Input.dispatchTouchEvent", { type: `touch${type}`, touchPoints });
          }
          await page.mouse.move(x, y);
          if (type !== "Move") await page.mouse[type === "Start" ? "down" : "up"]();
        },
        /** Holds what `from` is over the edge of a step's line. */
        take = async (from: ReturnType<typeof grip>, n: number, edge: "top" | "bottom", dx = 60) => {
          const [a, b] = [await from.boundingBox(), await line(n).boundingBox()],
            x = a!.x + a!.width / 2,
            y = a!.y + a!.height / 2,
            to = [b!.x + dx, b!.y + (edge === "top" ? 1 : b!.height - 1)] as const;
          await point("Start", x, y);
          for (let i = 1; i <= 5; i++) await point("Move", x + ((to[0] - x) * i) / 5, y + ((to[1] - y) * i) / 5);
          return () => point("End", ...to);
        },
        drop = async (...to: Parameters<typeof take>) => (await take(...to))();

      // into the else, as its last: a copy goes along, drawn as on paper, and a line shows the place
      const letGo = await take(grip(2), 6, "bottom");
      assert.equal(await page.locator(".drag-copy").innerText(), "c ← (a + b) / 2");
      const [mark, last] = [await page.locator(".drop-line").boundingBox(), await line(6).boundingBox()];
      assert.deepEqual([mark!.x, mark!.width], [last!.x, last!.width]);
      assert.equal(await card.locator(".lifted .pm-ac-n").innerText(), "2");
      await letGo();
      const inElse = `while b - a > tol
  if f(a) * f(c) < 0  // the zero is at the left
    b <- c
  else
    a <- c
    c <- (a + b) / 2
return (a + b) / 2`;
      await saved(inElse);
      assert.equal(await page.locator(".drag-copy, .drop-line, .lifted").count(), 0);
      await undo();
      await saved(AS_IT_WAS);
      // out of all that it is in
      await drop(grip(6), 7, "top");
      await saved(`${AS_IT_WAS.replace("\n    a <- c", "").replace("return", "a <- c\nreturn")}`);
      await undo();
      // a choice takes its else along
      const up = await take(grip(3), 1, "top");
      assert.equal(await card.locator(".lifted").count(), 2);
      await up();
      const [loop, half, ...rest] = AS_IT_WAS.split("\n");
      await saved([...rest.slice(0, 4).map((l) => l.slice(2)), loop, half, rest[4]].join("\n"));
      await undo();
      await saved(AS_IT_WAS);
      // no step comes between the two, and a loop does not go into itself: the nearest place that there is
      await drop(grip(7), 5, "top");
      await saved(AS_IT_WAS.replace("\nreturn (a + b) / 2", "").replace("b <- c", "b <- c\n    return (a + b) / 2"));
      await undo();
      await saved(AS_IT_WAS);
      await drop(grip(1), 4, "top");
      // given up
      await take(grip(1), 7, "bottom");
      await page.keyboard.press("Escape");
      if (touch) await point("End", 0, 0);
      else await page.mouse.up();
      assert.equal(await page.locator(".drag-copy, .drop-line, .lifted").count(), 0);
      await saved(AS_IT_WAS);

      // a new step from its key, which is not clicked by it
      const key = (name: string) => card.locator(".pm-ac-kinds").getByRole("button", { name, exact: true });
      await drop(key("set"), 4, "top");
      assert.deepEqual(await at(page), ["Step 4: x", "", 0]);
      await page.keyboard.type("n <- 1");
      await saved(AS_IT_WAS.replace("b <- c", "n <- 1\n    b <- c"));
      await drop(key("else"), 1, "top"); // no choice there
      await saved(AS_IT_WAS.replace("b <- c", "n <- 1\n    b <- c"));
      assert.equal(await card.locator(".pm-ac-line").count(), 8);
      assert.deepEqual(errors, []);
    } finally {
      await close();
    }
  });

test("a step is moved with the arrow keys on its grip, each move one step to undo", {
  skip,
  timeout: 90_000,
}, async () => {
  const { page, card, grip, saved, undo, errors, close } = await steps("keys");
  try {
    const press = (key: string) => page.keyboard.press(key),
      has = (n: number) => page.waitForFunction((l) => document.activeElement?.ariaLabel === l, `Step ${n}: move`);
    await grip(2).focus();
    await press("ArrowDown"); // past the choice and its else, which stay together
    await has(6);
    const [loop, half, ...rest] = AS_IT_WAS.split("\n");
    await saved([loop, ...rest.slice(0, 4), half, rest[4]].join("\n"));
    assert.equal(await card.locator("[aria-live]").innerText(), "Step 6 of 7");
    await press("ArrowDown"); // the last there
    await press("ArrowLeft"); // out of the loop
    await has(6);
    const out = [loop, ...rest.slice(0, 4), half.trim(), rest[4]].join("\n");
    await saved(out);
    await press("ArrowDown");
    await has(7);
    await saved([loop, ...rest.slice(0, 5), half.trim()].join("\n"));
    await press("ArrowUp");
    await press("ArrowRight"); // back in, as its last
    await saved([loop, ...rest.slice(0, 4), half, rest[4]].join("\n"));
    // each back, with the focus on the grip
    await undo();
    await saved(out);
    await undo();
    await undo();
    await undo();
    await saved([loop, ...rest.slice(0, 4), half, rest[4]].join("\n"));
    await undo();
    await saved(AS_IT_WAS);
    await has(2);
    await press(`${MOD}+Shift+z`);
    await has(6);
    await undo();
    // an else goes to another choice only: there is none
    await grip(5).focus();
    for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft"]) await press(key);
    await saved(AS_IT_WAS);
    // the card's other keys work from the grip
    await press("Escape");
    await card.waitFor({ state: "detached" });
    await saved(AS_IT_WAS);
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
