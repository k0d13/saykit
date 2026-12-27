/** gettext PO, scanned in place because copying the lines of a large catalogue is slow. */

export interface Entry {
  msgctxt?: string;
  msgid: string;
  msgstr: string;
  /** Comments starting `#.` */
  extractedComments: string[];
  references: string[];
  flags: string[];
}

export interface PoFile {
  headers: Record<string, string>;
  entries: Entry[];
}

/** The headers gettext defines, in the order it writes them. */
const HEADERS = [
  'Project-Id-Version',
  'Report-Msgid-Bugs-To',
  'POT-Creation-Date',
  'PO-Revision-Date',
  'Last-Translator',
  'Language',
  'Language-Team',
  'Content-Type',
  'Content-Transfer-Encoding',
  'Plural-Forms',
];

const ESCAPES: Record<string, string> = {
  a: '\x07',
  b: '\b',
  t: '\t',
  n: '\n',
  v: '\v',
  f: '\f',
  r: '\r',
};
const NAMES = Object.fromEntries(Object.entries(ESCAPES).map(([name, char]) => [char, name]));

/** The text between the quotes of a line such as `msgid "Hello"`. */
function unquote(line: string) {
  const text = line.slice(line.indexOf('"') + 1, line.endsWith('"') ? -1 : undefined);
  if (!text.includes('\\')) return text;
  return text.replace(
    /\\(?:([0-7]{3})|x([\da-fA-F]{2})|([abtnvfr'"\\?]))/g,
    (_, octal?: string, hex?: string, name?: string) => {
      if (octal) return String.fromCharCode(Number.parseInt(octal, 8));
      if (hex) return String.fromCharCode(Number.parseInt(hex, 16));
      return ESCAPES[name!] ?? name!;
    },
  );
}

/** Leaves line breaks to {@link quote}. */
function escape(text: string) {
  // oxlint-disable-next-line no-control-regex
  return text.replace(/[\x07\b\t\v\f\r"\\]/g, (char) => `\\${NAMES[char] ?? char}`);
}

function quote(keyword: string, text: string) {
  const lines = escape(text).split('\n');
  if (lines.length === 1) return `${keyword} "${lines[0]}"`;
  const last = lines.pop();
  return `${keyword} ""\n${lines.map((line) => `"${line}\\n"\n`).join('')}"${last}"`;
}

function createEntry(): Entry {
  return { msgid: '', msgstr: '', extractedComments: [], references: [], flags: [] };
}

function parseHeaders(text: string) {
  const headers = Object.fromEntries(HEADERS.map((name) => [name, '']));
  for (const line of text.split('\n')) {
    const colon = line.indexOf(':');
    if (colon !== -1) headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return headers;
}

export function parsePo(content: string): PoFile {
  let headers: PoFile['headers'] | undefined;
  const entries: Entry[] = [];

  let entry = createEntry();
  // Whether `msgid` has been seen, as a comment after it belongs to the next entry
  let read = false;
  // Where a line with only a string continues
  let field: 'msgctxt' | 'msgid' | 'msgstr' | undefined;

  function finish() {
    if (!read) return;
    if (entry.msgid) entries.push(entry);
    // The header is an entry with no message
    else if (entry.msgctxt === undefined) headers ??= parseHeaders(entry.msgstr);
    entry = createEntry();
    read = false;
    field = undefined;
  }

  for (let from = 0, to = 0; to < content.length; from = to + 1) {
    to = content.indexOf('\n', from);
    if (to === -1) to = content.length;
    let line = content.slice(from, to).trim();
    // An obsolete entry is read as any other
    if (line.startsWith('#~')) line = line.slice(2).trim();

    if (line.startsWith('"')) {
      if (field) entry[field] += unquote(line);
    } else if (line.startsWith('#')) {
      finish();
      const text = line.slice(2).trim();
      switch (line[1]) {
        case '.':
          entry.extractedComments.push(text);
          break;
        case ':':
          entry.references.push(text);
          break;
        case ',':
          entry.flags.push(...text.split(',').map((flag) => flag.trim()));
          break;
      }
    } else if (line.startsWith('msgctxt')) {
      finish();
      entry.msgctxt = unquote(line);
      field = 'msgctxt';
    } else if (line.startsWith('msgid_plural')) {
      // Skipped, as ICU messages hold their own plurals
      field = undefined;
    } else if (line.startsWith('msgid')) {
      finish();
      entry.msgid = unquote(line);
      read = true;
      field = 'msgid';
    } else if (line.startsWith('msgstr')) {
      const form = /^msgstr\[(\d+)\]/.exec(line);
      field = form && Number(form[1]) > 0 ? undefined : 'msgstr';
      if (field) entry.msgstr = unquote(line);
    }
  }
  finish();

  return { headers: headers ?? parseHeaders(''), entries };
}

export function stringifyPo({ headers, entries }: PoFile) {
  const blocks = entries.map((entry) => {
    const lines = [
      ...entry.extractedComments.map((comment) => `#. ${comment}`),
      ...entry.references.map((reference) => `#: ${reference}`),
    ];
    if (entry.flags.length) lines.push(`#, ${entry.flags.join(',')}`);
    if (entry.msgctxt !== undefined) lines.push(quote('msgctxt', entry.msgctxt));
    lines.push(quote('msgid', entry.msgid), quote('msgstr', entry.msgstr));
    return `${lines.join('\n')}\n`;
  });

  const header = Object.entries(headers).map(
    ([name, value]) => `"${escape(`${name}: ${value}`)}\\n"\n`,
  );
  return [`msgid ""\nmsgstr ""\n${header.join('')}`, ...blocks].join('\n');
}
