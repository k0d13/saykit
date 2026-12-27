import { likelyScript, rememberCounts, toNumeric, toTime } from './runtime.js';

// Apart from `Kind`, as bundlers inline constants but not objects
const VALUE = 0;
const NUMBER = 1;
const DATE_TIME = 2;
const PLURAL = 3;
const ORDINAL = 4;
const SELECT = 5;
const HASH = 6;

/** The number each compiled node starts with. Part of the format, so only ever append. */
export const Kind = {
  Value: VALUE,
  Number: NUMBER,
  DateTime: DATE_TIME,
  Plural: PLURAL,
  Ordinal: ORDINAL,
  Select: SELECT,
  Hash: HASH,
} as const;

export type Kind = (typeof Kind)[keyof typeof Kind];

/**
 * A compiled message.
 *
 * The CLI compiles a catalogue to this: strings and arrays, with styles already resolved to
 * `Intl` options. It is plain JSON, so it can cross a server/client boundary.
 *
 * A node is an array starting with its {@link Kind}; an array starting with anything else is a
 * concatenation. Operands are descriptor keys, never nodes. A message with no placeholders is its
 * own string.
 */
export type Message =
  // Literal text
  | string
  // Concatenation: the parts of one message, in order
  | Message[]
  // A value from the descriptor, by key
  | [typeof Kind.Value, string]
  // A number, with its `Intl` options and a multiplier `Intl` has no option for
  | [typeof Kind.Number, string, Intl.NumberFormatOptions?, number?]
  // A date or a time, with its `Intl` options
  | [typeof Kind.DateTime, string, Intl.DateTimeFormatOptions?]
  // A cardinal plural: the value, its cases, and the offset
  | [typeof Kind.Plural, string, Message.Cases, number?]
  // An ordinal plural: the value, its cases, and the offset
  | [typeof Kind.Ordinal, string, Message.Cases, number?]
  // A select: the value and its cases, matched as text
  | [typeof Kind.Select, string, Message.Cases]
  // The number the enclosing plural selected on, less its offset, formatted
  | [typeof Kind.Hash];

export namespace Message {
  /**
   * A plural's or a select's branches, by key. A plural's keys are CLDR
   * categories or an exact `=n`, and `other` is the fallback for both.
   */
  export type Cases = { [key: string]: Message };

  /** What a compiled message is called with: the descriptor the transform built. */
  export type Values = Record<string, unknown>;
}

type Numeric = number | bigint;
type Formatter = (value: Numeric) => string;

/** Skips what every object inherits, such as `constructor`, as none of it is a string or array. */
export function lookup(messages: Message.Cases, key: string): Message | undefined {
  const found = messages[key];
  return typeof found === 'string' || Array.isArray(found) ? found : undefined;
}

export interface Context {
  locale: string;
  /** Opens the isolate around a value. Empty for none */
  value: string;
  /** The same for a number or a date. Set by the first one, as `Intl.Locale` is slow to start */
  localised: string | undefined;
  /** By node, as the shared key below is slow to build */
  formatters: WeakMap<object, Formatter>;
}

// First strong and right-to-left isolates, and the pop that ends each. No left-to-right
// isolate: a localised value always runs in its locale's direction
const FSI = String.fromCharCode(0x2068);
const RLI = String.fromCharCode(0x2067);
const PDI = String.fromCharCode(0x2069);

// Scripts written right to left, from CLDR's script metadata
const RTL = /Adlm|Arab|Hebr|Mand|Nkoo|Rohg|Syrc|Thaa/;

export function createContext(
  locale: string,
  options: { bidiIsolation?: 'default' | 'none' } = {},
): Context {
  const none = options.bidiIsolation === 'none';
  return {
    locale,
    value: none ? '' : FSI,
    localised: none ? '' : undefined,
    formatters: new WeakMap(),
  };
}

/** Isolate a written value the way MessageFormat 2 does by default. */
function isolate(open: string, written: string) {
  return open ? open + written + PDI : written;
}

// Shared by every view, as constructing an `Intl` object is slow
const formatters = new Map<string, Formatter>();

function localeIsolate(locale: string) {
  const script = likelyScript(locale);
  // Leaves it to the value's first strong character
  if (!script) return FSI;
  return RTL.test(script) ? RLI : '';
}

