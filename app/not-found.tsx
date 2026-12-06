import type { Metadata } from "next";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { routeMetadata } from "@/lib/metadata";

export const metadata: Metadata = routeMetadata({
  path: "/",
  titleKey: "error.notFoundTitle",
  descriptionKey: "error.notFoundBody",
  private: true,
});

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md items-center px-6">
      <Card className="w-full">
        <CardContent className="space-y-4 pt-6">
          <h1 className="font-heading text-lg font-semibold">
            <T k="error.notFoundTitle" />
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            <T k="error.notFoundBody" />
          </p>
          <div className="flex gap-2">
            <Link href="/" className={buttonVariants({ size: "sm" })}>
              <T k="error.home" />
            </Link>
            <Link href="/book" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <T k="nav.book" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
