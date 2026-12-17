import * as t from '@babel/types';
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

/**
 * The call's lookup property: a catalogue id, or the compiled message when nothing was extracted.
 */
export function generateDescriptorProperty(message: CompositeMessage) {
  if (isLoneArgument(message))
    return t.objectProperty(
      t.identifier('message'),
      t.valueToNode(compileMessage(message.toICUString())),
    );
  const id = message.descriptor.id ?? message.toHashString();
  return t.objectProperty(t.identifier('id'), t.stringLiteral(id));
}

export function generateSayCallExpression(message: CompositeMessage) {
  const children = collectPlaceholders(message.children);

  const properties = t.objectExpression([
    generateDescriptorProperty(message),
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
