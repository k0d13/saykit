import * as t from '@babel/types';
import type { CompositeMessage } from '@saykit/config/messages';
import { collectPlaceholders, generateDescriptorProperty } from '@saykit/transform-js/generator';

export function generateSayJSXElement(message: CompositeMessage) {
  const children = collectPlaceholders(message.children);

  // The same lookup a call makes, as a prop
  const descriptor = generateDescriptorProperty(message);
  const attributes = [
    t.jsxAttribute(
      t.jsxIdentifier((descriptor.key as t.Identifier).name),
      t.isStringLiteral(descriptor.value)
        ? descriptor.value
        : t.jsxExpressionContainer(descriptor.value as t.Expression),
    ),
    ...(message.whitespace === undefined
      ? []
      : [
          t.jsxAttribute(
            t.jsxIdentifier('whitespace'),
            t.jsxExpressionContainer(t.booleanLiteral(message.whitespace)),
          ),
        ]),
    // A repeated identifier is still one prop. The `_` prefix keeps numbered names valid and avoids
    // clashing with `id`, `whitespace`, `key` or `ref`; the runtime strips one `_`
    ...[...children].map(([k, e]) =>
      t.jsxAttribute(t.jsxIdentifier(`_${k}`), t.jsxExpressionContainer(e)),
    ),
  ];

  return t.jsxElement(t.jsxOpeningElement(t.jsxIdentifier('Say'), attributes, true), null, []);
}
