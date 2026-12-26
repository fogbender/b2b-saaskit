---
title: Removing Prettier (easy)
---

These days, it's pretty hard to imagine working on a project without [Prettier](https://prettier.io/)! That said, if you're not a fan, you can get rid of it in a few pretty simple steps:

- Open `package.json`, change the "fix" script to "pnpm lint:fix", remove the "fmt" script
- In the terminal, run `rm .prettierrc .prettierignore .github/workflows/prettier.yml`
- In the terminal, run `pnpm remove prettier prettier-plugin-astro prettier-plugin-tailwindcss` (skip `prettier-plugin-tailwindcss` if you already removed it together with Tailwind CSS)
