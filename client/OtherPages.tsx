// The pages besides the notes, as the rail picks them: the hub's graph, its log and its views.
import { Panel, type ToastNews } from "@paperboatlab/ui";
import type { FileStep } from "@paperboatlab/ui/files";
import type { Item, LogEvent } from "./api.ts";
import { GraphPage } from "./GraphPage.tsx";
import type { Link } from "./graphLinks.ts";
import { HELP } from "./help.ts";
import { Ev } from "./Side.tsx";
import { useDialogs, useLayout } from "./state/context.tsx";
import { count } from "./viewFiles.ts";
import { ViewsPage } from "./ViewsPage.tsx";

export type OtherPagesProps = {
  allLinks: Link[];
  copy: (text: string, what: string) => void;
  current: string | null;
  fail: (e: unknown, title?: string) => number;
  glance: (p: string) => void;
  items: Item[];
  log: LogEvent[];
  mdCount: number;
  ro: boolean;
  step: (s: FileStep) => void;
  show: (t: ToastNews) => void;
  /** The hub's start note (its reader's), once it is known. */
  start?: string;
  wsId: string | null;
};

export function OtherPages(o: OtherPagesProps) {
  const { allLinks, copy, current, fail, glance, items, log, mdCount, ro, show, start, step, wsId } = o;
  const { page } = useLayout();
  const { setAsk } = useDialogs();
  return (
    <div className="bay">
      {page === "graph" && (
        <GraphPage {...{ allLinks, copy, current, fail, glance, items, mdCount, ro, start, wsId }} />
      )}
      {page === "log" && (
        <Panel
          help={HELP.log}
          name="Activity log"
          showName={false}
          count={`${count(log.length, "event")} · .paperboat/log`}
        >
          <div className="lev big">
            {log.map((e, i) => (
              <Ev key={i} e={e} path />
            ))}
          </div>
        </Panel>
      )}
      {page === "views" && (
        <ViewsPage
          help={HELP.views}
          items={items}
          onOpen={(p) => glance(p)}
          fail={fail}
          readOnly={ro}
          step={step}
          show={show}
          ask={(title, value, ok, run, note) =>
            setAsk({
              help: HELP["view-name"],
              title,
              label: "Name",
              value,
              ok,
              ...(note ? { note: (v: string) => note(v.trim()) } : {}),
              run: (n) => n.trim() && run(n.trim()),
            })
          }
        />
      )}
    </div>
  );
}
