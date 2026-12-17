import { escapeIcuLiteral } from './escape.js';
import { getBranchCase } from './identifier.js';
import {
  ArgumentMessage,
  ChoiceMessage,
  CompositeMessage,
  ElementMessage,
  LiteralMessage,
  type Message,
} from './types.js';

/**
 * What `#` means here: `undefined` outside `plural`/`ordinal`, otherwise the selector it stands
 * for,
 * and a literal `#` must be escaped. A nested `select` inherits it, a nested plural replaces it.
 */
type HashScope = string | undefined;

export function convertMessageToIcu(message: Message) {
  function internalConvertMessageToIcu(message: Message, hash: HashScope): string {
    switch (true) {
      case message instanceof LiteralMessage:
        return escapeIcuLiteral(String(message.text), hash !== undefined);

      case message instanceof ArgumentMessage: {
        // The plural's own selector is written `#`, the spelling translators expect.
        // A formatted argument is not interchangeable with it
        if (!message.format && hash !== undefined && String(message.identifier) === hash)
          return '#';

        const parts = [String(message.identifier)];
        if (message.format) parts.push(message.format.type);
        if (message.format?.style) parts.push(message.format.style);
        return `{${parts.join(', ')}}`;
      }

      case message instanceof ElementMessage: {
        // Self-closing only if childless in source, so translators cannot insert unexpected content.
        // A pair whose children render to nothing stays a pair
        if (message.children.length === 0) return `<${String(message.identifier)}/>`;
        const children = message.children.map((m) => internalConvertMessageToIcu(m, hash)).join('');
        return `<${String(message.identifier)}>${children}</${String(message.identifier)}>`;
      }

      case message instanceof ChoiceMessage: {
        const scope = message.kind === 'select' ? hash : String(message.identifier);
        const branches = message.branches
          .map(({ identifier, value }) => ({
            identifier: getBranchCase(message.kind, identifier),
            value: internalConvertMessageToIcu(value, scope),
          }))
          .map(({ identifier, value }) => `  ${identifier} {${value}}\n`)
          .join('');
        const format = message.kind === 'ordinal' ? 'selectordinal' : message.kind;
        // `select` has no number to offset, so an offset there would be invalid ICU
        const offset =
          message.offset === undefined || message.kind === 'select'
            ? ''
            : ` offset:${message.offset}`;
        return `{${String(message.identifier)}, ${format},${offset}\n${branches}}`;
      }

      case message instanceof CompositeMessage:
        return Object.entries(message.children)
          .map(([, m]) => internalConvertMessageToIcu(m, hash))
          .join('');

      default:
        throw new Error('Unknown message type', { cause: message });
    }
  }

  return internalConvertMessageToIcu(message, undefined).trim();
}
