import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('fills the tags of the formatted message', () => {
    const call = vi.fn(() => '<name/> <missing/> <id/><undefined/> world');
    globalThis.GET_SAY = () => ({ call });

    const bold = createElement('b', null, 'Ada');
    const element = (Say as (p: unknown) => ReactElement)({
      id: 'greet',
      whitespace: false,
      _name: bold,
    });

    // Exact, so a leaked option such as `whitespace` fails
    expect(call).toHaveBeenCalledWith({ id: 'greet', _name: bold });
    // `<id/>` stays text too, as the message id is not a value
    expect(renderToStaticMarkup(element)).toBe(
      '<b>Ada</b> &lt;missing/&gt; &lt;id/&gt;&lt;undefined/&gt; world',
    );
  });

  it('drops whitespace between elements when asked', () => {
    globalThis.GET_SAY = () => ({ call: () => '<0/> <1/>' });
    const props = { id: 'x', _0: createElement('b'), _1: createElement('i') };
    const render = (extra: object) =>
      renderToStaticMarkup((Say as (p: unknown) => ReactElement)({ ...props, ...extra }));
    expect(render({})).toBe('<b></b> <i></i>');
    expect(render({ whitespace: false })).toBe('<b></b><i></i>');
  });

  it('passes a message through in place of an id', () => {
    const call = vi.fn(() => '1,234');
    globalThis.GET_SAY = () => ({ call });

    const message = '{n, number}';
    const element = (Say as (p: unknown) => ReactElement)({ message, _n: 1234 });

    expect(renderToStaticMarkup(element)).toBe('1,234');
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

    // Only values are prefixed, so the two ids stay apart
    expect(call).toHaveBeenCalledWith({ id: 'greet', _id: bold, _whitespace: bold });
    expect(renderToStaticMarkup(element)).toBe('<b>Ada</b> and <b>Ada</b>');
  });

  it('leaves a tag whose name starts with an underscore intact', () => {
    const call = vi.fn(() => '<_link/>');
    globalThis.GET_SAY = () => ({ call });

    const link = createElement('a', null, 'here');
    const element = (Say as (p: unknown) => ReactElement)({ id: 'greet', __link: link });

    expect(call).toHaveBeenCalledWith({ id: 'greet', __link: link });
    expect(renderToStaticMarkup(element)).toBe('<a>here</a>');
  });

  it('exposes Plural, Ordinal and Select macros that throw', () => {
    expect(() => Say.Plural({ _: 1, other: '#' })).toThrow("'Say.Plural' is a macro");
    expect(() => Say.Ordinal({ _: 1, other: '#' })).toThrow("'Say.Ordinal' is a macro");
    expect(() => Say.Select({ _: 'a', other: 'b' })).toThrow("'Say.Select' is a macro");
  });
});
