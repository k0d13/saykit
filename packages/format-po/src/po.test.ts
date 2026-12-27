import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import PO from 'pofile';
import { describe, expect, it } from 'vitest';
import { type Entry, parsePo, stringifyPo } from './po.js';

/** What `pofile` reads. Existing catalogues must not change, so the two have to agree. */
function reference(content: string) {
  const { headers, items } = PO.parse(content);
  return {
    headers: { ...headers },
    entries: items.map((item) => ({
      ...(item.msgctxt == null ? {} : { msgctxt: item.msgctxt }),
      msgid: item.msgid,
      msgstr: item.msgstr[0] ?? '',
      extractedComments: item.extractedComments,
      references: item.references,
      flags: Object.keys(item.flags).map((flag) => flag.trim()),
    })),
  };
}

function write(headers: Record<string, string>, entries: Entry[]) {
  const po = new PO();
  Object.assign(po.headers, headers);
  for (const entry of entries) {
    const item = new PO.Item();
    Object.assign(item, entry, {
      msgstr: [entry.msgstr],
      flags: Object.fromEntries(entry.flags.map((flag) => [flag, true])),
    });
    po.items.push(item);
  }
  return po.toString();
}

/** Seeded, so a failure can be reproduced. */
function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((state / 0x7fffffff) * below) % below;
  };
}

const PIECES = [
  'Hello',
  ' ',
  '"',
  '\\',
  '\n',
  '\t',
  '\r',
  '\\n',
  '{n}',
  '<0>',
  'é',
  '日本',
  '#',
  ':',
];

describe('parsePo and stringifyPo', () => {
  it('reads and writes what pofile does', () => {
    const next = random(7);
    const text = (length: number) =>
      Array.from({ length }, () => PIECES[next(PIECES.length)]).join('');

    for (let run = 0; run < 300; run++) {
      const entries = Array.from({ length: next(5) }, (_, i): Entry => ({
        ...(next(2) ? { msgctxt: `c${text(3)}` } : {}),
        msgid: `m${i}${text(next(8))}`,
        msgstr: text(next(8)),
        extractedComments: next(2) ? ['id:a', 'A note: "quoted" \\ kept'] : [],
        references: next(2) ? ['src/a.ts:1', 'src/b.ts:2'] : [],
        flags: next(2) ? ['fuzzy', 'icu-message-format'] : [],
      }));
      const headers = { Language: 'fr', 'X-Generator': 'saykit' };

      const content = stringifyPo({ headers, entries });
      expect(content).toBe(write(headers, entries));
      expect(parsePo(content)).toEqual(reference(content));
      expect(parsePo(content).entries).toEqual(entries);
      expect(parsePo(content.replaceAll('\n', '\r\n')).entries).toEqual(entries);
    }
  });

  it.each([
    ['the fixture', readFileSync(join(import.meta.dirname, '__fixtures__/messages.po'), 'utf8')],
    ['nothing', ''],
    ['no header', 'msgid "a"\nmsgstr "b"\n\n#. note\nmsgid "c"\nmsgstr "d"'],
    ['a wrapped header', 'msgid ""\nmsgstr ""\n"Language: fr\\n"\n"X-Long: a: "\n"b\\n"\n'],
    [
      'wrapped text',
      'msgid ""\n"one "\n"two"\nmsgstr "un "\n"deux"\n'.replace(/^/, 'msgid ""\nmsgstr ""\n\n'),
    ],
    ['an obsolete entry', 'msgid "a"\nmsgstr "b"\n\n#~ msgid "c"\n#~ msgstr "d"\n'],
    [
      'gettext plurals',
      'msgid "a"\nmsgid_plural "as"\nmsgstr[0] "b"\nmsgstr[1] "bs"\n"more"\n\nmsgid "c"\nmsgstr "d"\n',
    ],
    ['numeric escapes', 'msgid "a\\101\\x42\\q"\nmsgstr "b"\n'],
    [
      'no blank lines',
      'msgid "a"\nmsgstr "b"\n#: x\nmsgid "c"\nmsgstr "d"\nmsgctxt "e"\nmsgid "f"\nmsgstr ""\n',
    ],
  ])('reads %s as pofile does', (_, content) => {
    expect(parsePo(content)).toEqual(reference(content));
  });

  it('trims flags written with a space after the comma, as gettext does', () => {
    const [entry] = parsePo('#, c-format, fuzzy\nmsgid "a"\nmsgstr "b"\n').entries;
    expect(entry!.flags).toEqual(['c-format', 'fuzzy']);
  });

  it('skips the previous text of a fuzzy entry', () => {
    const { entries } = parsePo(
      'msgid "a"\nmsgstr "b"\n\n#| msgid "old"\nmsgid "new"\nmsgstr "c"\n',
    );
    expect(entries.map((entry) => [entry.msgid, entry.msgstr])).toEqual([
      ['a', 'b'],
      ['new', 'c'],
    ]);
  });
});
