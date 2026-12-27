import { loadConfig, type SayKitConfig, type SourceMap } from '@saykit/config';

export interface LoaderOptions {
  development: boolean;
  /** Unread, but bundlers cache by options, so a changed config transforms every file again */
  configHash: string;
}

/** The part of the loader API that webpack and Turbopack share. */
interface LoaderContext {
  resourcePath: string;
  getOptions(): LoaderOptions;
  callback(error: null, code: string, map?: SourceMap | string): void;
}

let config: SayKitConfig | undefined;

/** Rewrite `say` call sites before the bundler compiles a file, for Next.js on SWC. */
export default function sayKitLoader(this: LoaderContext, code: string, map?: SourceMap | string) {
  config ??= loadConfig();
  const { development } = this.getOptions();
  const result = config.transform(code, this.resourcePath, { development });

  if (!result || result.code === code) this.callback(null, code, map);
  else this.callback(null, result.code, result.map);
}
