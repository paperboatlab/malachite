// The editor's Vim and Helix ask the browser's clipboard themselves (their `+` register), and a page over plain http (a
// hub shared on a home network, server/share.ts) has none: it gets one that copies text the older way. The window's own
// copying is the kit's `copyText`. On localhost, in Malachite's own window, the browser has it and nothing here acts.
import { toast } from "./help.ts";

const unsafe = (what: string) => {
  const t = toast("malachite.msg.needs-safe-origin", { what });
  return `${t.title}: ${t.detail}`;
};

/** The older way to copy: the browser's copy command, its text given as it asks for it. */
function copyText(text: string) {
  const give = (e: ClipboardEvent) => {
    e.clipboardData?.setData("text/plain", text);
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  document.addEventListener("copy", give, { capture: true });
  try {
    if (!document.execCommand("copy")) throw new Error(unsafe("Copying"));
  } finally {
    document.removeEventListener("copy", give, { capture: true });
  }
}

if (typeof window !== "undefined" && !window.isSecureContext && !navigator.clipboard) {
  const no = async () => {
    throw new Error(unsafe("Copying a picture"));
  };
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (text: string) => copyText(text), write: no, read: no, readText: no },
  });
  // named before `write` is called with one
  (window as { ClipboardItem?: unknown }).ClipboardItem ??= class {};
}
