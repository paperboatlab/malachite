// Slide settings…: what holds for all of a note's slides (server/slides.ts keeps it), in a window over them as large
// as Settings: the groups in a list, and beside it the slide in the middle of the page, drawn as the slides draw it,
// over the group's settings. A change shows on it at once.
import {
  ChoiceCards,
  Dialog,
  DialogList,
  DialogWork,
  Icon,
  type IconName,
  NumberField,
  Panel,
  SettingRow,
  SettingsSection,
  Switch,
} from "@paperboatlab/ui";
import { type ReactNode, useState } from "react";
import {
  arrangedOf,
  type Background,
  headingsOnly,
  type Ratio,
  SLIDE_WIDTHS,
  type SlideBlock,
  type SlideFile,
  type SlideSettings,
  slideKeys,
  TEXT_OWN,
  TEXT_SIZES,
  type TextSize,
  textPx,
} from "../shared/slides.ts";
import { HELP } from "./help.ts";
import { type Draw, Slide, useSlides } from "./Slides.tsx";

const RATIOS = Object.keys(SLIDE_WIDTHS) as Ratio[];
const BACKGROUNDS: [Background, string][] = [
  ["paper", "Paper"],
  ["mint", "Mint"],
  ["dark", "Dark"],
];

const SIZES: [Extract<TextSize, string>, string][] = [
  ["small", "Small"],
  ["medium", "Medium"],
  ["large", "Large"],
];

type GroupProps = {
  settings: SlideSettings;
  /** `typed`: the footer's words, as they are typed. */
  onChange: (change: Partial<SlideSettings>, typed?: boolean) => void;
  /** The typing of the footer is over. */
  onDone: () => void;
};

function PageGroup({ settings, onChange }: GroupProps) {
  return (
    <>
      <SettingRow label="Aspect ratio" className="pb-set-cards">
        <ChoiceCards
          label="Aspect ratio"
          value={settings.ratio}
          onChange={(ratio) => onChange({ ratio })}
          options={RATIOS.map((r) => ({
            value: r,
            label: r,
            picture: <span className="thumb slide-shape" style={{ aspectRatio: r.replace(":", " / ") }} />,
          }))}
        />
      </SettingRow>
      <SettingRow label="Background" className="pb-set-cards">
        <ChoiceCards
          label="Background"
          value={settings.background}
          onChange={(background) => onChange({ background })}
          options={BACKGROUNDS.map(([value, label]) => ({
            value,
            label,
            picture: <span className={`thumb slide-swatch ${value} theme-${value === "dark" ? "dark" : "light"}`} />,
          }))}
        />
      </SettingRow>
    </>
  );
}

/** A card's picture: "Aa" at the size itself, in the px of the slide's page. */
const sample = (px: number) => (
  <span className="thumb slide-aa">
    <span style={{ fontSize: px }}>Aa</span>
  </span>
);

function TextGroup({ settings, onChange, onDone }: GroupProps) {
  const own = typeof settings.text === "number",
    px = textPx(settings.text);
  return (
    <SettingRow label="Body size" className="pb-set-cards">
      <div className="slide-sizes">
        <ChoiceCards<TextSize | "custom">
          label="Body size"
          value={own ? "custom" : settings.text}
          // a size of one's own starts at the one that was chosen before
          onChange={(v) => onChange({ text: v === "custom" ? Math.floor(px) : v })}
          options={[
            ...SIZES.map(([value, label]) => ({ value, label, picture: sample(TEXT_SIZES[value]) })),
            { value: "custom" as const, label: "Custom", picture: sample(px) },
          ]}
        />
        {own && (
          <span className="well sm slide-px">
            <NumberField
              aria-label="Body size in px"
              arrows={TEXT_OWN}
              valid={Number.isInteger}
              value={px}
              onChange={(text) => onChange({ text }, true)}
              onBlur={onDone}
            />
            <em>px</em>
          </span>
        )}
      </div>
    </SettingRow>
  );
}

