import { existsSync } from 'node:fs';
import process from 'node:process';

import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import { defineConfig } from 'astro/config';
import checker from 'vite-plugin-checker';

// Server code reads process.env only, so load local env files into it. Variables that are already set win.
for (const file of ['.env.local', '.env']) {
	// @ts-expect-error available since Node 20.12, but the installed @types/node is older
	if (existsSync(file)) process.loadEnvFile(file);
}

// https://astro.build/config
export default defineConfig({
	integrations: [react()],
	adapter: vercel({}),
	site: process.env.SITE_URL,
	vite: {
		plugins: [
			checker({
				typescript: true,
				overlay: { initialIsOpen: false, badgeStyle: 'left: 55px; bottom: 8px;' },
				enableBuild: false, // we already check that in `pnpm ci:check`
			}),
		],
		optimizeDeps: {
			exclude: ['@resvg/resvg-js'],
		},
		build: {
			sourcemap: true /* B2B:CONFIG consider disabling sourcemaps for production */,
		},
	},
	server: {
		port: 3000,
	},
});
