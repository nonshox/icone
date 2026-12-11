"use client";

import { useState } from "react";
import { Loader2, Pencil, Phone, Send, X } from "lucide-react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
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
import { useSettings, useUpdateSettings } from "@/lib/api/customer-queries";
import { useT } from "@/lib/i18n/use-t";
import type { NotificationPrefs, Profile } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const prefRows: Array<{ key: keyof NotificationPrefs; labelKey: string; hintKey: string }> = [
  { key: "booking", labelKey: "settings.pref.booking", hintKey: "settings.pref.bookingHint" },
  { key: "reminder", labelKey: "settings.pref.reminder", hintKey: "settings.pref.reminderHint" },
];

function Toggle({
  checked,
  label,
  disabled,
  onChange,
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
        checked ? "border-primary bg-primary" : "border-input bg-muted",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none block size-5 rounded-full bg-background  transition-transform",
          checked ? "translate-x-5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function AccountView({ profile }: { profile: Profile }) {
  const t = useT();
  const settings = useSettings();
  const update = useUpdateSettings();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(profile.name);

  const currentName = settings.data?.profile.name ?? profile.name;
  const phone = settings.data?.profile.phone ?? profile.phone;
  const telegram = settings.data?.profile.username ?? profile.username ?? "";
  const prefs = settings.data?.prefs;

  function saveName() {
    const next = name.trim();
    if (!next) return;
    update.mutate(
      { name: next },
      {
        onSuccess: (saved) => {
          setName(saved.profile.name);
          setOpen(false);
          toast.success(t("settings.saved"));
        },
        onError: (error) =>
          toast.error(t("settings.failed"), { description: message(error, t("common.tryAgain")) }),
      },
    );
  }

  function patchPref(key: keyof NotificationPrefs, value: boolean) {
    if (!prefs) return;
    update.mutate(
      { prefs: { [key]: value } },
      {
        onError: (error) =>
          toast.error(t("settings.failed"), { description: message(error, t("common.tryAgain")) }),
      },
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold tracking-tight">{currentName}</p>
            <div className="mt-2 space-y-1.5">
              {phone ? (
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                  className="flex items-center gap-1.5 truncate text-sm text-muted-foreground hover:text-foreground"
                >
                  <Phone className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{phone}</span>
                </a>
              ) : (
                <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                  <Phone className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">—</span>
                </p>
              )}
              {telegram ? (
                <a
                  href={`https://t.me/${telegram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center gap-1.5 truncate text-sm text-muted-foreground hover:text-foreground"
                >
                  <Send className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">@{telegram.replace(/^@/, "")}</span>
                </a>
              ) : null}
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 rounded-xl"
            onClick={() => {
              setName(currentName);
              setOpen(true);
            }}
          >
            <Pencil className="size-3.5" aria-hidden />
            <T k="common.edit" />
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <p className="mb-3 text-sm font-medium">
          <T k="settings.notifications" />
        </p>
        {settings.isPending ? (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            <T k="common.loading" />
          </div>
        ) : prefs ? (
          <ul className="divide-y divide-border/60">
            {prefRows.map((row) => (
              <li
                key={row.key}
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{t(row.labelKey)}</p>
                  <p className="text-xs text-muted-foreground">{t(row.hintKey)}</p>
                </div>
                <Toggle
                  checked={prefs[row.key]}
                  label={t(row.labelKey)}
                  disabled={update.isPending}
                  onChange={(value) => patchPref(row.key, value)}
                />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="max-w-[400px]">
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle>
                <T k="settings.details" />
              </SheetTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                <T k="settings.detailsBody" />
              </p>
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

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
            <div className="space-y-2">
              <Label htmlFor="account-name">
                <T k="settings.displayName" />
              </Label>
              <Input
                id="account-name"
                value={name}
                maxLength={64}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("settings.displayName")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-phone">
                <T k="common.phone" />
              </Label>
              <Input id="account-phone" value={phone} readOnly disabled className="bg-muted/40" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                <T k="settings.phoneHint" />
              </p>
            </div>

            {telegram ? (
              <div className="space-y-2">
                <Label>Telegram</Label>
                <a
                  href={`https://t.me/${telegram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex h-10 items-center rounded-xl border border-input bg-muted/40 px-3 text-sm text-muted-foreground hover:text-foreground"
                >
                  @{telegram.replace(/^@/, "")}
                </a>
              </div>
            ) : null}
          </div>

          <SheetFooter>
            <Button
              type="button"
              className="h-11 w-full rounded-xl"
              onClick={saveName}
              disabled={update.isPending || !name.trim()}
            >
              {update.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              <T k="settings.save" />
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
