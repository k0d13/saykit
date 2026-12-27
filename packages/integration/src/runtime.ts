/** Remembers whole numbers below 1024, as `Intl` is slow and most counts are small. */
export function rememberCounts(format: (value: number | bigint) => string) {
  const counts: string[] = [];
  return (value: number | bigint) => {
    // False for fractions, bigints, `-0` and anything out of range
    if (!Object.is(value, Number(value) & 1023)) return format(value);
    return (counts[value as number] ??= format(value));
  };
}

/** The likely script of a locale, or `undefined` for a bad tag or a runtime without `Intl.Locale`. */
export function likelyScript(locale: string) {
  try {
    return new Intl.Locale(locale).maximize().script;
  } catch {
    return undefined;
  }
}

/**
 * Read a value as a number, keeping a bigint a bigint. A wrapper is unwrapped and a numeric string
 * is read, so `'3'` formats as 3. Anything else is `NaN`.
 */
export function toNumeric(value: unknown): number | bigint {
  const raw = value?.valueOf();
  if (typeof raw === 'bigint') return raw;
  // `Number` reads both as 0
  return raw === null || raw === '' ? Number.NaN : Number(raw);
}

/** Read a `Date`, a timestamp or a date string as a timestamp. Anything else is `NaN`. */
export function toTime(value: unknown): number {
  const raw = value?.valueOf();
  return typeof raw === 'number' || typeof raw === 'string' ? new Date(raw).getTime() : Number.NaN;
}
