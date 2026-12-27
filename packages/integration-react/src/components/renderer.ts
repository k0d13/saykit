import {
  cloneElement,
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

type Slot = string | ReactElement;

interface Opener {
  tag: string;
  raw: string;
  slot: Slot;
  siblings: ReactNode[];
}

const TAG = /<(\/?)(\w+)\s*(\/?)>/g;

// Stands in for a `<` that came from a value, which is text and never a tag
const HIDDEN = '\u{E000}';

export function hideTags(value: string) {
  return value.includes('<') ? value.replaceAll('<', HIDDEN) : value;
}

function reveal(text: string) {
  return text.includes(HIDDEN) ? text.replaceAll(HIDDEN, '<') : text;
}

/** Clones, as a component made during render would remount its element every time. */
function fill(slot: Slot, position: number, children: ReactNode[]) {
  if (!isValidElement(slot)) return createElement(slot, { key: position }, ...children);
  // Changing an element's own key still remounts it
  const key = slot.key === null ? position : `${position}:${slot.key}`;
  return cloneElement(slot, { key }, ...children);
}

/**
 * Turn a formatted message into text and elements. A function, not a component, to keep the tree
 * shallow.
 *
 * @param resolve The element behind a tag. A tag with none stays text
 * @param whitespace Whether to keep whitespace-only text, which React Native cannot render bare
 */
export function render(
  message: string,
  resolve: (tag: string) => Slot | undefined,
  whitespace = true,
): ReactNode {
  if (!message.includes('<')) return whitespace || message.trim() !== '' ? reveal(message) : null;

  const stack: Opener[] = [];
  let current: ReactNode[] = [];
  let position = 0;
  let end = 0;

  function pushText(text: string) {
    if (text && (whitespace || text.trim() !== '')) current.push(reveal(text));
  }

  // The pattern is shared and keeps its place
  TAG.lastIndex = 0;
  for (let match = TAG.exec(message); match; match = TAG.exec(message)) {
    const [raw, closing, tag, selfClosing] = match as unknown as [string, string, string, string];
    const slot = resolve(tag);
    if (slot === undefined) continue;
    if (closing && stack.at(-1)?.tag !== tag) continue;

    pushText(message.slice(end, match.index));
    end = match.index + raw.length;

    if (closing) {
      const opener = stack.pop()!;
      const element = fill(opener.slot, position++, current);
      current = opener.siblings;
      current.push(element);
    } else if (selfClosing) {
      current.push(fill(slot, position++, []));
    } else {
      stack.push({ tag, raw, slot, siblings: current });
      current = [];
    }
  }

  pushText(message.slice(end));

  // A tag that was never closed is text
  while (stack.length > 0) {
    const { raw, siblings } = stack.pop()!;
    current = [...siblings, raw, ...current];
  }

  return current;
}
