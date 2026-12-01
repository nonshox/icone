const COOKIE_NAME = "icone_location";
const MAX_AGE = 60 * 60 * 24 * 365;

export type LocationPreference = {
  city: string;
  district: string;
};

function cookieSuffix(): string {
  return `; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function readLocationPreference(): LocationPreference | null {
  if (typeof document === "undefined") return null;

  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
  if (!entry) return null;

  try {
    const parsed: unknown = JSON.parse(
      decodeURIComponent(entry.slice(COOKIE_NAME.length + 1)),
    );
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (typeof value.city !== "string" || typeof value.district !== "string") {
      return null;
    }
    return { city: value.city, district: value.district };
  } catch {
    return null;
  }
}

export function saveLocationPreference(city: string, district: string): void {
  if (typeof document === "undefined") return;
  if (!city && !district) {
    document.cookie = `${COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
    return;
  }

  const value = encodeURIComponent(JSON.stringify({ city, district }));
  document.cookie = `${COOKIE_NAME}=${value}${cookieSuffix()}`;
}
