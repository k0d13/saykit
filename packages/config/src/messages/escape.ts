/**
 * Quoting for text that must survive a message format unchanged. It lives with the converter as
 * it belongs to the format written, not the syntax read (template literal or JSX).
 */

/**
 * Escape literal text so ICU MessageFormat 1 reads it as written.
 *
 * MF1 doubles apostrophes, and one only opens a quoted run before a character needing quoting,
 * so `'#'` is an escape inside a plural and three literal characters elsewhere.
 *
 * @param text Literal text as the author wrote it
 * @param hash Whether `#` stands for a number here, i.e. a `plural` or `ordinal` encloses the text
 */
export function escapeIcuLiteral(text: string, hash = false) {
  return text.replace(/'/gu, "''").replace(hash ? /[{}#]+/gu : /[{}]+/gu, (run) => `'${run}'`);
}
