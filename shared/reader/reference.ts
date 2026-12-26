// The `reference` block: a fenced block whose info string is `reference <kind>` (keys, commands, settings or
// messages), with an optional file (`reference messages export/launcher/messages.json`; by default
// `export/<kind>.json` at the hub's root, which for an app's docs hub is its committed docs/export/, written by its
// `npm run docs:export` and kept in step with the code by `--check`). The renderer draws the app's own entries as
// Sphinx's `pb-reference` drew them: a table of keys, commands or settings; for messages, one section per message, its
// title the heading and its help id the heading's id (so help.json and help/<id>.html find it), then what it means and
// what to do. What the kit gives every app (`"from": "kit"`, a setting's `"app": "all"`) is the platform guide's: one
// line links it. Nothing is generated into the note: the block reads the file each time, so the page can't drift.
// Pure, and the same in Node and the page; every text from the file is escaped.
import { cellCode } from "./cellCode.ts";
import { guideBase, PLATFORM } from "./guides.ts";

export const REFERENCE_KINDS = ["keys", "commands", "settings", "messages"] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

/** A block's info string as a reference: its kind (as written: the check says when it is no kind) and its file (a hub
 *  path from the hub's root); null when it isn't a reference block. */
export function referenceOf(info: string | undefined): { kind: string; file: string } | null {
  const w = (info ?? "").trim().split(/\s+/);
  if (w[0] !== "reference") return null;
  const kind = w[1] ?? "";
  return { kind, file: (w[2] ?? `export/${kind}.json`).replace(/^\/+/, "") };
}

type Entry = Record<string, unknown>;
export type ReferenceData = { app: string; kind: ReferenceKind; entries: Entry[] };

/** The file's text as the kind's data, or why it can't be: no kind, `unread` (the file isn't there), not JSON,
 *  another schema, no list. */
export function readReference(
  kind: string,
  file: string,
  text: string,
  unread?: string,
): ReferenceData | { why: string } {
  if (!(REFERENCE_KINDS as readonly string[]).includes(kind))
    return { why: `“${kind}” is not a kind of reference (${REFERENCE_KINDS.join(", ")})` };
  if (unread) return { why: unread };
  let j: { schema?: unknown; app?: unknown } & Record<string, unknown>;
  try {
    j = JSON.parse(text);
  } catch (e) {
    return { why: `${file} is not JSON: ${(e as Error).message}` };
  }
  if (j?.schema !== `paperboat-${kind}/1`)
    return { why: `${file}: schema ${JSON.stringify(j?.schema ?? null)}, not paperboat-${kind}/1` };
  const entries = j[kind];
  if (!Array.isArray(entries) || entries.some((e) => !e || typeof e !== "object"))
    return { why: `${file} has no list of ${kind}` };
  return { app: typeof j.app === "string" ? j.app : "", kind: kind as ReferenceKind, entries };
}

const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const str = (v: unknown) => (typeof v === "string" ? v : "");

const WHERE: Record<string, string> = {
  window: "Anywhere in the window",
  editor: "In the editor",
  files: "In Files",
  console: "In the console",
  canvas: "On the canvas",
  debug: "While a debug run waits",
  dialog: "In a dialog",
};
const LEVEL: Record<string, string> = { error: "Error", warning: "Warning", info: "Information", done: "Done" };
/** Each kind's shared entries, in words, the platform guide's reference page they are on, and that page's id in the
 *  guide (its docs/reference/: shortcuts, commands, settings and messages/launcher, the page of the kit's messages). */
const SHARED: Record<ReferenceKind, [string, string, string]> = {
  keys: ["The keys every Paperboat app shares, such as {e}, are", "Shortcuts", "reference/shortcuts"],
  commands: ["The commands every Paperboat app shares, such as {e}, are", "Commands", "reference/commands"],
  settings: ["The settings every Paperboat app shares, such as {e}, are", "Settings", "reference/settings"],
  messages: [
    "The messages every Paperboat app shows the same way, such as {e}, are",
    "Messages",
    "reference/messages/launcher",
  ],
};

const kbd = (keys: unknown) => (str(keys) ? `<kbd>${esc(keys)}</kbd>` : "");
/** A key as a Mac writes it, when the app says nothing else: Ctrl is ⌘, Alt is Option. */
const macOf = (keys: string) =>
  keys
    .split(" ")
    .map((k) => ({ Ctrl: "⌘", Alt: "Option" })[k] ?? k)
    .join(" ");
/** A command as its menu shows it, **View › Theme › Dark**, or its label alone when no menu has it. */
const menuPath = (menu: unknown, label: unknown) =>
  `<strong>${esc([...(typeof menu === "string" ? [menu] : Array.isArray(menu) ? menu : []), label].join(" › "))}</strong>`;
const value = (v: unknown) =>
  typeof v === "boolean"
    ? `<code>${v}</code>`
    : v === null || v === undefined || v === ""
      ? ""
      : `<code>${cellCode(typeof v === "object" ? JSON.stringify(v) : String(v))}</code>`;
