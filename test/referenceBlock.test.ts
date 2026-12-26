// The reference block (malachite#347): ```reference messages``` in a docs hub draws the app's messages from its
// export/messages.json. Exported, each of the app's own messages is a section whose heading's id is its help id: in
// help.json, with a help/<id>.html that lands on it, so Julix's message ids are documented without a line of front
// matter. The block's file is a link (backlinks, the graph). `--check` fails a block of no kind, of a file the hub
// hasn't, or of a file of another schema. The tables and sections themselves are test/reader.test.ts's kept copies.
// Needs the build's renderer (dist/render.js), as site.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Hub } from "../server/hub.ts";
import { parse } from "../server/note.ts";
import { Index } from "../server/noteIndex.ts";
import { RENDER_JS, renderModule } from "../server/reader.ts";
import { siteOf } from "../server/site.ts";
import type { SiteProblem } from "../server/siteCheck.ts";
import { referenceOf } from "../shared/reader/reference.ts";
import { tempDir } from "./browser.ts";

const skip = fs.existsSync(RENDER_JS) ? false : "no dist/render.js (npm run build)";
const JULIX = path.join(import.meta.dirname, "exports", "julix");
const julix = (f: string) => fs.readFileSync(path.join(JULIX, f), "utf8");
type Message = { id: string; from: string; title: string };
const MESSAGES: Message[] = JSON.parse(julix("messages.json")).messages;
const OWN = MESSAGES.filter((m) => m.from !== "kit").map((m) => m.id);
const KIT = MESSAGES.filter((m) => m.from === "kit").map((m) => m.id);
/** Julix's help ids, its messages' only: the rest would want pages of their own. */
const HELP_IDS = (() => {
  const j = JSON.parse(julix("help-ids.json"));
  return `${JSON.stringify({ ...j, ids: j.ids.filter((e: { kind: string }) => e.kind === "message") }, null, 2)}\n`;
})();

const DOCS: Record<string, string> = {
  ".paperboat/hub.toml": 'id = "h_julixref"\nname = "Julix"\nschema = 3\n',
  "index.md": "# Julix\n\n```toctree\n[[reference]]\n[[messages]]\n```\n",
  "reference.md":
    "# Reference\n\n## Keys\n\n```reference keys\n```\n\n## Commands\n\n```reference commands\n```\n\n## Settings\n\n```reference settings\n```\n",
  "messages.md": "# Messages\n\n```reference messages\n```\n",
  "export/keys.json": julix("keys.json"),
  "export/commands.json": julix("commands.json"),
  "export/settings.json": julix("settings.json"),
  "export/messages.json": julix("messages.json"),
  "export/help-ids.json": HELP_IDS,
};
function write(dir: string, files: Record<string, string | null>) {
  for (const [f, t] of Object.entries(files)) {
    const abs = path.join(dir, f);
    if (t === null) fs.rmSync(abs, { force: true });
    else {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, t);
    }
  }
  return dir;
}

test("the info string: a kind, and a file from the hub's root, export/<kind>.json unless it names one", () => {
  assert.deepEqual(referenceOf("reference keys"), { kind: "keys", file: "export/keys.json" });
  assert.deepEqual(referenceOf(" reference  messages export/launcher/messages.json "), {
    kind: "messages",
    file: "export/launcher/messages.json",
  });
  assert.equal(referenceOf("referencekeys"), null);
  assert.equal(referenceOf("julia"), null);
});

test("Julix's messages: a section each, its help id in help.json and help/<id>.html", { skip }, async () => {
  const tmp = tempDir("malachite-reference-");
  const root = write(path.join(tmp, "docs"), DOCS),
    out = path.join(tmp, "site");
  const r = await siteOf(root, out, "/no-dist");
  // documented by the block alone; the kit's messages by the export's own pages, from the file's kit entries
  assert.deepEqual(r.problems, []);
  for (const id of KIT) assert.ok(fs.existsSync(path.join(out, "help", `${id}.html`)), `${id}: a help page`);
  const help = JSON.parse(fs.readFileSync(path.join(out, "reader/help.json"), "utf8")).help;
  assert.deepEqual(
    help,
    Object.fromEntries([...OWN.map((id) => [id, `messages#${id}`]), ...KIT.map((id) => [id, `help/${id}`])]),
  );
  const page = fs.readFileSync(path.join(out, "messages.html"), "utf8");
  for (const id of OWN) {
    assert.ok(page.includes(`<h2 id="${id}">`), `${id}: its section`);
    assert.match(
      fs.readFileSync(path.join(out, "help", `${id}.html`), "utf8"),
      new RegExp(`url=\\.\\./messages\\.html#${id.replace(/\./g, "\\.")}"`),
    );
  }
  for (const id of KIT) assert.ok(!page.includes(`id="${id}"`), `${id}: the platform's`);
  // On this page lists them, by the help id (search.json has the page's words)
  assert.match(page, /<p class="pb-shared">The messages every Paperboat app shows the same way/);
});

