"use client";

import Link from "next/link";
import { CheckCircle2, Circle, ExternalLink } from "lucide-react";

import { T } from "@/components/i18n/t";
import { useBarberPortfolio, useBarberServices, useBarberSettings } from "@/lib/api/barber-queries";
import { useMe } from "@/lib/api/queries";
import { useMyChair } from "@/lib/api/staff-queries";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

type Item = {
  key: string;
  label: string;
  href: string;
  done: boolean;
};

export function SetupChecklist() {
  const t = useT();
  const me = useMe();
  const settings = useBarberSettings();
  const services = useBarberServices();
  const portfolio = useBarberPortfolio();
  const chair = useMyChair();

  const barber = settings.data?.barber;
  const slug = barber?.slug || me.data?.activeWorkspace?.slug || "";
  const serviceCount = services.data?.length ?? 0;
  const portfolioCount = portfolio.data?.length ?? 0;
  const hoursDone = (chair.data?.hours.length ?? 0) > 0 || (chair.data?.days.length ?? 0) > 0;

  const items: Item[] = [
    {
      key: "photo",
      label: t("workspace.setup.photo"),
      href: "/workspace/settings",
      done: Boolean(barber?.photo || barber?.photoId),
    },
    {
      key: "location",
      label: t("workspace.setup.location"),
      href: "/workspace/settings",
      done: Boolean(barber?.placeId || barber?.city),
    },
    {
      key: "hours",
      label: t("workspace.setup.hours"),
      href: "/workspace/schedule",
      done: hoursDone,
    },
    {
      key: "services",
      label: t("workspace.setup.services"),
      href: "/workspace/services",
      done: serviceCount >= 3,
    },
    {
      key: "portfolio",
      label: t("workspace.setup.portfolio"),
      href: "/workspace/portfolio",
      done: portfolioCount >= 1,
    },
    {
      key: "contact",
      label: t("workspace.setup.contact"),
      href: "/workspace/settings",
      done: Boolean(barber?.phone || barber?.telegram),
    },
  ];

  const doneCount = items.filter((i) => i.done).length;
  const allDone = doneCount === items.length;
  const loading =
    settings.isPending || services.isPending || portfolio.isPending || chair.isPending;

  if (loading) {
    return <div className="h-28 animate-pulse rounded-2xl border border-border bg-muted/30" aria-hidden />;
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            <T k="workspace.setup.title" />
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {allDone ? <T k="workspace.setup.done" /> : <T k="workspace.setup.subtitle" />}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded-full bg-secondary px-2 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
            {doneCount}/{items.length}
          </span>
          {slug ? (
            <Link
              href={`/b/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              target="_blank"
            >
              <T k="workspace.setup.preview" />
              <ExternalLink className="size-3" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((item) => {
          const Icon = item.done ? CheckCircle2 : Circle;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors",
                item.done
                  ? "border-border bg-background text-muted-foreground"
                  : "border-primary/15 bg-primary/[0.03] text-foreground hover:bg-primary/[0.06]",
              )}
            >
              <Icon className={cn("size-4 shrink-0", item.done ? "text-primary" : "text-muted-foreground")} aria-hidden />
              <span className={cn("min-w-0 truncate", item.done && "line-through decoration-border")}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}


