---
title: Removing kit assets (recommended)
---

Remove the "Setup and Eject pages" last if you still plan to follow other sections: that step deletes this guide.

## The landing page

We've got some landing page complexity, since we're using the same codebase for three websites: https://b2bsaaskit.com, https://PromptsWithFriends.com, and the instructons on https://localhost:3000.

To replace all this with a single landing page:

- `rm src/assets/free.svg` (`src/assets/b2b7.svg` is also used as the favicon, see the next section)
- `rm src/components/landing/Prod.astro src/components/landing/B2B.astro src/components/landing/Dev.astro`
- Replace `src/pages/index.astro` with:

```
---
import Layout from '../layouts/Layout.astro';

export const prerender = true;
---

<Layout title="Landing">
	<main class="container mx-auto my-8">
		<h1 class="text-4xl">Landing!</h1>
	</main>
</Layout>
```

## Favicon

- Replace `public/favicon.ico` with your `.ico` file
- In `src/layouts/Layout.astro`, remove the `import pwf from '../assets/b2b7.svg?url';` line and replace `<link rel="icon" type="image/svg+xml" href={pwf} />` with `<link rel="icon" href="/favicon.ico" />`
- Once the landing page is replaced too, `rm src/assets/b2b7.svg`

## Faq page

- `rm src/pages/faq.astro src/components/landing/faq.astro`

## Setup and Eject pages

- `rm -r src/pages/setup src/pages/eject`
- `rm -r src/content/ src/components/setup`
- `src/components/fogbender/Support.tsx` still links to `/setup`, and so does `src/components/landing/Dev.astro` (along with `/eject`) if you kept the original landing page. Remove those links

## Demos

- `rm -r src/pages/demo`
- `rm -r src/pages/survey src/lib/trpc/routers/surveys.ts src/components/survey/Survey.tsx`
- Edit `src/lib/trpc/root.ts` and remove two lines of code:

```diff
- import { surveysRouter } from './routers/surveys';

export const appRouter = createTRPCRouter({
	// ...
	settings: settingsRouter,
-	surveys: surveysRouter,
});
```

TODO
