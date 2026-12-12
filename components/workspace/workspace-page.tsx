import { Suspense, type ReactNode } from "react";

import { T } from "@/components/i18n/t";
import { PageHeader } from "@/components/layout/page-header";
import { PageMain } from "@/components/layout/page-main";
import { prepareWorkspacePage } from "@/lib/workspace-context";

function WorkspaceSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="h-10 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-40 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

async function WorkspaceGate({
  path,
  searchParams,
  children,
}: {
  path: string;
  searchParams: Promise<{ legacy?: string }>;
  children: (workspace: Awaited<ReturnType<typeof prepareWorkspacePage>>["workspace"]) => ReactNode;
}) {
  // Both the URL data and the session read happen here, inside the page's own
  // Suspense boundary (below the shared layout), so navigations stay instant.
  const { legacy } = await searchParams;
  const { workspace } = await prepareWorkspacePage({ legacy, path });

  return <>{children(workspace)}</>;
}

/**
 * One workspace page shell. The Suspense boundary is per page, so a client
 * navigation between workspace pages can render the skeleton immediately while
 * the session and workspace resolve (Next 16 Cache Components).
 *
 * `titleKey` gives every workspace route the same page heading (an h1, not a
 * second navigation row); the section content stays responsible for its own
 * sub-headings.
 */
export function WorkspacePage({
  path,
  searchParams,
  titleKey,
  descriptionKey,
  children,
}: {
  path: string;
  searchParams: Promise<{ legacy?: string }>;
  /** Omit on pages that start directly with their content. */
  titleKey?: string;
  descriptionKey?: string;
  children: (workspace: Awaited<ReturnType<typeof prepareWorkspacePage>>["workspace"]) => ReactNode;
}) {
  return (
    <PageMain width="wide">
      <Suspense fallback={<WorkspaceSkeleton />}>
        <WorkspaceGate path={path} searchParams={searchParams}>
          {(workspace) => (
            <>
              {titleKey || descriptionKey ? (
                <PageHeader
                  title={titleKey ? <T k={titleKey} /> : undefined}
                  description={descriptionKey ? <T k={descriptionKey} /> : undefined}
                />
              ) : null}
              <div className={titleKey || descriptionKey ? "mt-6" : undefined}>
                {children(workspace)}
              </div>
            </>
          )}
        </WorkspaceGate>
      </Suspense>
    </PageMain>
  );
}
