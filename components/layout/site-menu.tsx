"use client";

import {
  BriefcaseBusiness,
  ChevronDown,
  Compass,
  Globe,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, useState } from "react";

import { Logo } from "@/components/brand/logo";
import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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

const sectionIcons = {
  "customer.eyebrow": UserRound,
  "nav.forBarbers": BriefcaseBusiness,
  "nav.admin": ShieldCheck,
} as const;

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

  function choose(value: Locale) {
    setLocale(value);
  }

  return (
    <div className="rounded-lg border border-border bg-muted/40 px-3 py-3">
      <div className="flex items-center gap-2">
        <Globe className="size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-sm font-medium">
          <T k="nav.language" />
        </p>
      </div>
      <div
        role="group"
        aria-label={t("nav.language")}
        className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1"
      >
        {languages.map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={locale === option.value ? "secondary" : "ghost"}
            aria-pressed={locale === option.value}
            onClick={() => choose(option.value)}
            className="h-8 rounded-lg text-xs font-medium"
          >
            {option.short}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * Role-aware link groups shared by the desktop sheet and mobile menu. One-link
 * sections are direct rows; only the current audience group starts expanded.
 * The Telegram destination stays in the footer only, not in this menu.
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
  const inWorkspace = pathname === "/barber" || pathname.startsWith("/barber/");
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => ({
    "nav.forBarbers": inWorkspace,
    "customer.eyebrow": !inWorkspace,
  }));

  return (
    <div className="space-y-1">
      {sections.map((section) => {
        const Icon = sectionIcons[section.title as keyof typeof sectionIcons] ?? Compass;
        const [firstLink] = section.links;
        const headingId = `menu-group-${section.title.replace(/\./g, "-")}`;
        const listId = `${headingId}-links`;

        if (section.links.length === 1 && firstLink) {
          const active =
            !firstLink.external &&
            !firstLink.href.includes("?") &&
            pathname === firstLink.href.split("?")[0];
          const className = cn(
            "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm font-medium transition-colors",
            active
              ? "bg-primary/10 text-primary"
              : "text-foreground hover:bg-muted",
          );
          const row = (
            <>
              <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary">
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 truncate">{t(firstLink.label)}</span>
            </>
          );

          return firstLink.external ? (
            <a
              key={section.title}
              href={firstLink.href}
              target="_blank"
              rel="noopener noreferrer"
              className={className}
            >
              {row}
            </a>
          ) : (
            <Link
              key={section.title}
              href={firstLink.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={className}
            >
              {row}
            </Link>
          );
        }

        const isExpanded = expanded[section.title] === true;

        return (
          <section key={section.title} aria-labelledby={headingId}>
            <button
              type="button"
              id={headingId}
              aria-expanded={isExpanded}
              aria-controls={listId}
              onClick={() =>
                setExpanded((state) => ({
                  ...state,
                  [section.title]: !isExpanded,
                }))
              }
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary">
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 truncate">
                <T k={section.title} />
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-muted-foreground transition-transform",
                  isExpanded && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            <ul
              id={listId}
              hidden={!isExpanded}
              className="ml-[21px] space-y-0.5 border-l border-border py-1 pl-4"
            >
              {section.links.map((link) => {
                const path = link.href.split("?")[0];
                const active =
                  !link.external && !link.href.includes("?") && pathname === path;
                const linkClass = cn(
                  "block rounded-lg px-2 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-primary/10 font-medium text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                );

                return (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkClass}
                      >
                        {t(link.label)}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={linkClass}
                      >
                        {t(link.label)}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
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
  const linkClass =
    "flex min-h-10 items-center justify-center rounded-lg border px-2 py-2 text-center text-xs font-medium leading-tight transition-colors";

  return (
    <div className="mb-4 rounded-lg border border-border bg-muted/40 p-2">
      <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">
        <T k="nav.chooseMode" />
      </p>
      <div role="group" aria-label={t("nav.chooseMode")} className="grid grid-cols-2 gap-2">
        <Link
          href="/account"
          onClick={() => {
            setMode("customer");
            onNavigate();
          }}
          aria-current={!inWorkspace ? "page" : undefined}
          className={cn(
            linkClass,
            !inWorkspace
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border bg-card text-foreground hover:bg-muted",
          )}
        >
          <T k="nav.customerMode" />
        </Link>
        <Link
          href="/barber"
          onClick={() => {
            setMode("barber");
            onNavigate();
          }}
          aria-current={inWorkspace ? "page" : undefined}
          className={cn(
            linkClass,
            inWorkspace
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border bg-card text-foreground hover:bg-muted",
          )}
        >
          <T k="nav.professionalMode" />
        </Link>
      </div>
    </div>
  );
}

/** Scrollable sheet body: role badge, mode switch, grouped links and language. */
export function MenuSheetBody({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  const t = useT();
  const { roleKey } = useMenuRole();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
      <div className="mb-3 px-2">
        <Badge
          variant="outline"
          className="border-primary/30 bg-primary/5 text-primary"
        >
          {t(roleKey)}
        </Badge>
      </div>
      <ModeSwitcher pathname={pathname} onNavigate={onNavigate} />
      <MenuSections
        key={pathname}
        pathname={pathname}
        onNavigate={onNavigate}
      />

      <Separator className="my-4" />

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
