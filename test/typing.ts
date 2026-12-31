// What the three-window typing test compares its windows and its file with: the steps the server accepted, applied to
// the first note again. A 200 can be a duplicate receipt and an accepted POST can lose its response, so the server's own
// decision is watched instead.
import "./ownFolders.ts";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { OrderedSession } from "@paperboatlab/collab/core";
import type { Node } from "prosemirror-model";
import { ReplaceStep, Step } from "prosemirror-transform";
import { Live } from "../server/live.ts";
import { blockText, parse, schema, serialize, sourceOf } from "../shared/noteDocument.ts";

/** One key a window took. `after`: how many submissions the server had seen when its word was begun. `block`, `left`,
 *  `right`: where the caret stood, for the trace of a failure. */
export type Key = {
  by: string;
  word: string;
  char: string;
  after: number;
  block: number;
  left: string | null;
  right: string;
};

export function observeTyping(t: TestContext) {
  const submits = t.mock.method(OrderedSession.prototype, "submit");
  // Both methods are synchronous. Count all attempts, including polls and
  // rejected requests, so each join is ordered relative to every submission.
  const at: number[] = [];
  const join = Live.prototype.join;
  const joins = t.mock.method(Live.prototype, "join", function (this: Live, ...args: Parameters<typeof join>) {
    at.push(submits.mock.callCount());
    return join.apply(this, args);
  });
  let joined = 0,
    submitted = 0;
  function snapshot(disk: string) {
    const newJoins = joins.mock.calls.slice(joined);
    const calls = submits.mock.calls.slice(submitted);
    const attempts = newJoins.map(({ arguments: [body, who], result }, i) => ({
      index: joined + i,
      submitted: at[joined + i],
      window: body.window,
      path: body.path,
      actor: who?.guest ?? "",
      by: who?.name ?? "owner",
      result,
    }));
    const opened = attempts.flatMap(({ result, ...info }) => {
      if (!result || !("session" in result)) return [];
      return [{ ...info, ...result }];
    });
    const failed = attempts.filter(({ result }) => !result || !("session" in result));
    const decisions = calls.map(({ arguments: [scope, batch], result }, i) => ({
      index: submitted + i,
      scope,
      session: batch.session,
      epoch: batch.epoch,
      version: batch.version,
      batch: batch.batch,
      steps: batch.steps.length,
      kind: result?.kind,
    }));
    const batches = calls.flatMap(({ arguments: [scope, batch], result }, i) =>
      result?.kind === "accepted" ? [{ scope, batch, result, index: submitted + i }] : [],
    );
    return {
      disk,
      opened,
      failed,
      decisions,
      batches,
      joins: joins.mock.callCount(),
      submits: submits.mock.callCount(),
    };
  }
  // Take this cut only after the old server has closed, before starting its successor.
  function cut(disk: string) {
    const phase = snapshot(disk);
    joined = phase.joins;
    submitted = phase.submits;
    return phase;
  }
  return { cut, snapshot, count: () => submits.mock.callCount() };
}

type Phase = ReturnType<ReturnType<typeof observeTyping>["cut"]>;

