---
title: Replacing PropelAuth (service)
---

We chose PropelAuth because it's basically the only service focused on solving authentication for B2B SaaS companies.

All code that uses the PropelAuth SDK lives in `src/lib/auth`, and the rest of the app imports from there. If you want to reuse our code, replace the files in that folder and keep their exports.

High-level steps:

- Remove dependencies with `pnpm remove @propelauth/base-elements @propelauth/node @propelauth/react`
- Remove PropelAuth-specific files with `rm src/lib/auth/client.tsx src/lib/auth/PropelAuthCSS.tsx src/lib/auth/server.ts`. Keep `src/lib/auth/types.ts`, it has the types that the rest of the app uses and doesn't depend on PropelAuth
- Remove PropelAuth-specific environment variables (`PROPELAUTH_API_KEY`, `PROPELAUTH_VERIFIER_KEY`, and `PUBLIC_AUTH_URL`) from `src/t3-env.ts`
- Remove `authBoundaryMessage` and the two rules that use it from `eslint.config.js`, they only block imports of the PropelAuth SDK
- The project won't build until you replace everything that used those files and variables. `pnpm ci:check` lists the places that are left: the login and signup components, `src/components/AuthSync.tsx`, most of `src/components/app`, `src/components/fogbender/Support.tsx`, `src/lib/trpc`, and `src/pages/api`
- _And replace it with something else_. Start with new `src/lib/auth/server.ts` and `src/lib/auth/client.tsx` that export the same functions. The login and signup components show PropelAuth's own UI, so you'll need to rewrite those
