import {
  ArgumentMessage,
  ChoiceMessage,
  CompositeMessage,
  ElementMessage,
  type Message,
} from './types.js';

export const AUTO_INCREMENT_IDENTIFIER = Symbol('auto-increment');

/**
 * An ICU case, either an exact value or a key. ICU reserves its own pattern
 * syntax, so a key carries no punctuation and no whitespace.
 */
const BRANCH_PATTERN = /^(?:=\d+|[^\p{Pattern_Syntax}\p{Pattern_White_Space}]+)$/u;

/**
 * The ICU case a branch is written as. Under `plural`/`ordinal` a number is an exact value (`=0`);
 * `select` has no such syntax. Digits are matched literally, as `''` or `'+0'` would coerce to
 * `=0`.
 */
export function getBranchCase(kind: string, identifier: string | typeof AUTO_INCREMENT_IDENTIFIER) {
  const key = String(identifier);
  if (kind === 'select') return key;
  return /^\d+$/u.test(key) ? `=${+key}` : key;
}

/**
 * Reject a branch key ICU cannot express while it still has a file and line: a hyphenated key
 * typechecks and extracts normally, and only fails as a parse error at format time.
 */
export function validateBranchIdentifier(
  kind: string,
  identifier: string | typeof AUTO_INCREMENT_IDENTIFIER,
) {
  // A branch awaiting a sequence number is always a well-formed case
  if (typeof identifier !== 'string') return;

  const branch = getBranchCase(kind, identifier);

  if (!BRANCH_PATTERN.test(branch)) {
    const suggestion = suggestBranchIdentifier(identifier);
    throw new Error(
      `Invalid ${kind} branch key '${identifier}', an ICU key cannot contain punctuation or whitespace` +
        (suggestion ? `, try '${suggestion}'` : ''),
    );
  }

  // A hand-written `=0` reaches ICU untouched under `select` and fails to parse.
  // It cannot be normalised, as `=0` and `0` are different cases
  if (kind === 'select' && /^=\d+$/u.test(branch))
    throw new Error(
      `Invalid select branch key '${identifier}', an exact value is only meaningful to 'plural' and 'ordinal', write it as '${branch.slice(1)}'`,
    );
}

/** The nearest camel-case identifier-safe form of a key, so the error can suggest a fix. */
function suggestBranchIdentifier(identifier: string) {
  const suggestion = identifier
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word, index) => (index === 0 ? word : word[0]!.toUpperCase() + word.slice(1)))
    .join('');

  if (!BRANCH_PATTERN.test(suggestion) || !Number.isNaN(+suggestion)) return undefined;
  return suggestion;
}

/**
 * Whether two placeholders sharing a name are the same one. Only the source syntax can tell,
 * so the caller supplies the comparison; by default nothing is interchangeable.
 */
export type PlaceholderEquivalence = (a: any, b: any) => boolean;

export function assignSequenceIdentifiers(
  message: Message,
  sequence = { current: 0 },
  equivalent: PlaceholderEquivalence = () => false,
) {
  const reserved = collectAssignedIdentifiers(message, equivalent);

  function next() {
    let identifier = `${sequence.current++}`;
    while (reserved.has(identifier)) identifier = `${sequence.current++}`;
    return identifier;
  }

  // Numbers handed out per expression. Tags and values are numbered apart,
  // as an equivalent element and argument are still different things
  const numbered = { tags: [] as [unknown, string][], values: [] as [unknown, string][] };

  /**
   * The number this expression already has, or a fresh one, so a value written twice
   * is one placeholder rather than `{0} x {1}`.
   */
  function number(assigned: [unknown, string][], expression: unknown) {
    const seen = assigned.find(([e]) => equivalent(e, expression));
    if (seen) return seen[1];

    const identifier = next();
    assigned.push([expression, identifier]);
    return identifier;
  }

  function walk(message: Message) {
    if (
      message instanceof ArgumentMessage ||
      message instanceof ElementMessage ||
      message instanceof ChoiceMessage
    )
      if (message.identifier === AUTO_INCREMENT_IDENTIFIER)
        message.identifier = number(
          message instanceof ElementMessage ? numbered.tags : numbered.values,
          message.expression,
        );
    if (message instanceof CompositeMessage || message instanceof ElementMessage)
      for (const child of message.children) walk(child);
    if (message instanceof ChoiceMessage)
      for (const branch of message.branches) {
        if (branch.identifier === AUTO_INCREMENT_IDENTIFIER) branch.identifier = next();
        walk(branch.value);
      }
  }

  walk(message);
}

/**
 * Explicit identifiers, so generated sequence numbers never shadow them (e.g. a tag `0`).
 * A name shared by non-equivalent expressions is a build error.
 */
function collectAssignedIdentifiers(message: Message, equivalent: PlaceholderEquivalence) {
  const tags = new Map<string, unknown>();
  const values = new Map<string, unknown>();

  function claim(
    claimed: Map<string, unknown>,
    identifier: string,
    expression: unknown,
    conflict: string,
  ) {
    if (claimed.has(identifier) && !equivalent(claimed.get(identifier), expression))
      throw new Error(conflict);
    claimed.set(identifier, expression);
  }

  function walk(message: Message) {
    if (message instanceof ElementMessage && typeof message.identifier === 'string')
      claim(
        tags,
        message.identifier,
        message.expression,
        `Duplicate element tag '${message.identifier}', give each element in a message its own tag unless they are identical`,
      );
    if (
      (message instanceof ArgumentMessage || message instanceof ChoiceMessage) &&
      typeof message.identifier === 'string'
    )
      claim(
        values,
        message.identifier,
        message.expression,
        `Duplicate placeholder name '${message.identifier}', give each value in a message its own name unless they are identical`,
      );
    if (message instanceof CompositeMessage || message instanceof ElementMessage)
      for (const child of message.children) walk(child);
    if (message instanceof ChoiceMessage) for (const branch of message.branches) walk(branch.value);
  }

  walk(message);

  for (const tag of tags.keys())
    if (values.has(tag))
      throw new Error(`Element tag '${tag}' collides with an argument of the same name`);

  return new Set([...tags.keys(), ...values.keys()]);
}
