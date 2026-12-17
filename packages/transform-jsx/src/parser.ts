import * as t from '@babel/types';
import {
  ArgumentMessage,
  AUTO_INCREMENT_IDENTIFIER,
  ChoiceMessage,
  CompositeMessage,
  ElementMessage,
  isArgumentType,
  LiteralMessage,
  validateArgumentStyle,
  validateBranchIdentifier,
  type Message,
} from '@saykit/config/messages';
import { getTranslatorComments, unwrapPlaceholder } from '@saykit/transform-js/parser';

/**
 * Attribute naming the ICU tag an element extracts as: `<a say-tag="link">` becomes
 * `<link></link>` rather than `<0></0>`. It never reaches the real element.
 */
type Attributes = t.JSXOpeningElement['attributes'];

const TAG_ATTRIBUTE = 'say-tag';

// A tag name is also used as a JSX prop name
const TAG_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function parseJSXContainerElement(element: t.JSXElement): CompositeMessage | null {
  if (element.openingElement.selfClosing) return null;
  const processed = processJSXOpeningElement(element.openingElement);
  if (!processed) return null;
  const [accessor] = processed;

  return new CompositeMessage(
    getDescriptor(element.openingElement.attributes),
    getTranslatorComments(element.leadingComments),
    getReferences(element),
    buildMessageChildren(element),
    accessor as t.Expression,
    getBooleanAttribute(element.openingElement.attributes, 'whitespace'),
  );
}

function getDescriptor(attributes: Attributes) {
  return {
    id: getStringAttribute(attributes, 'id'),
    context: getStringAttribute(attributes, 'context'),
  };
}

export function parseJSXOpeningElement(
  element: t.JSXOpeningElement,
  comments?: readonly t.Comment[] | null,
): CompositeMessage | null {
  if (!element.selfClosing) return null;
  const processed = processJSXOpeningElement(element);
  if (!processed) return null;
  const [accessor, kind] = processed;

  const wrap = (children: Message[]) =>
    new CompositeMessage(
      getDescriptor(element.attributes),
      getTranslatorComments(comments),
      getReferences(element),
      children,
      accessor as t.Expression,
    );

  if (typeof kind === 'string' && ['select', 'ordinal', 'plural'].includes(kind)) {
    const offset = kind === 'select' ? undefined : findPluralOffset(element.attributes);

    const branches = element.attributes.reduce<{ identifier: string; value: Message }[]>((b, a) => {
      if (!t.isJSXAttribute(a)) return b;

      let identifier = getAttributeNameAsString(a);
      if (identifier === '_' || identifier === 'id' || identifier === 'context') return b;
      // `offset` is a modifier on the selector, not a case to select
      if (offset !== undefined && identifier === 'offset') return b;
      if (
        identifier.startsWith('_') &&
        identifier.length > 1 &&
        !Number.isNaN(+identifier.slice(1))
      )
        identifier = identifier.slice(1);

      if (t.isStringLiteral(a.value)) {
        b.push({ identifier, value: new LiteralMessage(a.value.value) });
      } else if (t.isJSXExpressionContainer(a.value)) {
        if (t.isJSXElement(a.value.expression)) {
          b.push({
            identifier,
            value: parseJSXElement(a.value.expression, true),
          });
        } else if (t.isJSXFragment(a.value.expression)) {
          // A fragment is how JSX writes an interpolating branch: `one={<>{n} day</>}`
          const fragment = a.value.expression;
          b.push({
            identifier,
            value: new CompositeMessage({}, [], [], buildMessageChildren(fragment), fragment),
          });
        } else if (t.isExpression(a.value.expression)) {
          const [name, value] = unwrapPlaceholder(a.value.expression);
          b.push({ identifier, value: new ArgumentMessage(name, value) });
        }
      }

      return b;
    }, []);

    for (const branch of branches) validateBranchIdentifier(kind, branch.identifier);

    const initialiser = getValueAttribute(element.attributes, '_');
    if (!initialiser) return null;
    const [identifier, selector] = unwrapPlaceholder(initialiser);
    return wrap([new ChoiceMessage(kind, identifier, branches, selector, offset)]);
  }

  if (typeof kind === 'string' && isArgumentType(kind)) {
    const initialiser = getValueAttribute(element.attributes, '_');
    if (!initialiser) return null;

    const style = getStringAttribute(element.attributes, 'style');
    if (style !== undefined) validateArgumentStyle(kind, style);

    const [identifier, value] = unwrapPlaceholder(initialiser);
    return wrap([new ArgumentMessage(identifier, value, { type: kind, style })]);
  }

  return null;
}

