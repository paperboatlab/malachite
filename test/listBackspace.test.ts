// End to end in a browser: Backspace at the start of a list item goes back to the line before, in one press, and Delete
// at the end of the line before is the same join. Lists of numbers, bullets and to-dos, nested ones, the line under a
// list, what an item holds, what has no line to join, one undo per press, and what is saved after each. It used to take
// the number away and give it back with the next press, for ever. And beside a block that holds no formatted text (code,
// a formula, a rule, a picture, HTML) the block is selected before anything goes, so a line keeps its links, formulas
// and bold, which it used to lose. A line right under a quote goes to the quote's end, where it used to move in and out
// of the quote for ever. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Node } from "prosemirror-model";
import type { Page } from "playwright-core";
import { parse } from "../shared/noteDocument.ts";
import { END, HOME, makeHub, tempDir, skip, startApp, waitForFile } from "./browser.ts";

/** A hub with the note `t.md` open in a page, and what the tests do there. */
async function note(name: string) {
  const tmp = tempDir(`malachite-${name}-`);
  const hub = path.join(tmp, "hub"),
    file = path.join(hub, "notes", "t.md");
  makeHub(hub, { id: `h_${name}test`, name });
  fs.mkdirSync(path.join(hub, "notes"));
  fs.writeFileSync(file, "Start.\n");
  const { browser, url, close } = await startApp(hub, { tmp });
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const doc = page.locator(".pm-doc"),
    line = (words: string) => doc.locator("p", { hasText: new RegExp(`^\\s*${words}$`) }).first();
  return {
    page,
    doc,
    errors,
    close,
    file,
    async press(key: string, times = 1) {
      for (let i = 0; i < times; i++) await page.keyboard.press(key);
    },
    read: () => fs.readFileSync(file, "utf8"),
    saved: (want: string) => waitForFile(file, want),
    /** The note on disk is `text`, opened afresh. */
    async open(text: string) {
      await page.goto("about:blank");
      fs.writeFileSync(file, text);
      await page.goto(`${url}?open=notes/t.md&mode=blocks`);
      await doc.locator("p, h2").first().waitFor(); // (a note of a heading and code has no line)
    },
    /** The caret at the start (or the end) of the line that says `words`. */
    async caret(words: string, where = HOME) {
      await line(words).click();
      // ProseMirror takes a jump to the note's very start within 200 ms of the focus for the browser's doing, and
      // undoes it: no hand is that quick
      await page.waitForTimeout(250);
      await page.keyboard.press(where);
    },
  };
}

