"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { SearchHit } from "@/components/search/search-results";
import { T } from "@/components/i18n/t";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/client";
import { useT } from "@/lib/i18n/use-t";

type Props = {
  value: string;
  onChange: (value: string) => void;
};

/** The service segment: a plain input with five live suggestions underneath. */
export function ServiceControl({ value, onChange }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const text = value.trim();

  const suggestions = useQuery({
    queryKey: ["discovery", "suggestions", text],
    queryFn: () =>
      api<{ results: SearchHit[] }>(
        `/api/search?q=${encodeURIComponent(text)}&limit=5`,
      ).then((body) => body.results),
    enabled: text.length >= 2,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const hits = suggestions.data ?? [];
  const showDropdown = open && text.length >= 2;

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <label htmlFor="discovery-service" className="sr-only">
        <T k="discovery.searchLabel" />
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-brand-strong"
        aria-hidden
      />
      <Input
        id="discovery-service"
        type="search"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={t("discovery.servicePlaceholder")}
        autoComplete="off"
        aria-expanded={showDropdown}
        aria-controls="discovery-suggestions"
        className="h-12 w-full rounded-2xl border-0 bg-transparent pr-3 pl-11 text-sm shadow-none focus-visible:ring-0 sm:text-base"
      />

      {showDropdown ? (
        <div
          id="discovery-suggestions"
          role="listbox"
          aria-label={t("discovery.searchLabel")}
          className="absolute top-full left-0 z-40 mt-2 w-72 max-w-[90vw] rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg sm:w-80"
        >
          {suggestions.isPending ? (
            <p className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              <T k="search.loading" />
            </p>
          ) : suggestions.isError ? (
            <p className="px-2 py-3 text-sm text-destructive" role="alert">
              <T k="search.error" />
            </p>
          ) : hits.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              <T k="discovery.suggestionEmpty" />
            </p>
          ) : (
            <ul className="max-h-64 overflow-y-auto">
              {hits.map((hit) => (
                <li key={`${hit.kind}-${hit.id}`} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(hit.name);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{hit.name}</span>
                    <span className="shrink-0 truncate text-xs text-muted-foreground">
                      {[hit.subtitle, hit.district, hit.city].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
