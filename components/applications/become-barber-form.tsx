"use client";

import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LocationPicker, type LocationValue } from "@/components/location/location-picker";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";

type Barber = {
  id: string;
  name: string;
  state: "pending" | "active" | "suspended";
  verified: boolean;
};

const DEFAULT_LOC: LocationValue = { city: "Tashkent", district: "", lat: 0, lng: 0 };

export function BecomeBarberForm() {
  const t = useT();
  const qc = useQueryClient();
  const me = useMe();
  const barberQuery = useQuery({
    queryKey: ["barbers", "me"],
    queryFn: () => api<{ barber: Barber | null }>("/api/barbers/me"),
  });

  const [loc, setLoc] = useState<LocationValue>(DEFAULT_LOC);

  const create = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api<{ barber: Barber }>("/api/barbers", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["barbers", "me"] });
      void qc.invalidateQueries({ queryKey: keys.me });
      toast.success(t("apply.sent"));
    },
    onError: (error) => toast.error(message(error, t("apply.tryAgain"))),
  });

  if (barberQuery.isPending || me.isPending) return <Skeleton className="h-64 w-full" />;

  const barber = barberQuery.data?.barber ?? null;
  const role = me.data?.profile?.role;
  const dashboard = role === "admin" ? "/admin" : "/workspace";

  if (barber && (barber.state === "active" || barber.verified)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Check className="size-4" aria-hidden />
            <T k="apply.approvedTitle" />
          </CardTitle>
          <CardDescription><T k="apply.approvedBody" /></CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={dashboard} className={buttonVariants({ size: "sm" })}>
            <T k="apply.dashboard" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (barber) {
    return (
      <Card>
        <CardHeader>
          <CardTitle><T k="apply.pendingTitle" /></CardTitle>
          <CardDescription><T k="apply.pendingBody" /></CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{barber.name} — <T k="apply.pendingReview" /></p>
          <p className="text-xs text-muted-foreground">Status: {barber.state}{barber.verified ? " • verified" : ""}</p>
        </CardContent>
      </Card>
    );
  }

  const profile = me.data?.profile;
  const hasPin = loc.lat !== 0 && loc.lng !== 0;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!hasPin) {
      toast.error("Pick your location on the map.");
      return;
    }
    create.mutate({
      name: profile?.name || "Barber",
      phone: profile?.phone || "",
      telegram: profile?.telegramUsername || "",
      city: loc.city || "Tashkent",
      district: loc.district || "",
      address: "",
      bio: "",
      lat: loc.lat,
      lng: loc.lng,
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle><T k="apply.formTitle" /></CardTitle>
        <CardDescription>Pick your work location on the map. Your account details will be used for the barber profile.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={onSubmit}>
          <LocationPicker value={loc} onChange={(patch) => setLoc((prev) => ({ ...prev, ...patch }))} />
          <Button type="submit" disabled={create.isPending || !hasPin} className="h-11 w-full">
            {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            <T k={create.isPending ? "apply.sending" : "apply.submit"} />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
