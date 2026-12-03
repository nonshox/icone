/** Keep the landing search URL intentionally small; filters live on /book. */
export function bookPath(query: string): string {
  const params = new URLSearchParams();
  const normalized = query.trim();
  if (normalized) params.set("q", normalized);

  const search = params.toString();
  return search ? `/book?${search}` : "/book";
}
