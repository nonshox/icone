"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LocationPicker } from "@/components/location/location-picker";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useBarberSettings,
  useUpdateBarberSettings,
  type Barber,
  type NotificationPrefs,
} from "@/lib/api/barber-queries";

import { Empty, FormError, LoadingRows, message, panelClass, ToggleRow } from "./barber-ui";

type FormState = {
  city: string;
  district: string;
  cityId: string;
  districtId: string;
  regionId: string;
  lat: string;
  lng: string;
  policy: string;
  confirm: boolean;
};

function stateFrom(chair: Barber): FormState {
  return {
    city: chair.city ?? "",
    district: chair.district ?? "",
    cityId: (chair as { cityId?: string }).cityId ?? "",
    districtId: (chair as { districtId?: string }).districtId ?? "",
    regionId: (chair as { regionId?: string }).regionId ?? "",
    lat: chair.lat ? String(chair.lat) : "",
    lng: chair.lng ? String(chair.lng) : "",
    policy: chair.policy ?? "",
    confirm: chair.confirm ?? false,
  };
}

function SettingsForm({ chair, prefs }: { chair: Barber; prefs: NotificationPrefs }) {
  const save = useUpdateBarberSettings();
  const t = useT();
  const [form, setForm] = useState<FormState>(() => stateFrom(chair));
  const [notificationPrefs, setNotificationPrefs] = useState(prefs);
  const [formError, setFormError] = useState<string | null>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function setPref(key: keyof NotificationPrefs, value: boolean) {
    setNotificationPrefs((current) => ({ ...current, [key]: value }));
  }

  function profilePayload(extra?: { lat: number; lng: number }) {
    const lat = extra?.lat ?? (Number(form.lat) || 0);
    const lng = extra?.lng ?? (Number(form.lng) || 0);
    return {
      city: form.city.trim(),
      district: form.district.trim(),
      cityId: form.cityId || undefined,
      districtId: form.districtId || undefined,
      regionId: form.regionId || undefined,
      policy: form.policy.trim(),
      confirm: form.confirm,
      // Always include coordinates so map-pick and explicit clear are persisted.
      // Existing values are preserved because the form is initialized from the server.
      lat,
      lng,
    };
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    save.mutate(
      { profile: profilePayload(), prefs: notificationPrefs },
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

  function saveLocation(point: { lat: number; lng: number }) {
    save.mutate(
      {
        profile: profilePayload(point),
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
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <h2 className="text-lg font-semibold tracking-tight">
            <T k="work.settings.operations" />
          </h2>
          <p className="text-xs text-muted-foreground">
            <T k="work.settings.operationsHint" />
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <FormError text={formError} />
          <Button
            type="submit"
            size="sm"
            className="h-9 w-full sm:w-auto"
            disabled={save.isPending}
          >
            <T k={save.isPending ? "common.loading" : "common.save"} />
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-12">
        <Card className={`${panelClass} [--card-spacing:--spacing(3)] lg:col-span-7`}>
          <CardHeader>
            <CardTitle className="text-base">
              <T k="work.settings.location" />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <LocationPicker
              value={{
                city: form.city,
                district: form.district,
                cityId: form.cityId || undefined,
                districtId: form.districtId || undefined,
                regionId: form.regionId || undefined,
                lat: Number(form.lat) || 0,
                lng: Number(form.lng) || 0,
              }}
              compact
              onChange={(patch) => {
                if (patch.city !== undefined) set("city", patch.city);
                if (patch.district !== undefined) set("district", patch.district);
                if ((patch as { cityId?: string }).cityId !== undefined) {
                  set("cityId", (patch as { cityId?: string }).cityId ?? "");
                }
                if ((patch as { districtId?: string }).districtId !== undefined) {
                  set("districtId", (patch as { districtId?: string }).districtId ?? "");
                }
                if ((patch as { regionId?: string }).regionId !== undefined) {
                  set("regionId", (patch as { regionId?: string }).regionId ?? "");
                }
                if (patch.lat !== undefined) set("lat", patch.lat.toFixed(6));
                if (patch.lng !== undefined) set("lng", patch.lng.toFixed(6));
              }}
              onPick={saveLocation}
            />
            {Number(form.lat) === 0 || Number(form.lng) === 0 ? (
              <p className="text-xs text-destructive">{t("location.useMapCenter")}</p>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-5">
          <Card className={`${panelClass} [--card-spacing:--spacing(3)]`}>
            <CardHeader>
              <CardTitle className="text-base">
                <T k="work.settings.policies" />
              </CardTitle>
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
                  rows={3}
                  onChange={(event) => set("policy", event.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card className={`${panelClass} [--card-spacing:--spacing(3)]`}>
            <CardHeader>
              <CardTitle className="text-base">
                <T k="work.settings.notifications" />
              </CardTitle>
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
                id="pref-business"
                label={t("work.settings.prefBusiness")}
                checked={notificationPrefs.business}
                onChange={(value) => setPref("business", value)}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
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