test("Lists: Backspace at an item's start goes to the line before, in one press, in the three kinds of list and nested", {
  skip,
  timeout: 180_000,
}, async () => {
  const n = await note("listback");
  const { page } = n;
  try {
    // each case: the note, the line whose start Backspace is pressed at, and the note after that one press; "|" is then
    // typed, to see where the caret went: between the two
    const cases: [string, string, string, string][] = [
      ["numbered", "1. item 1\n2. item 2\n3. text\n", "text", "1. item 1\n2. item 2|text\n"],
      ["bulleted", "- item 1\n- item 2\n- text\n", "text", "- item 1\n- item 2|text\n"],
      ["to-dos", "- [ ] item 1\n- [x] item 2\n- [ ] text\n", "text", "- [ ] item 1\n- [x] item 2|text\n"],
      ["the numbers follow", "1. a\n2. b\n3. c\n4. d\n5. e\n", "c", "1. a\n2. b|c\n3. d\n4. e\n"],
      ["a list that starts at 3", "3. a\n4. b\n5. c\n", "b", "3. a|b\n4. c\n"],
      ["after a nested item", "- a\n  - deep\n- text\n- z\n", "text", "- a\n  - deep|text\n- z\n"],
      ["a first nested item", "- parent\n  - text\n  - other\n- z\n", "text", "- parent|text\n  - other\n- z\n"],
      ["a nested item", "1. a\n   1. b\n   2. text\n   3. d\n2. z\n", "text", "1. a\n   1. b|text\n   2. d\n2. z\n"],
      [
        "with items nested in it",
        "- a\n  - deep\n- text\n  - child\n- z\n",
        "text",
        "- a\n  - deep|text\n  - child\n- z\n",
      ],
      [
        "a first nested item with items in it",
        "1. a\n   1. text\n      1. child\n   2. y\n2. z\n",
        "text",
        "1. a|text\n   1. child\n   2. y\n2. z\n",
      ],
      [
        "with a second paragraph and a nested item",
        "- one\n\n- two\n\n  second\n\n  - child\n\n- three\n",
        "two",
        "- one|two\n\n  second\n\n  - child\n\n- three\n",
      ],
      ["a second paragraph under a nested item", "- a\n  - b\n\n    second\n- c\n", "b", "- a|b\n\n  second\n\n- c\n"],
      [
        "with a list under it that starts past 1, which a line can't run into",
        "- one\n  - text\n  3. a\n  4. b\n",
        "text",
        "- one|text\n\n  3. a\n  4. b\n",
      ],
      [
        "with a picture and marks",
        "- a\n- see ![[pic.png]] and **bold**\n",
        "see .*bold",
        "- a|see ![[pic.png]] and **bold**\n",
      ],
    ];
    for (const [name, before, words, after] of cases) {
      await n.open(before);
      await n.caret(words);
      await n.press("Backspace");
      await n.saved(after.replace("|", ""));
      await page.keyboard.type("|");
      await n.saved(after);
      await n.press("ControlOrMeta+z"); // the "|"
      await n.saved(after.replace("|", ""));
      await n.press("ControlOrMeta+z"); // the press
      await n.saved(before);
      assert.deepEqual(n.errors, [], name);
    }
    // the owner's note: one press, then Backspace edits the line as anywhere, and no number comes back
    await n.open("1. item 1\n2. item 2\n3. text\n");
    await n.caret("text");
    await n.press("Backspace");
    await n.saved("1. item 1\n2. item 2text\n");
    await n.press("Backspace");
    await n.saved("1. item 1\n2. item text\n");
    await n.press("Backspace");
    await n.saved("1. item 1\n2. itemtext\n");
    assert.equal(await n.doc.locator("li").count(), 2);
    // with Shift or Ctrl (⌘) held it is the same press; so is Ctrl Delete from the line above
    for (const [key, words, where] of [
      ["Shift+Backspace", "text", HOME],
      ["ControlOrMeta+Backspace", "text", HOME],
      ["ControlOrMeta+Delete", "item 2", END],
    ]) {
      await n.open("1. item 1\n2. item 2\n3. text\n");
      await n.caret(words, where);
      await n.press(key);
      await n.saved("1. item 1\n2. item 2text\n");
    }
    // a to-do with the caret just after its box, where a click before its first word puts it
    await n.open("- [ ] alpha\n- [ ] beta\n");
    await n.caret("beta", END);
    await n.press("ArrowLeft", 4);
    await n.press("Backspace");
    await n.saved("- [ ] alphabeta\n");
    assert.equal(await n.doc.locator("input.pm-check").count(), 1);
    assert.deepEqual(n.errors, []);
  } finally {
    await n.close();
  }
});