const table = (kind: string, head: string[], rows: string[][]) =>
  `<table class="pb-ref pb-ref-${kind}">\n<thead>\n<tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>\n</thead>\n<tbody>\n${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("\n")}\n</tbody>\n</table>\n`;

/** The most words an explanation has to stand in a message's title, in place of its name. */
const SHORT = 4;
const LETTER = /[\p{L}\p{N}]/u;

/** A message's title in parts, on one line, as a person reads it: its fixed words and, for each name in braces, what
 *  stands in its place. That is the message's explanation of the name where it takes few words (`said`), else the name
 *  itself, or nothing: where the word beside it is that name ("the {runtime} runtime"), and where the name is glued to
 *  a word or a closing bracket ("starting{why}", "(exit {code}){hint}"), or to such a piece, so one that may be empty:
 *  not after "to", which would be left with nothing to lead to ("updated to{version}"). Braces the message doesn't
 *  explain are no name, and stay. */
export function titleParts(e: Entry): { text: string; name?: string; said?: boolean }[] {
  const why = (e.params && typeof e.params === "object" ? e.params : {}) as Entry;
  const split = str(e.title)
    .split(/\s+/)
    .join(" ")
    .split(/\{([^{}]+)\}/);
  const parts: ReturnType<typeof titleParts> = split.map((text) => ({ text }));
  let dropped = false;
  for (let i = 1; i < split.length; i += 2) {
    const name = split[i],
      words = str(why[name]).trim();
    if (!words) {
      parts[i].text = `{${name}}`;
      continue;
    }
    const said = words.split(/\s+/).length <= SHORT;
    const before = split[i - 1],
      touches = LETTER.test(before.slice(-1)),
      glued: boolean = before ? (touches || before.endsWith(")")) && !/(^| )to$/.test(before) : dropped;
    dropped = glued;
    const beside = [split[i - 1].trim().split(" ").at(-1), split[i + 1].trim().split(" ")[0]];
    // the same word, as written: "{mb} MB" is a number and its unit
    const twice = !said && beside.some((w) => w?.replace(/\W+$/, "") === name);
    if (glued || twice) {
      parts[i] = { text: "", name, said: false };
      // a word of its own goes with a space beside it; a glued one held none, and where another name follows at once
      // the space is that one's
      const followed = !split[i + 1] && i + 2 < split.length;
      if (glued || followed) continue;
      if (parts[i - 1].text.endsWith(" ")) parts[i - 1].text = parts[i - 1].text.slice(0, -1);
      else parts[i + 1].text = parts[i + 1].text.trimStart();
      continue;
    }
    if (touches) parts[i - 1].text += " ";
    // an explanation that opens the title opens a sentence
    const opens = i === 1 && !split[0] && /^(a|an|the|its|how|what|why|where|which|that) /.test(words);
    parts[i] = { text: !said ? name : opens ? words[0].toUpperCase() + words.slice(1) : words, name, said };
    // before a word, or another name, it stands apart once its braces are gone
    if (LETTER.test(split[i + 1].charAt(0)) || (!split[i + 1] && i + 2 < split.length))
      parts[i + 1].text = ` ${parts[i + 1].text}`;
  }
  return parts;
}
const titleHtml = (e: Entry) =>
  titleParts(e)
    .map((p) => (p.name && p.text ? `<em>${esc(p.text)}</em>` : esc(p.text)))
    .join("");

/** Under a message's title, the names it holds and what each stands for: all but those the title has said in full and
 *  the line under it doesn't write. A term is written in braces where the line under the title writes it so, else in
 *  italics, as a name the title keeps alone. */
function namesHtml(e: Entry): string {
  if (!e.params || typeof e.params !== "object") return "";
  const titled = new Map(titleParts(e).flatMap((p) => (p.name ? [[p.name, p.said] as const] : [])));
  const rows = Object.entries(e.params).flatMap(([k, v]) => {
    const under = str(e.detail).includes(`{${k}}`);
    if (titled.get(k) && !under) return [];
    const term = titled.has(k) && !under ? `<em>${esc(k)}</em>` : `<code>{${esc(k)}}</code>`;
    return [`<dt>${term}</dt><dd>${esc(v)}</dd>`];
  });
  return rows.length ? `<dl class="pb-msg-params">${rows.join("")}</dl>\n` : "";
}

/** Whether an entry is what the kit gives every app: the platform guide's to document. */
const sharedEntry = (e: Entry, kind: ReferenceKind) => e.from === "kit" || (kind === "settings" && e.app === "all");

/** The app's name as its pages say it: julix is Julix. */
const appName = (app: string) => (app ? app[0].toUpperCase() + app.slice(1) : "This app");

/** A reference block's HTML: the app's own entries, then (before the messages, after a table) the line on the shared
 *  ones, linking the platform guide. `help` hears each message section's id. */
