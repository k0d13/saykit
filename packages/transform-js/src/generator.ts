import * as t from '@babel/types';
import type { TransformOptions } from '@saykit/config';
import {
  ArgumentMessage,
  ChoiceMessage,
  compileMessage,
  CompositeMessage,
  ElementMessage,
  type Message,
} from '@saykit/config/messages';

/**
 * Whether a message is a single formatted value, e.g. `say.date(x)`. It has nothing to translate,
 * so it is never extracted and the call carries the message itself instead of an id.
 */
export function isLoneArgument(message: CompositeMessage) {
  const [child] = message.children;
  return message.children.length === 1 && child instanceof ArgumentMessage && !!child.format;
}

export interface GenerateOptions extends TransformOptions {
  /** Declare a value at module level, returning a reference to it */
  hoist?: (value: t.Expression) => t.Expression;
}

/**
 * What the call looks its message up by: a catalogue id, or the compiled message when nothing was
 * extracted. In development both, as a message just written is not in the catalogue yet.
 */
export function generateDescriptor(
  message: CompositeMessage,
  { development = false, hoist }: GenerateOptions = {},
) {
  const descriptor: { id?: t.Expression; message?: t.Expression } = {};
  const lone = isLoneArgument(message);
  if (!lone) descriptor.id = t.stringLiteral(message.descriptor.id ?? message.toHashString());
  if (lone || development) {
    const compiled = t.valueToNode(compileMessage(message.toICUString()));
    // The runtime caches by identity, so each call has to pass the same array
    descriptor.message = hoist && t.isArrayExpression(compiled) ? hoist(compiled) : compiled;
  }
  return descriptor;
}

export function generateSayCallExpression(message: CompositeMessage, options?: GenerateOptions) {
  const children = collectPlaceholders(message.children);

  const properties = t.objectExpression([
    ...Object.entries(generateDescriptor(message, options)).map(([key, value]) =>
      t.objectProperty(t.identifier(key), value),
    ),
    // A repeated identifier is still one property. The `_` prefix keeps numbered names valid and
    // stops an argument named `id` displacing the descriptor's own; the runtime strips one `_`
    ...[...children].map(([ident, expr]) => t.objectProperty(t.identifier(`_${ident}`), expr)),
  ]);

  return t.callExpression(t.memberExpression(message.accessor, t.identifier('call')), [properties]);
}

/** The expression behind each placeholder name, at any depth. */
export function collectPlaceholders(messages: Message[], found = new Map<string, t.Expression>()) {
  for (const message of messages) {
    if (
      message instanceof ArgumentMessage ||
      message instanceof ElementMessage ||
      message instanceof ChoiceMessage
    )
      found.set(String(message.identifier), message.expression);

    if (message instanceof ElementMessage || message instanceof CompositeMessage)
      collectPlaceholders(message.children, found);
    if (message instanceof ChoiceMessage)
      collectPlaceholders(
        message.branches.map((branch) => branch.value),
        found,
      );
  }
  return found;
}
