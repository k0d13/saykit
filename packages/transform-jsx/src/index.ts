import { generateSayCallExpression } from '@saykit/transform-js/generator';
import { parseExpression } from '@saykit/transform-js/parser';
import { createTransformer } from '@saykit/transform-js/transformer';
import { generateSayJSXElement } from './generator.js';
import { parseJSXElement } from './parser.js';

function createJsxTransformer() {
  return createTransformer({
    extensions: ['.jsx', '.tsx'],
    plugins: ['typescript', 'jsx'],
    macros: [
      { type: 'Expression', parse: parseExpression, generate: generateSayCallExpression },
      { type: 'JSXElement', parse: parseJSXElement, generate: generateSayJSXElement },
    ],
  });
}

export default createJsxTransformer;
