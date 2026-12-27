import * as z from 'zod';

function fn<T>() {
  return z.custom<T>((v) => typeof v === 'function');
}

export const Message = z.object({
  message: z.string(),
  translation: z.string().optional(),
  id: z.string().optional(),
  context: z.string().optional(),
  comments: z.string().array(),
  references: z.string().array(),
  /** Format-level flags, such as PO's `fuzzy`, kept so a formatter can write them back */
  flags: z.string().array().optional(),
});
export type Message = z.infer<typeof Message>;

export const Formatter = z.object({
  extension: z.templateLiteral(['.', z.string()]),
  parse: fn<(content: string) => Message[]>(),
  stringify:
    fn<(messages: Message[], context: { locale: string; existingContent?: string }) => string>(),
});
export type Formatter = z.infer<typeof Formatter>;

/** A version 3 source map, back to the code the transformer was given. */
export interface SourceMap {
  version: number;
  sources: string[];
  sourcesContent?: (string | null)[];
  names: string[];
  mappings: string;
  file?: string;
}

export interface TransformResult {
  code: string;
  /** Left out when the code was rewritten without tracking where it came from */
  map?: SourceMap;
}

export interface TransformOptions {
  /** Whether each call should also carry its message, to show before the message is extracted */
  development?: boolean;
}

export const Transformer = z.object({
  match: fn<(id: string) => boolean>(),
  extract: fn<(code: string, id: string) => Message[]>(),
  transform:
    fn<(code: string, id: string, options?: TransformOptions) => string | TransformResult>(),
});
export type Transformer = z.infer<typeof Transformer>;

/** A message declared in the config: the source string, or an object adding descriptor metadata. */
export const DeclaredMessage = z.string().or(
  z.object({
    message: z.string(),
    context: z.string().optional(),
    comments: z.string().array().optional(),
  }),
);
export type DeclaredMessage = z.infer<typeof DeclaredMessage>;

const Bucket = z.object({
  include: z.string().array(),
  exclude: z.string().array().optional(),
  output: z.templateLiteral([z.string(), '{locale}', z.string(), '.{extension}']),
  /**
   * Messages with no call site to extract, such as strings for a manifest, store listing or email
   * subject. Keyed by a hand-written id and merged into every extraction.
   */
  messages: z.record(z.string(), DeclaredMessage).optional(),
  formatter: Formatter,
  transformer: Transformer.or(Transformer.array()),
});

export const Config = z.object({
  locales: z.tuple([z.string()], z.string()),
  /**
   * Per-locale fallback chains, most specific first, e.g.
   * `{ 'en-NZ': ['en-GB'], 'es-MX': 'es' }`. The source locale (first entry of
   * `locales`) is always the final fallback.
   */
  fallbackLocales: z.record(z.string(), z.string().or(z.string().array())).optional(),
  buckets: Bucket.array(),
});
export type ConfigInput = z.input<typeof Config>;
export type ParsedConfig = z.output<typeof Config>;