test("Lists: an empty item goes, a first item becomes a line, and a line under a list joins it", {
  skip,
  timeout: 180_000,
}, async () => {
  const n = await note("listline");
  const { page } = n;
  /** Backspace at the start of `words`'s line: the note says `states` after each press in turn. */
  const presses = async (words: string, ...states: string[]) => {
    await n.caret(words);
    for (const state of states) {
      await n.press("Backspace");
      await page.waitForTimeout(700); // long enough for a press that changes something to be saved
      assert.equal(n.read(), state);
    }
  };
  try {
    // an empty item in the middle: it goes, the caret at the end of the line above
    for (const [list, empty] of [
      ["1. a\n2. b\n3. c\n", "1. a\n2. b\n3. \n4. c\n"],
      ["- a\n- b\n- c\n", "- a\n- b\n- \n- c\n"],
      ["- [ ] a\n- [ ] b\n- [ ] c\n", "- [ ] a\n- [ ] b\n- [ ] \n- [ ] c\n"],
    ]) {
      await n.open(list);
      await n.caret("b", END);
      await n.press("Enter");
      await n.saved(empty);
      await n.press("Backspace");
      await n.saved(list);
      await page.keyboard.type("|");
      await n.saved(list.replace("b\n", "b|\n"));
    }
    // the first item with nothing above it: a plain line; further presses never give the number back
    await n.open("1. text\n2. more\n");
    await presses("text", "text\n\n1. more\n", "text\n\n1. more\n", "text\n\n1. more\n");
    await n.open("- [ ] text\n- [ ] more\n");
    await presses("text", "text\n\n- [ ] more\n", "text\n\n- [ ] more\n");
    await n.open("- text\n  - child\n- more\n");
    await presses("text", "text\n\n- child\n- more\n", "text\n\n- child\n- more\n");
    // under a paragraph it then joins it, as any paragraph; under another list, that list's last line
    await n.open("Intro\n\n1. a\n2. b\n");
    await presses("a", "Intro\n\na\n\n1. b\n", "Introa\n\n1. b\n");
    await n.open("- z\n\n1. a\n2. b\n");
    await presses("a", "- z\n\na\n\n1. b\n", "- za\n\n1. b\n");

    // a paragraph right under a list: to the end of its last line, never an item
    await n.open("- a\n- b\n\ntext\n");
    await presses("text", "- a\n- btext\n");
    await n.open("1. a\n   - deep\n\ntext\n\nlast\n");
    await presses("text", "1. a\n   - deeptext\n\nlast\n");
    await n.open("- [x] a\n\ntext\n");
    await presses("text", "- [x] atext\n");
    // the lists it stood between are one again, the numbers counting on
    await n.open("1. a\n2. b\n\ntext\n\n1. c\n2. d\n");
    await presses("text", "1. a\n2. btext\n3. c\n4. d\n");
    // the empty line Enter twice leaves after a list: gone, the caret back on the list's last line
    await n.open("- a\n- b\n");
    await n.caret("b", END);
    await n.press("Enter", 2);
    assert.equal(await n.doc.locator(":scope > p").count(), 1);
    await n.press("Backspace");
    await page.keyboard.type("|");
    await n.saved("- a\n- b|\n");
    assert.equal(await n.doc.locator(":scope > p").count(), 0);
    assert.deepEqual(n.errors, []);
  } finally {
    await n.close();
  }
});

test("Lists: under a rule, a table or a code block nothing is deleted without a selection", {
  skip,
  timeout: 180_000,
}, async () => {
  const n = await note("listcard");
  const { page } = n;
  const quiet = async (text: string) => {
    await page.waitForTimeout(700);
    assert.equal(n.read(), text);
  };
  // a table is selected as all of its cells (prosemirror-tables), any other block as itself
  const selected = () => n.doc.locator(".ProseMirror-selectednode, .selectedCell").count();
  try {
    // a block with no line above an item or a paragraph under a list: it is selected, and nothing is gone
    for (const [text, words] of [
      ["- a\n\n  ---\n- text\n", "text"],
      ["- | a |\n  | - |\n  | 1 |\n- text\n", "text"],
      ["- a\n\n  ---\n\ntext\n", "text"],
      ["- a\n  ```\n  code\n  ```\n- text\n", "text"],
    ]) {
      await n.open(text);
      await n.caret(words);
      await n.press("Backspace");
      await quiet(text);
      assert.equal(await selected(), text.includes("|") ? 2 : 1, text);
    }
    // the same under a code block in an item, plain words or not; an empty item goes first
    await n.open("- a\n  ```\n  code\n  ```\n- z\n");
    await n.caret("z", END);
    await n.press("Backspace"); // the z
    await n.press("Backspace"); // its empty item
    await n.saved("- a\n  ```\n  code\n  ```\n");
    assert.equal(await selected(), 1);
    // a code block in an item's own line leaves the item, staying a code block; one under a list stays as it is
    await n.open("1. a\n2. ```\n   c\n   ```\n3. d\n");
    await n.doc.locator(".pm-doc code, code").first().click();
    await n.press(HOME);
    await n.press("Backspace");
    await n.saved("1. a\n   ```\n   c\n   ```\n2. d\n");
    const under = "- a\n\n```\ncode\n```\n";
    await n.open(under);
    await n.doc.locator("code").first().click();
    await n.press(HOME);
    await n.press("Backspace", 3);
    await quiet(under);
    assert.equal(await n.doc.locator("li").count(), 1, "never an item of the list");
    assert.deepEqual(n.errors, []);
  } finally {
    await n.close();
  }
});

