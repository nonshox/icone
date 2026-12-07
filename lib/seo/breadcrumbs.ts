import { dictionaries } from "@/lib/i18n/dictionaries";

const t = (k: string) => dictionaries.uz[k] ?? k;

export type Crumb = { name: string; url: string };

export function buildBreadcrumbs(pathname: string, baseUrl: string): Crumb[] {
  const home = { name: t("nav.home"), url: baseUrl };
  if (pathname === "/") return [home];

  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const segments = clean.split("/").filter(Boolean);
  const crumbs: Crumb[] = [home];
  let acc = "";

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    acc += `/${seg}`;

    const map: Record<string, string> = {
      account: t("account.title"),
      bookings: t("visits.title"),
      blog: t("blog.title"),
      blogs: t("blog.title"),
      book: t("booking.title"),
      barbers: t("booking.title"),
      services: t("nav.services"),
      help: t("help.title"),
      support: t("support.title"),
      legal: t("legal.eyebrow"),
      privacy: t("legal.privacy.title"),
      terms: t("legal.terms.title"),
      about: t("nav.about"),
      settings: t("nav.settings"),
      notifications: t("nav.inbox"),
      workspace: t("nav.workspace"),
      "barber-account": t("nav.workspace"),
      portfolio: t("work.portfolio.work"),
      "become-barber": t("apply.title"),
      admin: t("nav.admin"),
    };

    const name = map[seg] ?? seg;
    crumbs.push({ name, url: `${baseUrl}${acc}` });
  }

  return crumbs.filter((c, i) => i === 0 || c.name !== crumbs[i - 1].name);
}