// Losing the last stream flushes the writer and discards its session. A
// replacement must open the resulting file, even if it too is short-lived.
function lifetimes(phase: Phase, previous: Phase | undefined, sessions: Set<string>, windows: Map<string, string>) {
  const { opened, failed, decisions, joins, submits } = phase;
  const start = previous?.submits ?? 0;
  const firstJoin = previous?.joins ?? 0;
  assert.ok(opened.length, "missing or repeated session");
  const attempts = [...opened, ...failed].sort((a, b) => a.index - b.index);
  assert.ok(
    failed.every((j) => j.result === undefined) &&
      attempts.length + firstJoin === joins &&
      attempts.every(
        (j, i) =>
          j.index === firstJoin + i &&
          Number.isSafeInteger(j.submitted) &&
          j.submitted >= (attempts[i - 1]?.submitted ?? start) &&
          j.submitted <= submits,
      ),
    "missing or unordered join",
  );
  assert.ok(
    decisions.length + start === submits && decisions.every((d, i) => d.index === start + i && d.kind),
    "missing or unordered submission",
  );
  assert.equal(opened[0].submitted, start, "submission before first join");
  const groups: Phase["opened"][] = [];
  for (const [i, j] of opened.entries()) {
    assert.ok(typeof j.session === "string" && j.session, "missing or repeated session");
    assert.ok(j.index > (opened[i - 1]?.index ?? -1), "unordered opening");
    if (j.session !== opened[i - 1]?.session) {
      assert.ok(!sessions.has(j.session), "missing or repeated session");
      sessions.add(j.session);
      groups.push([]);
      assert.equal(j.version, 0, "wrong initial join");
    }
    assert.ok(
      j.path === "a.md" &&
        j.epoch === 1 &&
        j.sealed === false &&
        typeof j.window === "string" &&
        j.window &&
        typeof j.actor === "string" &&
        j.by,
      "wrong initial join",
    );
    // Signing in again can briefly open the note in another tab. Match
    // that guest to a tracked window. Only tracked windows may write.
    const name = windows.get(j.window);
    assert.ok(
      name === j.by ||
        (name === undefined &&
          j.actor &&
          opened.some(
            (other) =>
              other.actor === j.actor &&
              typeof other.window === "string" &&
              windows.get(other.window) === j.by &&
              other.by === j.by,
          )),
      "unknown window at join",
    );
    if (j.version === 0)
      assert.deepEqual([j.doc, j.saved, j.sequence, j.why], [undefined, true, 0, undefined], "wrong initial join");
    groups.at(-1)!.push(j);
  }

  let cursor = 0;
  return groups.map((group, i) => {
    const first = group[0],
      next = groups[i + 1]?.[0];
    const end = next?.submitted ?? submits;
    const calls = decisions.slice(first.submitted - start, end - start);
    let head = 0;
    for (const d of calls) {
      assert.ok(d.session === first.session && d.epoch === first.epoch, "mixed sessions");
      assert.ok(
        group.some(
          (j) =>
            j.submitted <= d.index &&
            j.window === d.scope.window &&
            j.actor === d.scope.actor &&
            j.path === d.scope.document,
        ),
        "unbound writer",
      );
      if (d.kind === "accepted") head += d.steps;
      else if (d.kind === "current") assert.ok(d.steps === 0 && d.version === head, "invalid poll");
      else
        assert.ok(
          d.version >= 0 && d.version < head && (d.kind === "behind" || d.kind === "duplicate" || d.kind === "resync"),
          "unexplained submission",
        );
    }
    const from = cursor;
    while (cursor < phase.batches.length && phase.batches[cursor].index < end) cursor++;
    if (!next) assert.equal(cursor, phase.batches.length, "acceptance after final submission");
    return {
      opened: group,
      decisions: calls,
      batches: phase.batches.slice(from, cursor),
      submits: end,
      // A fresh saved join reads the file. Replay must independently
      // reproduce these exact bytes before reopen can remap any positions.
      disk: next ? next.text : phase.disk,
    };
  });
}

type ViewBlock = { type: string; text: string };
function modelBlocks(doc: Node) {
  return doc.content.content.map((n, i) => {
    assert.ok(
      (n.type === schema.nodes.paragraph || (!i && n.type === schema.nodes.heading && n.attrs.level === 1)) &&
        n.content.content.every((c) => c.isText && !c.marks.length),
      "unexpected block in typing fixture",
    );
    return { type: n.type.name, text: n.textContent };
  });
}

// The spaces a paragraph ended with when a restart read it from the file. Its source keeps them while it is
// untouched, though reading the file gives the text without them.
const typedSpaces = new WeakMap<Node, number>();
// The source a paragraph was read from, for one an Enter at its edge made again as it was: the note still writes
// it from that source.
const remade = new WeakMap<Node, string>();
const readFrom = (node: Node) => sourceOf(node) ?? remade.get(node) ?? null;

// The only Markdown in this fixture is a possible initial heading. Check
// every byte including paragraph separators and the last LF. Live paragraph
// indentation and empty blocks can disappear when *writing* Markdown.
export function checkTypingNote(doc: Node, disk: string, shown: ViewBlock[]) {
  assert.deepEqual(shown, modelBlocks(doc), "window differs from accepted typing");
  checkMarkdown(doc, disk);
}

