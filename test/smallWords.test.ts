// Small things a person meets in the window, end to end in a browser: the status menu, the name in Rename…, the caret
// of a new file, one of something, Shift Enter, a timeline's end. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { CTRL, END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const MOD = CTRL === "⌘" ? "Meta" : "Control";
async function setup(files: Record<string, string>) {
  const tmp = tempDir("mlc-small-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_small", name: "Furuta Lab" }),
    file = (name: string) => path.join(hub, name);
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    fs.writeFileSync(file(name), text);
  }
  const app = await startApp(hub, { tmp }),
    errors: string[] = [];
  const open = async (query: string) => {
    const page = await (await app.browser.newContext({ viewport: { width: 1300, height: 860 } })).newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${app.url}?${query}`);
    await page.locator("header.bar").waitFor();
    return page;
  };
  return { ...app, errors, file, open };
}
const until = async (ok: () => Promise<boolean>, what: string) => {
  for (const end = Date.now() + 8000; !(await ok()); await new Promise((r) => setTimeout(r, 100)))
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
};

test("a new hub's status menu has open, in progress and done; Add property starts with open", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup({ "a.md": "# Bench day\n\nWords.\n" });
  try {
    const page = await t.open("open=a.md");
    await page.getByRole("button", { name: "Add property" }).click();
    await page.getByRole("menuitem", { name: "status", exact: true }).click();
    await waitForFile(t.file("a.md"), (s) => /^status: open$/m.test(s));
    await page.locator(".props .st.pick").click();
    const menu = page.getByRole("menu", { name: "Set status" });
    assert.deepEqual(
      (await menu.locator('[role^="menuitem"]').allInnerTexts()).map((s) => s.trim()),
      ["open", "in progress", "done", "Other…"],
    );
    await menu.getByText("done", { exact: true }).click();
    await waitForFile(t.file("a.md"), (s) => /^status: done$/m.test(s));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Rename… has the name alone chosen, so what is typed leaves the file in its folder", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup({ "runs/pump.md": "# Pump\n" });
  try {
    const page = await t.open("open=runs/pump.md");
    await page.locator(".pm-doc h1").waitFor();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    await page.getByRole("menuitem", { name: "Rename…" }).click();
    await page.getByRole("dialog", { name: "Rename" }).waitFor();
    await page.keyboard.type("valve");
    await page.keyboard.press("Enter");
    await until(async () => fs.existsSync(t.file("runs/valve.md")), "the note renamed in its folder");
    assert.ok(!fs.existsSync(t.file("valve.md")) && !fs.existsSync(t.file("runs/pump.md")));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a new table and a new script have the caret, under what they start with", {
  skip,
  timeout: 60_000,
}, async () => {
  const t = await setup({ "a.md": "# Bench day\n\nWords.\n" });
  try {
    const page = await t.open("open=a.md");
    await page.locator(".pm-doc h1").waitFor();
    for (const [type, name, typed, want] of [
      ["Table (.csv)", "run.csv", "0,1.5\n1,1.7", "time,value\n0,1.5\n1,1.7"],
      ["Python (.py)", "fit.py", "a = 1", '"""fit."""\na = 1'],
    ]) {
      await page.locator(".mfiles").getByRole("button", { name: "New note", exact: true }).click();
      const field = page.getByRole("dialog", { name: "New file" }).getByRole("textbox", { name: "Name" });
      await page.locator('button.select[aria-label="Type"]').click();
      await page.locator(".select-menu .menu-item", { hasText: type }).click();
      await field.fill(name.replace(/\..*/, ""));
      await field.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.type(typed); // at once: what is typed before the file shows is its text too
      await waitForFile(t.file(name), (s) => s.trimEnd() === want);
    }
    assert.equal(fs.readFileSync(t.file("a.md"), "utf8").includes("1.5"), false, "nothing went into the note before");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("Shift Enter goes on in the next line of the same paragraph", { skip, timeout: 60_000 }, async () => {
  const t = await setup({ "a.md": "# Bench day\n\nalpha\n\n- [ ] item\n\n## Later\n" });
  try {
    const page = await t.open("open=a.md");
    const line = async (words: string, next: string) => {
      await page.locator(".pm-doc p").getByText(words).click();
      await page.keyboard.press(END);
      await page.keyboard.press("Shift+Enter");
      await page.keyboard.type(next, { delay: 15 });
    };
    await line("alpha", "- beta");
    await line("item", "more");
    await waitForFile(t.file("a.md"), "# Bench day\n\nalpha\\\n\\- beta\n\n- [ ] item\\\n  more\n\n## Later\n");
    const p = page.locator(".pm-doc p", { hasText: "alpha" });
    assert.equal(await p.innerText(), "alpha\n- beta", "two lines, and no backslash to see");
    // in a heading, which is one line in the file, the key does nothing
    await page.locator(".pm-doc h2").click();
    await page.keyboard.press(END);
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("on");
    await waitForFile(t.file("a.md"), (s) => s.endsWith("\n## Lateron\n"));
    for (let i = 0; i < 6; i++) await page.keyboard.press(`${MOD}+z`);
    await waitForFile(t.file("a.md"), "# Bench day\n\nalpha\n\n- [ ] item\n\n## Later\n");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("one of something is said as one", { skip, timeout: 60_000 }, async () => {
  const t = await setup({ "a.md": "# Pump test\n\nSee [[b]].\n\n```python\n1\n```\n", "b.md": "Words\n" });
  try {
    const page = await t.open("open=a.md");
    await page.locator(".pm-doc h1").waitFor();
    const info = page.locator(".note-info");
    await until(async () => /· 1 cell\b.*0 backlinks · 1 link$/.test((await info.textContent()) ?? ""), "the counts");
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});

test("a timeline's end is picked on the page and kept in the view", { skip, timeout: 60_000 }, async () => {
  const t = await setup({
    "a.md":
      "---\nid: n_1\ncreated: 2026-03-02T09:00:00Z\ndue: 2026-03-09\nstatus: open\ntags: [pump]\n---\n# Pump test\n",
    ".paperboat/views/plan.toml": 'name = "Plan"\nshow = "timeline"\ngroup = "status"\n\n[filter]\ntags = "pump"\n',
  });
  try {
    const page = await t.open("view=.paperboat/views/plan.toml");
    await page.getByRole("button", { name: "Views", exact: true }).first().click();
    await page.locator(".tl .ms").waitFor();
    await page.locator("button.chip", { hasText: "until" }).click();
    const menu = page.getByRole("menu", { name: "Until" });
    assert.deepEqual(
      (await menu.locator('[role^="menuitem"]').allInnerTexts()).map((s) => s.trim()),
      ["none", "created", "due"],
    );
    await menu.getByText("due", { exact: true }).click();
    await page.locator(".tl .bar2").waitFor();
    // ten months of days, narrower than a name: the head's lines stand over the rows', no name runs into another and
    // no line crosses one
    const head = await page.locator(".tl .days").evaluate((days) => {
      const box = days.getBoundingClientRect(),
        all = [...days.children];
      const names = all
        .filter((e) => e.textContent)
        .map((e) => {
          const words = document.createRange();
          words.selectNodeContents(e);
          return words.getBoundingClientRect();
        });
      const lines = all
        .filter((e) => getComputedStyle(e).borderLeftColor !== "rgba(0, 0, 0, 0)")
        .map((e) => e.getBoundingClientRect().left);
      return {
        beside: Math.max(
          ...all.map((e, k) => Math.abs(e.getBoundingClientRect().left - box.left - (k * box.width) / all.length)),
        ),
        named: names.length,
        over: names.filter((t, i) => i > 0 && t.left < names[i - 1].right).length,
        crossed: names.filter((t) => lines.some((x) => x > t.left + 0.5 && x < t.right - 0.5)).length,
      };
    });
    assert.ok(head.beside < 1.5, `the head's lines stand ${head.beside} px beside the rows'`);
    assert.ok(head.named > 3 && head.over === 0, `${head.named} names, ${head.over} of them over the one before`);
    assert.equal(head.crossed, 0, "names a line runs through");
    await waitForFile(t.file(".paperboat/views/plan.toml"), (s) => /^until = "due"$/m.test(s));
    assert.deepEqual(t.errors, []);
  } finally {
    await t.close();
  }
});
