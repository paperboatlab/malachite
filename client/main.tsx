// Malachite's page: the kit's styles, then the app's own (client/app.css), then the app.
import "@paperboatlab/ui/tokens.css";
import "@paperboatlab/ui/ui.css";
import "./app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { loadSettings } from "@paperboatlab/ui/workspace";
import { App } from "./App.tsx";
import { settingsIO } from "./api.ts";

document.documentElement.dataset.app = "malachite";
// the settings first (theme, size: the first frame has them), then the app
void loadSettings(settingsIO).then((settings) => createRoot(document.getElementById("root")!).render(<StrictMode><App settings={settings} /></StrictMode>));
