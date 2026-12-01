const COOKIE_NAME = "icone_location";
const MAX_AGE = 60 * 60 * 24 * 365;
const listeners = new Set<() => void>();

export type LocationPreference = {
  city: string;
  district: string;
};

let cachedValue: LocationPreference | null = null;
let cachedCookie: string | null | undefined;

function cookieSuffix(): string {
  return `; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function readLocationPreference(): LocationPreference | null {
  if (typeof document === "undefined") return null;

  const entry = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
  const encoded = entry ? entry.slice(COOKIE_NAME.length + 1) : null;
  if (encoded === cachedCookie) return cachedValue;
  cachedCookie = encoded;
  cachedValue = null;
  if (!encoded) return cachedValue;

  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(encoded));
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (typeof value.city !== "string" || typeof value.district !== "string") {
      return null;
    }
    cachedValue = { city: value.city, district: value.district };
    return cachedValue;
  } catch {
    return null;
  }
}

export function subscribeLocationPreference(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function saveLocationPreference(city: string, district: string): void {
  if (typeof document === "undefined") return;
  if (!city && !district) {
    document.cookie = `${COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
  } else {
    const value = encodeURIComponent(JSON.stringify({ city, district }));
    document.cookie = `${COOKIE_NAME}=${value}${cookieSuffix()}`;
  }

  readLocationPreference();
  for (const listener of listeners) listener();
}
