// The hub decides when live editing is unavailable and how source edits enter the note.
import { RichTextSession } from "@paperboatlab/collab/rich-text";
import type { LiveOptions, PresenceChannel } from "@paperboatlab/collab/session";
import { noteCodec } from "./editor/livePlugin.ts";
import { mergeStep } from "./editor/mergeDoc.ts";
import { diff } from "../shared/diff.ts";

export type { LiveRoute, Answer, Ask, Head, LiveStatus, LiveOptions } from "@paperboatlab/collab/session";

/** Whether `kept`, a version's text, has letters the note hasn't: typing that is in the version only. Letters that are
 *  all there, in their order, don't count, however a peer's letters or a new paragraph stand between them. */
export function lacks(note: string, kept: string): boolean {
  const letters = (lines: string[]) => [...lines.join("").replace(/\s+/g, "")];
  const had = kept.split("\n");
  return diff(had, note.split("\n")).some((h) => {
    const want = letters(had.slice(h.from, h.to));
    let found = 0;
    for (const letter of letters(h.with)) if (letter === want[found]) found++;
    return found < want.length;
  });
}

/** How many changes of this window that no answer came for are looked through. */
const SENT_MAX = 200;

export type Had = { text: string; file: string; sent: string[] };

export class LiveSession extends RichTextSession {
  readonly socket?: PresenceChannel;
  /** The server refused the note, or a change of it, for its size: that ended live editing. */
  tooLarge = false;
  /** The note as its file has it, as far as the server has said. */
  file: string;
  /** `lost`: a version was kept and has typing of this window's that the note no longer has. */
  constructor(o: LiveOptions & { lost?: (version?: string) => void }, socket?: PresenceChannel) {
    const later = o.later ?? ((fn: () => void, ms: number) => void setTimeout(fn, ms));
    let kept: ((text: string, version?: string) => void) | undefined, large: (() => void) | undefined;
    super(
      {
        ...o,
        async ask(route, body, keepalive) {
          const r = await o.ask(route, body, keepalive);
          if (route === "keep" && r.body?.kept === true)
            kept?.((body as { text: string }).text, r.body.version as string | undefined);
          return r;
        },
        refusal(r) {
          const id = r.body?.id;
          if (r.status === 413) large?.();
          if (id === "malachite.msg.live-off" || r.status === 413) return "off";
          if (id === "malachite.msg.file-not-found") return "gone";
        },
      },
      noteCodec,
    );
    this.socket = socket;
    this.file = o.text;
    large = () => (this.tooLarge = true);
    // Compared a moment later: a version of a draft is made before the session puts the server's note in its place.
    kept = (text, version) => later(() => void (lacks(this.text, text) && o.lost?.(version)), 0);
  }
  /** The note as the server has it, as far as this window knows: what is typed here and not sent is made on it. */
  get confirmed() {
    return this.prefix(0);
  }
  protected override set(meta: Parameters<RichTextSession["set"]>[0]) {
    super.set(meta);
    if ("written" in meta && meta.written === this.live.version) this.file = this.confirmed;
  }
  /** What this window has of the note, what its file had, and what it may have by now: kept when the file goes. */
  had(): Had {
    return { text: this.text, file: this.file, sent: [this.confirmed, ...this.sent()] };
  }
  /** The texts the file may have by now, the newest first: the server may have taken what was sent last without saying
   *  so. */
  sent(): string[] {
    const most = Math.min(this.live.unconfirmed.length, SENT_MAX);
    return Array.from({ length: most + 1 }, (_, i) => this.prefix(most - i));
  }
  /** The note's text was edited as source: the difference comes in as a change made here, one step of its own. */
  source(text: string) {
    const tr = mergeStep(this.state, this.text, text, true);
    // a live note is never reloaded from disk (livePlugin.ts): the change is this window's typing
    if (tr) this.apply(tr.setMeta("reload", false));
  }
}
