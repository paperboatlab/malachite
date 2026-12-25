// `malachite hub site|trust|untrust` (commands.toml registers them, so `paperboat hub site …` runs here) and `malachite
// template …` (addons.toml's commands for the kind `template`). Every other hub command is Paperboat's.
import fs from "node:fs";
import path from "node:path";
import { HubError, peek } from "./hub.ts";
import { find, tilde } from "./knownHubs.ts";
import { trust, untrust } from "./trust.ts";
import { say } from "../shared/messages.ts";
import * as templates from "./templates.ts";
import { siteOf } from "./site.ts";
import { readGuides } from "./guides.ts";
import { problemLine } from "./siteCheck.ts";

/** What went wrong in a word, for `--json`. */
function cliErrorCode(
  e: unknown,
): "missing" | "unreadable" | "invalid" | "schema_newer" | "ambiguous" | "not_found" | undefined {
  if (e instanceof HubError) {
    if (e.id === "malachite.msg.hub-schema-newer") return "schema_newer";
    if (e.id === "malachite.msg.hub-folder-link") return "invalid";
    if (e.id === "malachite.msg.hub-name-ambiguous") return "ambiguous";
    if (e.id === "malachite.msg.no-hub-named") return "not_found";
    if (e.id === "malachite.msg.hub-folder-missing") return "missing";
    if (e.id === "malachite.msg.bad-request") return "invalid";
  }
  const code = (e as NodeJS.ErrnoException)?.code;
  if (code === "ENOENT") return "missing";
  if (code === "EACCES" || code === "EPERM") return "unreadable";
  if (code === "ENOTDIR") return "invalid";
  return undefined;
}

/** `malachite template install|uninstall|list` (addons.toml's commands for the kind `template`). */
function template(verb: string, rest: string[], json: boolean, flag: (name: string) => string | undefined): number {
  const dir = flag("--path");
  switch (verb) {
    case "install": {
      if (!rest[0] || !dir) throw new HubError(say("malachite.msg.template-install-usage"));
      const notes = templates.install(rest[0], path.resolve(dir));
      if (json) console.log(JSON.stringify({ name: rest[0], notes }));
      else
        console.log(
          `${rest[0]}: ${notes.length} template${notes.length === 1 ? "" : "s"} for New note › From a template`,
        );
      return 0;
    }
    case "uninstall":
      if (!rest[0]) throw new HubError(say("malachite.msg.template-uninstall-usage"));
      templates.uninstall(rest[0]);
      if (!json) console.log(`${rest[0]}: its templates are gone`);
      return 0;
    case "list": {
      const l = templates.list();
      if (json) console.log(JSON.stringify(l));
      else for (const t of l) console.log(`${t.name}  ${t.notes.map((n) => n.title).join(", ")}`);
      return 0;
    }
    default:
      throw new HubError(say("malachite.msg.template-not-a-command", { verb: verb ?? "" }));
  }
}

/** The hub commands that are Malachite's own: the ones commands.toml adds to `paperboat hub`. */
const hubCommands = () =>
  [...fs.readFileSync(new URL("../commands.toml", import.meta.url), "utf8").matchAll(/^name = "hub ([a-z]+)"/gm)].map(
    (m) => m[1],
  );

