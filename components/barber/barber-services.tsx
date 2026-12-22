"use client";

import { Clock3, Eye, EyeOff, Loader2, Pencil, Plus, Scissors, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ImageUpload } from "@/components/upload/image-upload";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { imageUrl } from "@/lib/client/files";
import { formatPrice } from "@/lib/domain/time";
import {
  useBarberServices,
  useCreateBarberService,
  useDeleteBarberService,
  useUpdateBarberService,
  type Service,
  type ServiceInput,
} from "@/lib/api/barber-queries";

import { Empty, FormError, LoadingRows, message, ToggleRow } from "./barber-ui";

const BLANK = {
  name: "",
  note: "",
  price: "",
  time: "45",
  buffer: "0",
  category: "Hair",
  active: true,
  image: "",
};

export function BarberServices() {
  const services = useBarberServices();
  const create = useCreateBarberService();
  const update = useUpdateBarberService();
  const remove = useDeleteBarberService();
  const t = useT();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function set<K extends keyof typeof BLANK>(key: K, value: (typeof BLANK)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function reset() {
    setForm(BLANK);
    setEditing(null);
    setFormError(null);
  }
  function openCreate() {
    reset();
    setOpen(true);
  }
  function edit(service: Service) {
    setEditing(service.id);
    setForm({
      name: service.name,
      note: service.note,
      price: String(service.price),
      time: String(service.time),
      buffer: String(service.buffer ?? 0),
      category: service.category,
      active: service.active,
      image: service.image,
    });
    setFormError(null);
    setOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const price = Number(form.price);
    const time = Number(form.time);
    const buffer = Number(form.buffer);
    if (!form.name.trim()) {
      setFormError(t("work.services.nameRequired"));
      return;
    }
    if (!Number.isInteger(price) || price < 0) {
      setFormError(t("work.services.priceRequired"));
      return;
    }
    if (!Number.isInteger(time) || time < 5 || time > 240) {
      setFormError(t("work.services.durationInvalid"));
      return;
    }
    if (!Number.isInteger(buffer) || buffer < 0 || buffer > 120) {
      setFormError(t("work.services.bufferInvalid"));
      return;
    }

    const input: ServiceInput = {
      name: form.name.trim(),
      note: form.note.trim(),
      price,
      time,
      buffer,
      category: form.category.trim() || t("barber.hair"),
      active: form.active,
      image: form.image.trim(),
    };
    const done = () => {
      toast.success(t(editing ? "work.toast.updated" : "work.toast.added"));
      setOpen(false);
      reset();
    };
    const failed = (error: unknown) => {
      const text = message(error, t("work.toast.failed"));
      setFormError(text);
      toast.error(text);
    };
    if (editing) update.mutate({ ...input, id: editing }, { onSuccess: done, onError: failed });
    else create.mutate(input, { onSuccess: done, onError: failed });
  }

  const pending = create.isPending || update.isPending;
  const activeCount = services.data?.filter((service) => service.active).length ?? 0;
  const hiddenCount = (services.data?.length ?? 0) - activeCount;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight">
            <T k="work.services.menu" />
          </h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {services.data?.length ?? 0} <T k="barber.services" />
            {activeCount > 0 ? (
              <>
                {" · "}
                {activeCount} <T k="common.open" />
              </>
            ) : null}
            {hiddenCount > 0 ? (
              <>
                {" · "}
                {hiddenCount} <T k="work.services.hidden" />
              </>
            ) : null}
          </p>
        </div>
        <Button type="button" size="sm" className="shrink-0" onClick={openCreate}>
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">
            <T k="work.services.addAction" />
          </span>
          <span className="sm:hidden">
            <T k="common.add" />
          </span>
        </Button>
      </div>

      <div className="overflow-x-auto">
        {services.isPending ? (
          <LoadingRows />
        ) : services.isError ? (
          <FormError text={message(services.error, t("work.loadError"))} />
        ) : !services.data || services.data.length === 0 ? (
          <Empty>{t("work.services.empty")}</Empty>
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {services.data.map((service) => {
              const photo = imageUrl(service.image);
              return (
                <li
                  key={service.id}
                  className="group overflow-hidden rounded-xl border border-border bg-card"
                >
                  <div className="relative h-28 overflow-hidden bg-muted">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="grid size-full place-items-center text-muted-foreground/60">
                        <Scissors className="size-7" aria-hidden />
                      </span>
                    )}
                    <Badge
                      variant={service.active ? "secondary" : "outline"}
                      className="absolute top-2 left-2 bg-card/90 backdrop-blur-sm"
                    >
                      <T k={service.active ? "common.open" : "work.services.hidden"} />
                    </Badge>
                  </div>

                  <div className="space-y-2 p-3">
                    {/* Actions sit on the title line, not in a separate column. */}
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{service.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {service.category}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`${t("common.edit")} ${service.name}`}
                          onClick={() => edit(service)}
                        >
                          <Pencil aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`${t(service.active ? "work.services.hide" : "work.services.show")} ${service.name}`}
                          disabled={update.isPending}
                          onClick={() =>
                            update.mutate(
                              { id: service.id, active: !service.active },
                              {
                                onSuccess: () => toast.success(t("work.toast.updated")),
                                onError: (error) =>
                                  toast.error(message(error, t("work.toast.failed"))),
                              },
                            )
                          }
                        >
                          {service.active ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`${t("common.remove")} ${service.name}`}
                          disabled={remove.isPending}
                          onClick={() => {
                            if (!window.confirm(t("work.services.removeAsk"))) return;
                            remove.mutate(service.id, {
                              onSuccess: () => toast.success(t("work.toast.removed")),
                              onError: (error) =>
                                toast.error(message(error, t("work.toast.failed"))),
                            });
                          }}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    </div>

                    {service.note ? (
                      <p className="line-clamp-2 text-xs text-muted-foreground">{service.note}</p>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatPrice(service.price)}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                        <Clock3 className="size-3" aria-hidden />
                        {service.time} {t("common.minutes")}
                        {service.buffer > 0 ? ` · +${service.buffer}` : ""}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Sheet
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) reset();
        }}
      >
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle>
                <T k={editing ? "work.services.editTitle" : "work.services.addTitle"} />
              </SheetTitle>
              <SheetDescription>
                <T k="work.services.hint" />
              </SheetDescription>
            </div>
            <SheetClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.close")}
                />
              }
            >
              <X aria-hidden />
            </SheetClose>
          </SheetHeader>
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="service-name">
                    <T k="common.name" />
                  </Label>
                  <Input
                    id="service-name"
                    value={form.name}
                    maxLength={64}
                    onChange={(event) => set("name", event.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="service-price">
                    <T k="common.price" /> (UZS)
                  </Label>
                  <Input
                    id="service-price"
                    type="number"
                    min={0}
                    step={1}
                    value={form.price}
                    onChange={(event) => set("price", event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="service-time">
                    <T k="work.services.duration" />
                  </Label>
                  <Input
                    id="service-time"
                    type="number"
                    min={5}
                    max={240}
                    step={5}
                    value={form.time}
                    onChange={(event) => set("time", event.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="service-buffer">
                    <T k="work.services.buffer" />
                  </Label>
                  <Input
                    id="service-buffer"
                    type="number"
                    min={0}
                    max={120}
                    step={5}
                    value={form.buffer}
                    onChange={(event) => set("buffer", event.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    <T k="work.services.bufferHint" />
                  </p>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="service-note">
                    <T k="common.note" />
                  </Label>
                  <Textarea
                    id="service-note"
                    value={form.note}
                    maxLength={256}
                    onChange={(event) => set("note", event.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <ImageUpload
                    id="service-image"
                    folder="service"
                    label={<T k="admin.image" />}
                    value={form.image}
                    onChange={(id) => set("image", id)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <ToggleRow
                    id="service-active"
                    label={t("work.settings.active")}
                    hint={t("work.services.activeHint")}
                    checked={form.active}
                    onChange={(value) => set("active", value)}
                  />
                </div>
              </div>
              <FormError text={formError} />
            </div>
            <SheetFooter>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                <T k={editing ? "common.save" : "work.services.addAction"} />
              </Button>
              {editing ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setOpen(false);
                    reset();
                  }}
                  disabled={pending}
                >
                  <T k="common.cancel" />
                </Button>
              ) : null}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
