import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

type MamuInstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };
declare global { interface Window { __mamuInstallPrompt?: MamuInstallPrompt } }

// Capture Chrome's install event before React mounts. The browser may dispatch
// beforeinstallprompt before the dashboard's useEffect listeners are attached.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    window.__mamuInstallPrompt = event as MamuInstallPrompt;
    window.dispatchEvent(new Event("mamu:beforeinstallprompt"));
  });
}

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.error("MAMU service worker registration failed:", error);
    });
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><App /></React.StrictMode>
);
