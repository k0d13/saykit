import { PRODUCTION } from './build.js';
import { label } from './inspect.js';
import type { Store } from './store.js';
import type { View } from './view.js';

export namespace Scope {
  /**
   * Where a scope holds the view a piece of work is running under.
   *
   * This is `AsyncLocalStorage`'s own shape, so node's is passed directly and
   * any polyfill fits without an adapter. saykit imports none of them: which
   * storage to use, if any, is the application's choice.
   *
   * @example
   * ```ts
   * import { AsyncLocalStorage } from 'node:async_hooks';
   *
   * const scope = createScope(new AsyncLocalStorage());
   * ```
   */
  export interface Storage {
    /** The view established by the innermost enclosing {@link Scope.run}. */
    getStore(): View | undefined;

    /** Run a callback with a view in place. */
    run<Args extends unknown[], Return>(
      view: View,
      callback: (...args: Args) => Return,
      ...args: Args
    ): Return;
  }

  /**
   * Where a scope reads its view outside {@link Scope.run}: the view itself,
   * or a store to read {@link Store.say} from on every access, so a scope
   * follows that store's switches without subscribing to it.
   */
  export type Source<Locale extends string = string> = View<Locale> | Store<Locale>;
}

/**
 * Which view the work running right now is saying things in.
 *
 * A scope is how code reaches a view without being handed it:
 * {@link Scope.say} is imported once at the top of a module and resolves, on
 * every use, to the view established around the call.
 *
 * On a server a {@link Scope.Storage} makes that one view per request, kept
 * across every await and invisible to the requests beside it. A browser has
 * one locale at a time, so a scope built without a storage holds one view,
 * and {@link Scope.use} is how a store establishes it.
 */
export interface Scope {
  /**
   * The current view, read through the scope on every use.
   *
   * Callable and carrying the macros like any `View`, but not bound to a
   * locale: each read resolves the view established around the call, which is
   * what lets a module import it once and still say the right thing for the
   * request it ends up serving.
   *
   * @throws On use, if no view is in scope
   */
  readonly say: View;

  /**
   * Run a callback with a view in scope. Everything it calls, at any depth,
   * reads that view from {@link say}.
   *
   * With a {@link Scope.Storage}, each call is isolated and keeps its view
   * across every await. Without one, the previous view is put back when the
   * callback returns, so an async callback keeps its view only until its
   * first await.
   *
   * @param view View to establish for the duration
   * @param callback Callback to run
   * @param args Arguments to call it with
   * @returns Whatever the callback returns
   */
  run<Args extends unknown[], Return>(
    view: View,
    callback: (...args: Args) => Return,
    ...args: Args
  ): Return;

  /**
   * Establish the view to read outside any {@link run}.
   *
   * A browser has no request to hang a scope on, so this is how it establishes
   * one, usually from a store, which is read on every access and so follows
   * its switches.
   *
   * A server should prefer a scope per request. This is still useful there for
   * a process that only ever serves one locale, such as a CLI or a worker.
   *
   * @param source The view to read, or a store to read it from, or `undefined`
   *   to leave none
   * @returns A function that puts back whatever was there before
   */
  use(source: Scope.Source | undefined): () => void;
}

const NO_VIEW =
  "No view is in scope for 'say'. Use 'scope.run(view, callback)' or 'scope.use(store)'.";

/** For a scope built without a storage: a browser has one locale at a time. */
function createVariableStorage(): Scope.Storage {
  let running: View | undefined;

  return {
    getStore: () => running,

    run(view, callback, ...args) {
      const previous = running;
      running = view;
      try {
        return callback(...args);
      } finally {
        running = previous;
      }
    },
  };
}

/**
 * Create a {@link Scope}.
 *
 * @example
 * ```ts
 * // A server: one view per request, and `say` anywhere inside it
 * export const scope = createScope(new AsyncLocalStorage());
 * export const { say } = scope;
 *
 * scope.run(catalogue.locale(locale), handler);
 * ```
 *
 * @example
 * ```ts
 * // A browser: one locale at a time, read from a store
 * export const { say, use } = createScope();
 *
 * use(store);
 * ```
 *
 * @param storage Where to hold the view, normally an `AsyncLocalStorage`. Left
 *   out, the scope holds one view for the whole program, which is what a
 *   browser wants
 * @returns The scope
 */
export function createScope(storage: Scope.Storage = createVariableStorage()): Scope {
  interface Use {
    source: Scope.Source | undefined;
    previous: Use | undefined;
    restored?: boolean;
  }

  let latest: Use | undefined;

  function peek(): View | undefined {
    const running = storage.getStore();
    if (running) return running;
    const source = latest?.source;
    // A view is callable and a store is not
    return !source || typeof source === 'function' ? source : source.say;
  }

  function resolve(): View {
    const view = peek();
    if (!view) throw new Error(NO_VIEW);
    return view;
  }

  // A scope resolves a view; it is not somewhere to put one
  function refuse() {
    return false;
  }

  // An arrow function target has no `prototype` to keep in step with the view's
  const say = new Proxy((() => {}) as unknown as View, {
    // Resolved first, so no view in scope is reported ahead of a missing plugin
    apply: (_target, _this, args: unknown[]) =>
      (resolve() as (...a: unknown[]) => unknown)(...args),
    get: (_target, property) => Reflect.get(resolve(), property),
    has: (_target, property) => Reflect.has(resolve(), property),
    ownKeys: () => Reflect.ownKeys(resolve()),
    getOwnPropertyDescriptor: (_target, property) => {
      const descriptor = Reflect.getOwnPropertyDescriptor(resolve(), property);
      // A proxy may not report a property its target lacks as non-configurable
      return descriptor && { ...descriptor, configurable: true };
    },
    set: refuse,
    defineProperty: refuse,
    deleteProperty: refuse,
  });

  const scope: Scope = {
    say,

    run(view, callback, ...args) {
      return storage.run(view, callback, ...args);
    },

    use(source) {
      const mine: Use = (latest = { source, previous: latest });

      return () => {
        mine.restored = true;
        // Restores may arrive in any order, so skip back past every one already restored
        while (latest?.restored) latest = latest.previous;
      };
    },
  };

  if (!PRODUCTION) label(scope, 'Scope', () => peek()?.locale);
  return Object.freeze(scope);
}
