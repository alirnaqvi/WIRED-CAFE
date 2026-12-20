"use client";

import { useEffect, useState } from "react";
import { openCustomerScreenOnHdmi, secondScreenConnected } from "@/lib/customer-screen-launch";

export function CustomerScreenLauncher() {
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (window.location.pathname.startsWith("/customer")) return;
    if (!secondScreenConnected()) return;

    let cancelled = false;
    let opened = false;

    const open = () => {
      void openCustomerScreenOnHdmi().then((result) => {
        if (cancelled) return;
        if (result === "opened") {
          opened = true;
          setNotice("");
          return;
        }
        if (result === "opened-unplaced") {
          opened = true;
          setNotice("Allow Chrome to see the screens, then press Customer screen.");
          return;
        }
        if (result === "blocked") {
          setNotice("Tap once to open the customer screen on the HDMI display.");
        }
      });
    };

    const onGesture = () => {
      if (opened) return;
      open();
    };

    open();
    window.addEventListener("pointerdown", onGesture);
    window.addEventListener("keydown", onGesture);
    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("keydown", onGesture);
    };
  }, []);

  if (!notice) return null;

  return (
    <p className="no-print border-b border-primary/30 bg-primary/10 px-4 py-2 text-center text-sm">
      {notice}
    </p>
  );
}
