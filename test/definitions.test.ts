// What a quote or a list item holds that draws nothing (a link's definition, a footnote, a comment) is still in the file
// after that block is edited (malachite#940): a word typed in it, saved and read back. The last case in a browser, which
// needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Node } from "prosemirror-model";
import { EditorState } from "prosemirror-state";
import { parse, serialize } from "../shared/noteDocument.ts";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const THINGS = {
  "a link's definition": "[log]: notes/e1.md",
  "a definition with a title": '[log]: <notes/e 1.md> "The log"',
  "a definition over lines": '[log]:\n  notes/e1.md\n  "The log"',
  "a footnote of one word": "[^1]: https://example.org",
  "a footnote": "[^1]: A note of five words.",
  "a footnote with a link": "[^1]: See [the log](notes/e1.md) and `run`.",
  "an abbreviation": "*[HTML]: Hyper Text",
  "a block id": "^keep-me",
};

/** HTML, a comment too: a quote or an item that has some is drawn as nothing yet, and kept whole as written. */
const HTML = {
  "a comment": "<!-- keep me -->",
  "a comment over lines": "<!--\nkeep me\n\nand me\n-->",
  "a comment in a line": "a <!-- keep me --> b",
  "a processing instruction": "<?keep me?>",
  "a declaration": "<!DOCTYPE keep>",
  CDATA: "<![CDATA[keep me]]>",
  "an empty anchor": '<a id="keep"></a>',
};

/** `text` with `first` before its first line and `rest` before the others, an empty line's spaces left off. */
const under = (text: string, first: string, rest = first) =>
  text
    .split("\n")
    .map((l, i) => {
      const before = i ? rest : first;
      return l ? before + l : before.trimEnd();
    })
    .join("\n");

const PLACES: Record<string, (thing: string) => string> = {
  "a quote": (t) => under(`Edit here.\n\n${t}`, "> "),
  "a quote, first": (t) => under(`${t}\n\nEdit here.`, "> "),
  "a callout": (t) => under(`[!note]\nEdit here.\n\n${t}`, "> "),
  "an item": (t) => under(`Edit here.\n\n${t}`, "- ", "  "),
  "an item, first": (t) => under(`${t}\n\nEdit here.`, "- ", "  "),
  "a to-do": (t) => under(`Edit here.\n\n${t}`, "- [ ] ", "  "),
  "a numbered item": (t) => under(`Edit here.\n\n${t}`, "1. ", "   "),
  "an item in a quote": (t) => under(under(`Edit here.\n\n${t}`, "- ", "  "), "> "),
  "a quote in an item": (t) => under(under(`Edit here.\n\n${t}`, "> "), "- ", "  "),
  "a quote, beside a list": (t) => under(`- Edit here.\n\n${t}`, "> "),
};

/** `src` with "x " typed before "Edit here", as the file gets it. */
function typed(src: string) {
  const doc = parse(src);
  let at = -1;
  doc.descendants((n, pos) => {
    if (n.isText && at < 0 && n.text!.includes("Edit here")) at = pos + n.text!.indexOf("Edit here");
  });
  assert.ok(at >= 0, `no words to type in: ${JSON.stringify(src)}`);
  const state = EditorState.create({ doc });
  const next = state.apply(state.tr.insertText("x ", at)).doc;
  return { next, out: serialize(next) };
}

/** A document's blocks and words, without what says how they were written. */
const read = (n: Node): string =>
  n.isText
    ? n.text!
    : `${n.type.name}${n.type.name === "raw" ? n.attrs.src : ""}(${n.content.content.map(read).join(" ")})`;

/** `src` edited is `want` byte for byte, and `want` reads back as what was on the screen. */
function kept(src: string, want: string, message: string) {
  const { next, out } = typed(src);
  assert.equal(out, want, message);
  assert.equal(read(parse(out)), read(next), message);
}

test("editing a quote or a list item keeps the definitions, footnotes and comments in it", () => {
  for (const [thing, text] of Object.entries(THINGS))
    for (const [place, put] of Object.entries(PLACES)) {
      const src = `${put(text)}\n\nAfter.\n`;
      kept(src, src.replace("Edit here", "x Edit here"), `${thing} in ${place}`);
    }
});

test("a quote or an item with HTML in it stays as it is when the words after it are edited", () => {
  for (const [thing, text] of Object.entries(HTML))
    for (const [place, put] of Object.entries(PLACES)) {
      const src = `${put(text).replace("Edit here", "Quoted")}\n\nEdit here.\n`;
      assert.equal(parse(src).child(0).type.name, "raw", `${thing} in ${place}`);
      kept(src, src.replace("Edit here", "x Edit here"), `${thing} in ${place}`);
    }
});

test("definitions keep their lines, and a list around one stays tight", () => {
  for (const src of [
    // one under another, as written
    "> [a]: a.md\n> [b]: b.md\n>\n> Edit here.\n",
    // the first line of an item, and an item of one alone
    "- [log]: x.md\n  Edit here.\n- b\n",
    "> > [log]: x.md\n> >\n> > Edit here.\n",
    "> [the log][log] Edit here.\n>\n> [log]: x.md\n",
    "> Edit here.\n>\n>    [log]: x.md\n",
    // and outside a quote or an item, as they always were
    "[a]: a.md\n[b]: b.md\n\nEdit here.\n",
    "[^1]: Edit here, five words.\n",
  ])
    kept(src, src.replace("Edit here", "x Edit here"), JSON.stringify(src));
  // an item of a definition alone says nothing of the list: it stays as tight as its other items are
  kept("- [log]: x.md\n- Edit here.\n", "- [log]: x.md\n- x Edit here.\n", "an item of a definition alone");
});

test("in a browser: a word typed in a quote and in an item leaves their definitions in the file", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-definitions-");
  const hub = path.join(tmp, "hub"),
    file = path.join(hub, "notes", "t.md");
  makeHub(hub, { id: "h_definitions", name: "definitions" });
  fs.mkdirSync(path.join(hub, "notes"));
  const note = "> Quoted words.\n>\n> [log]: e1.md\n\n- Listed words.\n\n  [^1]: https://example.org\n";
  fs.writeFileSync(file, note);
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const doc = page.locator(".pm-doc");
    await page.goto(`${url}?open=notes/t.md&mode=blocks`);
    let want = note;
    for (const words of ["Quoted words.", "Listed words."]) {
      await doc.locator("p", { hasText: words }).click();
      // ProseMirror takes a jump right after the focus for the browser's doing (listBackspace.test.ts)
      await page.waitForTimeout(250);
      await page.keyboard.press(END);
      await page.keyboard.type(" More");
      want = want.replace(words, `${words} More`);
      await waitForFile(file, want);
    }
    // opened again, both are still there to see
    await page.reload();
    for (const kept of ["[log]: e1.md", "[^1]: https://example.org"])
      await doc.locator(".pm-raw pre", { hasText: kept }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
