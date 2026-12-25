// actors.mjs <scene>: the other people of the shared hub, as headless browsers. Prints "ready" and stays.
// The code of the shared hub comes in SHARE_CODE, so no file holds it.
const { chromium } = await import(`${process.env.PBD_ENV}/shots/node_modules/playwright-core/index.mjs`);
const scene = process.argv[2];
const browser = await chromium.launch({ executablePath: process.env.SHOTS_CHROME, headless: true });
process.on("SIGTERM", async () => {
  await browser.close();
  process.exit(0);
});
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

const page = async (url) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(180000);
  await p.goto(url);
  return p;
};
const join = async (name) => {
  const p = await page("http://127.0.0.2:32041/");
  await p.fill("#code", process.env.SHARE_CODE);
  await p.fill("#name", name);
  await p.click("button[type=submit]");
  await p.getByText("New note").first().waitFor();
  await wait(3);
  return p;
};
const openNote = async (p, words, title) => {
  await p.keyboard.press("Control+k");
  await wait(1.5);
  await p.keyboard.type(words);
  await wait(2.5);
  await p.keyboard.press("Enter");
  await p.locator(".ProseMirror h1", { hasText: title }).waitFor();
  await wait(3);
};
// Mei in Pump check: "60 %" selected, the pointer after the end of its line
const meiInPumpCheck = async () => {
  const p = await join("Mei");
  await openNote(p, "pump check", "Pump check");
  const r = await p.evaluate(() => {
    const w = document.createTreeWalker(document.querySelector(".ProseMirror"), NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const i = n.data.indexOf("60 %");
      if (i < 0) continue;
      const g = document.createRange();
      g.setStart(n, i);
      g.setEnd(n, i + 4);
      const b = g.getBoundingClientRect();
      g.selectNodeContents(n.parentElement.closest("p, li"));
      const line = [...g.getClientRects()].filter((c) => c.top < b.bottom && c.bottom > b.top);
      return { x: b.x, y: b.y + b.height / 2, w: b.width, end: Math.max(...line.map((c) => c.right)) };
    }
  });
  await p.mouse.move(r.x + 0.5, r.y);
  await p.mouse.down();
  await p.mouse.move(r.x + r.w - 0.5, r.y, { steps: 5 });
  await p.mouse.up();
  await wait(1.5);
  await p.mouse.move(r.end + 30, r.y - 2);
  await wait(1.5);
  await p.mouse.move(r.end + 32, r.y - 2);
  return p;
};

if (scene === "malachite-share-note") await meiInPumpCheck();
if (scene === "malachite-work-in-a-shared-hub-people") {
  await meiInPumpCheck();
  await openNote(await join("Lea"), "tank level", "Tank level");
}
if (scene === "malachite-interface-bar") await join("Mei");
if (scene === "malachite-write-an-algorithm-people") {
  // Tomas in the condition of the choice, the pointer beside the step below it
  const p = await join("Tomas");
  await openNote(p, "valve", "Valve opening");
  await p.locator(".pm-algo-paper .algo-line", { hasText: "measure the flow" }).click();
  await p.locator(".pm-ac").waitFor();
  await wait(1.5);
  const field = p.getByLabel("Step 6: condition");
  await field.click();
  await p.keyboard.press("End");
  await wait(1);
  const b = await p.getByLabel("Step 7: move").boundingBox();
  await p.mouse.move(b.x + 330, b.y + b.height / 2);
  await wait(1);
  await p.mouse.move(b.x + 332, b.y + b.height / 2);
}
if (scene === "malachite-interface-log") {
  // Mei makes a note, renames its file and sets its status
  const mei = await join("Mei");
  await openNote(mei, "pump check", "Pump check");
  await mei.click('[aria-label="New note"]');
  await wait(2);
  await mei.fill("[role=dialog] input", "Valve test");
  await mei.keyboard.press("Enter");
  await mei.getByRole("treeitem", { name: "valve-test.md" }).click({ button: "right" });
  await mei
    .getByRole("menuitem", { name: /Rename/ })
    .first()
    .click();
  await wait(1.5);
  const path = await mei.evaluate(() => document.activeElement.value);
  await mei.keyboard.press("Control+a");
  await mei.keyboard.type(path.replace("valve-test", "valve-check"));
  await mei.keyboard.press("Enter");
  await mei.getByRole("treeitem", { name: "valve-check.md" }).waitFor();
  await wait(3);
  await mei.getByText("open", { exact: true }).click();
  await mei.getByText("done", { exact: true }).click();
  await wait(4);
  // the owner of the hub runs a cell and seals the note
  const own = await page("http://127.0.0.1:32042/");
  await own.getByText("New note").first().waitFor();
  await wait(5);
  await openNote(own, "pump check", "Pump check");
  await own.locator(".pm-code button", { hasText: "Run" }).first().click();
  await own.locator(".pm-code .cell .ofoot").first().waitFor({ timeout: 600000 });
  await wait(4);
  await own.getByRole("button", { name: /^Seal/ }).first().click();
  await wait(2);
  const confirm = own.locator("[role=dialog] button", { hasText: /^Seal/ });
  if (await confirm.count()) await confirm.first().click();
  await wait(4);
}
console.log("ready");
setInterval(() => {}, 1000);
