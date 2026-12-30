// An algorithm's title names it as a heading does (malachite#718): `[[note#Title]]` and `![[note#Title]]` find it in the
// reader, an exported site and the note's editor; completion lists it, backlinks count it, and `[[#Title]]` reads its
// number. Needs the build; the browser test a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Hub } from "../server/hub.ts";
import { Index } from "../server/noteIndex.ts";
import { siteOf } from "../server/site.ts";
import { section, sectionNames } from "../shared/reader/content.ts";
import { makeHub, skip, startApp, tempDir } from "./browser.ts";

const BLOCK = (title: string) => `\`\`\`algorithm
Algorithm: ${title}
Input: a function f

return x
\`\`\``;

const ALGORITHMS = `# Algorithms

## Roots

${BLOCK("Bisection")}

> [!note] Faster
> \`\`\`algorithm
> Algorithm: Newton's method // from a guess
> while f(x) != 0
>   x <- x - f(x) / f'(x)
> \`\`\`

- in a list:

  \`\`\`algorithm
  Algorithm: Secant
  return x
  \`\`\`

\`\`\`\`md
${BLOCK("Only shown as code")}
\`\`\`\`

<!--
${BLOCK("Commented out")}
-->

\`\`\`algorithm
return x
\`\`\`

${BLOCK("Roots")}
`;

