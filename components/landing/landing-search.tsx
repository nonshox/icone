"use client";

import { ArrowRight, Search } from "lucide-react";
import { useState, type FormEvent } from "react";

import { T } from "@/components/i18n/t";
import { SearchResults } from "@/components/search/search-results";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/use-t";

/**
 * The landing's one query box. It owns no query or result renderer — the
 * input, the rows and the destination URLs all come from shared components.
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
    <div>
      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <label htmlFor="landing-search" className="sr-only">
            <T k="common.search" />
          </label>
          <Input
            id="landing-search"
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t("landing.searchPlaceholder")}
            autoComplete="off"
            className="h-14 rounded-xl bg-card pr-4 pl-12 text-base shadow-none"
          />
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={!draft.trim()}
          className="h-14 gap-2 rounded-xl px-7 text-sm"
        >
          <T k="landing.searchButton" />
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </form>

      <p className="mt-2 text-xs text-muted-foreground">
        <T k="landing.searchHint" />
      </p>

      {submitted ? (
        <Card className="mt-5">
          <CardContent className="p-2 sm:p-3">
            <p className="px-2 pt-1 pb-2 text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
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
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
