"use client";

import { Check, Loader2, MapPin, Phone, Send, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LocationPicker, type LocationValue } from "@/components/location/location-picker";
import { trackEvent } from "@/lib/analytics";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { workspaceHref } from "@/lib/workspace";

type Barber = {
  id: string;
  name: string;
  slug: string;
  state: "pending" | "active" | "suspended";
  verified: boolean;
};

const DEFAULT_LOC: LocationValue = { placeId: "", lat: 0, lng: 0 };

/**
 * The one workspace creation experience.
 *
 * `?new=1` means "add another workspace": the existing-workspace cards are
 * skipped and the API receives an explicit `createNew` intent. The owner is
 * always the server session, never a form field.
 */
export function BecomeBarberForm() {
  const t = useT();
  const qc = useQueryClient();
  const router = useRouter();
  const search = useSearchParams();
  const isNew = search.get("new") === "1";
  const me = useMe();
  const barberQuery = useQuery({
    queryKey: ["barbers", "me"],
    queryFn: () => api<{ barber: Barber | null }>("/api/barbers/me"),
  });

  const [loc, setLoc] = useState<LocationValue>(DEFAULT_LOC);
  const profile = me.data?.profile;

  const create = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api<{ barber: Barber; created?: boolean }>("/api/barbers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (data) => {
      trackEvent("barber_registered", { created: data.created === true });
      void qc.invalidateQueries({ queryKey: ["barbers", "me"] });
      void qc.invalidateQueries({ queryKey: keys.me });
      const workspace = data.barber;
      // Remember the new workspace before the stable URL redirects to the
      // primary one; the cookie is validated again by /api/workspace/select.
      await api("/api/workspace/select", {
        method: "POST",
        body: JSON.stringify({ workspace: workspace.slug || workspace.id }),
      }).catch(() => null);
      toast.success(t("apply.sent"));
      router.push(workspaceHref());
    },
    onError: (error) => toast.error(message(error, t("apply.tryAgain"))),
  });

  if (barberQuery.isPending || me.isPending) return <Skeleton className="h-64 w-full" />;

  if (barberQuery.isError || me.isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <T k="apply.loadError" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void barberQuery.refetch();
              void me.refetch();
            }}
          >
            <T k="common.tryAgain" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  const barber = barberQuery.data?.barber ?? null;
  const dashboard = "/workspace";

  // Adding another workspace: ignore the existing-profile cards.
  if (!isNew && barber && (barber.state === "active" || barber.verified)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Check className="size-4" aria-hidden />
            <T k="apply.approvedTitle" />
          </CardTitle>
          <CardDescription>
            <T k="apply.approvedBody" />
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={dashboard} className={buttonVariants({ size: "sm" })}>
            <T k="apply.dashboard" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!isNew && barber) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <T k="apply.pendingTitle" />
          </CardTitle>
          <CardDescription>
            <T k="apply.pendingBody" />
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {barber.name} — <T k="apply.pendingReview" />
          </p>
          <p className="text-xs text-muted-foreground">
            <T k="apply.statusLabel" />: {t(`status.${barber.state}`)}
            {barber.verified ? ` · ${t("apply.verified")}` : ""}
          </p>
        </CardContent>
      </Card>
    );
  }

  const hasPin = loc.lat !== 0 && loc.lng !== 0;
  const ready = hasPin && loc.placeId.trim().length > 0 && !create.isPending;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasPin) {
      toast.error(t("apply.pickLocation"));
      return;
    }
    if (!loc.placeId.trim()) {
      toast.error(t("apply.pickLocation"));
      return;
    }
    create.mutate({
      createNew: isNew,
      placeId: loc.placeId,
      lat: loc.lat,
      lng: loc.lng,
    });
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-border bg-muted/30 p-5 sm:p-6">
        <CardTitle>
          <T k={isNew ? "apply.newTitle" : "apply.formTitle"} />
        </CardTitle>
        <CardDescription>
          <T k={isNew ? "apply.newSubtitle" : "apply.locationHelp"} />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 p-5 sm:p-6">
        <section
          aria-labelledby="account-data-title"
          className="rounded-xl border border-border p-4"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
              <UserRound className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="account-data-title" className="text-sm font-semibold">
                <T k="apply.accountDataTitle" />
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                <T k="apply.accountDataHint" />
              </p>
              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <p className="flex min-w-0 items-center gap-2">
                  <UserRound className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">{profile?.name || t("apply.nameMissing")}</span>
                </p>
                <p className="flex min-w-0 items-center gap-2">
                  <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">{profile?.phone || t("apply.phoneMissing")}</span>
                </p>
                {profile?.username ? (
                  <p className="flex min-w-0 items-center gap-2 sm:col-span-2">
                    <Send className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="truncate">@{profile.username.replace(/^@/, "")}</span>
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
              <MapPin className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-semibold">
                <T k="apply.locationTitle" />
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                <T k="location.pinHint" />
              </p>
            </div>
          </div>
          <LocationPicker
            value={loc}
            onChange={(patch) => setLoc((prev) => ({ ...prev, ...patch }))}
          />
          <Button type="submit" disabled={!ready} className="h-11 w-full">
            {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            <T
              k={
                create.isPending
                  ? "apply.sending"
                  : isNew
                    ? "apply.createWorkspace"
                    : "apply.submit"
              }
            />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
