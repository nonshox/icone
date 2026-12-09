"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

const THEME_COLOR = {
  light: "#ffffff",
  dark: "#000000",
} as const;

function upsertMeta(content: string) {
  const selector = 'meta[name="theme-color"]:not([media])';
  let meta = document.head.querySelector<HTMLMetaElement>(selector);
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }

  // Remove media-scoped variants so the resolved theme wins over OS preference.
  document.head
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"][media]')
    .forEach((node) => node.remove());

  meta.content = content;
}

/** Keeps the mobile browser/PWA chrome in sync with the active theme. */
export function ThemeColor() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const theme = resolvedTheme === "dark" ? "dark" : "light";
    upsertMeta(THEME_COLOR[theme]);
  }, [resolvedTheme]);

  return null;
}
