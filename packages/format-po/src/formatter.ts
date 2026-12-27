import type { Formatter } from '@saykit/config';
import { type Entry, parsePo, stringifyPo } from './po.js';

interface FormatterOptions {
  /**
   * Include source references in the generated PO file.
   * @default true
   */
  includeReferences?: boolean;

  /**
   * Include line numbers in source references.
   * @default true
   */
  includeLineNumbers?: boolean;

  /**
   * Flags written on every message entry (not the header), such as
   * `icu-message-format` for Weblate. Flags already on an entry in the
   * existing file are kept.
   * @default []
   */
  flags?: string[];
}

// Entries with an explicit id are distinct even when their text and context match
function entryKey(id: string | undefined, context: string | undefined, message: string) {
  return id ? JSON.stringify(['id', id]) : JSON.stringify(['text', context ?? '', message]);
}

function readId(entry: Entry) {
  return entry.extractedComments.find((c) => c.startsWith('id:'))?.slice(3);
}

// A translator comment starting `id:` is escaped with a backslash, so it cannot pose as the id
function escapeComment(comment: string) {
  return comment.replace(/^\\*id:/, '\\$&');
}

function unescapeComment(comment: string) {
  return comment.replace(/^\\(\\*id:)/, '$1');
}

function createPoFormatter(options: FormatterOptions = {}): Formatter {
  return {
    extension: '.po',

    parse(content) {
      return parsePo(content).entries.map((entry) => ({
        id: readId(entry),
        context: entry.msgctxt,
        message: entry.msgid,
        translation: entry.msgstr,
        comments: entry.extractedComments
          .filter((c) => !c.startsWith('id:'))
          .map((c) => unescapeComment(c)),
        references: entry.references,
        flags: entry.flags.filter(Boolean),
      }));
    },

    stringify(messages, { locale, existingContent }) {
      const headers: Record<string, string> = {};
      const existingFlags = new Map<string, string[]>();
      if (existingContent) {
        const existing = parsePo(existingContent);
        Object.assign(headers, existing.headers);
        for (const entry of existing.entries)
          if (entry.flags.length)
            existingFlags.set(entryKey(readId(entry), entry.msgctxt, entry.msgid), entry.flags);
      }

      headers['Content-Type'] ||= 'text/plain; charset=UTF-8';
      headers['Content-Transfer-Encoding'] ||= '8bit';
      headers['Language'] ||= locale;
      headers['X-Generator'] ||= 'saykit';

      const entries = [...messages]
        .sort((a, b) => a.message.localeCompare(b.message))
        .map((message): Entry => {
          let references: string[] = [];
          if (options.includeReferences !== false) {
            references = message.references ?? [];
            if (options.includeLineNumbers === false)
              references = references.map((r) => r.replace(/:\d+$/, ''));
          }

          const flags = [
            ...(existingFlags.get(entryKey(message.id, message.context, message.message)) ?? []),
            ...(message.flags ?? []),
            ...(options.flags ?? []),
          ].map((flag) => flag.trim());

          return {
            msgctxt: message.context || undefined,
            msgid: message.message,
            msgstr: message.translation ?? '',
            extractedComments: [
              ...(message.id ? [`id:${message.id}`] : []),
              ...message.comments.map(escapeComment),
            ],
            references: [...new Set(references)].sort(),
            flags: [...new Set(flags)].filter(Boolean),
          };
        });

      return stringifyPo({ headers, entries });
    },
  };
}

export type { FormatterOptions };
export default createPoFormatter;
