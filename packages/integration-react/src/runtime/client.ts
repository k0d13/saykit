'use client';

import {
  createContext,
  createElement,
  type PropsWithChildren,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { createView, type Store, type View } from 'saykit';

const SayContext = createContext<View | null>(null);
if (process.env.NODE_ENV !== 'production') SayContext.displayName = 'SayContext';

/**
 * Where a provider takes its view from.
 *
 * A store is reactive and can switch locale, but cannot cross the server/client boundary.
 * A locale and its messages can, though the provider built from them has nothing to switch to.
 */
export type SayProviderProps =
  | { store: Store; locale?: never; messages?: never; options?: never }
  | { store?: never; locale: string; messages: View.Messages; options?: View.Options }
  // No props: the server build fills them in from the established view
  | { store?: never; locale?: never; messages?: never; options?: never };

/**
 * Provide a {@link View} to descendant **client** components via context.
 * Must wrap any component tree using {@link useSay} or {@link Say}.
 *
 * @param props.store The store to follow, for an application that switches
 *   locale on the client
 * @param props.locale The current locale, for one that was given a single
 *   locale by the server
 * @param props.messages The messages for that locale, which should be
 *   referentially stable rather than a fresh object literal per render
 * @param props.options How that locale's view formats its messages, as the
 *   server's view was built with
 */
export function SayProvider({
  store,
  locale,
  messages,
  options,
  children,
}: PropsWithChildren<SayProviderProps>) {
  // Read out, so a fresh options literal per render does not rebuild the store
  const bidiIsolation = options?.bidiIsolation;

  // Memoised, as a new `subscribe` each render would resubscribe
  const [subscribe, read] = useMemo(() => {
    // Called on the store so a class-based `Store` keeps `this`
    if (store)
      return [(listener: () => void) => store.subscribe(listener), () => store.say] as const;
    if (locale === undefined || !messages)
      throw new Error("'SayProvider' must be given a store, or a locale and its messages");

    // No store here, as importing `createStore` would ship it to every app
    const say = createView(locale, messages, { bidiIsolation });
    return [() => () => {}, () => say] as const;
  }, [store, locale, messages, bidiIsolation]);

  // Here rather than in `useSay`, so a page of messages is one subscription
  const say = useSyncExternalStore<View>(subscribe, read, read);

  return createElement(SayContext.Provider, { value: say }, children);
}

/**
 * Get the current {@link View}, on the client.
 * Must be called within a {@link SayProvider}.
 *
 * The component re-renders when the store switches locale, so the view this
 * returns is the current one rather than the one the tree first mounted with.
 *
 * There is no hook for the store behind it: a store is a module-scope value,
 * so a locale picker imports the one it built and calls {@link Store.set} on
 * it. A provider given a locale and its messages has no catalogue to switch
 * through anyway.
 *
 * @returns The current {@link View}
 * @throws If no provider is in the component tree
 */
export function useSay(): View {
  const say = useContext(SayContext);
  if (!say) throw new Error("'useSay' must be used within a 'SayProvider'");
  return say;
}
