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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";

type Barber = {
  id: string;
  name: string;
  phone: string;
  city: string;
  district: string;
  address: string;
  bio: string;
  state: "pending" | "active" | "suspended";
  verified: boolean;
};

async function getLocation(): Promise<{ lat: number; lng: number } | null> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 },
    );
  });
}

export function BecomeBarberForm() {
  const t = useT();
  const qc = useQueryClient();
  const me = useMe();
  const barberQuery = useQuery({
    queryKey: ["barbers", "me"],
    queryFn: () => api<{ barber: Barber | null }>("/api/barbers/me"),
  });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Tashkent");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");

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

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const loc = await getLocation();
    create.mutate({
      name: name || me.data?.profile?.name || "",
      phone: phone || me.data?.profile?.phone || "",
      city, district, address, bio,
      telegram: me.data?.profile?.telegramUsername ?? "",
      ...(loc ? { lat: loc.lat, lng: loc.lng } : {}),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle><T k="apply.formTitle" /></CardTitle>
        <CardDescription><T k="apply.formSubtitle" /></CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-3" onSubmit={(e) => void onSubmit(e)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bb-name"><T k="apply.name" /></Label>
              <Input id="bb-name" required maxLength={64} value={name} onChange={(e) => setName(e.target.value)} placeholder={me.data?.profile?.name ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bb-phone"><T k="apply.phone" /></Label>
              <Input id="bb-phone" maxLength={32} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={me.data?.profile?.phone ?? ""} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bb-city">City</Label>
              <Input id="bb-city" maxLength={64} value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bb-district">District</Label>
              <Input id="bb-district" maxLength={64} value={district} onChange={(e) => setDistrict(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bb-address"><T k="apply.address" /></Label>
            <Input id="bb-address" maxLength={128} value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bb-bio"><T k="apply.about" /></Label>
            <Textarea id="bb-bio" maxLength={512} value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">Your Telegram account and location are used to create your barber profile. You can update details later.</p>
          <Button type="submit" disabled={create.isPending} className="h-11 w-full">
            {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            <T k={create.isPending ? "apply.sending" : "apply.submit"} />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
