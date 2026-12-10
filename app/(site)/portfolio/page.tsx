import { redirect } from "next/navigation";

import { workspaceHome } from "@/lib/workspace-context";

export default async function PortfolioPage() {
  redirect(await workspaceHome("/portfolio"));
}