function checkMarkdown(doc: Node, disk: string) {
  const model = modelBlocks(doc);
  assert.equal(serialize(doc), disk, "accepted steps do not reproduce the file");
  if (model.map(({ type, text }) => (type === "heading" ? "# " + text : text)).join("\n\n") + "\n" === disk) return;
  const visible = model.flatMap(({ type, text }, i) => {
    const node = doc.child(i);
    if (type === "heading") return [{ line: "# " + text, node }];
    const line = text.startsWith(" ") ? blockText(node) : text;
    if (line !== text) assert.equal(line, text.replace(/^ +/, ""), "changed paragraph indentation");
    return line ? [{ line, node }] : [];
  });
  if (visible.map((b) => b.line).join("\n\n") + "\n" === disk) return;

  // A paragraph read from Markdown can retain its terminal spaces in its
  // untouched source. Re-parsing today's file alone cannot prove a reopen:
  // require that same source on the node carried forward from the actual join,
  // and no more spaces than that restart saw typed.
  const parsed = parse(disk);
  assert.equal(serialize(parsed), disk);
  // A paragraph of only spaces is written as an empty line, and reading the file drops it. The line is one the
  // document wrote: every byte was compared above.
  const lines = disk.slice(0, -1).split("\n\n").filter(Boolean);
  assert.ok(
    disk.endsWith("\n") && lines.length === visible.length && parsed.childCount === visible.length,
    "changed separators",
  );
  const reopened = modelBlocks(parsed);
  let unseen = 0; // blocks no restart of this replay read: one terminal space, in one of them
  for (const [i, { line, node }] of visible.entries()) {
    // A different, newly typed paragraph may still show its final space.
    // Only consult the parser for a block that needs the source exception.
    if (line === lines[i]) continue;
    assert.deepEqual(reopened[i], { type: "paragraph", text: line });
    const spaces = lines[i].slice(line.length);
    assert.ok(
      node.type === schema.nodes.paragraph &&
        node.textContent === line &&
        /\S$/.test(line) &&
        lines[i].startsWith(line) &&
        /^ +$/.test(spaces) &&
        spaces.length <= (typedSpaces.get(node) ?? (unseen++ ? 0 : 1)) &&
        readFrom(node) === lines[i] &&
        sourceOf(parsed.child(i)) === lines[i],
      "unproven terminal space",
    );
  }
}

/** The note a restart reads from the file. Reading can drop empty paragraphs, indentation and the spaces a line ends
 *  with, and nothing else: every block that shows text is matched in order. */
function reopen(doc: Node, disk: string) {
  const next = parse(disk);
  checkMarkdown(doc, disk);
  const shown = (of: Node) =>
    of.content.content.flatMap((node) => {
      const text = node.textContent.replace(/^ +/, "");
      return text ? [{ node, text }] : [];
    });
  const old = shown(doc),
    now = shown(next);
  assert.equal(old.length, now.length, "restart changed visible text");
  for (const [i, { node, text }] of old.entries()) {
    const spaces = text.slice(now[i].text.length);
    assert.ok(text.startsWith(now[i].text) && /^ *$/.test(spaces), "restart changed visible text");
    // A paragraph nobody touched since it was last read keeps the spaces of that time.
    typedSpaces.set(now[i].node, spaces.length + (typedSpaces.get(node) ?? 0));
  }
  checkMarkdown(next, disk);
  return next;
}

/** An Enter or a letter in a note. A paragraph an Enter made again as it was keeps what it was read from. */
function insert(doc: Node, step: ReplaceStep) {
  const block = doc.resolve(step.from).index(0),
    was = doc.maybeChild(block),
    { doc: next } = step.apply(doc);
  assert.ok(next, "invalid step at " + step.from);
  if (!was) return next; // a paragraph behind the last one
  const source = readFrom(was);
  for (const now of [next.child(block), next.maybeChild(block + 1)])
    if (source !== null && now && now !== was && now.eq(was)) {
      remade.set(now, source);
      if (typedSpaces.has(was)) typedSpaces.set(now, typedSpaces.get(was)!);
    }
  return next;
}

/** The note after every step the server accepted, over its restarts. Each step puts in one letter or one Enter, each
 *  letter is a key its writer's window took, in the order of the keys, and each file and each join is what the steps
 *  before it make. */
