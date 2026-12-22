"use client";

import { ArrowRight, Scissors } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { useServices } from "@/lib/api/discovery-queries";
import { imageUrl } from "@/lib/client/files";
import { formatPrice } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";

/**
 * Popular services taken from the real menu.
 *
 * Nothing is hardcoded: the section renders only what active services in the
 * database offer (deduplicated by name, cheapest price shown, photo when the
 * service has one) and disappears entirely while the menu is empty.
 */
export function HomeServices() {
  const t = useT();
  const query = useServices();

  const byName = new Map<string, { name: string; price: number; image: string }>();
  for (const service of query.data ?? []) {
    const name = service.name.trim();
    if (!name) continue;
    const current = byName.get(name);
    if (!current) {
      byName.set(name, { name, price: service.price, image: service.image });
      continue;
    }
    if (service.price > 0 && (current.price === 0 || service.price < current.price)) {
      current.price = service.price;
    }
    if (!current.image && service.image) current.image = service.image;
  }
  const items = [...byName.values()].slice(0, 5);

  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="home-services"
      className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8"
    >
      <div className="flex items-end justify-between gap-3">
        <h2 id="home-services" className="text-lg font-semibold tracking-[-0.02em] text-foreground">
          <T k="nav.services" />
        </h2>
        <Link
          href="/services"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {t("discovery.viewAll")}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => {
          const photo = imageUrl(item.image);
          return (
            <li key={item.name}>
              <Link
                href={`/book?q=${encodeURIComponent(item.name)}`}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/20"
              >
                <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <span className="grid size-full place-items-center text-muted-foreground/50">
                      <Scissors className="size-5" aria-hidden />
                    </span>
                  )}
                </span>
                <span className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                  <span className="line-clamp-2 text-sm font-medium text-foreground">
                    {item.name}
                  </span>
                  {item.price > 0 ? (
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatPrice(item.price)}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
