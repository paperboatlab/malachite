// Save as makes the file that shows, byte for byte: a picture and any other file that is no text came out empty, and
// a text lost its byte-order mark and whatever in it wasn't UTF-8. A note goes as its text (without the old one's id and
// seal), one that isn't UTF-8 as its bytes, which is said as it opens. A text whose file has gone is taken away the same
// way, by Download copy and by the line's Save as, and so is one that is no text. Needs the built page and a Chrome, as
// keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp, tempDir } from "./browser.ts";

const BOM = Buffer.from([0xef, 0xbb, 0xbf]);
/** No text: every byte there is, a NUL and no line's end among them. */
const noise = Buffer.from(Array.from({ length: 700 }, (_, i) => (i * 73 + 11) % 256));
const FILES: Record<string, Buffer> = {
  "pic.png": Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
  "clip.mp4": noise,
  "paper.pdf": noise,
  "part.stl": noise,
  "run.pbr": noise,
  "blob.bin": noise,
  "plant.psf": Buffer.from("psf\r\n"),
  // a name with no ending: its copy has the name typed, with none put on it
  LICENSE: Buffer.from("MIT License\n"),
  // a byte-order mark, and an é as Windows-1252 writes it
  "data.csv": Buffer.concat([BOM, Buffer.from("a,b\r\n1,caf"), Buffer.from([0xe9, 13, 10])]),
  "words.txt": Buffer.from("one\r\ntwo"),
  "drawn.svg": Buffer.concat([BOM, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>\r\n')]),
};

test("Save as writes the file that shows, byte for byte, over another one too", {
  skip,
  timeout: 180_000,
}, async () => {
  const dir = tempDir("mlc-copy-"),
    hub = path.join(dir, "hub");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat/hub.toml"), 'id = "h_copy"\nname = "copy"\nschema = 3\n');
  for (const [f, bytes] of Object.entries(FILES)) fs.writeFileSync(path.join(hub, f), bytes);
  fs.writeFileSync(path.join(hub, "old.png"), "what was there");
  const { browser, url, close } = await startApp(hub, { tmp: dir });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.goto(url);
    const note = page.getByRole("region", { name: "Note", exact: true });
    /** Shows `file` and saves it as `to`, by the dialog's Save or Replace. */
    const saveAs = async (file: string, to: string, key: "Save" | "Replace" = "Save") => {
      await page.locator(`.file-row[data-path="${file}"]`).click();
      await note.locator(".crumb b", { hasText: file }).waitFor();
      await page.keyboard.press("ControlOrMeta+Shift+S");
      const dialog = page.getByRole("dialog", { name: "Save the file as" });
      await dialog.getByRole("textbox", { name: "File name" }).fill(to);
      await dialog.getByRole("button", { name: key, exact: true }).click();
      await note.locator(".crumb b", { hasText: to }).waitFor();
    };
    for (const [file, bytes] of Object.entries(FILES)) {
      const to = `copy-of-${file}`;
      await saveAs(file, to);
      assert.deepEqual(fs.readFileSync(path.join(hub, to)), bytes, file);
      assert.deepEqual(fs.readFileSync(path.join(hub, file)), bytes, `${file} itself`);
    }
    await saveAs("pic.png", "old.png", "Replace");
    assert.deepEqual(fs.readFileSync(path.join(hub, "old.png")), FILES["pic.png"]);
    assert.ok(!fs.existsSync(path.join(hub, "old (2).png")), "replaced, not beside it");
  } finally {
    await close();
  }
});

test("a text whose file has gone is downloaded and saved byte for byte", { skip, timeout: 120_000 }, async () => {
  const dir = tempDir("mlc-gonecopy-"),
    hub = path.join(dir, "hub"),
    file = path.join(hub, "data.csv");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat/hub.toml"), 'id = "h_gone"\nname = "gone"\nschema = 3\n');
  const bytes = FILES["data.csv"];
  fs.writeFileSync(file, bytes);
  const { browser, url, close } = await startApp(hub, { tmp: dir });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.goto(`${url}?open=data.csv`);
    const note = page.getByRole("region", { name: "Note", exact: true });
    await note.getByText("a,b").first().waitFor();
    fs.rmSync(file);
    const line = page.locator(".note .file-strip");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      line.getByRole("button", { name: "Download copy" }).click(),
    ]);
    assert.deepEqual(fs.readFileSync((await download.path())!), bytes, "Download copy");
    await line.getByRole("button", { name: "Save as…" }).click();
    const dialog = page.getByRole("dialog", { name: "Save as" });
    await dialog.getByRole("textbox").fill("kept.csv");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await note.locator(".crumb b", { hasText: "kept.csv" }).waitFor();
    assert.deepEqual(fs.readFileSync(path.join(hub, "kept.csv")), bytes, "Save as");
  } finally {
    await close();
  }
});

