// A 3D file in a note (`![[arm.stl]]`, client/meshSlot.ts): in the note, in the reader, in an exported site (its own
// page, a page in a folder, the reader element on a website, Malachite's own /site/) and in a note exported as one HTML
// file, which draws it with nothing but itself. A mesh further down is read once the page is idle, for its picture on
// paper: a print from the top has them all. Needs the built page and a Chrome, as keys.test.ts. PB_SHOTS=<dir> keeps
// screenshots.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import type { BrowserContext, Locator, Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { Hub } from "../server/hub.ts";
import { noteHtml } from "../server/noteHtml.ts";
import { Index } from "../server/noteIndex.ts";
import { Sessions } from "../server/sessions.ts";
import { exportSite } from "../server/site.ts";
import { trust } from "../server/trust.ts";
import { type App, makeHub, skip, startApp, tempDir } from "./browser.ts";
import { png } from "./png.ts";

const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]; // WebGL with no graphics card

/** A box's eight corners and twelve triangles, facing out. */
const corners = ([x, y, z]: number[]) => Array.from({ length: 8 }, (_, i) => [i & 1 && x, i & 2 && y, i & 4 && z]);
const FACES = "021 132 465 576 014 154 236 376 042 246 153 357".split(" ").map((f) => [...f].map(Number));
function stl(size: number[]): Buffer {
  const at = corners(size);
  const b = Buffer.alloc(84 + FACES.length * 50);
  b.writeUInt32LE(FACES.length, 80);
  FACES.forEach((f, i) => f.flatMap((c) => at[c]).forEach((v, k) => b.writeFloatLE(v, 84 + i * 50 + 12 + k * 4)));
  return b;
}
const obj = (size: number[]) =>
  [
    ...corners(size).map((c) => `v ${c.join(" ")}`),
    "vt 0 0\nvt 1 0\nvt 1 1",
    ...FACES.map((f) => `f ${f.map((c, i) => `${c + 1}/${i + 1}`).join(" ")}`),
  ].join("\n");
/** Tall in z: it stands with z up, and lies with y up. */
const POST = [20, 20, 90];

const ply = [
  "ply\nformat ascii 1.0\nelement vertex 8",
  ...["x", "y", "z"].map((v) => `property float ${v}`),
  `element face ${FACES.length}\nproperty list uchar int vertex_indices\nend_header`,
  ...corners(POST).map((c) => c.join(" ")),
  ...FACES.map((f) => `3 ${f.join(" ")}`),
  "",
].join("\n");
const numbers = Buffer.concat([
  Buffer.from(new Float32Array(corners(POST).flat() as number[]).buffer),
  Buffer.from(new Uint16Array(FACES.flat()).buffer),
]);
const gltf = JSON.stringify({
  asset: { version: "2.0" },
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [0, 0, 0], max: POST },
    { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" },
  ],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: 96 },
    { buffer: 0, byteOffset: 96, byteLength: 72 },
  ],
  buffers: [{ byteLength: 168, uri: `data:application/octet-stream;base64,${numbers.toString("base64")}` }],
});

