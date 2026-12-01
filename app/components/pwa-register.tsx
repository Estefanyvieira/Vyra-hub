"use client";

import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch((error) => {
          console.error("Não foi possível registrar o aplicativo VYRA HUB:", error);
        });
      });
    }
  }, []);

  return null;
}
