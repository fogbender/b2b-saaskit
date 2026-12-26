---
title: Replacing Vercel (service)
---

The two main benefits of Vercel is that it's free to start and its industry-leading DX in terms of deployment ease and deployment speed. However, costs could scale unfavorably as your project grows, which might lead you to consider alternatives. B2B SaaS Kit doesn't rely on any Vercel-specific services, so switching from Vercel is as easy as changing an Astro adapter.

To remove the Vercel adapter, follow these steps:

- `pnpm remove @astrojs/vercel`
- Edit `astro.config.mjs` and remove two lines of code:

```diff
import react from '@astrojs/react';
- import vercel from '@astrojs/vercel';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	integrations: [react()],
-	adapter: vercel({}),
	site: process.env.SITE_URL,
```

<p class="text-sm pl-4">NOTE that you can use regular Astro without SSR adapters (once you remove the <code class="whitespace-nowrap">adapter: vercel({}),</code> line). This can be a good option if you already have your own backend, but the Kit has some routes that will only work in SSR so you'll have to remove those yourself. Until you do, <code>pnpm build</code> fails without an adapter.</p>

Instead, you can add another Astro SSR adapter from the ones available on https://docs.astro.build/en/guides/server-side-rendering/#adding-an-adapter.

- The latest adapter versions need a newer Astro than the one in `package.json`. Upgrade Astro first, or pick an adapter version that lists our Astro version in its `peerDependencies`
- Servers outside of Vercel don't get environment variables from `.env.local`, so set them in your hosting provider for both build time and runtime
- `src/pages/robots.txt.ts` only allows search engines when Vercel sets `VERCEL_ENV`, so change `allowRobots` to fit your hosting provider

Be careful when switching to non-Node.js runtimes, like Deno Deploy or Cloudflare Workers: since we do not test against other adapters, some of our dependencies may not work.
