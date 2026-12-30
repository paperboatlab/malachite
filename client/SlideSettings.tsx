// Slide settings…: what holds for all of a note's slides (server/slides.ts keeps it), in a window that leaves them in
// sight: a change shows on them at once.
import { ChoiceCards, FloatingWindow, SettingRow } from "@paperboatlab/ui";
import { type Background, type Ratio, SLIDE_WIDTHS, type SlideSettings } from "../shared/slides.ts";
import { HELP } from "./help.ts";

const RATIOS = Object.keys(SLIDE_WIDTHS) as Ratio[];
const BACKGROUNDS: [Background, string][] = [
  ["paper", "Paper"],
  ["mint", "Mint"],
  ["dark", "Dark"],
];

export function SlideSettingsWindow({
  settings,
  locked,
  onChange,
  onDone,
  onClose,
}: {
  settings: SlideSettings;
  /** Why nothing here can be changed: a sealed note, an example. */
  locked: string | undefined;
  /** `typed`: the footer's words, as they are typed. */
  onChange: (change: Partial<SlideSettings>, typed?: boolean) => void;
  /** The typing of the footer is over. */
  onDone: () => void;
  onClose: () => void;
}) {
  return (
    <FloatingWindow
      name="malachite.slide-settings"
      title="Slide settings"
      help={HELP.note}
      width={440}
      className="slide-settings"
      onClose={() => {
        onDone();
        onClose();
      }}
    >
      <div className="settings-page">
        <fieldset disabled={!!locked}>
          <SettingRow label="Aspect ratio">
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
          <SettingRow label="Background">
            <ChoiceCards
              label="Background"
              value={settings.background}
              onChange={(background) => onChange({ background })}
              options={BACKGROUNDS.map(([value, label]) => ({
                value,
                label,
                picture: (
                  <span className={`thumb slide-swatch ${value} theme-${value === "dark" ? "dark" : "light"}`} />
                ),
              }))}
            />
          </SettingRow>
          <SettingRow label="Footer" className="slide-footer">
            <label className="well">
              <input
                aria-label="Footer"
                value={settings.footer}
                maxLength={300}
                placeholder="Control lab, December 2026"
                onChange={(e) => onChange({ footer: e.target.value }, true)}
                onBlur={onDone}
              />
            </label>
            <label className="slide-number">
              <input
                type="checkbox"
                checked={settings.number}
                onChange={(e) => onChange({ number: e.target.checked })}
              />
              Slide number
            </label>
          </SettingRow>
        </fieldset>
        {locked && <p className="settings-note">{locked}</p>}
      </div>
    </FloatingWindow>
  );
}
