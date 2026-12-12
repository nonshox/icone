"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

const THEME_COLOR = {
  light: "#fbfbfa",
  dark: "#0a0a0a",
} as const;

/**
 * Keep every existing theme-color meta in sync with the resolved theme.
 *
 * React 19 owns the metadata tags rendered by the root `viewport` export. Do
 * not remove or re-create them from an effect: deleting a React-managed node
 * makes hydration fail with `removeChild of null` / "Should not already be
 * working". Updating `content` in place is safe; a missing tag is only ever
 * appended, never replaced.
 */
function syncMeta(content: string) {
  const metas = document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  if (metas.length === 0) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = content;
    document.head.appendChild(meta);
    return;
  }
  metas.forEach((meta) => {
    meta.content = content;
  });
}

/** Keeps the mobile browser/PWA chrome in sync with the active theme. */
export function ThemeColor() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const theme = resolvedTheme === "dark" ? "dark" : "light";
    syncMeta(THEME_COLOR[theme]);
  }, [resolvedTheme]);

  return null;
}