test("Lists: Delete at an item's end takes the next line up, in one press", { skip, timeout: 180_000 }, async () => {
  const n = await note("listdel");
  const { page } = n;
  try {
    const cases: [string, string, string, string][] = [
      ["the next item", "1. item 1\n2. item 2\n3. text\n4. four\n", "item 2", "1. item 1\n2. item 2|text\n3. four\n"],
      ["to-dos", "- [ ] a\n- [x] text\n  - [ ] c\n", "a", "- [ ] a|text\n  - [ ] c\n"],
      ["a nested item", "- a\n  - x\n    - y\n- z\n", "a", "- a|x\n  - y\n- z\n"],
      ["from a nested item", "- a\n  - deep\n- text\n  - child\n", "deep", "- a\n  - deep|text\n  - child\n"],
      ["the paragraph under the list", "- a\n- b\n\ntext\n", "b", "- a\n- b|text\n"],
      ["between two lists", "1. a\n\ntext\n\n1. c\n", "a", "1. a|text\n2. c\n"],
      ["a heading under the list", "- a\n\n## text\n", "a", "- a|text\n"],
      ["another list", "- a\n\n1. b\n2. c\n", "a", "- a|b\n\n1. c\n"],
      ["a quote under the list", "- a\n\n> text\n", "a", "- a\n\ntext\n"],
    ];
    for (const [name, before, words, after] of cases) {
      await n.open(before);
      await n.caret(words, END);
      await n.press("Delete");
      await n.saved(after.replace("|", ""));
      // the caret stays at the end of its line
      await page.keyboard.type("|");
      await n.saved(after.includes("|") ? after : after.replace("a\n\ntext", "a|\n\ntext"));
      await n.press("ControlOrMeta+z", 2);
      await n.saved(before);
      assert.deepEqual(n.errors, [], name);
    }
    // a rule under the list is selected, never made an item of it: under the list, or under a nested one in an item
    for (const [rule, words, items] of [
      ["- a\n\n---\n\nz\n", "a", 1],
      ["- a\n  - b\n\n  ---\n- c\n", "b", 3],
    ] as const) {
      await n.open(rule);
      await n.caret(words, END);
      await n.press("Delete");
      await page.waitForTimeout(700);
      assert.equal(n.read(), rule);
      assert.equal(await n.doc.locator(".ProseMirror-selectednode").count(), 1);
      assert.equal(await n.doc.locator("li").count(), items);
    }
    assert.deepEqual(n.errors, []);
  } finally {
    await n.close();
  }
});

/** What a page or a file says, as its lists and lines: the two must be the same. */
const onPage = (page: Page) =>
  page.locator(".pm-doc").evaluate((doc) => {
    const out: string[] = [];
    const walk = (at: Element) => {
      for (const el of at.children) {
        if (/^(UL|OL|LI|BLOCKQUOTE)$/.test(el.tagName)) {
          out.push(el.tagName);
          walk(el);
          out.push("/");
        } else if (el.tagName === "P") {
          if (el.textContent) out.push(el.textContent);
        } else if (!/pm-(code|math|raw|embed)/.test(el.className)) walk(el);
      }
    };
    walk(doc);
    return out.join(" ");
  });
const inFile = (text: string) => {
  const out: string[] = [],
    tags: Record<string, string> = { bullet_list: "UL", ordered_list: "OL", list_item: "LI", blockquote: "BLOCKQUOTE" };
  const walk = (at: Node) =>
    at.forEach((n) => {
      if (tags[n.type.name]) {
        out.push(tags[n.type.name]);
        walk(n);
        out.push("/");
      } else if (n.type.name === "paragraph") {
        if (n.textContent) out.push(n.textContent);
      } else walk(n);
    });
  walk(parse(text));
  return out.join(" ");
};
const letters = (text: string) => text.replace(/\[[ x]\]/g, "").replace(/[^a-z]/gi, "");
/** The numbers of every numbered list in the file, one after another from where it starts, as the page counts them. */
const miscounted = (text: string) => {
  const out: string[] = [];
  parse(text).descendants((n) => {
    if (n.type.name !== "ordered_list") return true;
    const numbers = n.content.content.map((item) => Number(item.attrs.number));
    if (numbers.some((x, i) => x !== (n.attrs.order as number) + i)) out.push(numbers.join(" "));
    return true;
  });
  return out;
};

