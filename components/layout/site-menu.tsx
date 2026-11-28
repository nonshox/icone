"use client";

import {
  BriefcaseBusiness,
  ChevronDown,
  CircleHelp,
  Compass,
  Globe,
  Menu,
  Moon,
  Palette,
  Scale,
  Send,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Logo } from "@/components/brand/logo";
import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";

const sectionIcons = {
  "nav.discover": Compass,
  "customer.eyebrow": UserRound,
  "nav.forBarbers": BriefcaseBusiness,
  "nav.admin": ShieldCheck,
  "nav.help": CircleHelp,
  "nav.legal": Scale,
  "nav.telegram": Send,
} as const;

const languages: Array<{ value: Locale; short: string; name: string }> = [
  { value: "uz", short: "UZ", name: "O'zbekcha" },
  { value: "ru", short: "RU", name: "Русский" },
  { value: "en", short: "EN", name: "English" },
];

/** Compact language control that lives in the navbar on every viewport. */
export function LocaleControl() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const current = languages.find((option) => option.value === locale) ?? languages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("nav.language")}
            className="h-9 gap-1 px-2 text-xs font-medium"
          />
        }
      >
        <Globe className="size-4" aria-hidden />
        <span>{current.short}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel>{t("nav.language")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => setLocale(value as Locale)}
        >
          {languages.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="gap-2">
              <span className="font-medium">{option.short}</span>
              <span className="text-muted-foreground">{option.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Theme icon button. The two icons are swapped by the `.dark` class so the
 *  button never renders different markup on the server and the client. */
export function ThemeControl() {
  const t = useT();
  const { setTheme, resolvedTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t("nav.theme")}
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
  const admin = me.data?.profile.role === "admin";
  const roleKey = admin ? "nav.admin" : professional ? "nav.workspace" : "nav.customer";
  return { me, professional, admin, roleKey };
}

/**
 * Role-aware, collapsible link groups shared by the desktop sheet and the
 * mobile More sheet. Customers never see workspace or admin destinations.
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
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-1">
      {sections.map((section) => {
        const Icon = sectionIcons[section.title as keyof typeof sectionIcons] ?? Compass;
        const expanded = collapsed[section.title] !== true;
        const headingId = `menu-group-${section.title.replace(/\./g, "-")}`;
        const listId = `${headingId}-links`;

        return (
          <section key={section.title} aria-labelledby={headingId}>
            <button
              type="button"
              id={headingId}
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() =>
                setCollapsed((state) => ({
                  ...state,
                  [section.title]: expanded,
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
                  expanded && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            <ul
              id={listId}
              hidden={!expanded}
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
 *  asks the visitor to act; theme and language stay in the navbar. */
export function MenuFooterActions({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const { me, professional, admin } = useMenuRole();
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
      <Button
        render={<Link href="/sign-in" onClick={onNavigate} />}
        variant="outline"
        size="lg"
        className="w-full border-border bg-background text-foreground"
      >
        {t("nav.signIn")}
      </Button>
      {me.isPending ? (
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
      )}
    </>
  );
}

/** Scrollable sheet body: role badge, grouped links and the appearance hint.
 *  Shared by the desktop menu sheet and the mobile More sheet. */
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
      <MenuSections pathname={pathname} onNavigate={onNavigate} />

      <Separator className="my-4" />

      {/* Theme and language controls live in the navbar; this row only points there. */}
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
        <Palette className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-medium">
            <T k="nav.appearance" />
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            <T k="nav.appearanceHint" />
          </p>
        </div>
      </div>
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
