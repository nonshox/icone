"use client";

import { useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, Camera, ExternalLink, Loader2, MapPin, Pencil, Phone, X } from "lucide-react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { BarberCustomers } from "@/components/barber/barber-customers";
import { BarberServices } from "@/components/barber/barber-services";
import { ProfessionalBookings } from "@/components/barber/professional-bookings";
import { StaffView } from "@/components/staff/staff-view";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  useBarberSettings,
  useUpdateBarberSettings,
  useUploadImage,
} from "@/lib/api/barber-queries";
import { imageUrl } from "@/lib/client/files";
import { useT } from "@/lib/i18n/use-t";
import { cn, displayPlaceName } from "@/lib/utils";
import { publicProfileHref } from "@/lib/navigation";

type Form = {
  name: string;
  title: string;
  bio: string;
  phone: string;
  telegram: string;
  social: string;
  address: string;
  city: string;
  district: string;
  started: string;
  showPhone: boolean;
  showTelegram: boolean;
};

const tabs = [
  { id: "profile", key: "work.settings.profile" },
  { id: "services", key: "nav.services" },
  { id: "bookings", key: "nav.bookings" },
  { id: "customers", key: "work.customers.title" },
  { id: "schedule", key: "work.staff.hours" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function BarberAccount({
  initialTab,
  onlyTab = false,
}: {
  initialTab?: TabId;
  onlyTab?: boolean;
} = {}) {
  const t = useT();
  const settings = useBarberSettings();
  const search = useSearchParams();
  const save = useUpdateBarberSettings();
  const upload = useUploadImage();
  const fileRef = useRef<HTMLInputElement>(null);
  const requested = search.get("tab") as TabId | null;
  const [tab, setTab] = useState<TabId>(
    initialTab ?? (tabs.some((item) => item.id === requested) ? (requested as TabId) : "profile"),
  );
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>({
    name: "",
    title: "",
    bio: "",
    phone: "",
    telegram: "",
    social: "",
    address: "",
    city: "",
    district: "",
    started: "",
    showPhone: true,
    showTelegram: false,
  });

  const barber = settings.data?.barber;
  if (settings.isPending)
    return (
      <div className="py-8 text-sm text-muted-foreground">
        <T k="common.loading" />
      </div>
    );
  if (settings.isError || !barber)
    return (
      <p className="text-sm text-destructive">{message(settings.error, t("work.loadError"))}</p>
    );

  const avatar = imageUrl(barber.photo);
  const instagram = barber.social
    ? barber.social
        .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
        .replace(/^@/, "")
        .replace(/\/$/, "")
        .split(/[/?#]/)[0]
    : "";

  function openEdit() {
    if (!barber) return;
    setForm({
      name: barber.name || "",
      title: barber.title || "",
      bio: barber.bio || "",
      phone: barber.phone || "",
      telegram: barber.telegram || "",
      social: barber.social || "",
      address: barber.address || "",
      city: barber.city || "",
      district: barber.district || "",
      started: barber.started || "",
      showPhone: barber.showPhone !== false,
      showTelegram: barber.showTelegram === true,
    });
    setOpen(true);
  }

  function onAvatar(file?: File | null) {
    if (!file || !barber) return;
    upload.mutate(
      { file, folder: "avatar" },
      {
        onSuccess: (res) => {
          save.mutate(
            { profile: { photo: res.id } },
            {
              onSuccess: () => toast.success(t("settings.saved")),
              onError: (err) =>
                toast.error(t("settings.failed"), {
                  description: message(err, t("common.tryAgain")),
                }),
            },
          );
        },
        onError: (err) => toast.error(message(err, t("common.tryAgain"))),
      },
    );
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const started = form.started.trim();
    let years = 0;
    const m = started.match(/^(\d{4})-(\d{2})$/);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]) - 1;
      const now = new Date();
      years = Math.max(0, now.getFullYear() - y + (now.getMonth() - mo >= 0 ? 0 : -1));
    }
    save.mutate(
      {
        profile: {
          name: form.name.trim(),
          title: form.title.trim(),
          bio: form.bio.trim(),
          phone: form.phone.trim(),
          telegram: form.telegram.trim().replace(/^@/, ""),
          social: form.social.trim().replace(/^@/, ""),
          address: form.address.trim(),
          city: form.city.trim(),
          district: form.district.trim(),
          started,
          years,
          showPhone: form.showPhone,
          showTelegram: form.showTelegram,
        },
      },
      {
        onSuccess: () => {
          toast.success(t("settings.saved"));
          setOpen(false);
        },
        onError: (err) =>
          toast.error(t("settings.failed"), { description: message(err, t("common.tryAgain")) }),
      },
    );
  }

  return (
    <div className="space-y-4">
      {!onlyTab ? (
        <div className="inline-flex max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex min-w-max items-center gap-1 rounded-xl border border-border/70 bg-muted/40 p-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap",
                  tab === item.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <T k={item.key} />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {tab === "profile" ? (
        <section className="w-full rounded-2xl border border-border/80 bg-card p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="group relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted text-muted-foreground"
                aria-label={t("common.edit")}
                title={t("common.edit")}
              >
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatar}
                    alt=""
                    decoding="async"
                    className="size-full object-cover"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallback) return;
                      img.dataset.fallback = "1";
                      const view = imageUrl(barber.photo, { original: true });
                      if (view && view !== img.src) img.src = view;
                    }}
                  />
                ) : (
                  <Camera className="size-6" aria-hidden />
                )}
                <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                  {upload.isPending ? (
                    <Loader2 className="size-5 animate-spin text-white" aria-hidden />
                  ) : (
                    <Camera className="size-5 text-white" aria-hidden />
                  )}
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  onAvatar(e.target.files?.[0]);
                  e.currentTarget.value = "";
                }}
              />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl font-semibold tracking-tight">{barber.name}</h2>
                  {barber.verified ? (
                    <Badge variant="outline" className="gap-1 border-foreground/15 bg-background">
                      <BadgeCheck aria-hidden />
                      <T k="admin.verified" />
                    </Badge>
                  ) : null}
                </div>
                {barber.title ? (
                  <p className="mt-0.5 text-sm text-brand-strong">{barber.title}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  {barber.phone ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="size-3.5" aria-hidden />
                      {barber.phone}
                    </span>
                  ) : null}
                  {barber.telegram ? (
                    <span className="inline-flex items-center gap-1.5">
                      <ExternalLink className="size-3.5" aria-hidden />@
                      {barber.telegram.replace(/^@/, "")}
                    </span>
                  ) : null}
                  {instagram ? (
                    <a
                      href={`https://instagram.com/${instagram}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 hover:text-foreground"
                    >
                      <ExternalLink className="size-3.5" aria-hidden />@{instagram}
                    </a>
                  ) : null}
                  {barber.address || displayPlaceName(barber.city) ? (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5" aria-hidden />
                      {[
                        barber.address,
                        displayPlaceName(barber.district),
                        displayPlaceName(barber.city),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  ) : null}
                </div>
                {barber.bio ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{barber.bio}</p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href={publicProfileHref(barber)}
                className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
              >
                <T k="work.view" />
              </Link>
              <Button type="button" variant="outline" size="sm" className="h-9" onClick={openEdit}>
                <Pencil className="size-3.5" aria-hidden />
                <T k="common.edit" />
              </Button>
            </div>
          </div>

          <dl className="mt-5 grid gap-4 border-t border-border/60 pt-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">
                <T k="common.phone" />
              </dt>
              <dd className="mt-0.5 font-medium">{barber.phone || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Telegram</dt>
              <dd className="mt-0.5 font-medium">
                {barber.telegram ? `@${barber.telegram.replace(/^@/, "")}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Instagram</dt>
              <dd className="mt-0.5 font-medium">{instagram ? `@${instagram}` : "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                <T k="work.settings.started" />
              </dt>
              <dd className="mt-0.5 font-medium">{barber.started || "—"}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      {tab === "services" ? (
        <div className="max-w-4xl">
          <BarberServices />
        </div>
      ) : null}
      {tab === "bookings" ? (
        <div className="max-w-5xl">
          <ProfessionalBookings />
        </div>
      ) : null}
      {tab === "customers" ? (
        <div className="max-w-5xl">
          <BarberCustomers />
        </div>
      ) : null}
      {tab === "schedule" ? (
        <div className="max-w-3xl">
          <StaffView />
        </div>
      ) : null}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="max-w-[440px]">
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle>
                <T k="common.edit" />
              </SheetTitle>
              <p className="mt-1 text-sm text-muted-foreground">{barber.name}</p>
            </div>
            <SheetClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.close")}
                  className="shrink-0"
                />
              }
            >
              <X className="size-4" aria-hidden />
            </SheetClose>
          </SheetHeader>

          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5">
              <div className="space-y-1.5">
                <Label htmlFor="acc-name">
                  <T k="common.name" />
                </Label>
                <Input
                  id="acc-name"
                  value={form.name}
                  maxLength={64}
                  onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-title">
                  <T k="work.settings.title" />
                </Label>
                <Input
                  id="acc-title"
                  value={form.title}
                  maxLength={64}
                  onChange={(e) => setForm((c) => ({ ...c, title: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-bio">
                  <T k="work.settings.bio" />
                </Label>
                <Textarea
                  id="acc-bio"
                  value={form.bio}
                  rows={4}
                  onChange={(e) => setForm((c) => ({ ...c, bio: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="acc-phone">
                    <T k="common.phone" />
                  </Label>
                  <Input
                    id="acc-phone"
                    value={form.phone}
                    maxLength={32}
                    onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="acc-telegram">Telegram</Label>
                  <Input
                    id="acc-telegram"
                    value={form.telegram}
                    maxLength={64}
                    placeholder="@username"
                    onChange={(e) => setForm((c) => ({ ...c, telegram: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-instagram">Instagram</Label>
                <Input
                  id="acc-instagram"
                  value={form.social}
                  maxLength={64}
                  placeholder="username"
                  onChange={(e) =>
                    setForm((c) => ({ ...c, social: e.target.value.replace(/^@/, "").trim() }))
                  }
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="acc-city">
                    <T k="work.settings.city" />
                  </Label>
                  <Input
                    id="acc-city"
                    value={form.city}
                    maxLength={64}
                    onChange={(e) => setForm((c) => ({ ...c, city: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="acc-district">
                    <T k="work.settings.district" />
                  </Label>
                  <Input
                    id="acc-district"
                    value={form.district}
                    maxLength={64}
                    onChange={(e) => setForm((c) => ({ ...c, district: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-address">
                  <T k="work.settings.address" />
                </Label>
                <Input
                  id="acc-address"
                  value={form.address}
                  maxLength={128}
                  onChange={(e) => setForm((c) => ({ ...c, address: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-started">{t("work.settings.started")}</Label>
                <Input
                  id="acc-started"
                  type="month"
                  value={form.started}
                  onChange={(e) => setForm((c) => ({ ...c, started: e.target.value }))}
                />
              </div>
              <div className="rounded-xl border border-border p-3 space-y-3">
                <p className="text-sm font-medium">{t("settings.preferences")}</p>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="acc-show-phone" className="text-sm text-muted-foreground">
                    {t("work.settings.showPhoneHint")}
                  </label>
                  <button
                    id="acc-show-phone"
                    type="button"
                    role="switch"
                    aria-checked={form.showPhone}
                    onClick={() => setForm((c) => ({ ...c, showPhone: !c.showPhone }))}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${form.showPhone ? "bg-primary border-primary" : "bg-muted border-border"}`}
                  >
                    <span
                      className={`inline-block size-4 rounded-full bg-white  transition-transform ${form.showPhone ? "translate-x-5" : "translate-x-1"}`}
                    />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="acc-show-telegram" className="text-sm text-muted-foreground">
                    {t("work.settings.showTelegramHint")}
                  </label>
                  <button
                    id="acc-show-telegram"
                    type="button"
                    role="switch"
                    aria-checked={form.showTelegram}
                    onClick={() => setForm((c) => ({ ...c, showTelegram: !c.showTelegram }))}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${form.showTelegram ? "bg-primary border-primary" : "bg-muted border-border"}`}
                  >
                    <span
                      className={`inline-block size-4 rounded-full bg-white  transition-transform ${form.showTelegram ? "translate-x-5" : "translate-x-1"}`}
                    />
                  </button>
                </div>
              </div>
            </div>
            <SheetFooter>
              <Button
                type="submit"
                className="h-11 w-full rounded-xl"
                disabled={save.isPending || !form.name.trim()}
              >
                {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                <T k="settings.save" />
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
