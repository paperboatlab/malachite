// node scripts/docs-offline.ts <export>: the docs export Malachite ships reads with no connection. The build exports
// its docs hub to dist/docs (scripts/build.ts: `hub site docs … --check`, with no --site or --guides) and F1 opens it
// in the docs window, offline. The check is the kit's, the same one for every app; here are Malachite's own pages and
// words.
import { docsOffline } from "@paperboatlab/ui/docs-offline";

await docsOffline(process.argv[2], {
  contents: { rows: "Tutorials and examples", page: "tutorials/index.html" },
  search: { words: "cloud folder", page: "guides/share/sync-with-a-cloud-folder.html" },
  help: { "malachite.panel.files": "reference/interface.html#files-panel" },
  messages: "malachite",
  // a licence line in reader.js, from DOMPurify's build (the kit's help window): text, never loaded
  allow: [/^https:\/\/github\.com\/babel\/babel\/blob\/main\/packages\/babel-helpers\/LICENSE$/],
  steps: ({ page, base, at, step }) =>
    step("the guide opens at Getting started", async () => {
      await page.goto(base);
      await at("getting-started.html", "pathname");
    }),
});
