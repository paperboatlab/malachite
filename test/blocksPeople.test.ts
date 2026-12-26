// Two people in one note on a shared hub: one moves a block, by the keys and by its handle, while what the other has
// typed in it is still on its way. It goes along with the block, once. Each in a browser of their own. Needs the build and
// a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { readCode, spoken } from "../server/shareCode.ts";
import { END, makeHub, skip, startApp, tempDir, waitForFile } from "./browser.ts";

const here = skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it");
const note = (...lines: string[]) => `# Shared\n\n${lines.join("\n\n")}\n`;

/** Ada and Grace, signed in, with the note open. What Ada sends can be held back and let go. */
async function people() {
  const tmp = tempDir("mlc-move-"),
    hub = makeHub(path.join(tmp, "hub"), { id: "h_shared", name: "lab" }),
    file = path.join(hub, "a.md");
  fs.writeFileSync(file, note("One.", "Two.", "Three."));
  const app = await startApp(hub, {
      tmp,
      share: { at: [{ ip: "127.0.0.2", name: "hub.test" }], cells: false },
      args: ["--host-resolver-rules=MAP hub.test 127.0.0.2"],
    }),
    url = app.share!.urls()[0],
    errors: string[] = [];
  const person = async (name: string) => {
    const page = await (await app.browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage();
    await page.addInitScript(() => {
      let held: (() => void)[] | undefined;
      window.WebSocket = class extends WebSocket {
        override send(data: Parameters<WebSocket["send"]>[0]) {
          const go = () => super.send(data);
          if (held) held.push(go);
          else go();
        }
      };
      Object.assign(window, {
        hold: () => {
          held = [];
        },
        letGo: () => {
          const all = held ?? [];
          held = undefined;
          for (const go of all) go();
        },
      });
    });
    page.setDefaultTimeout(10_000);
    page.on("pageerror", (e) => errors.push(`${name}: ${e}`));
    await page.goto(url);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Code").fill(spoken(readCode(hub)!));
    await page.getByRole("button", { name: "Open the hub" }).click();
    await page.locator("header.bar").waitFor();
    await page.goto(`${url}?open=a.md`);
    await page.locator(".pm-doc").getByText("Three.").waitFor();
    return page;
  };
  const [ada, grace] = await Promise.all([person("Ada"), person("Grace")]);
  return { ...app, file, errors, ada, grace, saved: (...lines: string[]) => waitForFile(file, note(...lines)) };
}
const line = (page: Page, words: string) => page.locator(".pm-doc p", { hasText: words });
const blocks = (page: Page) => page.locator(".pm-doc > p").allInnerTexts();
/** Ada types `words` at the end of the second line, and none of it arrives before Grace's `move` is on Ada's page, where
 *  the line is then the `at`th block. */
async function meanwhile(ada: Page, words: string, move: () => Promise<void>, at: number) {
  await line(ada, "Two.").click();
  await ada.keyboard.press(END);
  await ada.evaluate(() => (window as unknown as { hold(): void }).hold());
  await ada.keyboard.type(words);
  await move();
  await ada.waitForFunction((at) => document.querySelectorAll(".pm-doc > p")[at]?.textContent?.startsWith("Two."), at);
  await ada.evaluate(() => (window as unknown as { letGo(): void }).letGo());
}

test("a block moved by the keys, and by its handle, takes what another person types in it along", {
  skip: here,
  timeout: 120_000,
}, async () => {
  const { ada, grace, saved, errors, close } = await people();
  try {
    const first = "Two. typed meanwhile";
    await meanwhile(
      ada,
      " typed meanwhile",
      async () => {
        await line(grace, "Two.").click();
        await grace.keyboard.press("Alt+Shift+ArrowDown");
      },
      2,
    );
    await saved("One.", "Three.", first);
    assert.deepEqual(await blocks(ada), ["One.", "Three.", first]);
    await line(grace, first).waitFor();

    const second = `${first}, and more`;
    await meanwhile(
      ada,
      ", and more",
      async () => {
        // the block's handle, dragged above the first line
        const box = (await line(grace, "Two.").boundingBox())!;
        await grace.mouse.move(box.x + 30, box.y + 6);
        await grace.waitForFunction((y) => {
          const h = document.querySelector(".pm-handle");
          return !!h && Math.abs(h.getBoundingClientRect().top - y) < 12;
        }, box.y);
        const handle = (await grace.locator(".pm-handle").boundingBox())!,
          top = (await line(grace, "One.").boundingBox())!;
        await grace.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
        await grace.mouse.down();
        await grace.mouse.move(handle.x + 5, top.y - 2, { steps: 8 });
        await grace.locator(".drop-line").waitFor();
        await grace.mouse.up();
      },
      0,
    );
    await saved(second, "One.", "Three.");
    assert.deepEqual(await blocks(ada), [second, "One.", "Three."]);
    await line(grace, second).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