const filler = "A line of the note.\n\n".repeat(80);
const PAPER = `# On paper\n\n![[arm.stl]]\n\n${filler}![[arm.obj]]\n\n![[torn.stl]]\n\n![[large.stl]]\n\nThe end.\n`;
const FILES: Record<string, string | Buffer> = {
  "index.md": `# The arm\n\n\`\`\`toctree\nparts/wood\nplain\n\`\`\`\n\nThe part is [[meshes/arm.stl]].\n\n${filler}![[arm.stl]]\n\nThe end.\n`,
  "parts/wood.md": "# In wood\n\n![[meshes/arm.obj]]\n",
  "plain.md": "# Plain\n\nNo mesh.\n",
  "paper.md": PAPER,
  "sealed.md": `---\nsealed: 2026-12-20T10:00:00Z\nsealed_by: lab\n---\n${PAPER}`,
  "up.md": "# Which way is up\n\n![[post.stl]]\n\n![[post.ply]]\n\n![[post.obj]]\n\n![[post.gltf]]\n",
  "up/post.stl": stl(POST),
  "up/post.ply": ply,
  "up/post.obj": obj(POST),
  "up/post.gltf": gltf,
  "meshes/torn.stl": "solid torn",
  "meshes/large.stl": "",
  "meshes/arm.stl": stl([120, 24, 6]),
  "meshes/arm.obj": `mtllib arm.mtl\nusemtl wood\n${obj([120, 24, 6])}`,
  "meshes/arm.mtl": "newmtl wood\nKd 1 1 1\nmap_Kd looks/wood.png\nmap_Bump looks/bumps.png\n",
  "meshes/looks/wood.png": png(4, 4, [180, 120, 60]),
  "meshes/looks/bumps.png": png(4, 4, [180, 120, 60]),
};
const FACTS = "120 × 24 × 6 · 12 triangles";

let tmp: string, app: App, site: http.Server, at: string;
const hubDir = () => path.join(tmp, "hub");
const put = (p: string, body: string | Buffer) => {
  fs.mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true });
  fs.writeFileSync(path.join(tmp, p), body);
};
const open = (dir: string) => {
  const hub = new Hub(dir, { readOnly: true }),
    index = new Index(hub);
  index.build();
  const none = new Control(path.join(tmp, "none.sock"), false);
  return {
    hub,
    index,
    sessions: new Sessions(
      hub,
      none,
      () => {},
      (l, f) => index.resolve(l, f),
    ),
  };
};

if (!skip) {
  before(async () => {
    tmp = tempDir("mlc-mesh-");
    makeHub(hubDir(), { id: "h_mesh", name: "Furuta Lab" });
    for (const [f, body] of Object.entries(FILES)) put(`hub/${f}`, body);
    fs.truncateSync(path.join(hubDir(), "meshes/large.stl"), 26 << 20);
    await exportSite(open(hubDir()), path.join(tmp, "www/guide"));
    put(
      "www/host.html",
      `<!doctype html><script type="module" src="/guide/reader.js"></script>
       <malachite-reader src="/guide/" page="parts/wood" style="height:900px"></malachite-reader>`,
    );
    const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
    site = http.createServer((req, res) => {
      const f = path.join(tmp, "www", decodeURIComponent(new URL(req.url!, "http://x").pathname));
      if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return res.writeHead(404).end();
      res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" });
      res.end(fs.readFileSync(f));
    });
    await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
    at = `http://127.0.0.1:${(site.address() as { port: number }).port}/`;
    app = await startApp(hubDir(), { tmp, args: GL });
  });
  after(async () => {
    await new Promise((r) => site?.close(r));
    await app?.close();
  });
}