/** The plural's `offset`, with the same constraints as the JS parser's counterpart. */
function findPluralOffset(attributes: Attributes) {
  for (const attribute of attributes) {
    if (!t.isJSXAttribute(attribute)) continue;
    if (getAttributeNameAsString(attribute) !== 'offset') continue;
    const value = t.isJSXExpressionContainer(attribute.value)
      ? attribute.value.expression
      : undefined;
    if (!t.isNumericLiteral(value) || !Number.isInteger(value.value) || value.value < 0)
      throw new Error('Invalid offset, it must be a whole number literal');
    return value.value;
  }
  return undefined;
}

/**
 * The children the JSX transform would compile, so a message extracts as the rendered text:
 * whitespace collapsed as JSX does, expression containers unwrapped, comments dropped.
 */
function buildMessageChildren(element: t.JSXElement | t.JSXFragment, into: Message[] = []) {
  return t.react.buildChildren(element).reduce<Message[]>((p, c) => {
    const literal = getExpressionAsLiteralText(c);

    if (literal !== undefined) {
      pushLiteral(p, literal);
    } else if (t.isJSXElement(c)) {
      p.push(parseJSXElement(c, true));
    } else if (t.isJSXFragment(c)) {
      // A fragment renders no element, so its children belong to the surrounding sentence
      buildMessageChildren(c, p);
    } else if (t.isExpression(c)) {
      const [identifier, value] = unwrapPlaceholder(c);
      p.push(new ArgumentMessage(identifier, value));
    }

    return p;
  }, into);
}

/** Append text, merging into a preceding literal so `Hello{' '}world` is one run of text. */
function pushLiteral(messages: Message[], text: string) {
  if (!text) return;

  const last = messages.at(-1);
  if (last instanceof LiteralMessage) {
    messages[messages.length - 1] = new LiteralMessage(last.text + text);
  } else {
    messages.push(new LiteralMessage(text));
  }
}

/**
 * The text a child renders as, if knowable at build time. This lets `{' '}` preserve
 * whitespace across a line break.
 */
function getExpressionAsLiteralText(expression: t.Node) {
  if (t.isStringLiteral(expression)) return expression.value;
  // A number is sentence content, not a value the caller supplies
  if (t.isNumericLiteral(expression)) return String(expression.value);
  // A signed number such as `{-1}` is a unary expression, not a literal
  if (
    t.isUnaryExpression(expression) &&
    (expression.operator === '-' || expression.operator === '+') &&
    t.isNumericLiteral(expression.argument)
  ) {
    return String(
      expression.operator === '-' ? -expression.argument.value : expression.argument.value,
    );
  }
  // JSX renders nothing for these
  if (t.isBooleanLiteral(expression) || t.isNullLiteral(expression)) return '';
  if (t.isTemplateLiteral(expression) && expression.expressions.length === 0) {
    const [chunk] = expression.quasis;
    // One chunk, which only fails to cook on an escape that is a syntax error here anyway
    /* v8 ignore next */
    return chunk?.value.cooked ?? '';
  }
  return undefined;
}

function processJSXOpeningElement(element: t.JSXOpeningElement): [t.Node, string | null] | null {
  if (t.isJSXIdentifier(element.name) && element.name.name === 'Say') {
    return [element.name, null];
  }

  if (
    t.isJSXMemberExpression(element.name) &&
    t.isJSXIdentifier(element.name.object) &&
    element.name.object.name === 'Say' &&
    t.isJSXIdentifier(element.name.property)
  ) {
    return [element.name.object, element.name.property.name.toLowerCase()];
  }

  return null;
}

