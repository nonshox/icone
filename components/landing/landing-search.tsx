"use client";

import { ArrowRight, Search } from "lucide-react";
import { useState, type FormEvent } from "react";

import { T } from "@/components/i18n/t";
import { SearchResults } from "@/components/search/search-results";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/**
 * The landing's one query box. Copy is landing-specific; the input, result
 * rows and destination URLs all come from the shared discovery component.
 */
export function LandingSearch() {
  const t = useT();
  const [draft, setDraft] = useState("");
  const [submitted, setSubmitted] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(draft.trim());
  }

  return (
    <section>
      <h2 className="text-xl font-semibold tracking-[-0.035em] sm:text-2xl">
        <T k="landing.searchTitle" />
      </h2>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
        <T k="landing.searchBody" />
      </p>

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <label htmlFor="landing-search" className="sr-only">
            <T k="common.search" />
          </label>
          <Input
            id="landing-search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t("landing.searchPlaceholder")}
            className="h-12 rounded-xl bg-card pl-10 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={!draft.trim()}
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-12 gap-2 rounded-xl px-6 text-sm disabled:opacity-50",
          )}
        >
          <T k="landing.searchButton" />
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </form>

      <p className="mt-2 text-xs text-muted-foreground">
        <T k="landing.searchHint" />
      </p>

      {submitted ? (
        <div className="mt-5 rounded-2xl border border-border bg-card p-2">
          <p className="px-2 pt-2 pb-1 text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            <T k="landing.searchResults" />
          </p>
          <SearchResults
            query={submitted}
            limit={6}
            hideHint
            emptyKey="landing.searchEmpty"
            errorKey="landing.searchError"
            allKey="landing.searchAll"
          />
        </div>
      ) : null}
    </section>
  );
}
