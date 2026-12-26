---
title: Removing Doppler (service)
---

It's straightforward to remove Doppler from your project:

- Download secrets to `.env.local` with the command below (it needs [jq](https://jqlang.org/)), or manually fill in `.env.local` with your secrets

```sh
doppler secrets download --no-file --format json | jq -r 'to_entries[] | "\(.key)=\u0027\(.value)\u0027"' > .env.local
```

- The command overwrites `.env.local` even if the download fails, so back up an existing file first and check that the new one isn't empty
- Keep the single quotes in `.env.local`: Node.js reads single-quoted values as is, including `$`, `#`, `"`, `\` and line breaks. If a value contains a single quote, wrap that value in backticks instead. Don't use `--format env` here: it puts values in double quotes and can escape characters like `"` and `\`, which Node.js doesn't undo
- Open `package.json`, change the "full:check" script to "pnpm fix && pnpm ci:check"
- In `package.json`, change the "migrate" script to "tsx --env-file-if-exists=.env.local src/db/scripts/migrate" (`pnpm dev` and `pnpm build` load `.env.local` on their own, but migrations don't)
- Open `.vscode/launch.json`, change "command" to "./node_modules/.bin/astro dev"
- Wherever the docs tell you to use `doppler run`, drop that part: `doppler run pnpm dev` becomes `pnpm dev`. Variables that are already set win over `.env.local`, so you can migrate production with `DATABASE_URL='your production URL' pnpm migrate`
- Set production secrets in your hosting provider, for both build time and runtime. `.env.local` is ignored by Git, so it won't be deployed