/** For a plural, this finds the category instead. */
function formatterFor(node: Message & object, ctx: Context) {
  let formatter = ctx.formatters.get(node);
  if (!formatter) {
    const [kind, , detail, scale] = node as [Kind, string, object?, number?];
    let options = detail;
    // A plural's detail is its cases, which do not change its rules
    if (kind === PLURAL) options = { type: 'cardinal' };
    if (kind === ORDINAL) options = { type: 'ordinal' };

    const key = JSON.stringify([ctx.locale, kind, options, scale]);
    formatter = formatters.get(key) ?? createFormatter(kind, ctx.locale, options, scale);
    formatters.set(key, formatter);
    ctx.formatters.set(node, formatter);
  }
  return formatter;
}

function createFormatter(kind: Kind, locale: string, options?: object, scale = 1): Formatter {
  if (kind === DATE_TIME) return new Intl.DateTimeFormat(locale, options).format as Formatter;

  if (kind === PLURAL || kind === ORDINAL) {
    const rules = new Intl.PluralRules(locale, options);
    // `Intl.PluralRules` takes a number, never a bigint
    return rememberCounts((value) => rules.select(Number(value)));
  }

  const { format } = new Intl.NumberFormat(locale, options);
  return rememberCounts((value) =>
    format(
      // A bigint keeps its precision through a whole-number scale only
      typeof value === 'bigint' && Number.isInteger(scale)
        ? value * BigInt(scale)
        : Number(value) * scale,
    ),
  );
}

/**
 * Write a message, or one node of it.
 *
 * @param hash The enclosing plural's number less its offset, for a `#` to write
 */
export function write(node: Message, values: Message.Values, ctx: Context, hash?: Numeric): string {
  if (typeof node === 'string') return node;

  if (typeof node[0] !== 'number') {
    let written = '';
    for (const part of node as Message[]) written += write(part, values, ctx, hash);
    return written;
  }

  let raw = values[node[1] as string];

  switch (node[0]) {
    case SELECT: {
      const cases = node[2];
      return write(
        (raw === undefined ? raw : lookup(cases, String(raw))) ?? cases.other ?? '',
        values,
        ctx,
        hash,
      );
    }

    case PLURAL:
    case ORDINAL: {
      const cases = node[2];
      const offset = node[3] ?? 0;
      const number = toNumeric(raw);
      const shifted = typeof number === 'bigint' ? number - BigInt(offset) : number - offset;
      return write(
        // An exact case matches before the offset, so `=1` still means one
        cases[`=${number}`] ?? cases[formatterFor(node, ctx)(shifted)] ?? cases.other ?? '',
        values,
        ctx,
        shifted,
      );
    }

    case HASH:
      // Only a plural makes a `#` a node, so one outside it is text
      if (hash === undefined) return '#';
      raw = Number.isNaN(hash) ? undefined : hash;
  }

  if (raw === undefined) return '';
  // Always written as text, so turning isolation off only removes the marks
  if (node[0] === VALUE) return isolate(ctx.value, String(raw));

  const isDate = node[0] === DATE_TIME;
  try {
    const value = isDate ? toTime(raw) : toNumeric(raw);
    if (!Number.isNaN(value)) {
      ctx.localised ??= localeIsolate(ctx.locale);
      return isolate(ctx.localised, formatterFor(node, ctx)(value));
    }
  } catch (error) {
    // Options `Intl` rejects, such as an unknown currency
    console.warn(error);
  }
  // A message never throws over a value
  console.warn(`saykit: cannot format ${String(raw)} as a ${isDate ? 'date' : 'number'}`);
  return String(raw);
}

/**
 * Compile one message into the function that formats it.
 *
 * @param message The compiled message, as the CLI emitted it
 * @param locale The locale to format in
 * @param options Whether written values are wrapped in bidi isolation marks
 * @returns A function from a descriptor to the formatted string
 */
export function compileMessage(
  message: Message,
  locale: string,
  options?: { bidiIsolation?: 'default' | 'none' },
): (values: Message.Values) => string {
  const ctx = createContext(locale, options);
  return (values) => write(message, values, ctx);
}
