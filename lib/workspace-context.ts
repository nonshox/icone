import "server-only";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { getActor, type Actor } from "./domain/access";
import type { BarberRow } from "./domain/professional";
import { WORKSPACE_COOKIE, findWorkspace, workspaceHref, workspaceKey } from "./workspace";

export type WorkspaceShell = {
  actor: Actor;
  workspace: BarberRow;
};

/**
 * Resolve the private workspace shell from the authenticated account's saved
 * preference. The URL never carries the workspace; `getActor()` has already
 * validated the preference against the account's own workspaces and skipped
 * suspended ones.
 */
export const getWorkspaceShell = cache(async (): Promise<WorkspaceShell> => {
  const actor = await getActor();
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent("/workspace")}`);
  if (!actor.barber) redirect("/account");
  return { actor, workspace: actor.barber };
});

/**
 * Replace a stale workspace preference (deleted, unlinked, suspended or
 * foreign) with the workspace the request actually resolved to. Runs only on
 * the stable workspace page, after legacy handling, so it can preserve the tab.
 */
export async function normalizeWorkspacePreference(nextPath: string): Promise<void> {
  const { workspace } = await getWorkspaceShell();
  const raw = (await cookies()).get(WORKSPACE_COOKIE)?.value ?? "";
  if (!raw) return;

  const key = workspaceKey(workspace);
  if (raw === key || raw === workspace.id) return;

  redirect(
    `/api/workspace/select?workspace=${encodeURIComponent(key)}&next=${encodeURIComponent(nextPath)}`,
  );
}

/** Destination for legacy entry points that still point at a workspace page. */
export async function workspaceHome(suffix = ""): Promise<string> {
  const actor = await getActor();
  if (!actor?.barber) return "/account";
  return workspaceHref(suffix);
}

/**
 * Shared entry work for every independent workspace page:
 * resolve the shell, honor `?legacy=<slug>` from the proxy, then normalize a
 * stale saved workspace. `path` is the page's own stable path.
 */
export async function prepareWorkspacePage(input: {
  legacy?: string;
  path: string;
}): Promise<WorkspaceShell> {
  const shell = await getWorkspaceShell();

  if (input.legacy) {
    const requested = findWorkspace(shell.actor.workspaces, input.legacy);
    if (!requested) notFound();
    if (requested.state === "suspended") redirect(input.path);
    redirect(
      `/api/workspace/select?workspace=${encodeURIComponent(
        requested.slug || requested.id,
      )}&next=${encodeURIComponent(input.path)}`,
    );
  }

  await normalizeWorkspacePreference(input.path);
  return shell;
}