export function referenceHtml(
  d: ReferenceData,
  o: {
    /** The platform guide's page `id` as an address, null for none (the line then names the page without a link). */
    platformAt?: (id: string) => string | null;
    help?: (id: string) => void;
    /** The platform guide's own block: the kit's messages are its own, each a section. */
    kit?: boolean;
    /** The level of the heading whose section the block sits in: a message's section is one under it. */
    under?: number;
  } = {},
): string {
  const { kind, entries } = d;
  const mine = (e: Entry) => !sharedEntry(e, kind) || (!!o.kit && kind === "messages");
  const own = entries.filter(mine),
    common = entries.filter((e) => !mine(e));
  let out = "";
  if (kind === "keys" && own.length) {
    const macs = own.some((e) => str(e.mac) && e.mac !== macOf(str(e.keys)));
    if (!macs) out += "<p>On a Mac, Ctrl is Cmd and Alt is Option.</p>\n";
    out += table(
      kind,
      ["Keys", ...(macs ? ["Mac"] : []), "Command", "Where"],
      own.map((e) => [
        kbd(e.keys),
        ...(macs ? [kbd(e.mac)] : []),
        menuPath(e.menu, e.label),
        esc(WHERE[str(e.where)] ?? e.where),
      ]),
    );
  } else if (kind === "commands" && own.length) {
    // no column of empty cells: an app's commands may say nothing of when they run
    const when = own.some((e) => str(e.when));
    out += table(
      kind,
      ["Command", "Keys", ...(when ? ["Runs when"] : [])],
      own.map((e) => [
        menuPath(e.menu, e.label) + (str(e.description) ? `<br>${esc(e.description)}` : ""),
        (Array.isArray(e.keys) ? e.keys : []).map(kbd).join("<br>"),
        ...(when ? [esc(e.when)] : []),
      ]),
    );
  } else if (kind === "settings") {
    const takes = (e: Entry) => {
      if (Array.isArray(e.values) && e.values.length) {
        const labels = Array.isArray(e.labels) ? e.labels : [];
        return e.values.map((v, i) => (i < labels.length ? `${esc(labels[i])} (${value(v)})` : value(v))).join(", ");
      }
      if (Array.isArray(e.range)) return `${value(e.range[0])} to ${value(e.range[1])}`;
      return e.type === "boolean" ? "On or off" : `any ${esc(e.type ?? "value")}`;
    };
    out += own.length
      ? table(
          kind,
          ["Setting", "In Settings", "Default", "Takes", "Applies"],
          own.map((e) => [
            `<strong>${esc(e.label || e.key)}</strong><br><code>${cellCode(str(e.key))}</code>${e.hint ? `<br>${esc(e.hint)}` : ""}`,
            esc([e.page, e.section].filter((x) => x).join(" › ")),
            // a switch, in the words Settings shows
            e.type === "boolean" && typeof e.default === "boolean" ? (e.default ? "On" : "Off") : value(e.default),
            takes(e),
            esc(e.applies),
          ]),
        )
      : `<p>${esc(appName(d.app))} has no settings of its own.</p>\n`;
  } else if (kind === "messages") {
    const level = Math.min(6, (o.under ?? 1) + 1);
    for (const e of own) {
      const id = str(e.id);
      if (id) o.help?.(id);
      const said = esc(LEVEL[str(e.level)] ?? e.level) + (e.detail ? ` · <em>${esc(e.detail)}</em>` : "");
      out +=
        `<h${level}${id ? ` id="${esc(id)}"` : ""}>${titleHtml(e)}</h${level}>\n` +
        `<p class="pb-msg-line">${said}</p>\n` +
        namesHtml(e) +
        `<p>${esc(e.meaning)}</p>\n<p><strong>What to do:</strong> ${esc(e.fix)}</p>\n`;
    }
  }
  if (common.length) {
    const [sentence, page, at] = SHARED[kind];
    // of the messages, two whose titles hold no name, while there are two
    const plain = kind === "messages" ? common.filter((e) => !str(e.title).includes("{")) : [];
    const sample = (plain.length > 1 ? plain : common)
      .slice(0, 2)
      .map((e) =>
        kind === "keys"
          ? kbd(e.keys)
          : kind === "messages"
            ? `<em>${titleHtml(e)}</em>`
            : `<strong>${esc(e.label || e.key)}</strong>`,
      )
      .join(" and ");
    const to = o.platformAt
      ? o.platformAt(at)
      : ((b) => (b === null ? null : b + (at ? `${at}.html` : "")))(guideBase(PLATFORM));
    const words = `the Paperboat ${page} reference`;
    const where = to ? `<a href="${esc(to)}" target="_blank" rel="noreferrer">${words}</a>` : words;
    const line = `<p class="pb-shared">${sentence.replace("{e}", sample)} in ${where}.</p>\n`;
    // before the messages, as after a message's section it would read as part of it; after a table
    out = kind === "messages" ? line + out : out + line;
  }
  return `<div class="pb-reference pb-reference-${kind}">\n${out}</div>\n`;
}
