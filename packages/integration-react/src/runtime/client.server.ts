import 'server-only';
import { createElement, type ReactNode } from 'react';
import { SayProvider as ClientProvider } from './client.js';
import { getSay } from './server.js';

/**
 * The server build of `@saykit/react/client`. A store cannot cross the server/client boundary,
 * so `<SayProvider>` takes no props and passes on the {@link import('./server.js').setSay} view's
 * data.
 */
export function SayProvider({ children }: { children?: ReactNode }) {
  const say = getSay();
  return createElement(
    ClientProvider,
    { locale: say.locale, messages: say.messages, options: say.options },
    children,
  );
}
