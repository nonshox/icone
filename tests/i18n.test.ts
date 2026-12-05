import { describe, expect, it } from "vitest";

import { dictionaries } from "@/lib/i18n/dictionaries";

describe("i18n dictionaries", () => {
  it("has same keys across locales", () => {
    const uz = Object.keys(dictionaries.uz).sort();
    const ru = Object.keys(dictionaries.ru).sort();
    const en = Object.keys(dictionaries.en).sort();
    expect(ru).toEqual(uz);
    expect(en).toEqual(uz);
  });

  it("has no empty values", () => {
    for (const [locale, dict] of Object.entries(dictionaries)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });
});