test("a note that isn't UTF-8 is said once, left as it is, and copied byte for byte", {
  skip,
  timeout: 180_000,
}, async () => {
  const dir = tempDir("mlc-latin-"),
    hub = path.join(dir, "hub"),
    file = path.join(hub, "old.md");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat/hub.toml"), 'id = "h_latin"\nname = "latin"\nschema = 3\n');
  // é and è as Windows-1252 writes them, and an à as UTF-8 does: its second byte is a space to some readers
  const words = (id: string) =>
    Buffer.from(`---\n${id}title: Caf\xe9 \xc3\xa0\n---\n\n# Caf\xe9\n\nun caf\xe9 \xc3\xa0 la cr\xe8me\n`, "latin1");
  const bytes = words("id: n_latin\n"),
    copy = words("");
  fs.writeFileSync(file, bytes);
  fs.writeFileSync(path.join(hub, "new.md"), "# Caf\u00e9\n");
  const { browser, url, close } = await startApp(hub, { tmp: dir });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.goto(`${url}?open=new.md`);
    const note = page.getByRole("region", { name: "Note", exact: true }),
      said = page.locator(".toast", { hasText: "is not UTF-8 text" });
    const show = async (name: string) => {
      await page.locator(`.file-row[data-path="${name}"]`).click();
      await note.locator(".crumb b", { hasText: name }).waitFor();
    };
    await note.getByText("Caf\u00e9").first().waitFor();
    assert.equal(await said.count(), 0, "a note in UTF-8 is said nothing of");
    await show("old.md");
    await said.getByText("old.md is not UTF-8 text").waitFor();
    await page.waitForTimeout(3000); // longer than a save takes to start
    assert.deepEqual(fs.readFileSync(file), bytes, "opening it writes nothing");
    await said.getByRole("button", { name: "Dismiss" }).click();
    await said.waitFor({ state: "detached" });
    await show("new.md");
    await show("old.md");
    await page.waitForTimeout(1000);
    assert.equal(await said.count(), 0, "once");

    await page.keyboard.press("ControlOrMeta+Shift+S");
    const dialog = page.getByRole("dialog", { name: /^Save .* as$/ });
    await dialog.getByRole("textbox", { name: "File name" }).fill("copy.md");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await note.locator(".crumb b", { hasText: "copy.md" }).waitFor();
    assert.deepEqual(fs.readFileSync(path.join(hub, "copy.md")), copy, "Save as");
    assert.deepEqual(fs.readFileSync(file), bytes, "old.md itself");

    await show("old.md");
    await page.waitForTimeout(1000); // its bytes are read
    fs.rmSync(file);
    const line = page.locator(".note .file-strip");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      line.getByRole("button", { name: "Download copy" }).click(),
    ]);
    assert.deepEqual(fs.readFileSync((await download.path())!), bytes, "Download copy of the gone note");
    await line.getByRole("button", { name: "Save as\u2026" }).click();
    const gone = page.getByRole("dialog", { name: "Save as" });
    await gone.getByRole("textbox").fill("kept.md");
    await gone.getByRole("button", { name: "Save", exact: true }).click();
    await note.locator(".crumb b", { hasText: "kept.md" }).waitFor();
    assert.deepEqual(fs.readFileSync(path.join(hub, "kept.md")), copy, "Save as of the gone note");
  } finally {
    await close();
  }
});

