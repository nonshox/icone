"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { becomeBarberCta, visibleNavSections } from "@/lib/navigation";
import { useLocaleStore, type Locale } from "@/lib/store/locale";
import { useModeStore } from "@/lib/store/mode";
import { cn } from "@/lib/utils";

const languages: Array<{ value: Locale; short: string }> = [
  { value: "uz", short: "UZ" },
  { value: "ru", short: "RU" },
  { value: "en", short: "EN" },
];

/** Client-only snapshot guard: SSR and hydration both render `false`, then the
 *  real theme is applied after mount without a hydration mismatch. */
const subscribe = () => () => {};
const isClient = () => true;
const isServer = () => false;

/** Theme icon button. The two icons are swapped by the `.dark` class so the
 *  button never renders different markup on the server and the client. */
export function ThemeControl() {
  const t = useT();
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, isClient, isServer);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t("nav.theme")}
      aria-pressed={mounted && resolvedTheme === "dark"}
      className="size-9"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
    </Button>
  );
}

function useMenuRole() {
  const me = useMe();
  const professional = Boolean(me.data?.professional);
  const admin = me.data?.profile?.role === "admin";
  const roleKey = admin ? "nav.admin" : professional ? "nav.workspace" : "nav.customer";
  return { me, professional, admin, roleKey };
}

/**
 * Language picker that lives in the menu sheet. Plain buttons avoid a second
 * overlay inside the dialog; the store is the single source of truth and the
 * HTML language attribute follows every choice.
 */
function LanguageSelector() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);

  return (
    <div className="flex items-center justify-between gap-3 px-2 py-2">
      <span className="text-sm text-muted-foreground"><T k="nav.language" /></span>
      <div role="group" aria-label={t("nav.language")} className="flex gap-1">
        {languages.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={locale === option.value}
            onClick={() => setLocale(option.value)}
            className={cn(
              "rounded-md px-2 py-1 text-xs font-medium transition-colors",
              locale === option.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.short}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Minimal role-aware navigation. Flat, quiet links; no heavy icons or boxes.
 */
export function MenuSections({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const { professional, admin } = useMenuRole();
  const sections = visibleNavSections({ professional, admin });

  return (
    <div className="space-y-5">
      {sections.map((section) => (
        <section key={section.title} aria-label={t(section.title)} className="space-y-1">
          <p className="px-2 text-[11px] font-medium tracking-wide text-muted-foreground/80 uppercase">
            <T k={section.title} />
          </p>
          <ul className="space-y-0.5">
            {section.links.map((link) => {
              const path = link.href.split("?")[0];
              const active = !link.external && !link.href.includes("?") && pathname === path;
              const className = cn(
                "block rounded-lg px-2 py-2 text-sm transition-colors",
                active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              );
              return (
                <li key={link.href}>
                  {link.external ? (
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>{t(link.label)}</a>
                  ) : (
                    <Link href={link.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={className}>{t(link.label)}</Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Neutral sign-in plus one role-aware CTA. This is the only place the sheet
 *  asks the visitor to act; theme stays in the navbar, language in this sheet. */
export function MenuFooterActions({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const { me, professional, admin } = useMenuRole();
  // A professional already has the Workplace row in the menu above.
  const showCta = admin || !professional;
  const customerCta = !professional && !admin;
  const ctaHref = admin
    ? "/admin"
    : professional
      ? "/barber"
      : becomeBarberCta.href;
  const ctaLabel = admin
    ? "nav.admin"
    : professional
      ? "nav.workspace"
      : becomeBarberCta.label;

  return (
    <>
      {me.data?.user ? null : (
        <Button
          render={<Link href="/sign-in" onClick={onNavigate} />}
          variant="outline"
          size="lg"
          className="w-full border-border bg-background text-foreground"
        >
          {t("nav.signIn")}
        </Button>
      )}
      {showCta &&
        (me.isPending ? (
          <div className="h-9 animate-pulse rounded-lg bg-muted" aria-hidden />
        ) : (
          <Button
            render={<Link href={ctaHref} onClick={onNavigate} className="w-full" />}
            size="lg"
            className={cn(
              "w-full",
              customerCta
                ? "bg-primary text-primary-foreground hover:bg-primary/90"
                : "bg-foreground text-background hover:bg-foreground/90",
            )}
          >
            {t(ctaLabel)}
          </Button>
        ))}
    </>
  );
}

function ModeSwitcher({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  const t = useT();
  const { professional, admin } = useMenuRole();
  const setMode = useModeStore((s) => s.setMode);
  if (!professional || admin) return null;

  const inWorkspace = pathname === "/barber" || pathname.startsWith("/barber/");

  return (
    <div className="px-2 pb-3">
      <div role="group" aria-label={t("nav.chooseMode")} className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        <Link
          href="/account"
          onClick={() => { setMode("customer"); onNavigate(); }}
          aria-current={!inWorkspace ? "page" : undefined}
          className={cn(
            "rounded-md px-2 py-1.5 text-center text-xs font-medium transition-colors",
            !inWorkspace ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <T k="nav.customerMode" />
        </Link>
        <Link
          href="/barber"
          onClick={() => { setMode("barber"); onNavigate(); }}
          aria-current={inWorkspace ? "page" : undefined}
          className={cn(
            "rounded-md px-2 py-1.5 text-center text-xs font-medium transition-colors",
            inWorkspace ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <T k="nav.professionalMode" />
        </Link>
      </div>
    </div>
  );
}

/** Minimal menu body. */
export function MenuSheetBody({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
      <ModeSwitcher pathname={pathname} onNavigate={onNavigate} />
      <MenuSections key={pathname} pathname={pathname} onNavigate={onNavigate} />
      <div className="my-4 border-t border-border" />
      <LanguageSelector />
    </div>
  );
}

/** Menu trigger in the navbar; opens the shared right-side sheet. */
export function SiteMenu() {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("nav.openMenu")}
            className="h-9 gap-1.5 px-2.5 font-normal"
          />
        }
      >
        <Menu className="size-4" aria-hidden />
        <span className="hidden sm:inline">{t("nav.menu")}</span>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <Logo showName />
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("nav.closeMenu")}
                className="size-8"
              />
            }
          >
            <X className="size-4" aria-hidden />
          </SheetClose>
        </SheetHeader>
        <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>

        <MenuSheetBody pathname={pathname} onNavigate={() => setOpen(false)} />

        <SheetFooter>
          <MenuFooterActions onNavigate={() => setOpen(false)} />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