export function replayTyping(
  root: string,
  original: string,
  phases: Phase[],
  keys: Key[],
  windows: Map<string, string>,
  say: (message: string) => void,
) {
  let doc = parse(original);
  const letters: { by: string; char: string; call: number; at: string }[] = [];
  const sessions = new Set<string>();
  const authors = new Map<string, string>();
  assert.ok(phases.length === 1 || phases.length === 2, "unexpected server history");
  let expected = original;
  let previous = -1;
  const history = phases.flatMap((phase, i) => lifetimes(phase, phases[i - 1], sessions, windows));
  for (const [p, phase] of history.entries()) {
    const { batches, disk, opened } = phase;
    const first = opened[0];
    assert.equal(first.text, expected, "wrong initial join");
    expected = disk;
    const seen = new Set<string>(),
      wrote = new Set<string>();
    let version = 0,
      opening = 0;
    function checkJoins(until: number) {
      while (opening < opened.length && opened[opening].submitted <= until) {
        const prior = opened[opening - 1];
        const j = opened[opening++];
        assert.deepEqual([j.version, j.text], [version, serialize(doc)], "join differs from accepted steps");
        assert.ok(
          typeof j.sequence === "number" &&
            Number.isSafeInteger(j.sequence) &&
            j.sequence >= (prior?.sequence ?? 0) &&
            typeof j.saved === "boolean" &&
            (!j.saved || j.why === undefined) &&
            (!prior || j.sequence !== prior.sequence || j.saved === (prior.saved && prior.version === version)),
          "inconsistent saved state",
        );
        if (j.doc)
          assert.equal(JSON.stringify(j.doc), JSON.stringify(doc.toJSON()), "join differs from accepted model");
        else assert.deepEqual(modelBlocks(parse(j.text)), modelBlocks(doc), "join differs from accepted model");
      }
    }
    for (const { scope, batch, result, index: call } of batches) {
      checkJoins(call);
      const { window, actor } = scope;
      const by = windows.get(window);
      const { session, epoch, steps, version: base } = batch;
      const id = session + "/" + epoch + " v" + (base + 1) + "-" + result.version;
      assert.deepEqual(
        [scope.workspace, scope.document, session, epoch, base, result.kind, result.from, result.version],
        [root, "a.md", first.session, first.epoch, version, "accepted", version + 1, version + steps.length],
        id + " discontinuous acceptance",
      );
      assert.ok(
        call > previous && batch.batch && !seen.has(batch.batch) && steps.length,
        id + " duplicate or empty batch",
      );
      previous = call;
      seen.add(batch.batch);
      assert.ok(
        by &&
          (!authors.has(by) || authors.get(by) === window) &&
          opened.some(
            (join) =>
              join.path === scope.document &&
              join.window === window &&
              join.actor === actor &&
              join.by === by &&
              join.submitted <= call &&
              join.version <= base,
          ),
        id + " unbound writer " + by,
      );
      authors.set(by, window);
      // The first submission of a window that comes back after a restart also has what the file didn't hold of the
      // place it goes on from: an empty paragraph, or the spaces before a word. Nobody typed those again.
      const back = p > 0 && !wrote.has(by);
      wrote.add(by);
      const all = steps.map((json) => Step.fromJSON(schema, json));
      const put: string[] = [];
      for (const [i, step] of all.entries()) {
        assert.ok(step instanceof ReplaceStep && step.from === step.to, id + " unexpected replacement");
        const { from: at, slice } = step,
          { openStart, openEnd, size, content } = slice,
          next = all[i + 1];
        const char = content.firstChild?.text ?? "";
        const enter =
          openStart === 1 &&
          openEnd === 1 &&
          size === 2 &&
          content.childCount === 2 &&
          content.firstChild?.isTextblock &&
          content.lastChild?.isTextblock;
        const text = char.length === size && !openStart && !openEnd;
        const again =
          back &&
          next instanceof ReplaceStep &&
          (text
            ? /^ +$/.test(char) && next.from === at + size && /^\S/.test(next.slice.content.firstChild?.text ?? "")
            : !openStart && size === 2 && content.firstChild?.type === schema.nodes.paragraph && next.from === at + 1);
        assert.ok(enter || again || (text && size === 1), id + " unexpected insertion");
        version++;
        doc = insert(doc, step);
        if (char && !again) letters.push({ by, char, call, at: id });
        put.push(at + ":" + JSON.stringify(char));
      }
      say(id + " " + by + " " + put.join(" "));
    }
    assert.equal(serialize(doc), disk, "accepted steps do not reproduce the file");
    checkJoins(phase.submits);
    assert.deepEqual(
      phase.decisions.filter((d) => d.kind === "accepted"),
      batches.map(({ batch, index, scope }) => ({
        index,
        scope,
        session: batch.session,
        epoch: batch.epoch,
        version: batch.version,
        batch: batch.batch,
        steps: batch.steps.length,
        kind: "accepted",
      })),
      "missing or inconsistent acceptance",
    );
    if (p + 1 < history.length) doc = reopen(doc, disk);
  }

  // Nothing the server took is anything else than a key. A word can't supply a letter of a submission made before it
  // was begun: this order needs no clock shared with the browser. Keys that were never accepted are between them, and
  // whether their words are kept is for the file and its versions to show.
  for (const by of new Set([...keys, ...letters].map((k) => k.by))) {
    const typed = keys.filter((k) => k.by === by);
    for (const [i, key] of typed.entries())
      assert.ok(
        Number.isSafeInteger(key.after) && key.after >= (typed[i - 1]?.after ?? 0),
        "inconsistent submission order for " + key.word,
      );
    let next = 0;
    for (const { char, call, at } of letters.filter((l) => l.by === by)) {
      while (next < typed.length && !(typed[next].char === char && typed[next].after <= call)) next++;
      assert.ok(next++ < typed.length, at + " " + by + " accepted more or different text");
    }
  }
  return doc;
}