test("a file that is no text, gone while it shows, gets the line, with a copy of the bytes it had", {
  skip,
  timeout: 180_000,
}, async () => {
  const dir = tempDir("mlc-gonebin-"),
    hub = path.join(dir, "hub");
  fs.mkdirSync(path.join(hub, ".paperboat"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".paperboat/hub.toml"), 'id = "h_bin"\nname = "bin"\nschema = 3\n');
  const at = (f: string) => path.join(hub, f);
  fs.writeFileSync(at("pic.png"), FILES["pic.png"]);
  fs.writeFileSync(at("blob.bin"), noise);
  fs.writeFileSync(at("big.bin"), Buffer.alloc((25 << 20) + 1));
  fs.writeFileSync(at("LICENSE"), FILES.LICENSE);
  fs.writeFileSync(at("run.pbr"), noise);
  fs.writeFileSync(at("a.md"), "# A\n");
  const { browser, url, close } = await startApp(hub, { tmp: dir });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
    await page.goto(`${url}?open=a.md`);
    const note = page.getByRole("region", { name: "Note", exact: true }),
      line = page.locator(".note .file-strip"),
      key = (name: string) => line.getByRole("button", { name, exact: true });
    /** Shows `f`, and waits for its bytes where they are read. */
    const show = async (f: string) => {
      const asked = page
        .waitForResponse((r) => r.url().endsWith(`/api/raw?path=${f}`), { timeout: 5000 })
        .catch(() => null); // none: the line is what is missed below
      await page.locator(`.file-row[data-path="${f}"]`).click();
      await note.locator(".crumb b", { hasText: f }).waitFor();
      const read = await asked;
      if (f !== "big.bin") await read?.finished();
      await page.waitForTimeout(300);
    };
    const downloaded = async () => {
      const [d] = await Promise.all([page.waitForEvent("download"), key("Download copy").click()]);
      return fs.readFileSync((await d.path())!);
    };

    // deleted by another program
    await show("pic.png");
    fs.rmSync(at("pic.png"));
    await line.waitFor();
    assert.equal(await key("Restore").count(), 0);
    // the picture stays, drawn from those bytes
    await page.waitForFunction(() => {
      const img = document.querySelector<HTMLImageElement>(".fileview .media img");
      return !!img?.src.startsWith("blob:") && img.naturalWidth > 0;
    });
    assert.deepEqual(await downloaded(), FILES["pic.png"], "Download copy");
    await key("Save as\u2026").click();
    const dialog = page.getByRole("dialog", { name: "Save as" });
    await dialog.getByRole("textbox").fill("kept.png");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await note.locator(".crumb b", { hasText: "kept.png" }).waitFor();
    assert.deepEqual(fs.readFileSync(at("kept.png")), FILES["pic.png"], "Save as");
    await line.waitFor({ state: "detached" });

    // a name with no ending is typed for a copy as for any Save as
    await show("LICENSE");
    fs.rmSync(at("LICENSE"));
    await key("Save as\u2026").click();
    await dialog.getByRole("textbox").fill("COPYING");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await note.locator(".crumb b", { hasText: "COPYING" }).waitFor();
    assert.deepEqual(fs.readFileSync(at("COPYING")), FILES.LICENSE, "LICENSE");
    await line.waitFor({ state: "detached" });

    // trashed, and another file then has its name: the line stays, and the copy is of what showed
    await show("blob.bin");
    const trashed = await page.evaluate(async () => {
      const headers = { "content-type": "application/json" };
      return (await fetch("/api/trash", { method: "POST", headers, body: '{"path":"blob.bin"}' })).status;
    });
    assert.equal(trashed, 200);
    await key("Restore").waitFor();
    fs.writeFileSync(at("blob.bin"), "another");
    await page.locator('.file-row[data-path="blob.bin"]').waitFor();
    await page.waitForTimeout(2500);
    assert.deepEqual(await downloaded(), noise, "not the other file's");
    fs.rmSync(at("blob.bin"));
    await key("Restore").click();
    await line.waitFor({ state: "detached" });
    assert.deepEqual(fs.readFileSync(at("blob.bin")), noise, "Restore");

    // a results file is read by the server's service, never by the page: the line, with nothing to save
    const reads: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/raw?path=run.pbr")) reads.push(r.url());
    });
    await page.locator('.file-row[data-path="run.pbr"]').click();
    await note.locator(".crumb b", { hasText: "run.pbr" }).waitFor();
    await page.waitForTimeout(1000);
    assert.deepEqual(reads, [], "a results file as it shows");
    fs.rmSync(at("run.pbr"));
    await line.waitFor();
    assert.equal(await key("Download copy").count(), 0);
    assert.equal(await key("Save as\u2026").count(), 0);

    // too big to have been kept: said all the same, with nothing to save
    await show("big.bin");
    fs.rmSync(at("big.bin"));
    await line.waitFor();
    assert.equal(await key("Download copy").count(), 0);
    assert.equal(await key("Save as\u2026").count(), 0);
  } finally {
    await close();
  }
});
