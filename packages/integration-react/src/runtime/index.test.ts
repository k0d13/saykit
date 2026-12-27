import { createElement, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Renderer } from '#/components/renderer.js';
import { Say } from '#/runtime/index.js';

// `GET_SAY` is injected by the saykit plugin at build time. In tests we stand
// in a fake global so the component's happy path can run
declare global {
  // eslint-disable-next-line no-var
  var GET_SAY: (() => { call: (descriptor: Record<string, unknown>) => string }) | undefined;
}

afterEach(() => {
  delete (globalThis as { GET_SAY?: unknown }).GET_SAY;
});

describe('Say', () => {
  it('throws when no id is present (used without the plugin)', () => {
    expect(() => (Say as (p: unknown) => unknown)({ context: 'x' })).toThrow(
      "'Say' is a macro and must be used with the relevant saykit plugin",
    );
  });

  it('hides the `<` of a value from the tag parser, but not of an element', () => {
    const call = vi.fn(() => '');
    globalThis.GET_SAY = () => ({ call });
    (Say as (p: unknown) => ReactElement)({ id: 'greet', _name: '<0>x</0>' });
    expect(call).toHaveBeenCalledWith({ id: 'greet', _name: '\u{E000}0>x\u{E000}/0>' });
  });

  it('renders through the Renderer using the resolved message html', () => {
    const call = vi.fn(() => '<name/> world');
    globalThis.GET_SAY = () => ({ call });

    const bold = createElement('b', null, 'Ada');
    const element = (Say as (p: unknown) => ReactElement)({
      id: 'greet',
      whitespace: false,
      _name: bold,
    });

    expect(element.type).toBe(Renderer);
    const props = element.props as {
      html: string;
      whitespace?: boolean;
      components: (tag?: string) => unknown;
    };
    expect(props.html).toBe('<name/> world');
    expect(props.whitespace).toBe(false);
    // Value props reach `say.call` still prefixed, with the id merged and `whitespace` removed.
    // Asserted exactly, so a leaked renderer prop fails
    expect(call).toHaveBeenCalledWith({ id: 'greet', _name: bold });

    // A slot resolves to the element itself; anything else is left as text
    expect(props.components('name')).toBe(bold);
    expect(props.components('missing')).toBeUndefined();
    // The message id is not a value, so nothing resolves for it as a tag
    expect(props.components('id')).toBeUndefined();
    // Called with no tag, it returns the (undefined) tag
    expect(props.components()).toBeUndefined();
  });

  it('passes a message through in place of an id', () => {
    const call = vi.fn(() => '1,234');
    globalThis.GET_SAY = () => ({ call });

    const message = '{n, number}';
    const element = (Say as (p: unknown) => ReactElement)({ message, _n: 1234 });

    expect((element.props as { html: string }).html).toBe('1,234');
    expect(call).toHaveBeenCalledWith({ message, _n: 1234 });
  });

  it('passes both when a message is the fallback for its id', () => {
    const call = vi.fn(() => 'Hello');
    globalThis.GET_SAY = () => ({ call });

    (Say as (p: unknown) => ReactElement)({ id: 'greet', message: 'Hello' });
    expect(call).toHaveBeenCalledWith({ id: 'greet', message: 'Hello' });
  });

  it('lets a value be named after one of Say’s own props', () => {
    const call = vi.fn(() => '<id/> and <whitespace/>');
    globalThis.GET_SAY = () => ({ call });

    const bold = createElement('b', null, 'Ada');
    const element = (Say as (p: unknown) => ReactElement)({
      id: 'greet',
      whitespace: false,
      _id: bold,
      _whitespace: bold,
    });

    const props = element.props as {
      whitespace?: boolean;
      components: (tag?: string) => unknown;
    };
    // The id and a value named `id` stay apart until the runtime strips `_`.
    // `whitespace` is taken by the renderer, while a value of that name passes through
    expect(call).toHaveBeenCalledWith({ id: 'greet', _id: bold, _whitespace: bold });
    expect(props.whitespace).toBe(false);
    expect(props.components('id')).toBe(bold);
    expect(props.components('whitespace')).toBe(bold);
  });

  it('leaves a tag whose name starts with an underscore intact', () => {
    const call = vi.fn(() => '<_link/>');
    globalThis.GET_SAY = () => ({ call });

    const link = createElement('a', null, 'here');
    const element = (Say as (p: unknown) => ReactElement)({ id: 'greet', __link: link });

    const props = element.props as { components: (tag?: string) => unknown };
    // One strip in the runtime and one in the resolver, each on its own copy:
    // `__link` reaches `say.call` untouched and resolves as `_link` for the tag
    expect(call).toHaveBeenCalledWith({ id: 'greet', __link: link });
    expect(props.components('_link')).toBe(link);
  });

  it('exposes Plural, Ordinal and Select macros that throw', () => {
    expect(() => Say.Plural({ _: 1, other: '#' })).toThrow("'Say.Plural' is a macro");
    expect(() => Say.Ordinal({ _: 1, other: '#' })).toThrow("'Say.Ordinal' is a macro");
    expect(() => Say.Select({ _: 'a', other: 'b' })).toThrow("'Say.Select' is a macro");
  });
});
