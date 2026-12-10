import { redirect } from "next/navigation";

import { workspaceHome } from "@/lib/workspace-context";

/**
 * Professional settings used to live here; customers were sent here by help
 * links and bounced. Now the role decides: workspace settings or account.
 */
export default async function SettingsPage() {
  redirect(await workspaceHome("/settings"));
}
