---
title: Replacing PropelAuth (service)
---

We chose PropelAuth because it's basically the only service focused on solving authentication for B2B SaaS companies.

We have a lot of files depending on PropelAuth, so removing it is not easy if you want to reuse our code.

High-level steps:

- Remove dependencies with `pnpm remove @propelauth/base-elements @propelauth/node @propelauth/react`
- Remove PropelAuth-specific files with `rm src/components/propelauth.tsx src/components/PropelAuthCSS.tsx src/lib/propelauth.ts`
- Remove PropelAuth-specific environment variables (`PROPELAUTH_API_KEY`, `PROPELAUTH_VERIFIER_KEY`, and `PUBLIC_AUTH_URL`) from `src/t3-env.ts`
- The project won't build until you replace everything that used those files, packages, and variables. `pnpm ci:check` lists the places that are left: the login and signup components, `src/components/AuthSync.tsx`, most of `src/components/app`, `src/components/fogbender/Support.tsx`, `src/lib/posthog.ts`, `src/lib/trpc`, and `src/pages/api`
- _And replace it with something else_