/** A page in a context of its own, what it loaded, and nothing that went wrong in it. */
async function pageOf(
  use: (page: Page, loaded: string[]) => Promise<void>,
  look: Parameters<App["browser"]["newContext"]>[0] = {},
) {
  const context: BrowserContext = await app.browser.newContext({ viewport: { width: 1200, height: 800 }, ...look });
  try {
    const page = await context.newPage();
    const loaded: string[] = [],
      wrong: string[] = [];
    page.on("request", (r) => loaded.push(decodeURIComponent(r.url())));
    page.on("pageerror", (e) => wrong.push(e.message));
    await use(page, loaded);
    assert.deepEqual(wrong, []);
  } finally {
    await context.close();
  }
}
/** The view's canvas once a frame of it is drawn: whether something stands on its ground, and the ground's colour. */
async function drawn(view: Locator, facts = FACTS): Promise<string> {
  await view.getByText(facts, { exact: true }).waitFor();
  const canvas = view.locator("canvas").first();
  const look = () =>
    canvas.evaluate((c: HTMLCanvasElement) => {
      const g = Object.assign(document.createElement("canvas"), { width: c.width, height: c.height }).getContext("2d")!;
      g.drawImage(c, 0, 0);
      const px = (x: number, y: number) => g.getImageData(x, y, 1, 1).data.join();
      return [px(2, 2), px(c.width >> 1, c.height >> 1)];
    });
  for (let i = 0; i < 100; i++) {
    const [ground, middle] = await look();
    if (ground !== middle && !ground.startsWith("0,0,0,0")) return ground;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(`nothing drawn: ${await look()}`);
}
const mesh = (page: Page, name = "meshes/arm.stl") => page.getByRole("group", { name: `Embed ${name}`, exact: true });
/** The 3D files a page loaded, and what draws them. */
const about = (loaded: string[]) =>
  loaded.flatMap((u) => /(?:mesh(?:-worker)?\.js|[\w-]+\.(?:stl|obj))\b/.exec(u) ?? []);
/** A mesh further down is read, and nothing of it drawn on the screen. */
async function readAhead(page: Page, loaded: string[]) {
  await onPaper(page).waitFor({ state: "attached" });
  assert.deepEqual(new Set(about(loaded)), new Set(["mesh.js", "mesh-worker.js", "arm.stl"]));
  assert.equal(await mesh(page).locator("canvas").count(), 0);
}
/** The picture a print has of a mesh, once it is there. */
const onPaper = (page: Page, name?: string) => mesh(page, name).locator("img.mesh-view-paper[src]");
async function shoot(what: Locator, name: string) {
  if (!process.env.PB_SHOTS) return;
  await what.page().waitForTimeout(300);
  await what.screenshot({ path: path.join(process.env.PB_SHOTS, `mesh-${name}.png`) });
}

test(
  "in a note: read when the page is idle, turned by a drag, the note scrolled by the wheel",
  {
    skip,
    timeout: 120_000,
  },
  () =>
    pageOf(async (page, loaded) => {
      await page.goto(app.url);
      await page.getByRole("treeitem", { name: /^index\.md/ }).click();
      await page.locator(".pm-doc > h1", { hasText: "The arm" }).waitFor();
      await mesh(page).waitFor({ state: "attached" });
      const before = (await mesh(page).boundingBox())!.height;
      await readAhead(page, loaded);

      await mesh(page).scrollIntoViewIfNeeded();
      await drawn(mesh(page));
      assert.equal((await mesh(page).boundingBox())!.height, before, "the note doesn't move when it is drawn");
      assert.match(await mesh(page).locator(".chd").innerText(), /^meshes\/arm\.stl\s*mesh/);
      await shoot(mesh(page), "note");

      // a drag turns it, and is no click on the card, which would offer another file
      const box = (await mesh(page).locator("canvas").first().boundingBox())!;
      const look = () =>
        mesh(page)
          .locator("canvas")
          .first()
          .evaluate((c: HTMLCanvasElement) => c.toDataURL());
      const from = await look();
      await page.mouse.move(box.x + 200, box.y + 150);
      await page.mouse.down();
      await page.mouse.move(box.x + 320, box.y + 180, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(300);
      assert.notEqual(await look(), from, "turned");
      assert.ok(Math.abs((await mesh(page).locator("canvas").first().boundingBox())!.y - box.y) < 1, "the note stays");
      assert.equal(await page.locator(".pm-embed-pick, [role=listbox]").count(), 0, "no picker");
      const y = (await mesh(page).boundingBox())!.y;
      await page.mouse.wheel(0, -200);
      await page.waitForTimeout(300);
      assert.ok((await mesh(page).boundingBox())!.y > y + 100, "the wheel scrolled the note");

      // the file changed on disk
      fs.writeFileSync(path.join(hubDir(), "meshes/arm.stl"), stl([60, 24, 6]));
      await drawn(mesh(page), "60 × 24 × 6 · 12 triangles");
      fs.writeFileSync(path.join(hubDir(), "meshes/arm.stl"), FILES["meshes/arm.stl"]);
      await drawn(mesh(page));

      // the link opens the file
      await page.locator(".pm-doc .cm-lp-wiki", { hasText: "arm.stl" }).first().click();
      await drawn(page.locator(".fileview"));
      assert.match(await page.locator(".fcard").innerText(), /a mesh in the hub/);
      await shoot(page.locator(".fileview"), "file");
    }),
);

test(
  "in a note: a right-drag opens no menu, and the keys go to the mesh pressed, not into the note",
  {
    skip,
    timeout: 60_000,
  },
  () =>
    pageOf(async (page) => {
      await page.goto(`${app.url}?open=parts/wood.md&mode=blocks`);
      const card = mesh(page, "meshes/arm.obj"),
        canvas = card.locator("canvas").first(),
        menu = page.getByRole("menuitem", { name: "Open file" });
      await drawn(card);
      const look = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
      const text = () => fs.readFileSync(path.join(hubDir(), "parts/wood.md"), "utf8");
      await page.locator(".pm-doc h1").click(); // the caret
      const { x, y } = (await canvas.boundingBox())!;
      await page.mouse.move(x + 200, y + 150);
      await page.mouse.down({ button: "right" });
      await page.mouse.move(x + 260, y + 180, { steps: 4 });
      await page.mouse.up({ button: "right" });
      await page.waitForTimeout(300);
      assert.equal(await menu.count(), 0, "it was moved");
      await page.mouse.click(x + 200, y + 150, { button: "right" });
      await menu.waitFor();
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "detached" });

      await page.mouse.click(x + 200, y + 150);
      let was = await look();
      for (const key of ["ArrowRight", "ArrowUp", "+"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(300);
        const now = await look();
        assert.notEqual(now, was, key);
        was = now;
      }
      await page.waitForTimeout(700); // past the save of a note that was typed in
      assert.equal(text(), FILES["parts/wood.md"]);
    }),
);

test("in the reader", { skip, timeout: 60_000 }, () =>
  pageOf(async (page, loaded) => {
    await page.goto(`${app.url}reader/?page=index`);
    await readAhead(page, loaded);
    await mesh(page).scrollIntoViewIfNeeded();
    await drawn(mesh(page));
    await shoot(mesh(page), "reader");
    // a link to the file downloads it, under its own name; the tab opened for it closes by itself
    const [saved] = await Promise.all([
      page.waitForEvent("download", { timeout: 20_000 }),
      page.locator(".reader-doc a.wl", { hasText: "arm.stl" }).click(),
    ]);
    assert.equal(saved.suggestedFilename(), "arm.stl");
    // to the next page, whose mesh has a picture on it, and back
    await page.goto(`${app.url}reader/?page=parts%2Fwood`);
    await drawn(mesh(page, "meshes/arm.obj"));
    assert.ok(loaded.some((u) => u.endsWith("wood.png")));
  }),
);

test("a site: the mesh and what it is drawn with go along, and nothing for a hub with none", {
  skip,
  timeout: 60_000,
}, async () => {
  const has = (f: string) => fs.existsSync(path.join(tmp, "www/guide", f));
  for (const f of [
    "meshes/arm.stl",
    "meshes/arm.obj",
    "meshes/arm.mtl",
    "meshes/looks/wood.png",
    "mesh.js",
    "mesh-worker.js",
  ])
    assert.ok(has(f), f);
  assert.ok(!has("meshes/looks/bumps.png"), "not what isn't drawn");
  makeHub(path.join(tmp, "none"), { id: "h_none", name: "None" });
  put("none/index.md", '# None\n\n`data-mesh="x"` in a text, and " data-mesh=".\n');
  await exportSite(open(path.join(tmp, "none")), path.join(tmp, "none-site"));
  assert.deepEqual(
    fs.readdirSync(path.join(tmp, "none-site")).filter((f) => f.startsWith("mesh")),
    [],
  );

  await pageOf(async (page, loaded) => {
    await page.goto(`${at}guide/index.html`);
    await readAhead(page, loaded);
    await mesh(page).scrollIntoViewIfNeeded();
    await drawn(mesh(page));
    // to a page in a folder, without a reload
    await page.locator(".pb-reader-toc .nm", { hasText: "In wood" }).click();
    await drawn(mesh(page, "meshes/arm.obj"));
  });
  // read without a script: the file to download
  await pageOf(
    async (page) => {
      await page.goto(`${at}guide/parts/wood.html`);
      const link = mesh(page, "meshes/arm.obj").getByRole("link", { name: "Download arm.obj" });
      await link.waitFor();
      assert.equal(await link.evaluate((a: HTMLAnchorElement) => a.href), `${at}guide/meshes/arm.obj`);
    },
    { javaScriptEnabled: false },
  );
});

test("the reader on a website, in its own theme", {
  skip,
  timeout: 60_000,
}, async () => {
  for (const colorScheme of ["light", "dark"] as const)
    await pageOf(
      async (page) => {
        await page.goto(`${at}host.html`);
        const card = mesh(page, "meshes/arm.obj");
        const ground = await drawn(card);
        const said = await card.locator(".mesh-view > div").evaluate((d) => getComputedStyle(d).backgroundColor);
        assert.equal(`rgb(${ground.split(",").slice(0, 3).join(", ")})`, said, colorScheme);
        await shoot(card, `website-${colorScheme}`);
      },
      { colorScheme },
    );
});

test("the export as Malachite shows it, in an origin of its own", { skip, timeout: 60_000 }, async () => {
  const r = await fetch(`${app.url}api/reader/export`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ folder: path.join(tmp, "Sites/arm") }),
  });
  assert.equal(r.status, 200);
  trust("h_mesh", hubDir());
  await pageOf(async (page) => {
    await page.goto(`${app.url}site/parts/wood.html`);
    assert.equal(await page.evaluate("origin"), "null");
    await drawn(mesh(page, "meshes/arm.obj"));
  });
});

