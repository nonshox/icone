"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { SignOutButton } from "@/components/auth/sign-out-button";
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

function SettingsForm({ chair, prefs }: { chair: Barber; prefs: NotificationPrefs }) {
  const save = useUpdateBarberSettings();
  const t = useT();
  const [policy, setPolicy] = useState(chair.policy);
  const [confirm, setConfirm] = useState(chair.confirm);
  const [notificationPrefs, setNotificationPrefs] = useState(prefs);
  const [formError, setFormError] = useState<string | null>(null);

  function setPref(key: keyof NotificationPrefs, value: boolean) {
    setNotificationPrefs((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    save.mutate(
      { profile: { policy: policy.trim(), confirm }, prefs: notificationPrefs },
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
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>
            <T k="work.settings.policies" />
          </CardTitle>
          <Button type="submit" size="sm" disabled={save.isPending}>
            <T k={save.isPending ? "common.loading" : "common.save"} />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <ToggleRow
            id="biz-confirm"
            label={t("work.settings.confirm")}
            hint={t("work.settings.confirmHint")}
            checked={confirm}
            onChange={(value) => setConfirm(value)}
          />
          <div className="space-y-1.5">
            <Label htmlFor="biz-policy">
              <T k="work.settings.policy" />
            </Label>
            <Textarea
              id="biz-policy"
              value={policy}
              maxLength={512}
              rows={3}
              onChange={(event) => setPolicy(event.target.value)}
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
