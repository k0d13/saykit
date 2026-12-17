import {
  dateTimeFormat,
  likelyScript,
  numberFormat,
  pluralRules,
  toDate,
  toNumeric,
} from './runtime.js';

/** The number each compiled node starts with. Part of the format, so only ever append. */
export const Kind = {
  Value: 0,
  Number: 1,
  DateTime: 2,
  Plural: 3,
  Ordinal: 4,
  Select: 5,
  Hash: 6,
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

type Formatter = (values: Message.Values) => unknown;

interface Context {
  locale: string;
  /** The locale's direction, or `undefined` when values are not isolated. */
  dir: 'ltr' | 'rtl' | 'auto' | undefined;
  /** The enclosing plural's offset number, for a `#` to write. */
  hash: Formatter | undefined;
}

// First strong and right-to-left isolates, and the pop that ends each. No left-to-right
// isolate: a localised value always runs in its locale's direction
const FSI = String.fromCharCode(0x2068);
const RLI = String.fromCharCode(0x2067);
const PDI = String.fromCharCode(0x2069);

// Scripts written right to left, from CLDR's script metadata
const RTL = new Set(['Adlm', 'Arab', 'Hebr', 'Mand', 'Nkoo', 'Rohg', 'Syrc', 'Thaa']);

type Direction = 'ltr' | 'rtl' | 'auto';

// Cached because `maximize` is slow and an inline message is compiled on every call
const directions = new Map<string, Direction>();

function localeDir(locale: string) {
  let dir = directions.get(locale);
  if (!dir) {
    const script = likelyScript(locale);
    if (!script) dir = 'auto';
    else dir = RTL.has(script) ? 'rtl' : 'ltr';
    directions.set(locale, dir);
  }
  return dir;
}

/**
 * Isolate a written value the way MessageFormat 2 does by default.
 *
 * A number or date runs in the locale's direction, so it needs an isolate only in a right-to-left
 * message. Anything else could be in any script, so its first strong character decides.
 */
function isolate(ctx: Context, written: string, localised: boolean) {
  if (!ctx.dir) return written;
  if (!localised) return FSI + written + PDI;
  if (ctx.dir === 'ltr') return written;
  return (ctx.dir === 'rtl' ? RLI : FSI) + written + PDI;
}

/** A value that cannot be formatted is written as given: a message never throws over one. */
function unformattable(kind: string, value: unknown) {
  console.warn(`saykit: cannot format ${String(value)} as a ${kind}`);
  return String(value);
}

/** Building can fail on options this engine rejects, such as an unknown currency. */
function prepare<T>(kind: string, make: () => T): T | undefined {
  try {
    return make();
  } catch (error) {
    console.warn(`saykit: cannot build a ${kind} formatter`, error);
    return undefined;
  }
}

function formatNumber(
  ctx: Context,
  value: Formatter,
  options?: Intl.NumberFormatOptions,
  scale?: number,
): Formatter {
  const format = prepare('number', () => numberFormat(ctx.locale, options));

  return (values) => {
    const raw = value(values);
    if (raw === undefined) return undefined;

    const number = toNumeric(raw);
    if (number === undefined || !format) return unformattable('number', raw);

    let scaled = number;
    if (scale !== undefined)
      // A bigint keeps its precision through a whole-number scale only
      scaled =
        typeof number === 'bigint' && Number.isInteger(scale)
          ? number * BigInt(scale)
          : Number(number) * scale;

    return isolate(ctx, format.format(scaled), true);
  };
}

/** A plural's or a select's cases, built, with `other` split out as the fallback. */
function arms(cases: Message.Cases, ctx: Context) {
  const built = new Map<string, Formatter>();
  for (const [key, node] of Object.entries(cases)) built.set(key, build(node, ctx));
  const other = built.get('other');
  return { built, other };
}

/** Walk a node once, building `Intl` objects and cases up front and leaving values for call time. */
function build(node: Message, ctx: Context): Formatter {
  if (typeof node === 'string') return () => node;

  if (typeof node[0] !== 'number') {
    const parts = (node as Message[]).map((part) => build(part, ctx));
    return (values) => {
      let written = '';
      for (const part of parts) written += part(values) ?? '';
      return written;
    };
  }

  // Every operand is a descriptor key, read as is
  function read(key: string): Formatter {
    return (values) => values[key];
  }

  switch (node[0]) {
    case Kind.Value: {
      const key = node[1];
      // Always written as text, so turning isolation off only removes the marks
      return (values) => {
        const value = values[key];
        return value === undefined ? value : isolate(ctx, String(value), false);
      };
    }

    case Kind.Number:
      return formatNumber(ctx, read(node[1]), node[2], node[3]);

    case Kind.DateTime: {
      const value = read(node[1]);
      const format = prepare('date', () => dateTimeFormat(ctx.locale, node[2]));
      return (values) => {
        const raw = value(values);
        if (raw === undefined) return undefined;
        const date = toDate(raw);
        if (!date || !format) return unformattable('date', raw);
        return isolate(ctx, format.format(date), true);
      };
    }

    case Kind.Plural:
    case Kind.Ordinal: {
      const value = read(node[1]);
      const offset = node[3] ?? 0;
      const rules = pluralRules(ctx.locale, node[0] === Kind.Ordinal ? 'ordinal' : 'cardinal');

      function shift(number: number | bigint) {
        if (offset === 0) return number;
        return typeof number === 'bigint' ? number - BigInt(offset) : number - offset;
      }

      // A `#` in any case writes this plural's number, less its offset
      const hash: Formatter = (values) => {
        const number = toNumeric(value(values));
        return number === undefined ? undefined : shift(number);
      };
      const { built, other } = arms(node[2], { ...ctx, hash });

      return (values) => {
        const number = toNumeric(value(values));
        let arm: Formatter | undefined;
        if (number !== undefined) {
          // An exact case matches before the offset, so `=1` still means one
          arm = built.get(`=${String(number)}`);
          // `Intl.PluralRules` takes a number, never a bigint
          arm ??= built.get(rules.select(Number(shift(number))));
        }
        return (arm ?? other)?.(values);
      };
    }

    case Kind.Select: {
      const value = read(node[1]);
      const { built, other } = arms(node[2], ctx);
      return (values) => {
        const raw = value(values);
        const arm = raw === undefined ? undefined : built.get(String(raw));
        return (arm ?? other)?.(values);
      };
    }

    default: {
      // Only a plural makes a `#` a node, so one outside it is text
      if (!ctx.hash) return () => '#';
      return formatNumber(ctx, ctx.hash);
    }
  }
}

/**
 * Compile one message into the function that formats it.
 *
 * Called once per message per locale; a view memoises the result.
 *
 * @param message The compiled message, as the CLI emitted it
 * @param locale The locale to format in
 * @param options Whether written values are wrapped in bidi isolation marks
 * @returns A function from a descriptor to the formatted string
 */
export function compileMessage(
  message: Message,
  locale: string,
  options: { bidiIsolation?: 'default' | 'none' } = {},
): (values: Message.Values) => string {
  if (typeof message === 'string') return () => message;

  const dir = options.bidiIsolation === 'none' ? undefined : localeDir(locale);
  const formatter = build(message, { locale, dir, hash: undefined });
  return (values) => String(formatter(values) ?? '');
}
