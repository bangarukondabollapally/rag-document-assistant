import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// One variable font file covers every weight; the mono face is only used for figures.
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./styles/global.css";
import { Root } from "./Root";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
