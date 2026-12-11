import { BarberPortfolio } from "@/components/barber/barber-portfolio";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspacePortfolioPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage
      path="/workspace/portfolio"
      searchParams={searchParams}
      titleKey="workspace.nav.portfolio"
      descriptionKey="work.portfolio.hint"
    >
      {() => <BarberPortfolio />}
    </WorkspacePage>
  );
}
