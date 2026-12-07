// About › Built on: what Malachite ships beyond the kit (the kit names its own: React, CodeMirror, the canvas…), each
// row with the npm packages it stands for (credits.test.ts: every package client/ imports has a row, its licence theirs).
import type { Credit } from "@paperboatlab/ui";

export const SHIPPED: [Credit, string[]][] = [
  [["marked", "Markdown", "MIT", "https://marked.js.org"], ["marked"]],
];
export const CREDITS: Credit[] = SHIPPED.map(([c]) => c);
