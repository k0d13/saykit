import { createElement, isValidElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '#/components/renderer.js';

// Adjacent elements in a `<Say>` keep the whitespace between slots (`<0>Hello</0> <1>World</1>`).
// Harmless on the web, but React Native throws on a string outside a text component

function slots(record: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(record).map(([tag, type]) => [`_${tag}`, createElement(type)]),
  );
}

/** Map every slot to a plain wrapper so the tree is easy to inspect. */
const components = slots({ 0: 'span', 1: 'span' });

/** Collect every leaf node (string or element) produced by the renderer. */
function leaves(node: ReactNode): ReactNode[] {
  if (node == null || typeof node === 'boolean') return [];
  if (Array.isArray(node)) return node.flatMap(leaves);
  if (isValidElement(node))
    return [node, ...leaves((node.props as { children?: ReactNode }).children)];
  return [node];
}

/** All bare string nodes rendered anywhere in the tree. */
function strings(node: ReactNode) {
  return leaves(node).filter((n): n is string => typeof n === 'string');
}

describe('render: whitespace handling', () => {
  const html = '<0>Hello</0> <1>World</1>';

  it('keeps whitespace between elements by default (web behaviour)', () => {
    const tree = render(html, components);
    expect(strings(tree)).toEqual(['Hello', ' ', 'World']);
  });

  it('keeps whitespace when whitespace is explicitly true', () => {
    const tree = render(html, components, true);
    expect(strings(tree)).toContain(' ');
  });

  it('drops the whitespace-only node when whitespace is false (React Native)', () => {
    const tree = render(html, components, false);
    // The space between the two <Text> slots is gone...
    expect(strings(tree)).toEqual(['Hello', 'World']);
    // ...so nothing renders a bare whitespace string outside of an element
    expect(strings(tree)).not.toContain(' ');
  });

  it('preserves meaningful text around elements when stripping whitespace', () => {
    // `Hi <0>there</0>!`, the significant spaces are part of real words here
    const tree = render('Hi <0>there</0>!', components, false);
    expect(strings(tree)).toEqual(['Hi ', 'there', '!']);
  });

  it('drops leading and trailing whitespace-only nodes when stripping', () => {
    const tree = render(' <0>Hello</0> ', components, false);
    expect(strings(tree)).toEqual(['Hello']);
  });
});

describe('render: element resolution', () => {
  function types(node: ReactNode): unknown[] {
    return leaves(node)
      .filter(isValidElement)
      .map((n) => n.type);
  }

  it('renders self-closing slots as elements', () => {
    const tree = render('Take a <0/> break', slots({ 0: 'br' }));
    expect(types(tree)).toEqual(['br']);
    expect(strings(tree)).toEqual(['Take a ', ' break']);
  });

  it('keeps a tag nothing was given for as text', () => {
    const tree = render('<script>alert(1)</script>', slots({ 0: 'span' }));
    expect(types(tree)).toEqual([]);
    expect(strings(tree)).toEqual(['<script>alert(1)</script>']);
  });

  it('leaves a tag whose value is not an element as text', () => {
    const tree = render('<0>bold</0> <1>x</1>', { ...slots({ 0: 'strong' }), _1: 'em' });
    expect(types(tree)).toEqual(['strong']);
    expect(strings(tree)).toEqual(['bold', ' <1>x</1>']);
  });

  it.each(['a < b', 'a <', '</0>', '<0>never closed', '<<0'])('writes %j as text', (html) => {
    const tree = render(html, components);
    expect(types(tree)).toEqual([]);
    expect(strings(tree).join('')).toBe(html);
  });
});
