import * as t from '@babel/types';
import type { TransformOptions } from '@saykit/config';
import type { CompositeMessage } from '@saykit/config/messages';
import { collectPlaceholders, generateDescriptor } from '@saykit/transform-js/generator';

export function generateSayJSXElement(message: CompositeMessage, options?: TransformOptions) {
  const children = collectPlaceholders(message.children);

  // The same lookup a call makes, as props
  const { id, message: fallback } = generateDescriptor(message, options);
  const attributes = [
    ...(id ? [t.jsxAttribute(t.jsxIdentifier('id'), id as t.StringLiteral)] : []),
    // Always an expression, as a JSX string has no escapes for the quotes a message may hold
    ...(fallback
      ? [t.jsxAttribute(t.jsxIdentifier('message'), t.jsxExpressionContainer(fallback))]
      : []),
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
