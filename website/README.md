# SayKit documentation

Run these commands from the repository root, then open [the quickstart](http://localhost:3000/getting-started/quickstart).

```sh
pnpm install
pnpm build
pnpm --filter website dev
```

## Edit a guide

1. Find the page under [content](./content). Each MDX file starts with a title and description.
2. For a new page, add its filename without `.mdx` to the section's `meta.json`. The URL follows the path under `content`, for example `/integrations/vue`.
3. Check the page in the sidebar and follow its links. Compare code samples with the corresponding [example app](../examples).
4. Run `pnpm --filter website types:check` and `pnpm --filter website build` before publishing.

## Where the site reads content

- [Content loader](./lib/source.ts) supplies the page tree.
- [Documentation routes](./app/%28docs%29) render the guides and reference pages.
- [Home and playground](./app/%28home%29) live outside the docs layout.
- [Search](./app/api/search/route.ts) and [plain text export](./app/llms-full.txt/route.ts) expose the same documentation.
