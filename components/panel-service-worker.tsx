"use client";

import { useEffect } from "react";

export function PanelServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && window.top === window.self) {
      navigator.serviceWorker.register("/service-worker.js").catch((error: unknown) => {
        console.warn("Falha ao registrar o aplicativo do painel.", error);
      });
    }
  }, []);

  return null;
}
