"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bookPath } from "./query";

export function DiscoveryExperience() {
  const router = useRouter();
  const t = useT();
  const [query, setQuery] = useState("");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(bookPath(query));
  }

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl">
        <p className="eyebrow">
          <T k="discovery.eyebrow" />
        </p>
        <h1 className="editorial-title mt-4 max-w-3xl text-balance text-4xl sm:text-6xl">
          <T k="discovery.heroTitle" />
        </h1>
        <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          <T k="discovery.heroSubtitle" />
        </p>

        <form
          onSubmit={search}
          className="mt-9 flex max-w-3xl flex-col gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm sm:mt-10 sm:flex-row sm:items-center"
        >
          <div className="relative min-w-0 flex-1">
            <Label htmlFor="discovery-query" className="sr-only">
              <T k="discovery.searchLabel" />
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="discovery-query"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("discovery.servicePlaceholder")}
              className="h-12 rounded-xl border-0 bg-transparent pr-4 pl-11 text-base shadow-none focus-visible:ring-2 sm:h-14"
            />
          </div>
          <Button
            type="submit"
            className="h-12 w-full shrink-0 rounded-xl px-6 text-sm font-medium sm:h-14 sm:w-auto sm:text-base"
          >
            <T k="common.search" />
          </Button>
        </form>

        <p className="mt-4 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          <T k="discovery.trustLine" />
        </p>
      </div>
    </section>
  );
}
