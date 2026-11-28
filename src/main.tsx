import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { fitPhoneViewport } from "./lib/phone-viewport.ts";
import "./styles.css";
import "./theme.css";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/cyrillic-400.css";

fitPhoneViewport();
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
