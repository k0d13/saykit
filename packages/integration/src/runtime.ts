/** `Intl` objects, kept by kind, locale and options, since constructing one is the expensive part. */
const formatters = new Map<string, unknown>();

function memoise<T>(key: string, make: () => T) {
  let formatter = formatters.get(key) as T | undefined;
  if (formatter === undefined) formatters.set(key, (formatter = make()));
  return formatter;
}

/**
 * Remember results for whole numbers below 1000, which most counts are, as `Intl` is slow. The
 * limit bounds the memory used.
 */
function rememberCounts<T extends string>(format: (value: number | bigint) => T) {
  const counts: T[] = [];
  return (value: number | bigint) => {
    // `-0` would share a place with `0`, but is written with its sign
    if (!Number.isInteger(value) || value < 0 || value >= 1000 || Object.is(value, -0))
      return format(value);
    return (counts[value as number] ??= format(value));
  };
}

export function numberFormat(locale: string, options?: Intl.NumberFormatOptions) {
  return memoise(`n${locale}${JSON.stringify(options ?? null)}`, () => {
    const format = new Intl.NumberFormat(locale, options);
    return rememberCounts((value) => format.format(value));
  });
}

export function dateTimeFormat(locale: string, options?: Intl.DateTimeFormatOptions) {
  return memoise(
    `d${locale}${JSON.stringify(options ?? null)}`,
    () => new Intl.DateTimeFormat(locale, options),
  );
}

export function pluralRules(locale: string, type: Intl.PluralRuleType) {
  return memoise(`p${locale}${type}`, () => {
    const rules = new Intl.PluralRules(locale, { type });
    // `Intl.PluralRules` takes a number, never a bigint
    return rememberCounts((value) => rules.select(Number(value)));
  });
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
 * is read, so `'3'` formats as 3.
 */
export function toNumeric(value: unknown): number | bigint | undefined {
  const raw = typeof value === 'object' && value !== null ? value.valueOf() : value;
  if (typeof raw === 'bigint') return raw;
  if (raw === null || raw === '') return undefined;
  const number = Number(raw);
  return Number.isNaN(number) ? undefined : number;
}

/** Read a value as a date: a `Date`, an epoch offset, or anything `Date` parses. */
export function toDate(value: unknown): Date | undefined {
  let raw = value;
  if (typeof raw === 'object' && raw !== null && !(raw instanceof Date)) raw = raw.valueOf();
  if (typeof raw === 'number' || typeof raw === 'string') raw = new Date(raw);
  return raw instanceof Date && !Number.isNaN(raw.getTime()) ? raw : undefined;
}
