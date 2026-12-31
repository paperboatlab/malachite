// Builds the page into dist/: the bundle (esbuild), Malachite reader's (dist/reader/) and a site export's script
// (dist/site/reader.js), its fonts, the app mark's frames (AppMark loads them
// beside the bundle) and index.html; and the note renderer (shared/reader/render.server.ts) for Node, dist/render.js, which
// the server imports: it keeps no runtime dependency, the kit, marked and KaTeX are in the bundle; and a note's
// styles with their fonts inside, dist/note.css, for Export note as HTML; and the kit's icons, dist/icons.json, for the
// server (server/icons.ts); and what draws a 3D file (mesh.js, its reader mesh-worker.js; both again in dist/site/, and
// note-mesh.js for Export note as HTML), and what draws a note's JulixPlot figure (figure.js); last, the docs F1 opens (dist/docs/: docs/ exported by this build). `--watch`
// rebuilds on change, without the docs.
import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { docsVersion } from "@paperboatlab/ui/export/files";
import { guidePages } from "@paperboatlab/ui/guide-pages";
import { meshWorker } from "@paperboatlab/ui/stage/build";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(path.join(root, "node_modules/@paperboatlab/ui/src/marks/malachite"), path.join(dist, "marks/malachite"), {
  recursive: true,
});
fs.writeFileSync(
  path.join(dist, "index.html"),
  `<!doctype html>
<html lang="en" data-app="malachite">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Malachite</title>
<link rel="icon" href="marks/malachite/rest.webp">
<link rel="stylesheet" href="main.css">
</head>
<body><div id="root"></div><script type="module" src="main.js"></script></body>
</html>
`,
);
// Malachite reader (Read mode, /reader/): its own page, the same fonts and marks
fs.cpSync(path.join(dist, "marks"), path.join(dist, "reader", "marks"), { recursive: true }); // AppMark: beside the page
fs.writeFileSync(
  path.join(dist, "reader", "index.html"),
  `<!doctype html>
<html lang="en" data-app="malachite">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="same-origin">
<title>Malachite reader</title>
<link rel="icon" href="../marks/malachite/rest.webp">
<link rel="stylesheet" href="main.css">
</head>
<body><div id="root"></div><script type="module" src="main.js"></script></body>
</html>
`,
);
// the kit's icons for the server: its registry is TypeScript, which Node doesn't read from node_modules
const registry = await esbuild.build({
  entryPoints: [path.join(root, "node_modules/@paperboatlab/ui/src/icons/iconSet.ts")],
  format: "esm",
  write: false,
});
const { ICONS } = await import(
  `data:text/javascript;base64,${Buffer.from(registry.outputFiles[0].contents).toString("base64")}`
);
fs.writeFileSync(path.join(dist, "icons.json"), JSON.stringify(ICONS));
// About shows the version and, from a git checkout, the commit
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
let commit = "";
try {
  commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  /* not a checkout */
}
// the version of the docs built here (dist/docs) and named in a message's link (client/help.ts): this release's, when the
// commit is its tag, else next (the kit's docsVersion)
const docs = docsVersion(root, version);
// Paper is light (malachite#734): the kit's rules for the dark theme hold on a screen only, so a page printed from it has
// the light theme's colours. A browser prints the system's dark as light by itself, but not a theme the page sets.
const lightOnPaper: esbuild.Plugin = {
  name: "light-on-paper",
  setup(b) {
    b.onLoad({ filter: /@paperboatlab[\\/]ui[\\/].*\.css$/ }, ({ path: file }) => ({
      loader: "css",
      contents: fs
        .readFileSync(file, "utf8")
        .replace(/^[^\n{}@]*\[data-theme="dark"\][^{}]*\{[^{}]*\}/gm, "@media screen { $& }")
        .replace(/@media \(prefers-color-scheme: dark\)/g, "@media screen and (prefers-color-scheme: dark)"),
    }));
  },
};
const options: esbuild.BuildOptions = {
  entryPoints: { main: path.join(root, "client/main.tsx"), "reader/main": path.join(root, "client/reader/main.tsx") },
  bundle: true,
  format: "esm",
  outdir: dist,
  jsx: "automatic",
  target: "es2022",
  minify: !process.argv.includes("--watch"),
  sourcemap: true,
  loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
  assetNames: "fonts/[name]-[hash]",
  logLevel: "warning",
  plugins: [lightOnPaper],
  define: {
    __VERSION__: JSON.stringify(version),
    __COMMIT__: JSON.stringify(commit),
    __DOCS__: JSON.stringify(docs),
    __GUIDE__: JSON.stringify(guidePages(path.join(root, "docs"))),
  },
};
// the renderer as the server runs it: one ES module with everything in it, nothing of the page's (no DOM, no CSS)
const render: esbuild.BuildOptions = {
  entryPoints: [path.join(root, "shared/reader/render.server.ts")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  mainFields: ["module", "main"],
  outfile: path.join(dist, "render.js"),
  target: "es2022",
  minify: !process.argv.includes("--watch"),
  jsx: "automatic",
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
  logLevel: "warning",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
};
// a note's styles for Export note as HTML (server/noteHtml.ts): the page's, its fonts inside (woff2 only: every
// browser reads it), so the one file needs nothing beside it
const note: esbuild.BuildOptions = {
  entryPoints: [path.join(root, "client/noteExport.css")],
  bundle: true,
  outfile: path.join(dist, "note.css"),
  minify: true,
  plugins: [lightOnPaper],
  loader: { ".woff2": "dataurl", ".woff": "empty", ".ttf": "empty" },
  logLevel: "warning",
};
// reader.js, the script of a site export, and its reader.css (client/reader/site.tsx): one file each, the fonts and
// Malachite's mark in reader/ beside them, as the export takes dist/site/ (server/site.ts)
// and every app's mark, for a docs site's guides (GuideMark): the still one and the frames it folds through at a click.
// Paperboat's has none here: at these sizes the kit draws it as an icon
const marks = path.join(root, "node_modules/@paperboatlab/ui/src/marks");
for (const app of fs.readdirSync(marks)) {
  if (!fs.existsSync(path.join(marks, app, "rest.webp"))) continue;
  const to = path.join(dist, "site", "reader", "marks", app);
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(path.join(marks, app)))
    if (f === "rest.webp" || (app !== "paperboat" && /^\d+\.webp$/.test(f)))
      fs.copyFileSync(path.join(marks, app, f), path.join(to, f));
}
const site: esbuild.BuildOptions = {
  ...options,
  entryPoints: { reader: path.join(root, "client/reader/site.tsx") },
  outdir: path.join(dist, "site"),
  assetNames: "reader/fonts/[name]-[hash]",
  sourcemap: false,
};
// what draws a 3D file (client/meshScript.tsx): no part of the page's script, which loads it for one (client/meshSlot.ts);
// for a site export too, and once more as the script inside a note exported as one file
const mesh: esbuild.BuildOptions = {
  ...options,
  entryPoints: {
    mesh: path.join(root, "client/meshScript.tsx"),
    "site/mesh": path.join(root, "client/meshScript.tsx"),
    "note-mesh": path.join(root, "client/noteMesh.ts"),
  },
  sourcemap: false,
};
// what draws a JulixPlot figure of a note (client/figureScript.tsx): beside the page's script, which loads it for one
// (client/figureSlot.ts); for a site export too, and once more inside a note exported as one file (client/noteFigure.ts)
const figure: esbuild.BuildOptions = {
  ...options,
  entryPoints: {
    figure: path.join(root, "client/figureScript.tsx"),
    "site/figure": path.join(root, "client/figureScript.tsx"),
    "note-figure": path.join(root, "client/noteFigure.ts"),
  },
  sourcemap: false,
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
};
// what makes plots live: in that file (client/notePlot.ts), and in a site export (client/plotScript.tsx, which its reader
// loads for a page with one); their styles are the page's already
const plot: esbuild.BuildOptions = {
  ...options,
  entryPoints: {
    "note-plot": path.join(root, "client/notePlot.ts"),
    "site/plot": path.join(root, "client/plotScript.tsx"),
  },
  sourcemap: false,
  loader: { ".css": "empty", ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
};
for (const at of ["", "site"]) await meshWorker({ esbuild, outfile: path.join(dist, at, "mesh-worker.js") });
if (process.argv.includes("--watch")) {
  await (await esbuild.context(options)).watch();
  await (await esbuild.context(render)).watch();
  await (await esbuild.context(note)).watch();
  await (await esbuild.context(site)).watch();
  await (await esbuild.context(mesh)).watch();
  await (await esbuild.context(figure)).watch();
  await (await esbuild.context(plot)).watch();
  console.log("watching client/ and shared/ → dist/");
} else {
  await esbuild.build(options);
  await esbuild.build(render);
  await esbuild.build(note);
  await esbuild.build(site);
  await esbuild.build(mesh);
  await esbuild.build(figure);
  await esbuild.build(plot);
  // the docs F1 opens with no connection: docs/ as a site, by the build just made. Its check stops the build and names
  // what is wrong; its warnings (a pb: link into a guide this export has no address for) are said only then
  const hubSite = ["hub", "site", path.join(root, "docs"), path.join(dist, "docs"), "--check", "--version", docs];
  const made = spawnSync(process.execPath, [path.join(root, "server/cli.ts"), ...hubSite], { encoding: "utf8" });
  if (made.status !== 0) {
    process.stderr.write(made.stderr);
    process.stdout.write(made.stdout);
    process.exit(1);
  }
}