function FooterGroup({ settings, onChange, onDone }: GroupProps) {
  return (
    <>
      <SettingRow label="Text">
        <label className="well sm">
          <input
            aria-label="Footer text"
            value={settings.footer}
            maxLength={300}
            placeholder="Control lab, December 2026"
            onChange={(e) => onChange({ footer: e.target.value }, true)}
            onBlur={onDone}
          />
        </label>
      </SettingRow>
      <SettingRow label="Slide number">
        <Switch label="Slide number" checked={settings.number} onChange={(number) => onChange({ number })} />
      </SettingRow>
    </>
  );
}

/** The window's groups, in the list's order. `footed`: its slide is one that can show a footer. */
const GROUPS: { id: string; label: string; icon: IconName; rows: (p: GroupProps) => ReactNode; footed?: true }[] = [
  { id: "page", label: "Page", icon: "file", rows: PageGroup },
  { id: "text", label: "Text", icon: "case-sensitive", rows: TextGroup },
  { id: "footer", label: "Footer", icon: "note", rows: FooterGroup, footed: true },
];

/** The slide nearest the one at `at` that can show a footer: the next before the one before. */
function footedNear(slides: SlideBlock[][], at: number) {
  for (let d = 0; d < slides.length; d++)
    for (const i of [at + d, at - d]) if (slides[i] && !headingsOnly(slides[i])) return i;
}

export function SlideSettingsWindow({
  text,
  at,
  draw,
  settings,
  locked,
  onChange,
  onDone,
  onClose,
}: GroupProps & {
  /** The note, as it is now. */
  text: string;
  /** The slide in the middle of the page, from 1. */
  at: number;
  draw: Draw;
  settings: SlideFile;
  /** Why nothing here can be changed: a sealed note, an example. */
  locked: string | undefined;
  onClose: () => void;
}) {
  const [id, setId] = useState(GROUPS[0].id);
  const group = GROUPS.find((g) => g.id === id)!;
  const { doc, slides: read } = useSlides(text);
  const slides = read ?? [];
  const middle = Math.max(0, Math.min(at, slides.length) - 1);
  const footed = group.footed ? footedNear(slides, middle) : undefined;
  const shown = footed ?? middle;
  return (
    <Dialog
      type="finder"
      title="Slide settings"
      className="slide-settings"
      help={HELP.note}
      foot={locked}
      onClose={() => {
        onDone();
        onClose();
      }}
    >
      <DialogList name="Slide settings groups" showName={false}>
        <nav className="settings-nav" aria-label="Slide settings groups">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-current={g.id === id ? "page" : undefined}
              onClick={() => setId(g.id)}
            >
              <Icon name={g.icon} />
              {g.label}
            </button>
          ))}
        </nav>
      </DialogList>
      <DialogWork>
        <Panel name={group.label} fill>
          <div className="slide-settings-work">
            {/* a picture of the slide: nothing on it takes a key or a press */}
            <div className="slide-sample" inert>
              {slides[shown] && (
                <Slide
                  key={shown}
                  n={shown + 1}
                  current={false}
                  blocks={slides[shown]}
                  settings={settings}
                  draw={draw}
                  onOpen={() => {}}
                  onShort={() => {}}
                  arranged={arrangedOf(slideKeys(doc), settings.arranged ?? [])[shown]}
                />
              )}
            </div>
            <div className="settings-page" role="region" aria-label={group.label}>
              <fieldset disabled={!!locked}>
                <SettingsSection>
                  <group.rows settings={settings} onChange={onChange} onDone={onDone} />
                </SettingsSection>
              </fieldset>
              {group.footed && footed === undefined && (
                <p className="settings-note">Slides of headings alone have no footer.</p>
              )}
            </div>
          </div>
        </Panel>
      </DialogWork>
    </Dialog>
  );
}
