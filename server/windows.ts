// The windows of this computer's page, by their event streams, and what one of them that is about to close or switch
// the hub asks the others (malachite#541): the files each holds unsaved, which it then has saved or dropped. The server
// keeps none of it: each window answers from its own list. One that doesn't answer in time is counted and not waited
// for any longer; one that has gone isn't counted.
import type http from "node:http";
import type { Answer, Asked, Held, Others } from "../shared/otherWindows.ts";
import { WINDOW_ID } from "./live.ts";

/** How long a window has to say what it holds, and to save it. */
const TELL_MS = 3000,
  SAVE_MS = 6000;

/** What came of a question: the answer, or none in time, or the window went. */
type Came = Answer | "silent" | "gone";

export class Windows {
  private streams = new Map<http.ServerResponse, string>();
  private waiting = new Map<number, { window: string; end: (came: Came) => void }>();
  private asked = 0;

  open(res: http.ServerResponse, window: string | null) {
    if (window && WINDOW_ID.test(window)) this.streams.set(res, window);
  }

  closed(res: http.ServerResponse) {
    const window = this.streams.get(res);
    if (window === undefined || !this.streams.delete(res) || this.there(window)) return;
    for (const w of [...this.waiting.values()]) if (w.window === window) w.end("gone");
  }

  answered(ask: number, window: string, answer: Answer) {
    const w = this.waiting.get(ask);
    if (w?.window === window) w.end(answer);
  }

  /** What the windows but `from` hold unsaved in the hub `hub`. */
  async held(from: string, hub: string): Promise<Others> {
    const others = [...new Set(this.streams.values())].filter((w) => w !== from);
    const came = await Promise.all(
      others.map(async (window) => ({ window, came: await this.ask(window, { do: "tell", hub }, TELL_MS) })),
    );
    return {
      held: came.flatMap(({ window, came }) =>
        typeof came === "object" && came.files?.length ? [{ window, files: came.files }] : [],
      ),
      silent: came.filter((c) => c.came === "silent").length,
    };
  }

  /** Each of `held` saves its files. What isn't saved after that, `why` as its window said it; `silent`: its window
   *  didn't answer. */
  async save(held: Held[], hub: string): Promise<{ file: string; why?: string; silent?: true }[]> {
    const left = await Promise.all(
      held.map(async ({ window, files }) => {
        if (!this.there(window)) return []; // closed meanwhile, and its text with it
        const came = await this.ask(window, { do: "save", files, hub }, SAVE_MS);
        if (came === "gone") return [];
        if (came === "silent") return files.map((file) => ({ file, silent: true as const }));
        return came.unsaved ?? [];
      }),
    );
    return left.flat();
  }

  /** Each of `held` drops its files: Don't save. Not waited for: what follows on its stream comes after this. */
  drop(held: Held[], hub: string) {
    for (const { window, files } of held) this.say(window, { do: "drop", files, hub }, ++this.asked);
  }

  private there(window: string) {
    return [...this.streams.values()].includes(window);
  }

  private say(window: string, q: Asked, ask: number) {
    const data = `data: ${JSON.stringify({ type: "windows", ask, ...q })}\n\n`;
    for (const [res, id] of this.streams) if (id === window && !res.writableEnded && !res.destroyed) res.write(data);
  }

  private ask(window: string, q: Asked, ms: number): Promise<Came> {
    const ask = ++this.asked;
    return new Promise((done) => {
      const end = (came: Came) => {
        clearTimeout(timer);
        this.waiting.delete(ask);
        done(came);
      };
      const timer = setTimeout(() => end("silent"), ms);
      this.waiting.set(ask, { window, end });
      this.say(window, q, ask);
    });
  }
}
