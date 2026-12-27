import { inspect } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCatalogue, createView, Kind, type Message, type View } from './index.js';

type Locale = 'en' | 'fr';

/**
 * Messages in the shape the CLI compiles them into: one node per id, reading
 * each value from behind the underscore the transform writes it with.
 *
 * What those nodes are compiled from is the CLI's business, and how they are
 * evaluated is `compileMessage`'s, each covered by its own tests.
 */
const messages = {
  en: {
    greeting: 'Hello',
    items: [Kind.Plural, '_count', { one: [[Kind.Hash], ' item'], other: [[Kind.Hash], ' items'] }],
    named: ['Hello, ', [Kind.Value, '_name']],
    identified: ['Order ', [Kind.Value, '_id']],
    underscored: ['Total ', [Kind.Value, '__total']],
  },
  fr: {
    greeting: 'Bonjour',
    items: [
      Kind.Plural,
      '_count',
      { one: [[Kind.Hash], ' article'], other: [[Kind.Hash], ' articles'] },
    ],
  },
} satisfies Record<Locale, View.Messages>;

function make() {
  // Without isolation marks, so an assertion reads as the sentence a user sees
  return createCatalogue(messages, { bidiIsolation: 'none' });
}

describe('createView', () => {
  it('builds a view over a bare record of messages, with no catalogue', () => {
    const say = createView('en', messages.en);
    expect(say.locale).toBe('en');
    expect(say.call({ id: 'greeting' })).toBe('Hello');
  });

  it('is what a catalogue memoises, so a direct view is a second value', () => {
    // Views are memoised per catalogue, not interned globally
    expect(createView('en', messages.en)).not.toBe(make().locale('en'));
  });
});

describe('View#call', () => {
  const say = make().locale('en');

  it('formats a message for the locale the view is bound to', () => {
    expect(say.call({ id: 'greeting' })).toBe('Hello');
    expect(make().locale('fr').call({ id: 'greeting' })).toBe('Bonjour');
  });

  it('formats a message with placeholders', () => {
    expect(say.call({ id: 'items', _count: 1 })).toBe('1 item');
    expect(say.call({ id: 'items', _count: 5 })).toBe('5 items');
  });

  it('writes the id when it has no message, warning once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(say.call({ id: 'missing' })).toBe('missing');
    expect(say.call({ id: 'missing' })).toBe('missing');
    expect(warn.mock.calls).toEqual([["saykit: no message for missing in locale 'en'"]]);
    warn.mockRestore();
  });

  it('formats the message beside an id that is not in the catalogue yet', () => {
    const message: Message = ['New ', [Kind.Value, '_name']];
    expect(say.call({ id: 'fresh', message, _name: 'Ada' })).toBe('New Ada');
  });

  it('prefers the catalogue to the message beside an id', () => {
    expect(make().locale('fr').call({ id: 'greeting', message: 'Hello' })).toBe('Bonjour');
  });

  it('formats a message carried in place of an id', () => {
    expect(say.call({ message: [Kind.Number, '_n'], _n: 1234.5 })).toBe('1,234.5');
  });

  it('hands the descriptor over whole, values still behind their underscore', () => {
    expect(say.call({ id: 'named', _name: 'Ada' })).toBe('Hello, Ada');
    expect(say.call({ id: 'underscored', __total: '9' })).toBe('Total 9');
  });

  it('formats a value named after the descriptor id', () => {
    // The lookup uses the id; `{id}` in the message is filled from `_id`
    expect(say.call({ id: 'identified', _id: '42' })).toBe('Order 42');
  });

  it('does not expose the message id as a value', () => {
    expect(say.call({ id: 'identified' })).not.toContain('identified');
  });
});

describe('bidi isolation', () => {
  const mention: Message = [
    [Kind.Value, '_channel'],
    ' has a ',
    [Kind.Value, '_multiplier'],
    ' multiplier',
  ];
  const channel = { id: 'mention', message: mention };

  it('isolates substituted values by default', () => {
    const say = createView('en', {});
    expect(say.call({ ...channel, _channel: '<#123>', _multiplier: '2x' })).toBe(
      '⁨<#123>⁩ has a ⁨2x⁩ multiplier',
    );
  });

  it('reports no options when a view is built with none', () => {
    expect(createView('en', {}).options).toEqual({});
  });

  it('leaves values as given when a view is built with none', () => {
    const say = createView('en', {}, { bidiIsolation: 'none' });
    expect(say.options).toEqual({ bidiIsolation: 'none' });
    expect(Object.isFrozen(say.options)).toBe(true);
    expect(say.call({ ...channel, _channel: '<#123>', _multiplier: '2x' })).toBe(
      '<#123> has a 2x multiplier',
    );
  });

  it('is passed by a catalogue to every view it hands back, lazy or not', async () => {
    const catalogue = createCatalogue(
      {
        en: { mention },
        fr: () => ({ mention: [[Kind.Value, '_channel'], ' a ', [Kind.Value, '_multiplier']] }),
      },
      { bidiIsolation: 'none' },
    );
    expect(catalogue.locale('en').call({ id: 'mention', _channel: '<@&1>', _multiplier: 2 })).toBe(
      '<@&1> has a 2 multiplier',
    );
    const fr = await catalogue.load('fr');
    expect(fr.call({ id: 'mention', _channel: '<#9>', _multiplier: 3 })).toBe('<#9> a 3');
  });
});

