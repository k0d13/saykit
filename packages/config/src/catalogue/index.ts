import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Bucket } from '#/config/resolve.js';
import type { Message } from '#/config/schema.js';
import { generateHash } from '#/messages/hash.js';

/** The key a message is stored under: its id, or a hash of what makes it unique. */
export function messageKey(message: Pick<Message, 'id' | 'message' | 'context'>) {
  return message.id ?? generateHash(message.message, message.context);
}

export function readText(path: string) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

export function readCatalogue(bucket: Bucket, locale: string) {
  const content = readText(bucket.cataloguePath(locale));
  return content ? bucket.formatter.parse(content) : [];
}

/** @returns Whether the catalogue changed on disk */
export function writeCatalogue(bucket: Bucket, locale: string, messages: Message[]) {
  const path = bucket.cataloguePath(locale);
  const existingContent = readText(path);
  mkdirSync(dirname(path), { recursive: true });
  // No `.d.ts` here: the app imports the generated module, not the catalogue
  return writeFileIfChanged(
    path,
    bucket.formatter.stringify(messages, { locale, existingContent }),
  );
}

/**
 * Assemble a `{ key: string }` record from catalogue contents, most specific locale first.
 * Untranslated keys fall back to less specific locales, then the source message.
 */
export function assembleRecord(catalogues: Message[][]) {
  const record: Record<string, string> = {};

  for (const catalogue of [...catalogues].reverse()) {
    for (const message of catalogue) {
      const key = messageKey(message);

      // A fuzzy translation is a guess awaiting review, so, as in gettext, it counts as
      // untranslated
      if (message.translation && !message.flags?.includes('fuzzy')) {
        record[key] = message.translation;
        continue;
      }

      // Source text (PO keeps it in `msgid`, JSON leaves it empty) only fills unanswered keys,
      // never displacing a less specific locale's translation
      if (!record[key] && message.message) record[key] = message.message;
    }
  }

  return record;
}

/**
 * Write a file only if its content would change, and never leave it half written.
 *
 * Skipping unchanged writes stops a dev server and `extract --watch` reloading each other.
 * Renaming into place means concurrent compiles (Next's workers) never expose a truncated module.
 *
 * @returns Whether the file was written
 */
export function writeFileIfChanged(path: string, content: string) {
  if (readText(path) === content) return false;

  const temporary = `${path}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  writeFileSync(temporary, content);

  for (let attempt = 0; ; attempt++) {
    try {
      renameSync(temporary, path);
      return true;
    } catch (error) {
      // Windows refuses to replace a file another process has open; same content means it is done
      if (readText(path) === content) {
        rmSync(temporary, { force: true });
        return false;
      }
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(code!)) {
        rmSync(temporary, { force: true });
        throw error;
      }
      // The retry has to stay synchronous, so block
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * 2 ** attempt);
    }
  }
}
