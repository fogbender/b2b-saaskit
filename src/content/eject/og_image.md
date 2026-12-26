---
title: Open Graph Image
---

how to remove the open graph image generation

- `pnpm remove @resvg/resvg-js satori`
- `rm public/og/background.png`
- `rm -r src/pages/og/`
- In `src/components/head/SEO.astro`, remove the `getGeneratorUrl` import and `ogImageTitle` from the `Astro.props` destructuring, and replace the `imageUrl` constant with an image of your own, for example `public/og.png`:

```ts
const imageUrl = ogImage || new URL("/og.png", Astro.url.origin).toString();
```

- In `src/pages/prompts/[promptId].astro`, remove the `getGeneratorForPromptUrl` import, the `const ogImage = getGeneratorForPromptUrl({ ... });` statement, and `ogImage` from the `return` below it, from `const { title, description, ogImage }`, and from the `<AppLayout>` props
- you can remove mention of `@resvg/resvg-js` from `astro.config.mjs`, then run `pnpm fix` to tidy up the formatting
