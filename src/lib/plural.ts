/** Polska odmiana: plural(2, ['sprawa','sprawy','spraw']) → 'sprawy'. */
export function plural(n: number, forms: [string, string, string]): string {
  if (n === 1) return forms[0];
  const d = n % 10;
  const t = n % 100;
  if (d >= 2 && d <= 4 && (t < 12 || t > 14)) return forms[1];
  return forms[2];
}
