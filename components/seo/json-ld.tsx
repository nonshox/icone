type JsonLdValue = Record<string, unknown>;

/**
 * JSON for a `<script>` element. `JSON.stringify` leaves `<` intact, so a
 * user-controlled value like `</script><script>…` would end the tag and inject
 * markup; escaping `<` (and the JS line separators) keeps it inert.
 */
function serialize(item: JsonLdValue): string {
  return JSON.stringify(item)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function JsonLd({ data }: { data: JsonLdValue | JsonLdValue[] }) {
  const items = Array.isArray(data) ? data : [data];
  return (
    <>
      {items.map((item, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serialize(item) }}
        />
      ))}
    </>
  );
}
