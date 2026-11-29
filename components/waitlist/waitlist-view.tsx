"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useState } from "react";

import { T } from "@/components/i18n/t";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
  message,
} from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api/client";
import { useBarbers } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";

type Wait = {
  id: string;
  barber: string;
  service: string;
  from: string;
  to: string;
  day: number;
  note: string;
  state: string;
};

// Empty-string values are reserved for the Select placeholder, so "any day"
// uses a non-empty sentinel while the stored state stays a number.
const ANY_DAY = "any";

/** Customer waitlist: join a professional's list and manage open requests. */
export function WaitlistView() {
  const t = useT();
  const client = useQueryClient();
  const [barber, setBarber] = useState("");
  const [service, setService] = useState("");
  const [day, setDay] = useState(-1);
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");

  const barbers = useBarbers();
  const waits = useQuery({
    queryKey: ["waits"],
    queryFn: () => api<{ waits: Wait[] }>("/api/waits"),
  });

  // The public barber bundle resolves each professional's real, bookable menu.
  const services = useQuery({
    queryKey: ["barber-menu", barber],
    queryFn: () =>
      api<{ services: Array<{ id: string; name: string }> }>(
        `/api/barbers/${encodeURIComponent(barber)}`,
      ).then((response) => response.services),
    enabled: Boolean(barber),
  });

  const join = useMutation({
    mutationFn: () =>
      api<{ wait: Wait }>("/api/waits", {
        method: "POST",
        body: JSON.stringify({
          barber,
          service: service && service !== "any" ? service : undefined,
          day,
          note,
        }),
      }).then((result) => result.wait),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["waits"] });
      setFeedback(t("waitlist.joined"));
      setNote("");
    },
    onError: (error: Error) =>
      setFeedback(message(error, t("waitlist.joinFailed"))),
  });

  const cancel = useMutation({
    mutationFn: (id: string) =>
      api<{ ok: true }>(`/api/waits?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["waits"] }),
  });

  const active = (waits.data?.waits ?? []).filter(
    (row) => row.state === "open" || row.state === "notified",
  );

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle><T k="waitlist.title" /></CardTitle>
          <CardDescription><T k="waitlist.subtitle" /></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {feedback ? (
            <p role="status" className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              {feedback}
            </p>
          ) : null}

          {barbers.isError ? (
            <ErrorState fallback={t("waitlist.loadError")} />
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="wait-barber"><T k="waitlist.professional" /></Label>
            {barbers.isPending ? (
              <LoadingRows count={1} rowClassName="h-9 w-full" />
            ) : (
              <Select
                value={barber || undefined}
                onValueChange={(value) => {
                  setBarber(value ?? "");
                  setService("");
                }}
              >
                <SelectTrigger
                  id="wait-barber"
                  aria-label={t("waitlist.professional")}
                  className="h-9 w-full"
                >
                  <SelectValue placeholder={t("waitlist.choose")} />
                </SelectTrigger>
                <SelectContent>
                  {(barbers.data ?? []).map((row) => (
                    <SelectItem key={row.id} value={row.id}>
                      {row.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-2">
            <Label><T k="waitlist.service" /></Label>
            {!barber ? (
              <p className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
                <T k="waitlist.pickProfessional" />
              </p>
            ) : services.isPending ? (
              <LoadingRows count={1} rowClassName="h-9 w-full" />
            ) : services.isError ? (
              <ErrorState fallback={t("waitlist.serviceError")} />
            ) : (services.data ?? []).length === 0 ? (
              <p className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
                <T k="waitlist.serviceEmpty" />
              </p>
            ) : (
              <Select value={service} onValueChange={(value) => setService(value ?? "")}>
                <SelectTrigger aria-label={t("waitlist.service")} className="h-9 w-full rounded-lg">
                  <SelectValue placeholder={t("waitlist.serviceChoose")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">{t("waitlist.anyService")}</SelectItem>
                  {(services.data ?? []).map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="wait-day"><T k="waitlist.day" /></Label>
            <Select
              value={day === -1 ? ANY_DAY : String(day)}
              onValueChange={(value) =>
                setDay(value === ANY_DAY ? -1 : Number(value))
              }
            >
              <SelectTrigger id="wait-day" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY_DAY}>{t("waitlist.anyDay")}</SelectItem>
                {[0, 1, 2, 3, 4, 5, 6].map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {t(`day.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="wait-note"><T k="waitlist.note" /></Label>
            <Input
              id="wait-note"
              value={note}
              maxLength={200}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>

          <Button
            type="button"
            disabled={!barber || join.isPending}
            onClick={() => join.mutate()}
          >
            {join.isPending ? t("common.loading") : t("waitlist.join")}
          </Button>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-medium"><T k="waitlist.requests" /></h2>
        {waits.isPending ? (
          <LoadingRows count={2} rowClassName="h-20 w-full" />
        ) : null}
        {waits.isError ? (
          <ErrorState fallback={t("waitlist.loadError")} />
        ) : null}
        {waits.isSuccess && active.length === 0 ? (
          <EmptyState
            icon={<Clock className="size-5" aria-hidden />}
            description={<T k="waitlist.empty" />}
          />
        ) : null}
        {active.map((wait) => (
          <Card key={wait.id} size="sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="truncate font-medium">
                  {barbers.data?.find((row) => row.id === wait.barber)?.name ?? wait.barber}
                </p>
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">
                    <T k={`waitlist.state.${wait.state}`} />
                  </Badge>
                  <span className="tabular-nums">{wait.from} – {wait.to}</span>
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate(wait.id)}
              >
                <T k="common.cancel" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