test("a note as one HTML file: the mesh is in it, and it draws it from the disk alone", {
  skip,
  timeout: 60_000,
}, async () => {
  const o = open(hubDir());
  assert.doesNotMatch((await noteHtml(o, "plain.md")).html, /<script/);
  for (const [note, name] of [
    ["index.md", "meshes/arm.stl"],
    ["parts/wood.md", "meshes/arm.obj"],
  ]) {
    put("one.html", (await noteHtml(o, note)).html);
    await pageOf(async (page, loaded) => {
      await page.goto(`file://${path.join(tmp, "one.html")}`);
      await mesh(page, name).scrollIntoViewIfNeeded();
      await drawn(mesh(page, name));
      await shoot(mesh(page, name), `one-${name.slice(-3)}`);
      assert.deepEqual(
        loaded.filter((u) => !/^(data|blob):/.test(u)),
        [`file://${path.join(tmp, "one.html")}`],
      );
    });
  }
});

test(
  "which way is up: z of an STL and a PLY, y of an OBJ and a glTF, on the cube and on paper",
  {
    skip,
    timeout: 60_000,
  },
  () =>
    pageOf(
      async (page) => {
        await page.goto(`${app.url}?open=up.md&mode=blocks`);
        for (const [kind, up] of Object.entries({ stl: "z", ply: "z", obj: "y", gltf: "y" })) {
          const card = mesh(page, `up/post.${kind}`);
          await card.scrollIntoViewIfNeeded();
          await drawn(card, "20 × 20 × 90 · 12 triangles"); // the file's own numbers, either way
          // the axis whose colour is highest on the cube
          const named = await card
            .locator("canvas")
            .first()
            .evaluate((c: HTMLCanvasElement) => {
              const g = Object.assign(document.createElement("canvas"), { width: 110, height: 110 }).getContext("2d")!;
              g.drawImage(c, c.width - 110, 0, 110, 110, 0, 0, 110, 110);
              const { data } = g.getImageData(0, 0, 110, 110);
              for (let i = 0; i < data.length; i += 4) {
                const [red, green, blue] = data.subarray(i, i + 3),
                  most = Math.max(red, green, blue);
                if (most - Math.min(red, green, blue) > 60) return most === red ? "x" : most === green ? "y" : "z";
              }
            });
          assert.equal(named, up, kind);
          await onPaper(page, `up/post.${kind}`).waitFor({ state: "attached" });
          const tall = await onPaper(page, `up/post.${kind}`).evaluate(async (img: HTMLImageElement) => {
            await img.decode();
            const { naturalWidth: width, naturalHeight: height } = img;
            const g = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d")!;
            g.drawImage(img, 0, 0);
            const { data } = g.getImageData(0, 0, width, height);
            const [columns, rows] = [new Set<number>(), new Set<number>()];
            for (let i = 0; i < width * height; i++)
              if (data[i * 4 + 3] > 128) {
                columns.add(i % width);
                rows.add(Math.floor(i / width));
              }
            return rows.size / columns.size;
          });
          assert.ok(up === "z" ? tall > 2 : tall < 1.5, `${kind} on paper: ${tall} times as tall as wide`);
        }
      },
      { viewport: { width: 1500, height: 900 } },
    ),
);

