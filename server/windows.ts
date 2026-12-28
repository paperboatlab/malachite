// The windows of this computer's page, by their event streams, and what one of them that is about to close or switch
// the hub hears of the others (malachite#541): the files each holds unsaved, which it then has saved or dropped. The
// server keeps none of the text: each window answers from its own list. One that doesn't answer in time is counted and
// not waited for any longer; one whose stream broke is such a window until it comes back, and one that said goodbye, or
// stayed away, is closed and isn't counted. A round of questions is not waited for by the request that starts it
// (shared/otherWindows.ts).
import type http from "node:http";
import {
  type Answer,
  type Answered,
  type Asked,
  type Found,
  type Held,
  holdsBack,
  type Left,
} from "../shared/otherWindows.ts";
import { WINDOW_ID } from "./live.ts";

/** How long a window has to say what it holds, and to save it; one already said not to answer is given a moment. */
const TELL_MS = 3000,
  SAVE_MS = 6000,
  AGAIN_MS = 500;
/** How long a window whose stream broke has to come back: a browser opens it again after a few seconds. */
const BACK_MS = 10_000;
/** How many rounds are remembered: a window uses its round at once. */
const ROUNDS = 50;

/** What came of a question: the answer, or none in time, or the window went. */
type Came = Answer | "silent" | "gone";
/** A round of questions for the window `from`, about the hub `hub`; `found` once it is over, `unheard` while no stream
 *  of `from` has had that. */
type Round = { from: string; hub: string; found?: Found; unheard?: boolean };

export class Windows {
  private streams = new Map<http.ServerResponse, string>();
  /** The windows whose stream broke with no goodbye, and when. */
  private away = new Map<string, number>();
  private waiting = new Map<number, { window: string; event: object; end: (came: Came) => void }>();
  private rounds = new Map<number, Round>();
  private asked = 0;

  open(res: http.ServerResponse, window: string | null) {
    if (!window || !WINDOW_ID.test(window)) return;
    this.streams.set(res, window);
    this.away.delete(window);
    // what it was asked while it was away
    for (const w of this.waiting.values()) if (w.window === window) this.say(window, w.event);
    // and what a round of its own found meanwhile: one can be over before the window's first stream is open
    for (const [n, r] of this.rounds) if (r.from === window && r.unheard) this.report(n, r);
  }

  /** A stream broke. Its window is still open until it says goodbye, or stays away. */
  closed(res: http.ServerResponse) {
    const window = this.streams.get(res);
    if (window !== undefined && this.streams.delete(res) && ![...this.streams.values()].includes(window))
      this.away.set(window, Date.now());
  }

  /** A window's goodbye: its page goes away, and its text with it. */
  left(window: string) {
    this.away.delete(window);
    for (const [res, id] of this.streams) if (id === window) this.streams.delete(res);
    for (const w of [...this.waiting.values()]) if (w.window === window) w.end("gone");
    for (const [n, r] of [...this.rounds]) if (r.from === window) this.rounds.delete(n);
  }

  answered(ask: number, window: string, answer: Answer) {
    const w = this.waiting.get(ask);
    if (w?.window === window) w.end(answer);
  }

  /** The windows but `from`. */
  others(from: string) {
    return [...this.windows()].filter((w) => w !== from);
  }

  /** Starts a round for `from`, about the hub `hub`, and returns its number: what `said` answered Save for is saved,
   *  then every other window is asked what it holds. `from` hears what was found on its event stream. */
  ask(from: string, hub: string, said?: Answered): number {
    const n = ++this.asked,
      round: Round = { from, hub };
    this.rounds.set(n, round);
    for (const old of this.rounds.keys()) if (this.rounds.size > ROUNDS) this.rounds.delete(old);
    void this.run(from, hub, said).then((found) => {
      round.found = found;
      this.report(n, round);
    });
    return n;
  }

  /** Whether the round `n` lets the hub go: it is over, nothing is left unsaved by a save, and it found nothing that
   *  `said` doesn't name. It does so once. */
  lets(n: number, from: string, hub: string, said?: Answered): boolean {
    const r = this.rounds.get(n);
    if (r?.from !== from || r.hub !== hub || !r.found || holdsBack(r.found, said)) return false;
    return this.rounds.delete(n);
  }

  /** Each of `held` drops the files named, as they were then: Don't save. Not waited for: what follows on its stream
   *  comes after this. */
  drop(held: Held[], hub: string) {
    for (const { window, files } of held)
      this.say(window, { type: "windows", ask: ++this.asked, do: "drop", files, hub });
  }

  private async run(from: string, hub: string, said?: Answered): Promise<Found> {
    const left = said?.answer === "save" ? await this.save(said.named, hub) : [];
    if (left.length) return { held: [], silent: [], left };
    const came = await Promise.all(
      this.others(from).map(async (window) => ({
        window,
        came: await this.question(window, { do: "tell", hub }, said?.silent.includes(window) ? AGAIN_MS : TELL_MS),
      })),
    );
    return {
      held: came.flatMap(({ window, came }) =>
        typeof came === "object" && came.files?.length ? [{ window, files: came.files }] : [],
      ),
      silent: came.filter((c) => c.came === "silent").map((c) => c.window),
      left,
    };
  }

  /** Each of `held` saves its files. What isn't saved after that. */
  private async save(held: Held[], hub: string): Promise<Left[]> {
    const left = await Promise.all(
      held.map(async ({ window, files }) => {
        if (!this.windows().has(window)) return []; // closed meanwhile, and its text with it
        const paths = files.map((f) => f.path);
        const came = await this.question(window, { do: "save", files: paths, hub }, SAVE_MS);
        if (came === "gone") return [];
        if (came === "silent") return paths.map((file) => ({ file, silent: true as const }));
        return came.unsaved ?? [];
      }),
    );
    return left.flat();
  }

  /** The windows there are: those with a stream, and those that may still come back. */
  private windows() {
    for (const [window, since] of this.away) if (Date.now() - since > BACK_MS) this.away.delete(window);
    return new Set([...this.streams.values(), ...this.away.keys()]);
  }

  private report(n: number, round: Round) {
    round.unheard = !this.say(round.from, { type: "windows", do: "found", round: n, ...round.found });
  }

  /** Writes `event` on the streams of `window`; false where it has none. */
  private say(window: string, event: object) {
    const data = `data: ${JSON.stringify(event)}\n\n`;
    let said = false;
    for (const [res, id] of this.streams)
      if (id === window && !res.writableEnded && !res.destroyed) {
        res.write(data);
        said = true;
      }
    return said;
  }

  private question(window: string, q: Asked, ms: number): Promise<Came> {
    const ask = ++this.asked,
      event = { type: "windows", ask, ...q };
    return new Promise((done) => {
      const end = (came: Came) => {
        clearTimeout(timer);
        this.waiting.delete(ask);
        done(came);
      };
      const timer = setTimeout(() => end("silent"), ms);
      this.waiting.set(ask, { window, event, end });
      this.say(window, event);
    });
  }
}
