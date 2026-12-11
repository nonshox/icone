"use client";

import { Loader2, Search, X } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import {
  useAdminBarbers,
  useAdminUsers,
  useLinkBarberUser,
  useSetUserRole,
  useSetUserStatus,
  useUnlinkBarberUser,
  type AdminBarber,
  type AdminUser,
} from "@/lib/api/admin-queries";
import { useProfile } from "@/lib/api/queries";
import type { Role } from "@/lib/domain/types";

import { Empty, FormError, LoadingRows, Section, message } from "./admin-ui";

export function UsersView() {
  const t = useT();
  const list = useAdminUsers();
  const chairs = useAdminBarbers();
  const me = useProfile();
  const setRole = useSetUserRole();
  const link = useLinkBarberUser();
  const setStatus = useSetUserStatus();
  const unlink = useUnlinkBarberUser();

  const [search, setSearch] = useState("");
  const [role, setRoleFilter] = useState("all");
  const [state, setStateFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const users = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (list.data ?? []).filter((user) => {
      if (role !== "all" && user.role !== role) return false;
      if (state !== "all" && user.state !== state) return false;
      if (!term) return true;
      return [user.name, user.phone, user.id].some((field) => field.toLowerCase().includes(term));
    });
  }, [list.data, search, role, state]);

  /** The chair list is the source of truth for account links. */
  const chairsByUser = new Map<string, AdminBarber[]>();
  for (const chair of chairs.data ?? []) {
    if (!chair.user) continue;
    const owned = chairsByUser.get(chair.user) ?? [];
    owned.push(chair);
    chairsByUser.set(chair.user, owned);
  }

  const busy = setRole.isPending || link.isPending || setStatus.isPending || unlink.isPending;
  const error =
    errorText ??
    (list.error ? message(list.error, t("admin.loadError")) : null) ??
    (chairs.error ? message(chairs.error, t("admin.loadError")) : null);

  function changeRole(user: AdminUser, next: string) {
    if (next === user.role) return;
    if (me.data?.id === user.id) {
      toast.error(t("admin.saveError"));
      return;
    }
    if (!window.confirm(t("admin.roleConfirm"))) return;
    setErrorText(null);
    setRole.mutate(
      { userId: user.id, role: next as Role },
      {
        onSuccess: () => toast.success(t("admin.roleUpdated")),
        onError: (cause) => {
          const text = message(cause, t("admin.saveError"));
          setErrorText(text);
          toast.error(text);
        },
      },
    );
  }

  function onChairError(cause: unknown) {
    const text = cause instanceof Error ? cause.message : t("admin.saveError");
    setErrorText(text);
    toast.error(t("admin.saveError"), { description: text });
  }

  function linkChair(user: AdminUser, next: string) {
    if (!next || next === "none") return;
    const chair = (chairs.data ?? []).find((item) => item.id === next);
    if (!chair) return;

    const transfer = Boolean(chair.user && chair.user !== user.id);
    if (
      transfer &&
      !window.confirm(t("admin.chairReassignConfirm").replace("{name}", chair.name))
    ) {
      return;
    }

    setErrorText(null);
    link.mutate(
      { userId: user.id, barber: next, reassign: transfer },
      { onSuccess: () => toast.success(t("admin.chairUpdated")), onError: onChairError },
    );
  }

  function unlinkChair(chair: AdminBarber) {
    if (!window.confirm(t("admin.chairUnlinkConfirm").replace("{name}", chair.name))) return;
    setErrorText(null);
    unlink.mutate(chair.id, {
      onSuccess: () => toast.success(t("admin.chairUpdated")),
      onError: onChairError,
    });
  }

  function toggleStatus(user: AdminUser) {
    if (me.data?.id === user.id) {
      toast.error(t("admin.selfStatusError"));
      return;
    }
    const suspending = user.state === "active";
    const question = suspending
      ? t("admin.confirmSuspend").replace("{name}", user.name || user.phone)
      : t("admin.confirmReactivate").replace("{name}", user.name || user.phone);
    if (!window.confirm(question)) return;

    setErrorText(null);
    setStatus.mutate(
      { userId: user.id, active: !suspending },
      {
        onSuccess: () =>
          toast.success(suspending ? t("admin.accountSuspended") : t("admin.accountReactivated")),
        onError: (cause) => {
          const text = message(cause, t("admin.saveError"));
          setErrorText(text);
          toast.error(text);
        },
      },
    );
  }

  return (
    <Section title={<T k="admin.users.title" />}>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="user-search">
            <T k="common.search" />
          </Label>
          <div className="relative">
            <Search className="absolute left-2 top-2.5 size-4 text-muted-foreground" aria-hidden />
            <Input
              id="user-search"
              value={search}
              placeholder={t("admin.searchHint")}
              className="pl-8"
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-role-filter">
            <T k="admin.role" />
          </Label>
          <Select value={role} onValueChange={(value) => setRoleFilter(String(value))}>
            <SelectTrigger id="user-role-filter" className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <T k="admin.allRoles" />
              </SelectItem>
              <SelectItem value="client">
                <T k="admin.clients" />
              </SelectItem>
              <SelectItem value="barber">
                <T k="admin.barberAccounts" />
              </SelectItem>
              <SelectItem value="admin">
                <T k="admin.adminAccounts" />
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="user-status-filter">
            <T k="common.status" />
          </Label>
          <Select value={state} onValueChange={(value) => setStateFilter(String(value))}>
            <SelectTrigger id="user-status-filter" className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <T k="admin.allAccounts" />
              </SelectItem>
              <SelectItem value="active">
                <T k="admin.active" />
              </SelectItem>
              <SelectItem value="suspended">
                <T k="admin.suspended" />
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <FormError text={error} />

      {list.isPending ? (
        <LoadingRows />
      ) : users.length === 0 ? (
        <Empty>
          <T k="admin.emptyFilter" />
        </Empty>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <T k="common.member" />
                </TableHead>
                <TableHead>
                  <T k="admin.role" />
                </TableHead>
                <TableHead>
                  <T k="admin.chair" />
                </TableHead>
                <TableHead>
                  <T k="common.status" />
                </TableHead>
                <TableHead className="text-right">
                  <T k="admin.actions" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <Fragment key={user.id}>
                  <TableRow>
                    <TableCell>
                      <p className="font-medium">{user.name || user.phone || "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {user.phone || user.id.slice(0, 8)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={user.role}
                        disabled={busy || me.data?.id === user.id}
                        onValueChange={(value) => changeRole(user, String(value))}
                      >
                        <SelectTrigger
                          aria-label={`${t("admin.role")}: ${user.name || user.phone}`}
                          className="h-9 w-28"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="client">
                            <T k="admin.clients" />
                          </SelectItem>
                          <SelectItem value="barber">
                            <T k="admin.barberAccounts" />
                          </SelectItem>
                          <SelectItem value="admin">
                            <T k="admin.adminAccounts" />
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="align-top">
                      {chairs.isPending ? (
                        <Loader2
                          className="size-4 animate-spin text-muted-foreground"
                          aria-hidden
                        />
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {(chairsByUser.get(user.id) ?? []).length === 0 ? (
                              <span className="text-xs text-muted-foreground">
                                <T k="admin.noChair" />
                              </span>
                            ) : (
                              (chairsByUser.get(user.id) ?? []).map((chair) => (
                                <span
                                  key={chair.id}
                                  className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
                                >
                                  <span className="max-w-28 truncate">{chair.name}</span>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => unlinkChair(chair)}
                                    aria-label={`${t("admin.unlinkChair")}: ${chair.name}`}
                                    className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-50"
                                  >
                                    <X className="size-3" aria-hidden />
                                  </button>
                                </span>
                              ))
                            )}
                          </div>
                          <Select
                            value="none"
                            disabled={busy}
                            onValueChange={(value) => linkChair(user, String(value))}
                          >
                            <SelectTrigger
                              aria-label={`${t("admin.linkChair")}: ${user.name || user.phone}`}
                              className="h-8 w-44"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">
                                <T k="admin.linkChair" />
                              </SelectItem>
                              {(chairs.data ?? []).map((chair) => (
                                <SelectItem key={chair.id} value={chair.id}>
                                  {chair.name}
                                  {chair.user && chair.user !== user.id
                                    ? ` · ${t("admin.linkedElsewhere")}`
                                    : ""}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.state === "active" ? "secondary" : "destructive"}>
                        {user.state === "active" ? t("admin.active") : t("admin.suspended")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => setOpenId(openId === user.id ? null : user.id)}
                        >
                          {openId === user.id ? <T k="common.close" /> : <T k="admin.details" />}
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={busy || me.data?.id === user.id}
                          onClick={() => toggleStatus(user)}
                        >
                          {setStatus.isPending ? (
                            <Loader2 className="size-3 animate-spin" aria-hidden />
                          ) : null}
                          {user.state === "active" ? (
                            <T k="admin.suspend" />
                          ) : (
                            <T k="admin.reactivate" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {openId === user.id ? (
                    <TableRow>
                      <TableCell colSpan={5}>
                        <dl className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-2">
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              <T k="common.phone" />
                            </dt>
                            <dd>{user.phone || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              <T k="admin.joined" />
                            </dt>
                            <dd>{user.created ? user.created.slice(0, 10) : "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              <T k="admin.accountId" />
                            </dt>
                            <dd className="font-mono text-xs">{user.id}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              <T k="admin.language" />
                            </dt>
                            <dd>{user.locale || "—"}</dd>
                          </div>
                        </dl>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Section>
  );
}