test("Lists: a line right under a quote goes to the quote's end, in one press, and never back and forth", {
  skip,
  timeout: 120_000,
}, async () => {
  const n = await note("listquote");
  const { page } = n;
  try {
    for (const [before, words, after] of [
      ["> quote\n\ntext\n", "text", "> quote|text\n"],
      ["> one\n>\n> two\n\ntext\n\nlast\n", "text", "> one\n>\n> two|text\n\nlast\n"],
      ["> [!note]\n> body\n\ntext\n", "text", "> [!note]\n> body|text\n"],
      ["> - item\n\ntext\n", "text", "> - item|text\n"],
    ]) {
      await n.open(before);
      await n.caret(words);
      await n.press("Backspace");
      await n.saved(after.replace("|", ""));
      await page.keyboard.type("|");
      await n.saved(after);
      await n.press("ControlOrMeta+z", 2);
      await n.saved(before);
    }
    // a line of a quote leaves it, then goes back to the end of what is left, one press each
    await n.open("> one\n>\n> two\n");
    await n.caret("two");
    await n.press("Backspace");
    await n.saved("> one\n\ntwo\n");
    await n.press(HOME);
    await n.press("Backspace");
    await n.saved("> onetwo\n");
    // an empty line under a quote goes, the caret at the quote's end
    await n.open("> quote\n\nz\n");
    await n.caret("z", END);
    await n.press("Backspace", 2);
    await page.keyboard.type("|");
    await n.saved("> quote|\n");
    // a code block under a quote stays as it is, never a line of it
    const code = "> quote\n\n```\ncode\n```\n";
    await n.open(code);
    await n.doc.locator("code").first().click();
    await n.press(HOME);
    await n.press("Backspace", 3);
    await page.waitForTimeout(700);
    assert.equal(n.read(), code);
    assert.deepEqual(n.errors, []);
  } finally {
    await n.close();
  }
});

test("Lists: beside code, a formula, a rule, a picture or HTML, the block is selected first and the line keeps all", {
  skip,
  timeout: 240_000,
}, async () => {
  const n = await note("listblock");
  const { page } = n;
  const selected = () => n.doc.locator(".ProseMirror-selectednode").count();
  /** One `key`: the block is selected and the note is as before. */
  const selects = async (key: string, text: string) => {
    await n.press(key);
    await page.waitForTimeout(700); // long enough for a change to be saved
    assert.equal(n.read(), text);
    assert.equal(await selected(), 1, text);
  };
  const LINE = "[[l]] **bold** $y$ and a long tail of plain words to click on";
  try {
    for (const block of ["```\ncode\n```", "$$\nx\n$$", "---", "![[pic.png]]", "<div>x</div>"]) {
      for (const [key, text, where] of [
        ["Backspace", `${block}\n\n${LINE}\n`, HOME],
        ["Delete", `${LINE}\n\n${block}\n`, END],
      ]) {
        await n.open(text);
        await n.caret(".*click on", where);
        await selects(key, text);
        await n.press(key); // the selected block, as after a click
        await n.saved(`${LINE}\n`);
        await n.press("ControlOrMeta+z");
        await n.saved(text);
        assert.deepEqual(n.errors, [], text);
      }
    }
    // with Shift or Ctrl (⌘) held it is the same: nothing is lost
    for (const key of ["Shift+Backspace", "ControlOrMeta+Backspace"]) {
      const text = `\`\`\`\ncode\n\`\`\`\n\n${LINE}\n`;
      await n.open(text);
      await n.caret(".*click on");
      await selects(key, text);
    }
    // an empty line beside one just goes, and the block is selected
    const under = "```\ncode\n```\n\nz\n";
    await n.open(under);
    await n.caret("z");
    await n.press("Enter");
    await n.press("ArrowUp");
    await selects("Backspace", under);
    assert.equal(await n.doc.locator(":scope > p").count(), 1);
    await n.press("Backspace");
    await n.saved("z\n");
    const over = "a\n\n```\ncode\n```\n";
    await n.open(over);
    await n.caret("a", END);
    await n.press("Enter");
    await selects("Delete", over);
    assert.equal(await n.doc.locator(":scope > p").count(), 1);
    await n.press("Delete");
    await n.saved("a\n");
    // Delete at the end of the code itself takes no line into it
    const after = "```\ncode\n```\n\n**b** and a tail\n";
    await n.open(after);
    await n.doc.locator("code").first().click();
    await n.press(END);
    await n.press("Delete", 2);
    await page.waitForTimeout(700);
    assert.equal(n.read(), after);
    // beside a list: an item under a code block in the item before, and Delete before code under the list
    await n.open("- a\n  ```\n  code\n  ```\n- **text** [[x]]\n");
    await n.caret("text .*");
    await selects("Backspace", "- a\n  ```\n  code\n  ```\n- **text** [[x]]\n");
    await n.press("Backspace");
    await n.saved("- a\n- **text** [[x]]\n");
    await n.open("- a\n- b\n\n```\ncode\n```\n");
    await n.caret("b", END);
    await selects("Delete", "- a\n- b\n\n```\ncode\n```\n");
    await n.press("Delete");
    await n.saved("- a\n- b\n");
    // a heading is made text first, then as any line
    await n.open("```\ncode\n```\n\n## head\n");
    await n.doc.locator("h2").click();
    await page.waitForTimeout(250); // as caret() does
    await n.press(HOME);
    await n.press("Backspace");
    await n.saved("```\ncode\n```\n\nhead\n");
    await selects("Backspace", "```\ncode\n```\n\nhead\n");
    assert.deepEqual(n.errors, []);
  } finally {
    await n.close();
  }
});

