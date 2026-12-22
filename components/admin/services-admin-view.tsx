"use client";

import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { imageUrl } from "@/lib/client/files";
import {
  useAdminBarbers,
  useAdminServices,
  useCreateService,
  useSetServiceActive,
  useUpdateService,
} from "@/lib/api/admin-queries";
import { formatPrice } from "@/lib/domain/time";
import type { Service } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";

import { Empty, ErrorState, FormError, LoadingRows } from "./admin-ui";

type Draft = { barber: string; name: string; note: string; price: string; time: string };

const EMPTY: Draft = { barber: "", name: "", note: "", price: "", time: "30" };

/** Admin service catalogue: create, edit and hide any barber's services. */
export function ServicesAdminView() {
  const t = useT();
  const services = useAdminServices();
  const barbers = useAdminBarbers();
  const create = useCreateService();
  const update = useUpdateService();
  const setActive = useSetServiceActive();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);

  const names = new Map((barbers.data ?? []).map((barber) => [barber.id, barber.name]));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  function startCreate() {
    setEditing(null);
    setDraft({ ...EMPTY, barber: barbers.data?.[0]?.id ?? "" });
    setError(null);
    setOpen(true);
  }

  function startEdit(service: Service) {
    setEditing(service);
    setDraft({
      barber: service.barber,
      name: service.name,
      note: service.note,
      price: String(service.price),
      time: String(service.time),
    });
    setError(null);
    setOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(draft.price);
    const time = Number(draft.time);
    if (!draft.name.trim()) return setError(t("work.services.nameRequired"));
    if (!Number.isFinite(price) || price < 0) return setError(t("work.services.priceRequired"));
    if (!Number.isFinite(time) || time < 5 || time > 480) {
      return setError(t("work.services.durationInvalid"));
    }
    if (!editing && !draft.barber) return setError(t("admin.noBarbers"));

    const done = {
      onSuccess: () => {
        toast.success(t("admin.saved"));
        setOpen(false);
      },
      onError: () => setError(t("admin.saveError")),
    };

    if (editing) {
      update.mutate(
        { id: editing.id, name: draft.name.trim(), note: draft.note.trim(), price, time },
        done,
      );
    } else {
      create.mutate(
        { barber: draft.barber, name: draft.name.trim(), note: draft.note.trim(), price, time },
        done,
      );
    }
  }

  if (services.isPending) return <LoadingRows count={4} rowClassName="h-16 w-full" />;
  if (services.isError) {
    return (
      <ErrorState
        error={services.error}
        fallback={t("admin.loadError")}
        onRetry={() => void services.refetch()}
      />
    );
  }

  const rows = services.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={startCreate}>
          <Plus className="size-3.5" aria-hidden />
          <T k="work.services.addAction" />
        </Button>
      </div>

      {rows.length === 0 ? (
        <Empty>
          <T k="work.services.empty" />
        </Empty>
      ) : (
        <ul className="space-y-2">
          {rows.map((service) => {
            const photo = imageUrl(service.image);
            return (
            <li
              key={service.id}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5"
            >
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-9 shrink-0 rounded-lg object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{service.name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {names.get(service.barber) ?? service.barber} · {formatPrice(service.price)} ·{" "}
                  {service.time} {t("common.minutes")}
                </p>
              </div>
              {!service.active ? (
                <Badge variant="secondary">
                  <T k="work.services.hidden" />
                </Badge>
              ) : null}
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t("work.services.editTitle")}
                title={t("work.services.editTitle")}
                onClick={() => startEdit(service)}
              >
                <Pencil className="size-3.5" aria-hidden />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={setActive.isPending}
                onClick={() =>
                  setActive.mutate(
                    { id: service.id, active: !service.active },
                    {
                      onSuccess: () => toast.success(t("admin.saved")),
                      onError: () => toast.error(t("admin.saveError")),
                    },
                  )
                }
              >
                <T k={service.active ? "work.services.hide" : "work.services.show"} />
              </Button>
            </li>
            );
          })}
        </ul>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="max-w-[420px]">
          <SheetHeader>
            <SheetTitle>
              <T k={editing ? "work.services.editTitle" : "work.services.addTitle"} />
            </SheetTitle>
          </SheetHeader>
          <form className="flex flex-1 flex-col" onSubmit={submit}>
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {!editing ? (
                <div className="space-y-1.5">
                  <Label htmlFor="service-barber">
                    <T k="booking.barber" />
                  </Label>
                  <Select
                    value={draft.barber || "__none__"}
                    onValueChange={(value) =>
                      set("barber", !value || value === "__none__" ? "" : value)
                    }
                  >
                    <SelectTrigger id="service-barber" className="w-full">
                      <SelectValue placeholder={t("admin.noBarbers")} />
                    </SelectTrigger>
                    <SelectContent>
                      {(barbers.data ?? []).map((barber) => (
                        <SelectItem key={barber.id} value={barber.id}>
                          {barber.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="service-name">
                  <T k="common.name" />
                </Label>
                <Input
                  id="service-name"
                  value={draft.name}
                  maxLength={64}
                  onChange={(event) => set("name", event.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="service-price">
                    <T k="common.price" />
                  </Label>
                  <Input
                    id="service-price"
                    inputMode="numeric"
                    value={draft.price}
                    onChange={(event) => set("price", event.target.value.replace(/[^\d]/g, ""))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="service-time">
                    <T k="work.services.duration" />
                  </Label>
                  <Input
                    id="service-time"
                    inputMode="numeric"
                    value={draft.time}
                    onChange={(event) => set("time", event.target.value.replace(/[^\d]/g, ""))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="service-note">
                  <T k="common.note" />
                </Label>
                <Textarea
                  id="service-note"
                  value={draft.note}
                  maxLength={256}
                  rows={3}
                  onChange={(event) => set("note", event.target.value)}
                />
              </div>

              <FormError text={error} />
            </div>
            <SheetFooter>
              <Button type="submit" disabled={create.isPending || update.isPending}>
                <T k="common.save" />
              </Button>
              <SheetClose render={<Button type="button" variant="outline" />}>
                <T k="common.cancel" />
              </SheetClose>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
