"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";

const read = () => document.documentElement.dataset.theme ?? "light";
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const follow = () => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("theme"); } catch {}
    if (!saved) document.documentElement.dataset.theme = media.matches ? "dark" : "light";
  };
  media.addEventListener("change", follow);
  return () => { observer.disconnect(); media.removeEventListener("change", follow); };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light");
  const next = theme === "dark" ? "light" : "dark";
  // Keep the browser's toolbar colour in step with a manual choice.
  useEffect(() => {
    const colour = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", colour));
  }, [theme]);
  return (
    <Button
      variant="secondary"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("theme", next); } catch {}
      }}
    >
      {next === "dark" ? "Dark mode" : "Light mode"}
    </Button>
  );
}