describe('View immutability', () => {
  it('is frozen', () => {
    expect(Object.isFrozen(make().locale('en'))).toBe(true);
  });

  it('copies the messages it was given, so the caller cannot change them later', () => {
    const source: View.Messages = { greeting: 'Hello' };
    const say = createView('en', source);
    source.greeting = 'Goodbye';
    expect(say.call({ id: 'greeting' })).toBe('Hello');
  });

  it('freezes its messages', () => {
    expect(Object.isFrozen(createView('en', { greeting: 'Hello' }).messages)).toBe(true);
  });

  it('copies the trees inside its messages too', () => {
    const source: View.Messages = { greeting: ['Hello, ', [Kind.Value, '_name']] };
    const say = createView('en', source, { bidiIsolation: 'none' });
    (source.greeting as unknown[])[1] = 'Goodbye, ';
    expect(say.call({ id: 'greeting', _name: 'Ada' })).toBe('Hello, Ada');
    expect(Object.isFrozen(say.messages.greeting)).toBe(true);
  });

  it('uses the messages as given in production, where copying them would slow a start', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.resetModules();
    const production = await import('./view.js');
    expect(production.createView('en', messages.en).messages).toBe(messages.en);
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('compiles an inline message once, however many calls carry it', () => {
    const make = vi.spyOn(Intl, 'DateTimeFormat');
    const say = createView('en-AU', {});
    const message: Message = [Kind.DateTime, '_at', { dateStyle: 'full' }];
    const first = say.call({ message, _at: 0 });
    expect(say.call({ message, _at: 0 })).toBe(first);
    expect(say.call({ message, _at: 1e12 })).not.toBe(first);
    expect(make).toHaveBeenCalledTimes(1);
    make.mockRestore();
  });

  it('finds no message on the prototype', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(createView('en', {}).call({ id: 'constructor' })).toBe('constructor');
    expect(createView('en', {}).call({ id: 'constructor', message: 'Hi' })).toBe('Hi');
    warn.mockRestore();
  });
});

describe('the production build', () => {
  afterEach(() => {
    vi.doUnmock('./build.js');
    vi.resetModules();
  });

  it('formats the same, and still throws when a macro survives to runtime', async () => {
    vi.resetModules();
    vi.doMock('./build.js', () => ({ PRODUCTION: true }));
    const production = await import('./index.js');
    const say = production.createCatalogue(messages).locale('en');
    expect(say.messages).toBe(messages.en);
    expect(say.call({ id: 'items', _count: 5 })).toBe('5 items');
    expect(() => (say as unknown as (s: TemplateStringsArray) => string)`Hello`).toThrow(
      "'say' is a macro",
    );
    expect(() => say.plural(1, { other: '#' })).toThrow(TypeError);
  });
});

describe('View inspect', () => {
  it('names the locale it is bound to', () => {
    expect(inspect(make().locale('en'))).toBe("View<'en'> {}");
  });
});

describe('View macros', () => {
  const say = make().locale('en');

  it('throws when the message macro itself survives to runtime', () => {
    expect(() => (say as unknown as (s: TemplateStringsArray) => string)`Hello`).toThrow(
      "'say' is a macro and must be used with the relevant saykit plugin",
    );
  });

  it.each([
    ['plural', () => say.plural(1, { other: '#' })],
    ['ordinal', () => say.ordinal(1, { other: '#' })],
    ['select', () => say.select('a', { other: 'b' })],
    ['number', () => say.number(1)],
    ['date', () => say.date(new Date())],
    ['time', () => say.time(new Date())],
  ])('throws for %s', (name, call) => {
    expect(call).toThrow(
      `'say.${name}' is a macro and must be used with the relevant saykit plugin`,
    );
  });
});
