"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { LocationPicker } from "@/components/location/location-picker";
import { ImageUpload } from "@/components/upload/image-upload";
import { StaffView } from "@/components/staff/staff-view";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  useBarberSettings,
  useUpdateBarberSettings,
  type Barber,
  type NotificationPrefs,
} from "@/lib/api/barber-queries";

import {
  Empty,
  FormError,
  LoadingRows,
  message,
  panelClass,
  ToggleRow,
} from "./barber-ui";

type FormState = {
  name: string;
  title: string;
  bio: string;
  photo: string;
  address: string;
  entrance: string;
  city: string;
  district: string;
  years: string;
  started: string;
  skills: string;
  phone: string;
  telegram: string;
  showPhone: boolean;
  showTelegram: boolean;
  social: string;
  facilities: string;
  policy: string;
  cutoff: string;
  lat: string;
  lng: string;
  active: boolean;
  confirm: boolean;
  featured: boolean;
};

function stateFrom(chair: Barber): FormState {
  return {
    name: chair.name,
    title: "title" in chair ? chair.title : "",
    bio: "bio" in chair ? chair.bio : "",
    photo: "photo" in chair ? chair.photo : "",
    address: chair.address,
    entrance: "entrance" in chair ? (chair.entrance ?? "") : "",
    city: chair.city,
    district: chair.district,
    years: String("years" in chair ? chair.years : 0),
    started: "started" in chair ? (chair.started ?? "") : "",
    skills: "skills" in chair ? chair.skills : "",
    phone: chair.phone,
    telegram: "telegram" in chair ? (chair.telegram ?? "") : "",
    showPhone: "showPhone" in chair ? chair.showPhone !== false : true,
    showTelegram: "showTelegram" in chair ? chair.showTelegram !== false : true,
    social: "social" in chair ? chair.social : "",
    facilities: chair.facilities,
    policy: chair.policy,
    cutoff: String("cutoff" in chair && typeof chair.cutoff === "number" ? chair.cutoff : 120),
    lat: chair.lat ? String(chair.lat) : "",
    lng: chair.lng ? String(chair.lng) : "",
    active: chair.active,
    confirm: chair.confirm,
    featured: "featured" in chair ? chair.featured : false,
  };
}

