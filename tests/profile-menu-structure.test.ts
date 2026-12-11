import fs from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * Base UI requires Menu.GroupLabel and RadioItem to sit inside their matching
 * context providers. Rendering them at the top level throws at runtime
 * ("MenuGroupContext is missing"), which unit tests without a DOM cannot catch.
 * This source-level guard checks the composition rule directly.
 */
describe("profile menu composition", () => {
  const source = fs.readFileSync("components/layout/profile-menu.tsx", "utf8");

  it("places workspace customers below settings in the profile dropdown", () => {
    const settings = source.indexOf('workspaceHref("/settings")');
    const customers = source.indexOf('workspaceHref("/customers")');

    expect(settings).toBeGreaterThanOrEqual(0);
    expect(customers).toBeGreaterThan(settings);
  });

  it("keeps every group label inside a menu group", () => {
    let groups = 0;
    let labels = 0;

    for (const match of source.matchAll(/<(\/)?(DropdownMenu(?:Group|Label))\b/g)) {
      const [, closing, name] = match;
      if (name === "DropdownMenuGroup") groups += closing ? -1 : 1;
      if (name === "DropdownMenuLabel" && !closing) {
        labels += 1;
        expect(groups, "DropdownMenuLabel rendered outside DropdownMenuGroup").toBeGreaterThan(0);
      }
    }

    expect(labels).toBeGreaterThan(0);
    expect(groups).toBe(0);
  });

  it("keeps every radio item inside a radio group", () => {
    let radios = 0;

    for (const match of source.matchAll(/<(\/)?(DropdownMenuRadio(?:Group|Item))\b/g)) {
      const [, closing, name] = match;
      if (name === "DropdownMenuRadioGroup") radios += closing ? -1 : 1;
      if (name === "DropdownMenuRadioItem" && !closing) {
        expect(
          radios,
          "DropdownMenuRadioItem rendered outside DropdownMenuRadioGroup",
        ).toBeGreaterThan(0);
      }
    }

    expect(radios).toBe(0);
  });
});

describe("dropdown menu primitives", () => {
  const source = fs.readFileSync("components/ui/dropdown-menu.tsx", "utf8");

  it("styles Base UI's highlighted state, not only :focus", () => {
    expect(source).toContain("data-highlighted:bg-accent");
    expect(source).toContain("data-highlighted:text-accent-foreground");
  });

  it("does not force the popup to the trigger width", () => {
    expect(source).not.toContain("w-(--anchor-width)");
  });
});
