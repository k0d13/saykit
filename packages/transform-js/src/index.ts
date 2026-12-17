import { generateSayCallExpression } from './generator.js';
import { parseExpression } from './parser.js';
import { createTransformer } from './transformer.js';

function createJsTransformer() {
  return createTransformer({
    extensions: ['.js', '.cjs', '.mjs', '.ts', '.mts', '.cts'],
    plugins: ['typescript'],
    macros: [{ type: 'Expression', parse: parseExpression, generate: generateSayCallExpression }],
  });
}

export default createJsTransformer;