function SettingsForm({
  chair,
  prefs,
}: {
  chair: Barber;
  prefs: NotificationPrefs;
}) {
  const save = useUpdateBarberSettings();
  const t = useT();
  const [form, setForm] = useState<FormState>(() => stateFrom(chair));
  const [notificationPrefs, setNotificationPrefs] = useState(prefs);
  const [formError, setFormError] = useState<string | null>(null);
  const [tab, setTab] = useState<"profile" | "location" | "policies" | "notifications" | "schedule">("profile");

  const tabs = [
    { id: "profile", label: "work.settings.profile" },
    { id: "location", label: "work.settings.location" },
    { id: "policies", label: "work.settings.policies" },
    { id: "notifications", label: "work.settings.notifications" },
    { id: "schedule", label: "work.staff.hours" },
  ] as const;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setPref(key: keyof NotificationPrefs, value: boolean) {
    setNotificationPrefs((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const started = form.started.trim();
    let years = Number(form.years);
    if (started) {
      const m = started.match(/^(\d{4})-(\d{2})$/);
      if (m) {
        const y = Number(m[1]); const mo = Number(m[2]) - 1;
        const now = new Date();
        years = Math.max(0, (now.getFullYear() - y) + ((now.getMonth() - mo) >= 0 ? 0 : -1));
      }
    }
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (!form.name.trim()) {
      setFormError(t("work.settings.nameRequired"));
      return;
    }
    if (!Number.isInteger(years) || years < 0 || years > 80) {
      setFormError(t("work.settings.yearsInvalid"));
      return;
    }
    if (
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180
    ) {
      setFormError(t("work.settings.coordsInvalid"));
      return;
    }

    save.mutate(
      {
        profile: {
          name: form.name.trim(),
          title: form.title.trim(),
          bio: form.bio.trim(),
          photo: form.photo.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          district: form.district.trim(),
          years,
          started,
          skills: form.skills.trim(),
          phone: form.phone.trim(),
          telegram: form.telegram.trim().replace(/^@/, ""),
          showPhone: form.showPhone,
          showTelegram: form.showTelegram,
          social: form.social.trim(),
          facilities: form.facilities.trim(),
          policy: form.policy.trim(),
          lat,
          lng,
          active: form.active,
          confirm: form.confirm,
          featured: form.featured,
        },
        prefs: notificationPrefs,
      },
      {
        onSuccess: () => toast.success(t("work.toast.saved")),
        onError: (error) => {
          const text = message(error, t("work.toast.failed"));
          setFormError(text);
          toast.error(text);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-muted p-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={cn(
              "shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              tab === item.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <T k={item.label} />
          </button>
        ))}
      </div>

      {tab === "schedule" ? (
        <StaffView />
      ) : (
        <form onSubmit={submit} className="space-y-6">
            <div className={tab === "profile" ? "space-y-6" : "hidden"}>
      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
            <T k="work.settings.profile" />
          </CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-2">
            <T k="work.settings.profileHint" />
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="biz-name">
              <T k="common.name" />
            </Label>
            <Input
              id="biz-name"
              value={form.name}
              maxLength={64}
              onChange={(event) => set("name", event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="biz-title">
              <T k="work.settings.title" />
            </Label>
            <Input
              id="biz-title"
              value={form.title}
              maxLength={64}
              onChange={(event) => set("title", event.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="biz-bio">
              <T k="work.settings.bio" />
            </Label>
            <Textarea
              id="biz-bio"
              value={form.bio}
              maxLength={512}
              onChange={(event) => set("bio", event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <ImageUpload
              id="barber-photo"
              folder="avatar"
              label={<T k="work.settings.photo" />}
              value={form.photo}
              onChange={(id) => set("photo", id)}
            />
          </div>
          
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="biz-address">
              <T k="work.settings.address" />
            </Label>
            <Input
              id="biz-address"
              value={form.address}
              maxLength={128}
              onChange={(event) => set("address", event.target.value)}
            />
          </div>
                    <div className="space-y-1.5">
            <Label htmlFor="biz-started">{t("work.settings.started")}</Label>
            <Input
              id="biz-started"
              type="month"
              value={form.started}
              onChange={(event) => {
                const started = event.target.value;
                set("started", started);
                const m = started.match(/^(\d{4})-(\d{2})$/);
                if (m) {
                  const y = Number(m[1]); const mo = Number(m[2]) - 1;
                  const now = new Date();
                  const years = (now.getFullYear() - y) + ((now.getMonth() - mo) >= 0 ? 0 : -1);
                  set("years", String(Math.max(0, years)));
                }
              }}
            />
            {form.years ? <p className="text-xs text-muted-foreground">{form.years} {t("barber.years")}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="biz-phone">
              <T k="common.phone" />
            </Label>
            <Input
              id="biz-phone"
              value={form.phone}
              maxLength={32}
              onChange={(event) => set("phone", event.target.value)}
            />
          
          </div>
          <div className="space-y-2">
            <Label htmlFor="biz-telegram">Telegram</Label>
            <Input id="biz-telegram" value={form.telegram} placeholder="@username" onChange={(event) => set("telegram", event.target.value)} />
          </div>
          <div className="rounded-xl border border-border p-3 space-y-3">
            <p className="text-sm font-medium">Profile contacts</p>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="show-phone" className="text-sm text-muted-foreground">{t("work.settings.showPhoneHint")}</label>
              <button
                id="show-phone"
                type="button"
                role="switch"
                aria-checked={form.showPhone}
                onClick={() => setForm((c) => ({ ...c, showPhone: !c.showPhone }))}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${form.showPhone ? "bg-brand border-brand" : "bg-muted border-border"}`}
              >
                <span className={`inline-block size-4 rounded-full bg-white shadow transition-transform ${form.showPhone ? "translate-x-5" : "translate-x-1"}`} />
              </button>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="show-telegram" className="text-sm text-muted-foreground">{t("work.settings.showTelegramHint")}</label>
              <button
                id="show-telegram"
                type="button"
                role="switch"
                aria-checked={form.showTelegram}
                onClick={() => setForm((c) => ({ ...c, showTelegram: !c.showTelegram }))}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${form.showTelegram ? "bg-brand border-brand" : "bg-muted border-border"}`}
              >
                <span className={`inline-block size-4 rounded-full bg-white shadow transition-transform ${form.showTelegram ? "translate-x-5" : "translate-x-1"}`} />
              </button>
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="biz-skills">
              <T k="work.settings.skills" />
            </Label>
            <Input
              id="biz-skills"
              value={form.skills}
              maxLength={512}
              onChange={(event) => set("skills", event.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="biz-social">
              <T k="work.settings.social" />
            </Label>
            <Input
              id="biz-social"
              value={form.social}
              maxLength={512}
              onChange={(event) => set("social", event.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="biz-facilities">
              <T k="work.settings.facilities" />
            </Label>
            <Input
              id="biz-facilities"
              value={form.facilities}
              maxLength={512}
              onChange={(event) => set("facilities", event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <ToggleRow
              id="biz-active"
              label={t("work.settings.active")}
              hint={t("work.settings.activeHint")}
              checked={form.active}
              onChange={(value) => set("active", value)}
            />
            <ToggleRow
              id="biz-featured"
              label={t("work.settings.featured")}
              hint={t("work.settings.featuredHint")}
              checked={form.featured}
              onChange={(value) => set("featured", value)}
            />
          </div>
        </CardContent>
      </Card>
      </div>

      <div className={tab === "location" ? "space-y-6" : "hidden"}>
      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
            <T k="work.settings.location" />
          </CardTitle>
          <CardDescription>
            <T k="work.settings.locationHint" />
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LocationPicker
            value={{
              city: form.city,
              district: form.district,
              lat: Number(form.lat) || 0,
              lng: Number(form.lng) || 0,
            }}
            onChange={(patch) => {
              if (patch.city !== undefined) set("city", patch.city);
              if (patch.district !== undefined) set("district", patch.district);
              if (patch.lat !== undefined) set("lat", patch.lat.toFixed(6));
              if (patch.lng !== undefined) set("lng", patch.lng.toFixed(6));
            }}
          />

          <div className="space-y-2">
            <Label htmlFor="biz-entrance"><T k="work.settings.entrance" /></Label>
            <Input
              id="biz-entrance"
              value={form.entrance}
              placeholder={t("work.settings.entrancePlaceholder")}
              onChange={(event) => set("entrance", event.target.value)}
            />
            <p className="text-xs text-muted-foreground"><T k="work.settings.entranceHint" /></p>
          </div>
        </CardContent>
      </Card>
      </div>

      <div className={tab === "policies" ? "space-y-6" : "hidden"}>
      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
            <T k="work.settings.policies" />
          </CardTitle>
          <CardDescription>
            <T k="work.settings.policiesHint" />
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ToggleRow
            id="biz-confirm"
            label={t("work.settings.confirm")}
            hint={t("work.settings.confirmHint")}
            checked={form.confirm}
            onChange={(value) => set("confirm", value)}
          />
          <div className="space-y-1.5">
            <Label htmlFor="biz-policy">
              <T k="work.settings.policy" />
            </Label>
            <Textarea
              id="biz-policy"
              value={form.policy}
              maxLength={512}
              onChange={(event) => set("policy", event.target.value)}
            />
          </div>
        </CardContent>
      </Card>
      </div>

      <div className={tab === "notifications" ? "space-y-6" : "hidden"}>
      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
            <T k="work.settings.notifications" />
          </CardTitle>
          <CardDescription>
            <T k="work.settings.notificationsHint" />
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ToggleRow
            id="pref-booking"
            label={t("work.settings.prefBooking")}
            checked={notificationPrefs.booking}
            onChange={(value) => setPref("booking", value)}
          />
          <ToggleRow
            id="pref-reminder"
            label={t("work.settings.prefReminder")}
            checked={notificationPrefs.reminder}
            onChange={(value) => setPref("reminder", value)}
          />
          <ToggleRow
            id="pref-waitlist"
            label={t("work.settings.prefWaitlist")}
            checked={notificationPrefs.waitlist}
            onChange={(value) => setPref("waitlist", value)}
          />
          <ToggleRow
            id="pref-business"
            label={t("work.settings.prefBusiness")}
            checked={notificationPrefs.business}
            onChange={(value) => setPref("business", value)}
          />
        </CardContent>
      </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button type="submit" className="h-11" disabled={save.isPending}>
          <T k={save.isPending ? "common.loading" : "common.save"} />
        </Button>
        <Separator orientation="vertical" className="hidden h-8 sm:block" />
        <SignOutButton />
        <FormError text={formError} />
      </div>
        </form>
      )}
    </div>
  );
}

export function BarberSettings() {
  const settings = useBarberSettings();
  const t = useT();

  if (settings.isPending) return <LoadingRows />;
  if (settings.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {message(settings.error, t("work.loadError"))}
      </p>
    );
  }
  if (!settings.data?.barber) {
    return <Empty>{t("work.settings.noProfile")}</Empty>;
  }

  return (
    <SettingsForm
      key={settings.data.barber.id}
      chair={settings.data.barber}
      prefs={settings.data.prefs}
    />
  );
}