export function parseJSXElement(element: t.JSXElement, fallback?: false): CompositeMessage | null;
export function parseJSXElement(
  element: t.JSXElement,
  fallback: true,
): CompositeMessage | ElementMessage;
export function parseJSXElement(element: t.JSXElement, fallback?: boolean): Message | null {
  const message = element.openingElement.selfClosing
    ? parseJSXOpeningElement(element.openingElement, element.leadingComments)
    : parseJSXContainerElement(element);

  if (message) return message;
  if (!fallback) return null;

  const identifier = takeElementTag(element) ?? AUTO_INCREMENT_IDENTIFIER;

  if (element.openingElement.selfClosing) return new ElementMessage(identifier, [], element);

  const fake = t.jsxElement(
    t.jsxOpeningElement(t.jsxIdentifier('Say'), []),
    t.jsxClosingElement(t.jsxIdentifier('Say')),
    element.children,
  );
  // `parseJSXElement(fake, true)` always resolves (the synthesised element is a
  // `Say` container), so the wrapped message is never null
  const wrapped = parseJSXElement(fake, true)!;
  return new ElementMessage(identifier, [wrapped], element);
}

/**
 * Read and remove the element's tag name attribute. Only static strings name a tag; otherwise
 * it is left in place and the element is auto-numbered.
 */
function takeElementTag(element: t.JSXElement) {
  const attributes = element.openingElement.attributes;
  const index = attributes.findIndex(
    (a) => t.isJSXAttribute(a) && getAttributeNameAsString(a) === TAG_ATTRIBUTE,
  );
  if (index === -1) return undefined;

  const attribute = attributes[index] as t.JSXAttribute;
  // Both `say-tag="link"` and `say-tag={'link'}` are static; anything else is
  // only known at runtime, too late to name a tag with
  const value = t.isJSXExpressionContainer(attribute.value)
    ? attribute.value.expression
    : attribute.value;
  if (!t.isStringLiteral(value)) return undefined;

  const tag = value.value;
  if (!TAG_PATTERN.test(tag))
    throw new Error(
      `Invalid '${TAG_ATTRIBUTE}' value '${tag}', expected a letter or underscore followed by letters, digits, or underscores`,
    );

  attributes.splice(index, 1);
  return tag;
}

function getReferences(node: t.Node) {
  if (!node.loc?.filename) return [];
  return [`${node.loc.filename}:${node.loc.start.line}`];
}

function getAttributeNameAsString(attribute: t.JSXAttribute) {
  // A JSX attribute name is always an identifier or a namespaced name
  return t.isJSXIdentifier(attribute.name) ? attribute.name.name : attribute.name.name.name;
}

function findAttribute(attributes: Attributes, name: string) {
  return attributes.find(
    (a): a is t.JSXAttribute => t.isJSXAttribute(a) && getAttributeNameAsString(a) === name,
  );
}

function getStringAttribute(attributes: Attributes, name: string) {
  const value = findAttribute(attributes, name)?.value;
  return t.isStringLiteral(value) ? value.value : undefined;
}

function getValueAttribute(attributes: Attributes, name: string) {
  const value = findAttribute(attributes, name)?.value;
  if (t.isStringLiteral(value)) return value;
  if (t.isJSXExpressionContainer(value) && t.isExpression(value.expression))
    return value.expression;
  return undefined;
}

function getBooleanAttribute(attributes: Attributes, name: string) {
  const attribute = findAttribute(attributes, name);
  if (!attribute) return undefined;
  // A bare attribute such as `whitespace` means `true`
  if (attribute.value == null) return true;
  const { value } = attribute;
  if (t.isJSXExpressionContainer(value) && t.isBooleanLiteral(value.expression))
    return value.expression.value;
  return undefined;
}
