import { seal } from './inspect.js';
import { compileMessage, type Message } from './message.js';
import type {
  DateTimeOptions,
  Disallow,
  Named,
  NumberOptions,
  NumeralOptions,
  SelectOptions,
} from './types.js';

function macro(name: string): never {
  throw new Error(`'${name}' is a macro and must be used with the relevant saykit plugin`);
}

export namespace View {
  /**
   * One locale's messages, compiled.
   *
   * Each is a {@link Message} the CLI compiled from the catalogue. They are plain data, so a
   * server can hand them to a client tree.
   */
  export type Messages = { [key: string]: Message };

  /**
   * What the transform compiles a message down to: its extracted id, or the compiled message
   * itself when there was nothing to extract. In development it carries both, so a message shows
   * its source text until it is extracted. Values sit behind one underscore each.
   */
  export type Descriptor = ({ id: string } | { message: Message }) & {
    [match: string | number]: unknown;
  };

  export interface Options {
    /**
     * Whether a substituted value is wrapped in Unicode bidi isolation marks,
     * U+2068 and U+2069, so right-to-left text cannot reorder the sentence
     * around it.
     *
     * `'none'` leaves values byte-for-byte as given, for output that is parsed
     * after it is formatted: a Discord mention such as `<#123>` stops being
     * one once the id inside it is isolated.
     *
     * @default 'default'
     */
    bidiIsolation?: 'default' | 'none';
  }
}

/**
 * One locale, bound to the messages it formats against.
 *
 * Callable, immutable and memoised: `catalogue.locale('en')` hands back the
 * same value every time. A view has no reference back to its catalogue and so
 * cannot switch locale; switching belongs to whoever owns the catalogue.
 */
export interface View<Locale extends string = string> {
  /**
   * Define a message.
   *
   * An interpolated variable is named after itself. Anything else is numbered,
   * unless written as a single-key object, which names it.
   *
   * @example
   * ```ts
   * say`Hello, ${name}!`
   * say`Your total is ${{ cartTotal: getCartTotal() }}`
   * ```
   *
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  (strings: TemplateStringsArray, ...placeholders: unknown[]): string;

  /**
   * Give the message a custom id, or a context to disambiguate identical
   * strings that mean different things.
   *
   * @example
   * ```ts
   * say({ context: 'direction' })`Right`
   * say({ context: 'correctness' })`Right`
   * ```
   *
   * @param descriptor Object containing optional `id` and `context` properties
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  (descriptor: { id?: string; context?: string }): View<Locale>;

  /** The locale this view is bound to. */
  readonly locale: Locale;

  /** The messages this view formats against. */
  readonly messages: Readonly<View.Messages>;

  /**
   * How this view formats its messages. Plain data, so it can cross a
   * server/client boundary alongside {@link locale} and {@link messages}.
   */
  readonly options: Readonly<View.Options>;

  /**
   * Format the message a descriptor names, or the message it carries.
   *
   * A message with nothing to translate, such as a lone `say.date(x)`, is never extracted:
   * the transform writes the compiled message into the call instead of an id.
   *
   * An id with no message here formats the message beside it, or failing that is written as given
   * with a warning: a missing translation never takes a page down.
   *
   * @param descriptor Descriptor to format
   * @returns The formatted message
   */
  call(descriptor: View.Descriptor): string;