export function run(argv: string[]): number | Promise<number> {
  const json = argv.includes("--json");
  const args = argv.filter((a) => a !== "--json");
  const check = args.includes("--check");
  if (check) args.splice(args.indexOf("--check"), 1);
  const unreleased = args.includes("--unreleased");
  if (unreleased) args.splice(args.indexOf("--unreleased"), 1);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const guidesFile = flag("--guides"); // hub site's, wherever it is on the line
  const [group, verb, ...rest] = args;
  const need = (i: number, what: string, said = verb) => {
    if (!rest[i]) throw new HubError(say("malachite.msg.hub-which", { what, verb: said }));
    return rest[i];
  };
  const out = (data: unknown, words: () => void) => (json ? console.log(JSON.stringify(data, null, 2)) : words());
  if (group === "template") return template(verb, rest, json, flag);
  if (group !== "hub") throw new HubError(say("malachite.msg.cli-not-a-command", { group }));

  switch (verb) {
    case "trust":
    case "untrust": {
      const h = find(need(0, "hub"));
      if (h.missing) throw new HubError(say("malachite.msg.hub-folder-missing", { name: h.name, path: tilde(h.path) }));
      const id = peek(h.path)?.id || h.id;
      if (verb === "trust") trust(id, h.path);
      else untrust(h.path, id);
      out({ ...h, trusted: verb === "trust" }, () =>
        console.log(
          verb === "trust"
            ? `trusted ${h.name}: its own packages install when it opens, without asking, and its web pages can read the hub's files`
            : `${h.name} isn't trusted now: its own packages ask before they install, and its web pages can't read the hub's files`,
        ),
      );
      return 0;
    }
    case "site": {
      // the hub as a folder of pages (server/site.ts), as Ctrl K › Export hub as a site… writes it. The hub is a
      // folder (a checkout's docs/, known here or not) or a hub this machine knows, by its name or id; `--check`
      // fails on what siteCheck.ts lists; `--guides <file>` and `--unreleased` place the other guides (server/guides.ts);
      // a docs build says its version, whether it is unreleased, and where the site's versions and merged search are
      // (BookBuild)
      const guides = readGuides(guidesFile, unreleased);
      const value = (name: string, what: string) => {
        if (!args.includes(name)) return undefined;
        const v = flag(name);
        if (!v || v.startsWith("--"))
          throw new HubError(say("malachite.msg.hub-which", { what, verb: `site ${name}` }));
        return v;
      };
      const build = {
        version: value("--version", "version"),
        unreleased,
        site: value("--site", "url"),
        search: value("--search", "url"),
      };
      rest.splice(0, rest.length, ...args.slice(2)); // the flags taken out, wherever they were
      const word = need(0, "hub"),
        // the hint has the hub as it was typed, so the line can be taken as it stands
        to = path.resolve(need(1, "folder", `site ${/\s/.test(word) ? `"${word}"` : word}`));
      let root: string, name: string;
      if (fs.statSync(word, { throwIfNoEntry: false })?.isDirectory())
        (root = path.resolve(word)), (name = peek(root)?.name || path.basename(root));
      else {
        const h = find(word);
        if (h.missing)
          throw new HubError(say("malachite.msg.hub-folder-missing", { name: h.name, path: tilde(h.path) }));
        (root = h.path), (name = h.name);
      }
      return siteOf(root, to, undefined, { guides, ...build }).then((r) => {
        const errors = r.problems.filter((p) => p.level === "error").length,
          warnings = r.problems.length - errors;
        const { problems, ...done } = r;
        out(check ? r : done, () => {
          if (check) for (const p of problems) console.error(problemLine(p));
          console.log(`exported ${name}: ${r.pages} page${r.pages === 1 ? "" : "s"} to ${tilde(r.folder)}`);
          if (check)
            console.log(
              errors || warnings
                ? `the check: ${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}`
                : "the check: no problems",
            );
        });
        return check && errors ? 1 : 0;
      });
    }
    default:
      throw new HubError(say("malachite.msg.hub-not-a-command", { verb, commands: hubCommands().join(", ") }));
  }
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const json = process.argv.includes("--json");
  const failed = (e: unknown) => {
    const message = (e as Error).message;
    const code = cliErrorCode(e);
    if (json && code) {
      console.log(JSON.stringify({ error: { code, message } }));
    } else {
      console.error(`${process.argv[2] === "template" ? "malachite template" : "paperboat hub"}: ${message}`);
    }
    process.exit(e instanceof HubError ? 2 : 1);
  };
  try {
    Promise.resolve(run(process.argv.slice(2))).then((code) => process.exit(code), failed);
  } catch (e) {
    failed(e);
  }
}
