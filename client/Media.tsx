// Media in a note (an embed, `![[photo.png]]`) and in the file view: a picture with its keys (Edit opens the
// kit's image editor, Full screen), a video or a sound in the kit's player. Saving an edited picture writes
// it over the file and sends the original to the trash, so it can come back. An embedded picture with its light or
// dark twin (`twin`, shared/reader/pairs.ts) is drawn as the pair, app.css showing the theme's one; Edit edits the
// one shown.
import { Dialog, Key } from "@paperboatlab/ui";
import { FileIcon } from "@paperboatlab/ui/files";
import { ImageEditor, MediaPlayer } from "@paperboatlab/ui/media";
import { baseName } from "@paperboatlab/ui/workspace";
import { type RefObject, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./api.ts";
import { EDITABLE, mediaOf, extOf } from "./files.tsx";
import { NOT_LOADED } from "../shared/reader/embeds.ts";
import { sideOf } from "../shared/reader/pairs.ts";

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

/** `readOnly`: no Edit (an example where it is). `twin`: the other picture of the pair `path` is one of, and its
 *  version. `inline`: inside a sentence, where its words are its alternative text and no caption. */
export function MediaEmbed({
  path,
  alt,
  version,
  twin,
  onSaved,
  fail,
  readOnly,
  inline,
}: {
  path: string | null;
  alt: string;
  version?: number;
  twin?: { path: string; version?: number };
  onSaved?: (p: string) => void;
  fail: (e: unknown) => void;
  readOnly?: boolean;
  inline?: boolean;
}) {
  const [editing, setEditing] = useState<{ path: string; src: string } | null>(null),
    [stamp, setStamp] = useState(0);
  const fig = useRef<HTMLElement>(null);
  if (!path)
    return (
      <span className="embed-card miss">
        <b>{alt || "a missing file"}</b>
        <small>not in the hub (yet)</small>
      </span>
    );
  const kind = mediaOf(path),
    src = api.raw(path, (version ?? 0) + stamp),
    name = baseName(path);
  const other = twin && { path: twin.path, src: api.raw(twin.path, (twin.version ?? 0) + stamp) };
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
  const type = readOnly ? undefined : EDITABLE[extOf(path)];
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
        {type && (
          <Key
            size="sm"
            kind="quiet"
            round
            icon="edit"
            label="Edit (crop, rotate)"
            onClick={() =>
              // of a pair, the one the theme shows
              setEditing(
                pair ? (document.documentElement.dataset.theme === "dark" ? pair.dark : pair.light) : { path, src },
              )
            }
          />
        )}
        <FullScreen of={fig} />
      </span>
      {alt && !inline && <figcaption>{alt}</figcaption>}
      {editing &&
        type &&
        createPortal(
          <Dialog
            full
            title={`Edit ${baseName(editing.path)}`}
            icon={<FileIcon name={editing.path} />}
            aside="Save writes over the file; the original goes to the trash."
            onClose={() => setEditing(null)}
          >
            <ImageEditor
              src={editing.src}
              type={type}
              name={baseName(editing.path)}
              onCancel={() => setEditing(null)}
              onSave={(blob) =>
                api.upload(editing.path, blob, true).then(() => {
                  setStamp(Date.now());
                  setEditing(null);
                  onSaved?.(editing.path);
                }, fail)
              }
            />
          </Dialog>,
          document.body,
        )}
    </figure>
  );
}