  /**
   * Define a pluralised message.
   *
   * Interpolating the selector into a branch extracts as ICU's `#`. A `#` you
   * write yourself is text.
   *
   * @example
   * ```ts
   * say.plural(count, {
   *   one: 'You have 1 item',
   *   other: `You have ${count} items`,
   * })
   * ```
   *
   * @param _ Number to determine the plural form of
   * @param options Pluralisation rules keyed by CLDR categories or specific numbers
   * @returns The plural form of the number
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  plural(_: number | Named<number>, options: Disallow<NumeralOptions, 'id' | 'context'>): string;

  /**
   * Define an ordinal message ("1st", "2nd", "3rd").
   *
   * Interpolating the selector into a branch extracts as ICU's `#`. A `#` you
   * write yourself is text.
   *
   * @example
   * ```ts
   * say.ordinal(position, {
   *   1: `${position}st`,
   *   2: `${position}nd`,
   *   3: `${position}rd`,
   *   other: `${position}th`,
   * })
   * ```
   *
   * @param _ Number to determine the ordinal form of
   * @param options Ordinal rules keyed by CLDR categories or specific numbers
   * @returns The ordinal form of the number
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  ordinal(_: number | Named<number>, options: Disallow<NumeralOptions, 'id' | 'context'>): string;

  /**
   * Define a select message, for gender, status, or other categories.
   *
   * @example
   * ```ts
   * say.select(gender, {
   *   male: 'He',
   *   female: 'She',
   *   other: 'They',
   * })
   * ```
   *
   * @param _ Selector value to determine which option is chosen
   * @param options A mapping of possible selector values to message strings
   * @returns The select form of the value
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  select(
    _: string | number | Named<string | number>,
    options: Disallow<SelectOptions, 'id' | 'context'>,
  ): string;

  /**
   * Format a number the way this view's locale writes one, with its own
   * grouping separators and decimal mark.
   *
   * Unlike `plural`, `ordinal` and `select`, this is a fragment rather than a
   * whole message, and is normally written inside one.
   *
   * @example
   * ```ts
   * say`You have ${say.number(items.length)} items`
   * say`Battery at ${say.number(level, { style: 'percent' })}`
   * say`Total: ${say.number({ cartTotal: getTotal() }, { style: '#,##0.00' })}`
   * say`Total: ${say.number(total, { style: '::currency/EUR' })}`
   * ```
   *
   * @param _ Number to format
   * @param options Formatting style: a named style, an ICU skeleton such as
   *   `::currency/EUR`, or a pattern such as `#,##0.00`
   * @returns The formatted number
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  number(_: number | Named<number>, options?: Disallow<NumberOptions, 'id' | 'context'>): string;

  /**
   * Format the date portion of a value the way this view's locale writes one.
   *
   * @example
   * ```ts
   * say`Published ${say.date(post.publishedAt)}`
   * say`Published ${say.date(post.publishedAt, { style: 'full' })}`
   * say`Published ${say.date(post.publishedAt, { style: '::yMMMM' })}`
   * ```
   *
   * @param _ Date to format
   * @param options A named style or an ICU skeleton such as `::yyyyMMdd`
   * @returns The formatted date
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  date(
    _: Date | number | Named<Date | number>,
    options?: Disallow<DateTimeOptions, 'id' | 'context'>,
  ): string;

  /**
   * Format the time portion of a value the way this view's locale writes one.
   *
   * @example
   * ```ts
   * say`Doors open at ${say.time(opensAt)}`
   * say`Doors open at ${say.time(opensAt, { style: 'short' })}`
   * say`Doors open at ${say.time(opensAt, { style: '::Hm' })}`
   * ```
   *
   * @param _ Date to format
   * @param options A named style or an ICU skeleton such as `::Hm`
   * @returns The formatted time
   * @remark This is a macro and must be used with the relevant saykit plugin
   */
  time(
    _: Date | number | Named<Date | number>,
    options?: Disallow<DateTimeOptions, 'id' | 'context'>,
  ): string;
}

// `process` is missing in a browser without a bundler
const development = typeof process !== 'undefined' && process.env.NODE_ENV !== 'production';

/**
 * A frozen deep copy of some messages. `Object.fromEntries` keeps a `__proto__` key as an own
 * property.
 */
function snapshot(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return Object.freeze(value.map(snapshot));
  return Object.freeze(
    Object.fromEntries(Object.entries(value).map(([key, node]) => [key, snapshot(node)])),
  );
}

/**
 * Create a view over one locale and the messages it formats against.
 *
 * A catalogue memoises one per locale, which is how application code usually
 * reaches one; a single-locale app can build one directly.
 *
 * @param locale The locale to bind to
 * @param messages The messages this view formats against
 * @param options How this view formats its messages
 * @returns The view
 */
export function createView<Locale extends string>(
  locale: Locale,
  messages: View.Messages,
  options: View.Options = {},
): View<Locale> {
  const { bidiIsolation } = options;
  // Only what was set, so a view built with no options reports none
  const ownOptions: View.Options = Object.freeze(bidiIsolation ? { bidiIsolation } : {});

  // Frozen in development to catch edits. Production skips the copy, which is slow at this size
  const own = development ? (snapshot(messages) as View.Messages) : messages;

  function untransformed() {
    return macro('say');
  }
  const say = untransformed as unknown as View<Locale>;

  type Format = (values: Message.Values) => string;
  const compiled = new Map<string, Format>();
  // By identity, as the transform declares each inline message once per module
  const inline = new WeakMap<object, Format>();

  function formatInline(message: Message) {
    if (typeof message === 'string') return () => message;
    let format = inline.get(message);
    if (!format) inline.set(message, (format = compileMessage(message, locale, ownOptions)));
    return format;
  }

  function call(descriptor: View.Descriptor) {
    // Asserted because the index signature keeps `in` from narrowing
    const { id, message } = descriptor as { id?: string; message?: Message };

    // Own keys only, so an id like `constructor` is not found on the prototype
    if (message !== undefined && (id === undefined || !Object.hasOwn(own, id)))
      return formatInline(message)(descriptor);

    const key = String(id);
    let format = compiled.get(key);

    if (!format) {
      let found = Object.hasOwn(own, key) ? own[key] : undefined;
      if (found === undefined) {
        // Cached like any other message, so this warns once
        console.warn(`saykit: no message for ${key} in locale '${locale}'`);
        found = key;
      }
      compiled.set(key, (format = compileMessage(found, locale, ownOptions)));
    }

    return format(descriptor);
  }

  return seal(
    Object.defineProperties(say, {
      locale: { value: locale, enumerable: true },
      messages: { value: own, enumerable: true },
      options: { value: ownOptions, enumerable: true },
      // Own, so it shadows `Function.prototype.call`: the transform compiles
      // every message down to `say.call({ id, ... })`
      call: { value: call },
      plural: { value: () => macro('say.plural') },
      ordinal: { value: () => macro('say.ordinal') },
      select: { value: () => macro('say.select') },
      number: { value: () => macro('say.number') },
      date: { value: () => macro('say.date') },
      time: { value: () => macro('say.time') },
    }),
    'View',
    () => locale,
  );
}