test("Lists: Backspace at the start of every line, up to ten times: no state twice, no letter lost", {
  skip,
  timeout: 420_000,
}, async () => {
  const n = await note("listsweep");
  const { page } = n;
  const NOTE =
    "- apple\n- banana\n  - cherry\n    - damson\n  - elder\n- fig\n\n1. grape\n2. hazel\n   1. iris\n   2. juniper\n3. kiwi\n\n" +
    "- [ ] lemon\n- [x] mango\n  - [ ] nut\n- [ ] olive\n\npear after the lists\n\n```\ncc\n```\n\n**quince** under code\n\n" +
    "$$\nx\n$$\n\nraisin under a formula\n\n---\n\nsloe under a rule\n\n![[pic.png]]\n\ntomato under a picture\n\n" +
    "<div>h</div>\n\nugli under html\n\n- vine\n  ```\n  dd\n  ```\n- wax\n\n> yam in a quote\n>\n> zest too\n\nbean under a quote\n";
  const LINES = [
    ..."apple banana cherry damson elder fig grape hazel iris juniper kiwi lemon mango nut olive vine wax".split(" "),
    ...["pear after the lists", "quince under code", "raisin under a formula", "sloe under a rule"],
    ...["tomato under a picture", "ugli under html", "yam in a quote", "zest too", "bean under a quote"],
  ];
  try {
    for (const line of LINES) {
      await n.open(NOTE);
      await n.caret(line);
      const seen = [await onPage(page)];
      for (let press = 1; press <= 10; press++) {
        await n.press(HOME);
        await n.press("Backspace");
        const now = await onPage(page);
        if (now === seen.at(-1)) break; // it has stopped
        assert.ok(!seen.includes(now), `${line}, press ${press}: a state seen before: ${now}`);
        seen.push(now);
        await waitForFile(n.file, (text) => inFile(text) === now); // the file says what the page does
        const text = n.read();
        assert.equal(letters(text), letters(NOTE), `${line}, press ${press}: ${text}`);
        assert.deepEqual(miscounted(text), [], `${line}, press ${press}: ${text}`);
      }
      // it moved, or the block beside it is selected
      assert.ok(seen.length > 1 || (await n.doc.locator(".ProseMirror-selectednode").count()) === 1, line);
      // one Ctrl Z for each press gives the note back
      await n.press("ControlOrMeta+z", seen.length - 1);
      await n.saved(NOTE);
      assert.deepEqual(n.errors, []);
    }
  } finally {
    await n.close();
  }
});
