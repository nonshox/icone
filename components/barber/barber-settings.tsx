"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { SignOutButton } from "@/components/auth/sign-out-button";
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
  lat: string;
  lng: string;
  policy: string;
  confirm: boolean;
};

function stateFrom(chair: Barber): FormState {
  return {
    city: chair.city,
    district: chair.district,
    lat: chair.lat ? String(chair.lat) : "",
    lng: chair.lng ? String(chair.lng) : "",
    policy: chair.policy,
    confirm: chair.confirm,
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
    if (
      form.lat &&
      (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180)
    ) {
      setFormError(t("work.settings.coordsInvalid"));
      return;
    }

    save.mutate(
      {
        profile: {
          city: form.city.trim(),
          district: form.district.trim(),
          policy: form.policy.trim(),
          ...(hasCoords ? { lat, lng } : {}),
          confirm: form.confirm,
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
    <form onSubmit={submit} className="space-y-4">
      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
            <T k="work.settings.location" />
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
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
          <div className="flex flex-wrap items-center gap-3">
            {Number(form.lat) !== 0 && Number(form.lng) !== 0 ? (
              <p className="text-xs text-muted-foreground">
                <T k="work.settings.location" />: {Number(form.lat).toFixed(5)}, {Number(form.lng).toFixed(5)}
              </p>
            ) : (
              <p className="text-xs text-destructive">{t("location.useMapCenter")}</p>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={save.isPending || Number(form.lat) === 0 || Number(form.lng) === 0}
              onClick={() => {
                const lat = Number(form.lat);
                const lng = Number(form.lng);
                if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return;
                save.mutate(
                  { profile: { lat, lng, city: form.city.trim(), district: form.district.trim() } },
                  {
                    onSuccess: () => toast.success(t("work.toast.saved")),
                    onError: (error) => {
                      const text = message(error, t("work.toast.failed"));
                      setFormError(text);
                      toast.error(text);
                    },
                  },
                );
              }}
            >
              <T k={save.isPending ? "common.loading" : "common.save"} />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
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

      <Card className={panelClass}>
        <CardHeader>
          <CardTitle>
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

      <FormError text={formError} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="h-10" disabled={save.isPending}>
          <T k={save.isPending ? "common.loading" : "common.save"} />
        </Button>
        <SignOutButton />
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