test("a note's section by an algorithm's title: its block, a heading of the name first; none in code", () => {
  assert.equal(section(ALGORITHMS, "bisection"), BLOCK("Bisection"));
  assert.equal(
    section(ALGORITHMS, "Newton's method"),
    "```algorithm\nAlgorithm: Newton's method // from a guess\nwhile f(x) != 0\n  x <- x - f(x) / f'(x)\n```",
  );
  assert.equal(section(ALGORITHMS, "Secant"), "```algorithm\nAlgorithm: Secant\nreturn x\n```");
  assert.match(section(ALGORITHMS, "Roots")!, /^## Roots\n/);
  assert.equal(section(ALGORITHMS, "Only shown as code"), null);
  assert.equal(section(ALGORITHMS, "Commented out"), null);
  assert.deepEqual(sectionNames(ALGORITHMS), ["Algorithms", "Roots", "Bisection", "Newton's method", "Secant"]);
});

const PAGE = `# Swing-up

The search for the angle is [[#Bisection]], after [[#Newton]] and [[#Bisection|the plain one]].

${BLOCK("Newton")}

${BLOCK("Bisection")}

It is [[Algorithms#Bisection]] again.

![[Algorithms#Secant]]
`;

/** A hub of two notes: one with algorithms, one that names them. */
function furuta(tmp: string) {
  const dir = makeHub(path.join(tmp, "hub"), { id: "h_algorithmlinks", name: "Furuta Lab" });
  fs.writeFileSync(path.join(dir, "Algorithms.md"), ALGORITHMS);
  fs.writeFileSync(path.join(dir, "Swing-up.md"), PAGE);
  return dir;
}

test("completion's list has the titles, and a link or an embed by one is a backlink", () => {
  const index = new Index(new Hub(furuta(tempDir("malachite-algorithmlinks-"))));
  index.build();
  assert.deepEqual(index.items.get("Algorithms.md")!.sections, sectionNames(ALGORITHMS));
  assert.deepEqual(index.backlinks("Algorithms.md"), ["Swing-up.md"]);
});

test("an exported site: the links land on the algorithm, the embed shows it, [[#Title]] reads its number", {
  skip,
}, async () => {
  const tmp = tempDir("malachite-algorithmlinks-"),
    out = path.join(tmp, "site"),
    hub = furuta(tmp);
  // a note's own U+0001, typed or decoded from a link, is how a held link stands while its page is drawn
  fs.writeFileSync(path.join(hub, "Odd.md"), "# Odd\n\nPasted \u00019\u0001 and [linked](%019%01.md).\n");
  const { problems } = await siteOf(hub, out, "/no-dist");
  assert.deepEqual(
    problems.filter((p) => p.level === "error" && p.note !== "Odd.md"),
    [],
  );
  assert.match(fs.readFileSync(path.join(out, "Odd.html"), "utf8"), /Pasted 9 and /);
  const page = fs.readFileSync(path.join(out, "Swing-up.html"), "utf8"),
    other = fs.readFileSync(path.join(out, "Algorithms.html"), "utf8");
  // of the same note: the number counted on the page, the words kept where the link has its own
  assert.match(page, /href="#bisection"[^>]*>Algorithm 2<\/a>/);
  assert.match(page, /href="#newton"[^>]*>Algorithm 1<\/a>/);
  assert.match(page, /href="#bisection"[^>]*>the plain one<\/a>/);
  assert.match(page, /<h2 class="algo-title"[^>]*><span id="bisection"><\/span>/);
  // of another: the note and the title, at the algorithm
  assert.match(page, /href="Algorithms\.html#bisection"[^>]*>Algorithms › Bisection<\/a>/);
  assert.match(other, /<span id="bisection"><\/span><b>Algorithm 1<\/b> Bisection/);
  assert.match(other, /<span id="newton-s-method"><\/span>/);
  assert.match(page, /<b>Algorithm 1<\/b> Secant/);
});

test("Blocks: a link and an embed by title, [[#Title]] its number and followed, and the picker lists the titles", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("malachite-algorithmlinks-"),
    hub = furuta(tmp);
  const long = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n");
  fs.writeFileSync(
    path.join(hub, "Swing-up.md"),
    PAGE.replace("![[Algorithms#Secant]]", `${long}\n\n![[Algorithms#Secant]]`).replace(
      BLOCK("Newton"),
      `${long}\n\n${BLOCK("Newton")}`,
    ),
  );
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 } })).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${url}?open=Swing-up.md`);
    const doc = page.locator(".pm-doc"),
      links = doc.locator("p").first().locator(".cm-lp-wiki");
    await doc.locator(".pm-algo .algo").first().waitFor();
    assert.deepEqual(await links.allInnerTexts().then((t) => t.map((x) => x.replace("✎", "").trim())), [
      "Algorithm 2",
      "Algorithm 1",
      "the plain one",
    ]);
    assert.equal(await doc.locator(".cm-lp-wiki.miss").count(), 0, "none reads as not written");

    // followed: the algorithm comes into sight
    const second = doc.locator(".pm-algo").nth(1);
    assert.equal(await second.evaluate((e) => e.getBoundingClientRect().top < window.innerHeight), false);
    await links.first().click({ position: { x: 4, y: 4 } });
    await page.waitForFunction(() => {
      const top = document.querySelectorAll(".pm-algo")[1].getBoundingClientRect().top;
      return top >= 0 && top < window.innerHeight / 2;
    });
    assert.deepEqual(
      fs
        .readdirSync(hub)
        .filter((f) => f.endsWith(".md"))
        .sort(),
      ["Algorithms.md", "Swing-up.md"],
    );

    // the embed shows the algorithm
    const card = doc.getByRole("group", { name: "Embed Algorithms.md#Secant" });
    await card.scrollIntoViewIfNeeded();
    await card.locator(".algo-title", { hasText: "Secant" }).waitFor();

    // one more above them: the numbers move on
    await doc.getByRole("heading", { name: "Swing-up" }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("```");
    await doc.locator(".pm-code:not(.pm-algo) .pm-lang").fill("algorithm");
    await page.keyboard.press("Enter");
    await page.keyboard.type("x <- 1");
    await page.waitForFunction(() => document.querySelectorAll(".pm-algo").length === 3);
    await links.first().getByText("Algorithm 3").waitFor();

    // [[ lists a note's algorithms by their titles
    await doc.getByText("Paragraph 1.", { exact: true }).first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(" [[Algorithms#");
    const picker = page.getByRole("dialog").filter({ has: page.getByRole("combobox") });
    await picker.getByRole("option", { name: /Algorithms › Bisection/ }).waitFor();
    await picker.getByRole("option", { name: /Algorithms › Newton's method/ }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test("Malachite reader: a click on a link by title lands on the algorithm, on its page and on another", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("malachite-algorithmlinks-"),
    hub = furuta(tmp);
  const long = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n");
  fs.writeFileSync(path.join(hub, "Swing-up.md"), PAGE.replace(BLOCK("Bisection"), `${long}\n\n${BLOCK("Bisection")}`));
  fs.writeFileSync(path.join(hub, "Algorithms.md"), ALGORITHMS.replace("## Roots", `## Roots\n\n${long}`));
  const { browser, url, close } = await startApp(hub, { tmp });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 } })).newPage();
    await page.goto(`${url}reader/?page=Swing-up`);
    const inSight = (title: string) =>
      page.waitForFunction((t) => {
        const found = [...document.querySelectorAll(".algo-title")].find((h) => h.textContent!.includes(t));
        const top = found?.getBoundingClientRect().top ?? -1;
        return top >= 0 && top < window.innerHeight / 2;
      }, title);
    await page.getByRole("link", { name: "Algorithm 2", exact: true }).click();
    await inSight("Bisection");
    await page.getByRole("link", { name: "Algorithms › Bisection", exact: true }).click();
    await page.getByRole("heading", { name: "Algorithms", level: 1 }).waitFor();
    await inSight("Bisection");
  } finally {
    await close();
  }
});
