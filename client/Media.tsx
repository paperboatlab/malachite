// Media in a note (an embed, `![[photo.png]]`) and in the file view: a picture with its keys (Edit opens the
// kit's image editor, Full screen), a video or a sound in the kit's player. Saving an edited picture writes
// it over the file and sends the original to the trash, so it can come back. An embedded picture with its light or
// dark twin (`twin`, shared/reader/pairs.ts) is drawn as the pair, app.css showing the theme's one; Edit edits the
// one shown.
import { Dialog, Key } from "@paperboatlab/ui";
import { FileIcon } from "@paperboatlab/ui/files";
import { ImageEditor, MediaPlayer } from "@paperboatlab/ui/media";
import { baseName } from "@paperboatlab/ui/workspace";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./api.ts";
import { EDITABLE, mediaOf, extOf } from "./files.tsx";
import { NOT_LOADED } from "../shared/reader/embeds.ts";
import { sideOf } from "../shared/reader/pairs.ts";
import type { SteadyKeys } from "./steadyKeys.ts";

/** A picture from the web (`![[https://…png]]`), drawn as a hub picture is: loaded by this browser with no referrer,
 *  and nothing of it written to the note. One that can't load, a card with its address. */
export function WebPicture({ address, alt, caption }: { address: string; alt: string; caption?: string }) {
  const [failed, setFailed] = useState("");
  const fig = useRef<HTMLElement>(null);
  if (failed === address)
    return (
      <span className="embed-card web-failed">
        {alt && <b>{alt}</b>}
        <a href={address} target="_blank" rel="noreferrer">
          {address}
        </a>
        <small>{NOT_LOADED}</small>
      </span>
    );
  return (
    <figure ref={fig} className="media img">
      <img
        referrerPolicy="no-referrer"
        src={address}
        alt={alt || address}
        loading="lazy"
        onError={() => setFailed(address)}
      />
      <span className="mkeys" data-keep>
        <FullScreen of={fig} />
      </span>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

const FullScreen = ({ of }: { of: RefObject<HTMLElement | null> }) => (
  <Key
    size="sm"
    kind="quiet"
    round
    icon="media-fullscreen"
    label="Full screen"
    onClick={() => of.current?.requestFullscreen().catch(() => {})}
  />
);

/** `onEdit`: opens the picture editor; without one, no Edit (an example). `twin`: the other picture of the pair `path` is
 *  one of, and its version. `inline`: inside a sentence, where its words are its alternative text and no caption. */
export function MediaEmbed({
  path,
  alt,
  version,
  twin,
  onEdit,
  inline,
}: {
  path: string | null;
  alt: string;
  version?: number;
  twin?: { path: string; version?: number };
  onEdit?: (path: string, src: string) => void;
  inline?: boolean;
}) {
  const fig = useRef<HTMLElement>(null);
  if (!path)
    return (
      <span className="embed-card miss">
        <b>{alt || "a missing file"}</b>
        <small>not in the hub (yet)</small>
      </span>
    );
  const kind = mediaOf(path),
    src = api.raw(path, version),
    name = baseName(path);
  const other = twin && { path: twin.path, src: api.raw(twin.path, twin.version) };
  const pair =
    kind === "image" && other
      ? sideOf(path) === "light"
        ? { light: { path, src }, dark: other }
        : { light: other, dark: { path, src } }
      : null;
  if (kind === "video" || kind === "audio")
    return (
      <div className="media">
        <MediaPlayer src={src} kind={kind} title={alt || name} />
      </div>
    );
  if (kind !== "image")
    return (
      <span className="embed-card" data-wl={path}>
        <b>{name}</b>
        <small>a file in the hub</small>
      </span>
    );
  const edit = EDITABLE[extOf(path)] ? onEdit : undefined;
  return (
    <figure ref={fig} className="media img">
      {pair ? (
        <>
          <img className="pair-light" src={pair.light.src} alt={alt || name} loading="lazy" />
          <img className="pair-dark" src={pair.dark.src} alt={alt || name} loading="lazy" />
        </>
      ) : (
        <img src={src} alt={alt || name} loading="lazy" />
      )}
      <span className="mkeys" data-keep>
        {edit && (
          <Key
            size="sm"
            kind="quiet"
            round
            icon="edit"
            label="Edit (crop, rotate)"
            onClick={() => {
              // of a pair, the one the theme shows
              const shown = pair ? (document.documentElement.dataset.theme === "dark" ? pair.dark : pair.light) : null;
              edit(shown?.path ?? path, shown?.src ?? src);
            }}
          />
        )}
        <FullScreen of={fig} />
      </span>
      {alt && !inline && <figcaption>{alt}</figcaption>}
    </figure>
  );
}

/** A picture drawn, cropped or turned in its editor and not saved: `save` is that editor's Save, and rejects with why the
 *  picture wasn't written. */
export type ChangedPicture = { path: string; save: () => Promise<void> };

/** The picture editor. The window holds it, not what it was opened from: an embed is drawn anew, or not at all, when its
 *  picture is renamed or trashed, and what isn't saved stays on the screen. Save writes under the new name; a picture
 *  in the trash isn't made again. `unsaved`: told the picture while something in its editor is changed, and nothing once
 *  that is no more, for the question at the window's close. */
export function usePictureEditor({
  keys,
  saved,
  fail,
  unsaved,
}: {
  keys: SteadyKeys;
  saved: (path: string) => void;
  fail: (e: unknown) => void;
  unsaved: (picture: ChangedPicture | undefined) => void;
}) {
  const [open, setOpen] = useState<{ key: number; path: string; src: string } | null>(null);
  const path = open && (keys.at(open.key) ?? open.path);
  // the editor's Save, while there is something to save
  const [save, setSave] = useState<() => Promise<void>>();
  // why the last write didn't work: the editor's own Save only shows the toast, the window's question says it too
  const why = useRef<unknown>(undefined);
  useEffect(() => unsaved(path && save ? { path, save } : undefined), [path, save]);
  return {
    edit: (path: string, src: string) => setOpen({ key: keys.of(path), path, src }),
    dialog:
      open &&
      path &&
      createPortal(
        <Dialog
          full
          title={`Edit ${baseName(path)}`}
          icon={<FileIcon name={path} />}
          aside="Save writes over the file; the original goes to the trash."
          onClose={() => setOpen(null)}
        >
          <ImageEditor
            src={open.src}
            type={EDITABLE[extOf(open.path)]!}
            name={baseName(path)}
            onCancel={() => setOpen(null)}
            onChanged={(changed, write) =>
              setSave(() =>
                changed && write
                  ? async () => {
                      why.current = undefined;
                      await write();
                      if (why.current) throw why.current;
                    }
                  : undefined,
              )
            }
            onSave={(blob) =>
              api.uploadOver(path, blob).then(
                (r) => {
                  setOpen(null);
                  saved(r.path);
                },
                (e) => {
                  why.current = e;
                  fail(e);
                },
              )
            }
          />
        </Dialog>,
        document.body,
      ),
  };
}
