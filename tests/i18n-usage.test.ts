import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { uz } from "@/lib/i18n/locales/uz";

/**
 * Every literal translation key used in the source must exist in the default
 * dictionary. `translate()` falls back to the key itself, so a typo ships as
 * "profile.telegram" on screen instead of a visible test failure.
 */

const ROOT = process.cwd();
const SOURCE_DIRS = ["app", "components", "lib"];
const SKIP = new Set(["node_modules", ".next", ".git"]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function usedKeys(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const keys: string[] = [];
  for (const match of text.matchAll(/\bt\(\s*"([^"]+)"/g)) keys.push(match[1]);
  for (const match of text.matchAll(/<T\s+[^>]*k="([^"]+)"/g)) keys.push(match[1]);
  return keys;
}

describe("translation key usage", () => {
  it("only uses literal keys that exist in the Uzbek dictionary", () => {
    const missing: string[] = [];
    const locales = join("lib", "i18n", "locales") + sep;

    for (const file of SOURCE_DIRS.flatMap((dir) => sourceFiles(join(ROOT, dir)))) {
      const path = relative(ROOT, file);
      if (path.startsWith(locales)) continue;
      for (const key of usedKeys(file)) {
        if (!(key in uz)) missing.push(`${key} (${path})`);
      }
    }

    expect(missing).toEqual([]);
  });
});
