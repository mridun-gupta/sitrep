/** Case-insensitive substring match; `a|b` matches either term. */
export function matchesQuery(q: string | undefined, ...fields: (string | undefined)[]): boolean {
  const terms = (q ?? '').toLowerCase().split('|').map((t) => t.trim()).filter(Boolean);
  if (!terms.length) return true;
  const haystack = fields.filter(Boolean).join('\n').toLowerCase();
  return terms.some((t) => haystack.includes(t));
}
