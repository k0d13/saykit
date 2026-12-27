import { generate } from '@babel/generator';
import * as parser from '@babel/parser';
import traverse_, { type NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import type { Transformer, TransformOptions, TransformResult } from '@saykit/config';
import { assignSequenceIdentifiers, type CompositeMessage } from '@saykit/config/messages';
import { type GenerateOptions, isLoneArgument } from './generator.js';
import { collectLeadingComments, isEquivalentPlaceholder } from './parser.js';

const traverse = ((traverse_ as any).default || traverse_) as typeof traverse_;

/** How one kind of node is read as a message and written back as a runtime lookup. */
export interface Macro<Node extends t.Node = any> {
  type: Node['type'] | 'Expression';
  parse(node: Node): CompositeMessage | null;
  generate(message: CompositeMessage, options?: GenerateOptions): t.Node;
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
      attachComment: true,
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

    // Macros are matched by name, and building scopes is slow
    traverse(program, { noScope: true, ...Object.fromEntries(visitors) });
  }

  /** Collects constants for the top of a module, under names its code does not use. */
  function createHoister(code: string) {
    const declarations: t.Statement[] = [];
    let suffix = 0;

    function hoist(value: t.Expression) {
      while (code.includes(`_message${suffix}`)) suffix++;
      const name = `_message${suffix++}`;
      declarations.push(
        t.variableDeclaration('const', [t.variableDeclarator(t.identifier(name), value)]),
      );
      return t.identifier(name);
    }

    /** Goes below the imports, before anything could run a macro. */
    function insert(body: t.Statement[]) {
      const index = body.findIndex((statement) => !t.isImportDeclaration(statement));
      body.splice(index, 0, ...declarations);
    }

    return { hoist, insert };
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
      const { hoist, insert } = createHoister(code);
      visit(program, (path, message, macro) => {
        const call = macro.generate(message, { ...options, hoist });
        // So an error thrown by the call maps to the macro
        call.loc = path.node.loc;
        path.replaceWith(call);
        replaced = true;
      });

      // Reprinting an untouched file is wasted work, and loses its formatting
      if (!replaced) return { code };
      insert(program.program.body);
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
