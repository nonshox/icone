"use client";

import {
  Check,
  CircleUserRound,
  LifeBuoy,
  LogOut,
  Moon,
  Settings,
  Sun,
  Users,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, type ComponentType, type ReactNode } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMe } from "@/lib/api/queries";
import { keys } from "@/lib/api/query-keys";
import { api } from "@/lib/api/client";
import type { MeResponse } from "@/lib/api/session-queries";
import { useSignOut } from "@/lib/client/sign-out";
import { useHydrated } from "@/lib/client/use-hydrated";
import { useT } from "@/lib/i18n/use-t";
import {
  authorizedContexts,
  contextWorkspace,
  type ContextWorkspace,
} from "@/lib/navigation-context";
import { useLocaleStore, type Locale } from "@/lib/store/locale";
import { cn } from "@/lib/utils";
import {
  contextFromPath,
  contextHome,
  effectiveContext,
  workspaceHref,
  type AppContext,
} from "@/lib/workspace";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

type RoleLink = { href: string; icon: Icon; labelKey: string };

function ChoiceButton({
  active,
  label,
  disabled,
  onClick,
  className,
  children,
}: {
  active: boolean;
  label?: string;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

function LanguageRow() {
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const options: Locale[] = ["uz", "ru", "en"];
  const names: Record<Locale, string> = { uz: "O‘zbekcha", ru: "Русский", en: "English" };

  return (
    <div className="flex gap-1 px-0.5">
      {options.map((option) => (
        <ChoiceButton
          key={option}
          active={locale === option}
          label={names[option]}
          onClick={() => setLocale(option)}
          className="h-8 flex-1"
        >
          {option.toUpperCase()}
        </ChoiceButton>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useT();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t("nav.theme")}
      className="size-9 shrink-0 rounded-xl"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
    </Button>
  );
}

function MenuLink({
  href,
  icon: IconComponent,
  active,
  children,
}: {
  href: string;
  icon: Icon;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <DropdownMenuItem
      render={<Link href={href} aria-current={active ? "page" : undefined} />}
      className="gap-2"
    >
      <IconComponent className="size-4 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {active ? <Check className="size-3.5 shrink-0 text-primary" aria-hidden /> : null}
    </DropdownMenuItem>
  );
}

function Avatar({ name }: { name: string }) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "i";

  return (
    <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-[12px] font-semibold text-secondary-foreground ring-1 ring-border/60">
      {initial}
    </span>
  );
}

/**
 * One profile menu for every context.
 *
 * Context buttons change the interface in place (no redirect); the cookie they
 * persist is validated server-side and never grants access. Workspaces come
 * from `/api/me`, which the server builds from the account's own rows.
 */
export function ProfileMenu() {
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const me = useMe();
  const mounted = useHydrated();
  const { signOut, pending } = useSignOut();
  const queryClient = useQueryClient();

  const selectContext = useMutation({
    mutationFn: (context: AppContext) =>
      api<{
        ok: true;
        context: AppContext;
        workspace: { id: string; slug: string; name: string } | null;
      }>("/api/context/select", {
        method: "POST",
        body: JSON.stringify({ context }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData<MeResponse>(keys.me, (old) =>
        old
          ? {
              ...old,
              context: data.context,
              home: contextHome(data.context),
              activeWorkspace: data.workspace ?? old.activeWorkspace,
            }
          : old,
      );
    },
    onError: (error) =>
      toast.error(message(error, t("work.toast.failed"))),
  });

  const selectWorkspace = useMutation({
    mutationFn: (workspace: ContextWorkspace) =>
      api<{ ok: true; workspace: { id: string; slug: string; name: string } }>(
        "/api/workspace/select",
        {
          method: "POST",
          body: JSON.stringify({ workspace: workspace.slug || workspace.id }),
        },
      ),
    onSuccess: () => {
      queryClient.clear();
      router.refresh();
    },
    onError: (error) =>
      toast.error(message(error, t("work.toast.failed"))),
  });

  useEffect(() => {
    const routeContext = contextFromPath(pathname);
    if (!routeContext) return;
    queryClient.setQueryData<MeResponse>(keys.me, (old) =>
      old && old.context !== routeContext
        ? { ...old, context: routeContext, home: contextHome(routeContext) }
        : old,
    );
  }, [pathname, queryClient]);

  if (!mounted || me.isPending) {
    return <div className="size-8 animate-pulse rounded-full bg-secondary" aria-hidden />;
  }

  const user = me.data?.user ?? null;
  if (!user) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("nav.signIn")}
              className="rounded-full"
            />
          }
        >
          <UserRound className="size-4" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <T k="nav.language" />
            </DropdownMenuLabel>
            <LanguageRow />
          </DropdownMenuGroup>
          <div className="mt-1 flex items-center gap-1.5 px-0.5">
            <ThemeToggle />
            <Link
              href="/sign-in"
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <UserRound className="size-3.5" aria-hidden />
              <T k="nav.signIn" />
            </Link>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const name = me.data?.profile?.name || user.name || "Member";
  const workspaces = me.data?.workspaces ?? [];
  const admin = me.data?.capabilities?.includes("admin") === true;
  const mode = effectiveContext(pathname, me.data?.context);
  const activeWorkspace = contextWorkspace(workspaces, me.data?.activeWorkspace?.slug);
  const selectable = workspaces.filter((workspace) => workspace.state !== "suspended");
  const contexts = authorizedContexts({ workspaces, admin });
  const showSwitcher = contexts.length > 1;

  const roleLinks: Record<AppContext, RoleLink[]> = {
    customer: [{ href: "/account", icon: CircleUserRound, labelKey: "nav.account" }],
    barber: activeWorkspace
      ? [
          { href: workspaceHref("/settings"), icon: Settings, labelKey: "workspace.nav.settings" },
          { href: workspaceHref("/customers"), icon: Users, labelKey: "workspace.nav.customers" },
        ]
      : [],
    admin: [
      { href: "/admin/support", icon: LifeBuoy, labelKey: "admin.nav.support" },
      { href: "/admin/settings", icon: Settings, labelKey: "admin.nav.settings" },
    ],
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("profile.open")}
            className="rounded-full"
          />
        }
      >
        <Avatar name={name} />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="max-h-[78vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        {showSwitcher ? (
          <DropdownMenuGroup className="rounded-xl bg-secondary/40 p-1.5">
            <DropdownMenuLabel className="px-1.5 pt-0.5">
              <T k="profile.context" />
            </DropdownMenuLabel>
            <div className="flex gap-1 px-0.5">
              {contexts.map((context) => (
                <ChoiceButton
                  key={context}
                  active={mode === context}
                  disabled={selectContext.isPending}
                  onClick={() => selectContext.mutate(context)}
                  className="h-8 flex-1"
                >
                  {t(`profile.${context}`)}
                </ChoiceButton>
              ))}
            </div>

            {mode === "barber" && selectable.length > 1 ? (
              <div className="mt-1 flex flex-wrap gap-1 px-0.5">
                {selectable.map((workspace) => (
                  <ChoiceButton
                    key={workspace.id}
                    active={activeWorkspace?.id === workspace.id}
                    disabled={selectWorkspace.isPending}
                    onClick={() => selectWorkspace.mutate(workspace)}
                  >
                    {workspace.name || workspace.slug || workspace.id}
                  </ChoiceButton>
                ))}
              </div>
            ) : null}
          </DropdownMenuGroup>
        ) : null}

        {roleLinks[mode].length > 0 ? (
          <DropdownMenuGroup className={showSwitcher ? "mt-1" : undefined}>
            {roleLinks[mode].map(({ href, icon, labelKey }) => (
              <MenuLink
                key={href}
                href={href}
                icon={icon}
                active={pathname === href || pathname.startsWith(`${href}/`)}
              >
                <T k={labelKey} />
              </MenuLink>
            ))}
          </DropdownMenuGroup>
        ) : null}

        <DropdownMenuGroup className="mt-1 rounded-xl bg-secondary/40 p-1.5">
          <DropdownMenuLabel className="px-1.5 pt-0.5">
            <T k="nav.language" />
          </DropdownMenuLabel>
          <LanguageRow />
        </DropdownMenuGroup>

        <div className="mt-1.5 flex items-center gap-1.5 px-0.5">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={pending}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-destructive/10 px-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/20 disabled:opacity-50"
          >
            <LogOut className="size-3.5" aria-hidden />
            <T k="nav.signOut" />
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
