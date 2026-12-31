// A file's size and a path's name read as the kit says them: the picker's preview with the
// kit's formatBytes, and Graph, Note and Side with the kit's baseName.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { skip, startApp, tempDir } from "./browser.ts";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Graph, Note and Side take a path's name from the kit's baseName, not a slice of their own", () => {
  for (const f of ["Graph.tsx", "Note.tsx", "Side.tsx"]) {
    const src = fs.readFileSync(path.join(root, "client", f), "utf8");
    assert.doesNotMatch(src, /lastIndexOf\("\/"\) \+ 1\)/, `${f} slices a name by hand`);
    assert.match(
      src,
      /import \{[^}]*\bbaseName\b[^}]*\} from "@paperboatlab\/ui\/workspace"/,
      `${f} imports the kit's baseName`,
    );
  }
});

test("Open file…'s preview gives a note's size in the kit's steps: 20 kB, not 20.0 kB", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("mlc-sizes-");
  const hub = path.join(tmp, "hub");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat/hub.toml"), 'id = "h_sizestest"\nname = "sizes"\nschema = 3\n');
  fs.writeFileSync(path.join(hub, "big.md"), `# Big\n\n${"x".repeat(20e3 - 8)}\n`);
  assert.equal(fs.statSync(path.join(hub, "big.md")).size, 20e3);
  const { browser, url, close } = await startApp(hub, { tmp, sock: path.join(tmp, "control.sock") });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
    await page.goto(url);
    await page
      .getByRole("treeitem", { name: /big\.md/ })
      .first()
      .waitFor();
    await page.keyboard.press("ControlOrMeta+o");
    await page
      .locator(".open-tree")
      .getByRole("treeitem", { name: /big\.md/ })
      .click();
    const prev = page.locator(".open-prev");
    await prev.getByText(/changed/).waitFor();
    assert.equal(await prev.locator("dl.facts dt:text-is('size') + dd").innerText(), "20 kB");
  } finally {
    await close();
  }
});

test("the too-big messages and the embed handle's glyph use the kit's formatBytes and baseName, none of their own", () => {
  const read = (f: string) => fs.readFileSync(path.join(root, "client", f), "utf8");
  for (const f of ["Note.tsx", "EmbedCards.tsx", "FlowCard.tsx"]) {
    assert.doesNotMatch(read(f), /1e6\)\.toFixed\(1\)\} MB/, `${f} writes a size in MB by hand`);
    assert.match(
      read(f),
      /import \{[^}]*\bformatBytes\b[^}]*\} from "@paperboatlab\/ui"/,
      `${f} imports the kit's formatBytes`,
    );
  }
  assert.doesNotMatch(read("editor/handles.tsx"), /lastIndexOf\("\/"\) \+ 1\)/, "handles.tsx slices a name by hand");
  assert.match(read("editor/handles.tsx"), /import \{[^}]*\bbaseName\b[^}]*\} from "@paperboatlab\/ui\/workspace"/);
  // create.ts is loaded by its unit test, where Node can't load the kit: it asks the path whether its last name has a
  // type, which needs no name at all
  assert.doesNotMatch(read("create.ts"), /lastIndexOf\("\/"\) \+ 1\)\)/, "create.ts slices a name by hand");
});