test("a hub that says it is the platform guide (reader.toml platform = true) draws the kit's messages too", {
  skip,
}, async () => {
  const tmp = tempDir("malachite-reference-");
  const root = write(path.join(tmp, "docs"), {
    ...DOCS,
    ".paperboat/reader.toml": "platform = true\n",
    "export/help-ids.json": JSON.stringify({
      schema: "paperboat-help-ids/1",
      ids: MESSAGES.map((m) => ({ id: m.id, kind: "message", title: m.title })),
    }),
  });
  const out = path.join(tmp, "site");
  const r = await siteOf(root, out, "/no-dist");
  assert.deepEqual(r.problems, []);
  const page = fs.readFileSync(path.join(out, "messages.html"), "utf8");
  for (const id of [...OWN, ...KIT]) assert.ok(page.includes(`<h2 id="${id}">`), `${id}: its section`);
  assert.ok(!page.includes("pb-shared"), "nothing left to the platform's guide: it is the platform's guide");
  const help = JSON.parse(fs.readFileSync(path.join(out, "reader/help.json"), "utf8")).help;
  for (const id of KIT) assert.equal(help[id], `messages#${id}`);
  assert.match(
    fs.readFileSync(path.join(out, "help", `${KIT[0]}.html`), "utf8"),
    new RegExp(`url=\\.\\./messages\\.html#${KIT[0].replace(/\./g, "\\.")}"`),
  );
  // off by default: the same hub without the key leaves them out
  fs.rmSync(path.join(root, ".paperboat/reader.toml"));
  const off = await siteOf(root, path.join(tmp, "off"), "/no-dist");
  assert.ok(!fs.readFileSync(path.join(tmp, "off", "messages.html"), "utf8").includes(`id="${KIT[0]}"`));
  assert.deepEqual(off.problems, []);
});

test("the block's file is a link of its note: backlinks and the graph see it", () => {
  const root = write(path.join(tempDir("malachite-reference-"), "docs"), DOCS);
  assert.deepEqual(parse(DOCS["messages.md"]).links, ["export/messages.json"]);
  assert.deepEqual(parse("```reference messages export/launcher/messages.json\n```\n").links, [
    "export/launcher/messages.json",
  ]);
  assert.deepEqual(parse("```reference shortcuts\n```\n").links, [], "no kind: no file");
  const index = new Index(new Hub(root));
  index.build();
  assert.deepEqual(index.backlinks("export/messages.json"), ["messages.md"]);
  assert.deepEqual(index.backlinks("export/keys.json"), ["reference.md"]);
});

const BAD: { name: string; block: string; files?: Record<string, string>; says: RegExp }[] = [
  {
    name: "a kind that isn't one",
    block: "reference shortcuts",
    says: /^reference shortcuts: “shortcuts” is not a kind of reference \(keys, commands, settings, messages\)$/,
  },
  {
    name: "a file the hub hasn't",
    block: "reference messages export/launcher/messages.json",
    says: /^reference messages export\/launcher\/messages\.json: export\/launcher\/messages\.json: no such file/,
  },
  {
    name: "an old schema",
    block: "reference keys export/old-keys.json",
    files: { "export/old-keys.json": '{ "schema": "paperboat-keys/0", "keys": [] }\n' },
    says: /^reference keys export\/old-keys\.json: export\/old-keys\.json: schema "paperboat-keys\/0", not paperboat-keys\/1$/,
  },
  {
    name: "another kind's file",
    block: "reference keys export/messages.json",
    says: /schema "paperboat-messages\/1", not paperboat-keys\/1$/,
  },
];

