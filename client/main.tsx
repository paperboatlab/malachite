// Malachite's page: the kit's styles, then the app's own (client/app.css), then the app.
import "@paperboatlab/ui/tokens.css";
import "@paperboatlab/ui/ui.css";
import "prosemirror-view/style/prosemirror.css";
import "./app.css";
import "./plainHttp.ts"; // before the kit asks for a clipboard
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { writeStored } from "@paperboatlab/ui";
import { holdWindow } from "@paperboatlab/ui/hold-window";
import { keepPage } from "@paperboatlab/ui/files";
import { loadSettings } from "@paperboatlab/ui/workspace";
import { App } from "./App.tsx";
import { settingsIO } from "./api.ts";
import { guest } from "./guest.ts";
import { watchPictures } from "./webPictures.ts";

document.documentElement.dataset.app = "malachite";
// the server is told of this window: it ends when its last has closed (a shared hub's guest says nothing)
if (!guest) holdWindow();
keepPage(); // a file dropped where nothing takes it never leaves the page for that file
watchPictures(document); // the editor's own, and those of the notes the reader draws here (an embedded note)
// the settings first (theme, size: the first frame has them), then the app; the editor's old copy here goes
// (malachite.toml was its source, and loadSettings moves that)
writeStored("malachite.editor", null);
void loadSettings(settingsIO).then((settings) =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App settings={settings} />
    </StrictMode>,
  ),
);
