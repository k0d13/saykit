import { generate } from '@babel/generator';
import * as parser from '@babel/parser';
import traverse_, { type NodePath } from '@babel/traverse';
import type * as t from '@babel/types';
import type { Transformer, TransformOptions, TransformResult } from '@saykit/config';
import { assignSequenceIdentifiers, type CompositeMessage } from '@saykit/config/messages';
import { isLoneArgument } from './generator.js';
import { collectLeadingComments, isEquivalentPlaceholder } from './parser.js';

const traverse = ((traverse_ as any).default || traverse_) as typeof traverse_;

/** How one kind of node is read as a message and written back as a runtime lookup. */
export interface Macro<Node extends t.Node = any> {
  type: Node['type'] | 'Expression';
  parse(node: Node): CompositeMessage | null;
  generate(message: CompositeMessage, options?: TransformOptions): t.Node;
}

export interface TransformerOptions {
  extensions: string[];
  plugins: parser.ParserPlugin[];
  macros: Macro[];
}

export interface BabelTransformer extends Transformer {
  transform(code: string, id: string, options?: TransformOptions): TransformResult;
}

export function createTransformer({
  extensions,
  plugins,
  macros,
}: TransformerOptions): BabelTransformer {
  function parse(code: string, id: string) {
    return parser.parse(code, {
      sourceType: 'module',
      sourceFilename: id,
      plugins,
      allowReturnOutsideFunction: true,
      ranges: true,
      attachComment: true,
      tokens: true,
    });
  }

  // Every macro is named `say` or `Say`, so a file without either needs no parse
  function mentionsSay(code: string) {
    return code.includes('say') || code.includes('Say');
  }

  function visit(
    program: ReturnType<typeof parse>,
    onMessage: (path: NodePath, message: CompositeMessage, macro: Macro) => void,
    { comments = false } = {},
  ) {
    const visitors = macros.map((macro) => [
      macro.type,
      (path: NodePath) => {
        // Only extraction needs comments; moving them in the transform would duplicate them
        if (comments) path.node.leadingComments = collectLeadingComments(path);
        const message = macro.parse(path.node);
        if (!message) return;
        assignSequenceIdentifiers(message, { current: 0 }, isEquivalentPlaceholder);
        onMessage(path, message, macro);
        path.skip();
      },
    ]);

    traverse(program, Object.fromEntries(visitors));
  }

  return {
    match(id) {
      return extensions.some((extension) => id.endsWith(extension));
    },

    extract(code, id) {
      if (!mentionsSay(code)) return [];

      const messages: CompositeMessage[] = [];
      visit(parse(code, id), (_path, message) => messages.push(message), { comments: true });

      // A lone value carries nothing a translator could change, so it never reaches the catalogue
      return messages
        .filter((message) => !isLoneArgument(message))
        .map((message) => ({
          message: message.toICUString(),
          translation: undefined,
          id: message.descriptor.id,
          context: message.descriptor.context,
          comments: message.comments,
          references: message.references,
        }));
    },

    transform(code, id, options) {
      if (!mentionsSay(code)) return { code };

      const program = parse(code, id);
      let replaced = false;
      visit(program, (path, message, macro) => {
        const call = macro.generate(message, options);
        // So an error thrown by the call maps to the macro
        call.loc = path.node.loc;
        path.replaceWith(call);
        replaced = true;
      });

      // Reprinting an untouched file is wasted work, and loses its formatting
      if (!replaced) return { code };
      const output = generate(
        program,
        {
          retainLines: true,
          comments: true,
          compact: false,
          sourceMaps: true,
          sourceFileName: id.replaceAll('\\', '/'),
        },
        code,
      );
      return { code: output.code, map: output.map ?? undefined };
    },
  };
}
