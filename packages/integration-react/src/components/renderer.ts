import {
  type ComponentType,
  createElement,
  Fragment,
  type PropsWithChildren,
  type ReactNode,
} from 'react';

type ComponentsMap = Record<string | number, string | ComponentType<PropsWithChildren>>;
type ComponentResolver = (tag: string) => string | ComponentType<PropsWithChildren> | undefined;
type ComponentsProp = ComponentsMap | ComponentResolver;

const TAG = /<(\/?)(\w+)\s*(\/?)>/g;

// Stands in for a `<` that came from a value, which is text and never a tag
const HIDDEN = '\u{E000}';

export function hideTags(value: string) {
  return value.replaceAll('<', HIDDEN);
}

export function Renderer({
  html,
  components,
  whitespace = true,
}: {
  html: string;
  components: ComponentsProp;
  /**
   * Whether to keep whitespace-only text nodes in the rendered output.
   * Defaults to `true`. Set to `false` to drop them, which is useful in
   * environments like React Native where bare strings cannot sit between
   * elements.
   */
  whitespace?: boolean;
}) {
  // A tag nothing was given for is left in the text, so it can never create an element
  function getComponent(tag: string) {
    if (typeof components === 'function') return components(tag);
    return Object.hasOwn(components, tag) ? components[tag] : undefined;
  }

  let nodeKey = 0;

  function parseNode(input: string) {
    const stack: {
      tag: string;
      raw: string;
      component: NonNullable<ReturnType<typeof getComponent>>;
      siblings: ReactNode[];
    }[] = [];
    let current: ReactNode[] = [];
    let end = 0;

    function pushText(text: string) {
      if (text && (whitespace || text.trim() !== '')) current.push(text.replaceAll(HIDDEN, '<'));
    }

    for (const match of input.matchAll(TAG)) {
      const [raw, closing, tag, selfClosing] = match as unknown as [string, string, string, string];
      const component = getComponent(tag);
      if (component === undefined) continue;
      if (closing && stack.at(-1)?.tag !== tag) continue;

      pushText(input.slice(end, match.index));
      end = match.index + raw.length;

      if (closing) {
        const opener = stack.pop()!;
        const element = createElement(opener.component, { key: nodeKey++ }, ...current);
        current = opener.siblings;
        current.push(element);
      } else if (selfClosing) {
        current.push(createElement(component, { key: nodeKey++ }));
      } else {
        stack.push({ tag, raw, component, siblings: current });
        current = [];
      }
    }

    pushText(input.slice(end));

    // An opening tag that was never closed is text after all
    while (stack.length > 0) {
      const { raw, siblings } = stack.pop()!;
      current = [...siblings, raw, ...current];
    }

    return current;
  }

  return createElement(Fragment, undefined, ...parseNode(html));
}