test("--check: a reference block of no kind, no file or another schema fails", { skip }, async () => {
  const tmp = tempDir("malachite-reference-");
  for (const [i, b] of BAD.entries()) {
    const root = write(path.join(tmp, `hub-${i}`), {
      ...DOCS,
      ...b.files,
      "reference.md": `# Reference\n\n\`\`\`${b.block}\n\`\`\`\n`,
    });
    const r = await siteOf(root, path.join(tmp, `site-${i}`), "/no-dist");
    const errors = r.problems.filter((p: SiteProblem) => p.level === "error");
    assert.deepEqual(
      errors.map((p) => [p.kind, p.note]),
      [["reference", "reference.md"]],
      `${b.name}: ${JSON.stringify(errors)}`,
    );
    assert.match(errors[0].message, b.says, b.name);
    // the page says so where the block is
    assert.match(
      fs.readFileSync(path.join(tmp, `site-${i}`, "reference.html"), "utf8"),
      /<div class="nudge"[^>]*>[\s\S]*?Can't show <code>reference /,
    );
  }
});

test("the line on the shared entries links the platform guide's page, from --guides; with no address it is words", {
  skip,
}, async () => {
  const tmp = tempDir("malachite-reference-");
  const root = write(path.join(tmp, "docs"), DOCS);
  await siteOf(root, path.join(tmp, "given"), "/no-dist", {
    guides: { urls: { paperboat: "https://example.org/pb/0.4" } },
  });
  for (const [page, words, at] of [
    ["reference.html", "Shortcuts", "reference/shortcuts"],
    ["reference.html", "Commands", "reference/commands"],
    ["reference.html", "Settings", "reference/settings"],
    ["messages.html", "Messages", "reference/messages/launcher"],
  ])
    assert.ok(
      fs
        .readFileSync(path.join(tmp, "given", page), "utf8")
        .includes(
          `<a href="https://example.org/pb/0.4/${at}.html" target="_blank" rel="noreferrer">the Paperboat ${words} reference</a>`,
        ),
      `${words}: its page, not the guide's start`,
    );
  await siteOf(root, path.join(tmp, "none"), "/no-dist");
  const none = fs.readFileSync(path.join(tmp, "none", "reference.html"), "utf8");
  assert.ok(none.includes("the Paperboat Shortcuts reference."));
  assert.ok(!none.includes("paperboatlab.org"));
  // the platform guide itself: a link to its own page
  write(root, {
    ".paperboat/reader.toml": "platform = true\n",
    "reference/shortcuts.md": "# Keyboard shortcuts\n",
    "index.md": "# Julix\n\n```toctree\n[[reference]]\n[[messages]]\n[[reference/shortcuts]]\n```\n",
  });
  await siteOf(root, path.join(tmp, "own"), "/no-dist");
  assert.match(
    fs.readFileSync(path.join(tmp, "own", "reference.html"), "utf8"),
    /<a href="reference\/shortcuts\.html" target="_blank" rel="noreferrer">the Paperboat Shortcuts reference<\/a>/,
  );
});

test("a command says what it does, a switch reads on or off, a message is a section under its heading", {
  skip,
}, async () => {
  const r = await renderModule();
  const data = (kind: string, list: object[]) =>
    JSON.stringify({ schema: `paperboat-${kind}/1`, app: "furuta", [kind]: list });
  const run = { label: "Swing up", menu: ["Run"], keys: ["F5"], description: "Brings the pendulum upright." };
  const files: Record<string, string> = {
    "export/commands.json": data("commands", [run]),
    "export/when.json": data("commands", [run, { label: "Stop", menu: ["Run"], when: "A run is going" }]),
    "export/settings.json": data("settings", [
      { key: "furuta.damping", label: "Damping", type: "boolean", default: false, app: "furuta", applies: "now" },
    ]),
    "export/messages.json": data("messages", [{ id: "furuta.msg.fell", level: "error", title: "The pendulum fell" }]),
  };
  const hub = {
    resolve: () => null,
    file: (p: string) => (files[p] === undefined ? undefined : { size: files[p].length, text: files[p] }),
    src: (p: string) => p,
  };
  const page = (md: string) => r.renderNote(hub, "index.md", md);
  const commands = page("```reference commands\n```\n");
  assert.match(commands, /<th>Command<\/th><th>Keys<\/th><\/tr>/, "no column of empty cells");
  assert.match(commands, /<strong>Run › Swing up<\/strong><br>Brings the pendulum upright\.<\/td>/);
  assert.match(page("```reference commands export/when.json\n```\n"), /<th>Keys<\/th><th>Runs when<\/th>/);
  assert.match(page("```reference settings\n```\n"), /<td>Off<\/td><td>On or off<\/td>/);
  assert.match(page("# Messages\n\n```reference messages\n```\n"), /<h2 id="furuta\.msg\.fell">/);
  // under a heading of its own, past a callout: one level down
  assert.match(
    page("# Run\n\n## What it says\n\n> [!tip]\n> Read them.\n\n```reference messages\n```\n"),
    /<h3 id="furuta\.msg\.fell">The pendulum fell<\/h3>/,
  );
});