test("printed from the top: the picture of every mesh, whether or not it was on the screen", {
  skip,
  timeout: 120_000,
}, async () => {
  put("paper.html", (await noteHtml(open(hubDir()), "paper.md")).html);
  await Promise.all(
    Object.entries({
      note: `${app.url}?open=paper.md&mode=blocks`,
      sealed: `${app.url}?open=sealed.md&mode=blocks`,
      reader: `${app.url}reader/?page=paper`,
      site: `${at}guide/paper.html`,
      one: `file://${path.join(tmp, "paper.html")}`,
    }).map(([where, url]) =>
      pageOf(async (page, loaded) => {
        await page.goto(url);
        for (const name of ["meshes/arm.stl", "meshes/arm.obj"])
          await onPaper(page, name).waitFor({ state: "attached" });
        const torn = mesh(page, "meshes/torn.stl"),
          large = mesh(page, "meshes/large.stl");
        await torn.locator(".mesh-view > .failed").waitFor({ state: "attached" });
        assert.ok(!loaded.some((u) => u.includes("large.stl")), `${where}: read only when it is on the screen`);

        const pdf = await page.pdf({
          format: "A4",
          path: path.join(process.env.PB_SHOTS ?? tmp, `paper-${where}.pdf`),
        });
        const pictures = pdf.toString("latin1").match(/\/Width 1399\s*\/Height 660\s*\/ColorSpace (?!\/DeviceGray)/g);
        assert.equal(pictures?.length, 2, where);

        await page.emulateMedia({ media: "print" });
        for (const name of ["meshes/arm.stl", "meshes/arm.obj"]) {
          const [card, picture] = await onPaper(page, name).evaluate((img) => {
            const card = img.closest(".embedcard")!;
            return [getComputedStyle(card).breakInside, img.clientWidth / card.clientWidth];
          });
          assert.equal(card, "avoid", `${where}: a card is on one sheet`);
          assert.ok(picture > 0.95, `${where}: as wide as its card, not ${picture}`);
        }
        // what has no picture is its card, with its name and no empty frame
        assert.match(await torn.innerText(), /torn\.stl is damaged/, where);
        assert.match(await large.innerText(), /meshes\/large\.stl/, where);
        assert.ok((await large.boundingBox())!.height < 120, where);
      }),
    ),
  );
});
