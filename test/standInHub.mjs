// `paperboat hub trust|untrust|new|remove` for the tests' stand-ins (standIn.ts), which run it as
// `node test/standInHub.mjs hub trust <folder>`: what Paperboat leaves in $PAPERBOAT_HOME, without its checks and lock.
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const home = process.env.PAPERBOAT_HOME;
const list = path.join(home, "hubs.toml"),
  trusted = path.join(home, "trusted-hubs.json");
const args = process.argv.slice(2).filter((a) => a !== "--json");
const [, verb, word] = args;
const answer = { path: word }; // what the command says
const read = () => {
  try {
    return JSON.parse(fs.readFileSync(trusted, "utf8"));
  } catch {
    return { version: 1, hubs: [], asked: [] };
  }
};
const write = (j) => {
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(trusted, `${JSON.stringify(j, null, 2)}\n`);
};
const idOf = (root) => /^id = "(.*)"$/m.exec(fs.readFileSync(path.join(root, ".paperboat", "hub.toml"), "utf8"))[1];
const real = (p) => (fs.existsSync(p) ? fs.realpathSync(p) : path.resolve(p));
const untrust = (root) => {
  const j = read();
  write({ ...j, hubs: j.hubs.filter((h) => h.path !== real(root)) });
};
const trust = (root) => {
  untrust(root);
  const j = read();
  write({ ...j, hubs: [...j.hubs, { id: idOf(root), path: real(root), at: 1 }] });
};
switch (verb) {
  case "trust":
    trust(word);
    break;
  case "untrust":
    untrust(word);
    break;
  case "new": {
    const dir = args[args.indexOf("--in") + 1],
      id = `h_${randomBytes(6).toString("hex")}`;
    fs.mkdirSync(path.join(dir, ".paperboat"), { recursive: true });
    fs.writeFileSync(
      path.join(dir, ".paperboat", "hub.toml"),
      `id = "${id}"\nname = ${JSON.stringify(word)}\nschema = 3\n`,
    );
    trust(dir);
    Object.assign(answer, { id, name: word, path: dir }, JSON.parse(process.env.STANDIN_MADE ?? "{}"));
    break;
  }
  case "remove": {
    const rows = fs.existsSync(list) ? fs.readFileSync(list, "utf8").split(/^(?=\[\[hub\]\])/m) : [];
    fs.writeFileSync(list, rows.filter((r) => !r.includes(`path = ${JSON.stringify(word)}\n`)).join(""));
    untrust(word);
    break;
  }
  default:
    console.log(JSON.stringify({ error: `no command 'hub ${verb}'`, msg: "paperboat.msg.no-command-in-group" }));
    process.exit(2);
}
console.log(JSON.stringify(answer));