test("a message's title says its names as they are explained, and the list keeps what the title doesn't say", {
  skip,
}, async () => {
  const r = await renderModule();
  const message = (id: string, title: string, params: object, detail?: string) => ({
    id: `furuta.msg.${id}`,
    level: "done",
    title,
    params,
    ...(detail ? { detail } : {}),
  });
  const kit = (id: string, title: string) => ({ id: `kit.msg.${id}`, level: "done", from: "kit", title });
  const text = JSON.stringify({
    schema: "paperboat-messages/1",
    app: "furuta",
    messages: [
      message("renamed", "Renamed {from} to {to}", { from: "the old name", to: "the new name" }),
      // an explanation of more than four words: the name stands, and the list explains it
      message("moved", "{what} moved to {where}", { what: "the run, or how many runs", where: "its new folder" }),
      // a name the line under the title writes stays explained
      message("kept", "{run} kept", { run: "the run's name", why: "why" }, "{run} · {why}"),
      // the bare name goes where the word beside it is the same, before or after
      message("pull", "No {runtime} runtime here", { runtime: "the runtime that could not be downloaded" }),
      message("fetch", "{download} download stopped", { download: "how much of it there was to get" }),
      message("figures", "Only {mb} MB are kept", { mb: "how much they may take together" }),
      // a name glued to a word is a piece that may be empty; braces that are no name stay as they are
      message("stopped", "Stopped while starting{why}", { why: "a colon and the reason, or nothing" }),
      // not one after "to", which would be left leading nowhere
      message("updated", "{toolkit} updated to{release}", {
        toolkit: "the toolkit",
        release: "its new version, after a space",
      }),
      // a name that goes leaves its space to the one that follows it at once
      message("unknown", "There is no package {package}{range} to get", {
        package: "the package you asked for",
        range: "in that range",
      }),
      // what hangs on a closing bracket may be empty too, and so may what hangs on that
      message("exit", "It failed (exit {code}){hint}{said}", {
        code: "N",
        hint: "where to look then",
        said: "the last lines it wrote",
      }),
      message("frac", "No \\frac{a}{b} here", {}),
      kit("copied", "{what} copied"),
      kit("failed", "Couldn't do that"),
      kit("full", "The disk is full"),
    ],
  });
  const hub = {
    resolve: () => null,
    file: (p: string) => (p === "export/messages.json" ? { size: text.length, text } : undefined),
    src: (p: string) => p,
  };
  const page = r.renderNote(hub, "index.md", "```reference messages\n```\n");
  assert.match(
    page,
    />Renamed <em>the old name<\/em> to <em>the new name<\/em><\/h2>\n<p class="pb-msg-line">Done<\/p>\n<p>/,
  );
  // one that opens the title opens a sentence; a long one keeps its name
  assert.match(page, /><em>what<\/em> moved to <em>its new folder<\/em><\/h2>/);
  assert.match(page, /<dl class="pb-msg-params"><dt><em>what<\/em><\/dt><dd>the run, or how many runs<\/dd><\/dl>/);
  assert.match(page, /><em>The run&#39;s name<\/em> kept<\/h2>/);
  assert.match(page, /<dt><code>\{run\}<\/code><\/dt><dd>the run&#39;s name<\/dd><dt><code>\{why\}<\/code><\/dt>/);
  assert.match(page, />No runtime here<\/h2>[\s\S]*?<dt><em>runtime<\/em><\/dt>/);
  assert.match(page, />download stopped<\/h2>/);
  assert.match(page, />Only <em>mb<\/em> MB are kept<\/h2>/);
  assert.match(page, />Stopped while starting<\/h2>[\s\S]*?<dt><em>why<\/em><\/dt>/);
  assert.match(page, />No \\frac\{a\}\{b\} here<\/h2>/);
  assert.match(page, /><em>The toolkit<\/em> updated to <em>release<\/em><\/h2>/);
  assert.match(page, />There is no package <em>in that range<\/em> to get<\/h2>/);
  assert.match(page, />It failed \(exit <em>N<\/em>\)<\/h2>/);
  // the line on the shared messages takes its two examples from those with no name in their titles
  assert.match(page, /such as <em>Couldn&#39;t do that<\/em> and <em>The disk is full<\/em>, are in/);
});
