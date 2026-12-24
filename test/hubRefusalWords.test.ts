// What the toasts of a hub's packages say when paperboat refuses (hubNeeds.ts): the reason, as the kit takes it from all
// the command said, whatever it printed before. In the page: hubRefusal.test.ts.
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const out = path.join(import.meta.dirname, "../node_modules/.cache/hub-needs-test.mjs");
await build({
  entryPoints: [path.join(import.meta.dirname, "../client/hubNeeds.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: out,
  // the kit ships TypeScript, which node doesn't strip under node_modules: bundled; every other package as it is
  plugins: [
    {
      name: "kit-inside",
      setup(b) {
        b.onResolve({ filter: /^[^./]/ }, (a) =>
          a.path.startsWith("@paperboatlab/ui") ? undefined : { external: true },
        );
      },
    },
  ],
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty", ".webp": "empty", ".png": "empty" },
  jsx: "automatic",
  logLevel: "silent",
});
const { refusedToast, unreadToast } = (await import(pathToFileURL(out).href)) as typeof import("../client/hubNeeds.ts");
const said = (t: ReturnType<typeof refusedToast>) => [t.msg, t.title, t.detail, t.actions?.map((a) => a.label)];

test("a hub's package that isn't installed: why, not the steps before it, and Details for all of it", () => {
  const broken = { name: "broken", version: "1.0.0" };
  const title = "broken 1.0.0 from hub Pump study isn't installed";
  // the server's own lead-in
  assert.deepEqual(
    said(
      refusedToast("Pump study", {
        ...broken,
        why: "paperboat package install: broken can't be installed: it needs Polynomials 4",
      }),
    ),
    [
      "malachite.msg.hub-package-failed",
      title,
      "broken can't be installed: it needs Polynomials 4 · nothing was changed",
      undefined,
    ],
  );
  // and with what the command printed as it went: a word about an index, a step, then its refusal
  assert.deepEqual(
    said(
      refusedToast("Pump study", {
        ...broken,
        why: "paperboat package install: paperboat: index lab: offline: using the cache from yesterday\nchecking Polynomials against your packages (julia)…\npaperboat: an update of tools is running; try again when it is done",
      }),
    ),
    [
      "malachite.msg.hub-package-failed",
      title,
      "an update of tools is running; try again when it is done · nothing was changed",
      ["Details"],
    ],
  );
});

test("a CLI with no package command says to update Paperboat, not to fix hub.toml (#386)", () => {
  assert.deepEqual(said(unreadToast("work", new Error("no command 'package' · paperboat help lists them"))), [
    "malachite.msg.hub-packages-old-cli",
    "work's packages can't be checked",
    "this Paperboat has no package command (no command 'package') · update Paperboat; the hub opens without them",
    undefined,
  ]);
});

test("a hub.toml [packages] Paperboat can't read says so as the hub opens, in the CLI's words", () => {
  assert.deepEqual(
    said(
      unreadToast(
        "Pump study",
        new Error("paperboat package check: qa-humanize: '^1.0' isn't a range Paperboat reads"),
      ),
    ),
    [
      "malachite.msg.hub-packages-unreadable",
      "Pump study's packages can't be read",
      "qa-humanize: '^1.0' isn't a range Paperboat reads · fix [packages] in .paperboat/hub.toml; the hub opens without them",
      undefined,
    ],
  );
});
