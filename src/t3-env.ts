import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';

// Read process.env only. Passing the whole Vite env object here makes the build write server secrets into the bundle.
const runtimeEnv = process.env;

const clientPrefix = 'PUBLIC_' as const;

// export env for server code
export const serverEnv = createEnv({
	clientPrefix,
	server: {
		// database
		DATABASE_URL: z.string().min(1),
		// propel auth
		PROPELAUTH_API_KEY: z.string().min(1),
		PROPELAUTH_VERIFIER_KEY: z.string().min(1),
		// WorkOS prototype. Optional here so that the build works without them, but src/lib/auth/server.ts
		// rejects every session unless both are set.
		WORKOS_API_KEY: z.string().min(1).optional(),
		WORKOS_CLIENT_ID: z.string().min(1).optional(),
		// expected `iss` claim, defaults to the documented one for WORKOS_CLIENT_ID
		WORKOS_ISSUER: z.string().min(1).optional(),
		// local emulator only, any host other than localhost is refused
		WORKOS_EMULATOR_URL: z.string().url().optional(),
		// optional Fogbender
		FOGBENDER_SECRET: z.string().min(1).optional(),
		// optional OpenAI API key
		OPENAI_API_KEY: z.string().min(1).optional(),
		// optional Stripe
		STRIPE_SECRET_KEY: z.string().min(1).optional(),
		STRIPE_PRICE_ID: z.string().min(1).optional(),
	},
	client: {
		// propel auth
		PUBLIC_AUTH_URL: z.string().min(1),
		// WorkOS prototype
		PUBLIC_WORKOS_CLIENT_ID: z.string().min(1).optional(),
		PUBLIC_WORKOS_EMULATOR_URL: z.string().url().optional(),
		// fogbender
		PUBLIC_FOGBENDER_WIDGET_ID: z.string().min(1).optional(),
		// posthog
		PUBLIC_POSTHOG_KEY: z.string().min(1).optional(),
	},
	runtimeEnv,
	skipValidation:
		!!runtimeEnv.SKIP_ENV_VALIDATION &&
		runtimeEnv.SKIP_ENV_VALIDATION !== 'false' &&
		runtimeEnv.SKIP_ENV_VALIDATION !== '0',
	onValidationError: (issues) => {
		// we can't use internal AstroError directly unfortunatelly https://github.com/withastro/astro/blob/c459b81785b8bbdd07c3d27b471990e8ffa656df/packages/astro/src/core/errors/errors.ts#L32
		class AstroError extends Error {
			constructor(
				message: string,
				public hint?: string
			) {
				super(message);
			}
		}
		const errorString = issues
			.map(({ path, message }) => `\n - ${path?.join('.')} ${message}`)
			.join('');
		const error = new AstroError('❌ Invalid environment variables: ' + errorString);
		if (import.meta.env.DEV) {
			error.hint = `If you see this error, the app is not configured properly

- This error is produced by \`createEnv\` function inside the \`src/t3-env.ts\` file
- It can happen if you're running \`pnpm dev\` instead of \`doppler run pnpm dev\`
- To fix it, go to http://localhost:3000/setup and follow the instructions there
- If you're stuck, you can try: \`SKIP_ENV_VALIDATION=true doppler run pnpm dev\`, which will skip environment variables validation
`;
		}
		throw error;
	},
});

// flattens a type for readable editor hints, @t3-oss/env-core no longer exports it
export type Simplify<T> = { [P in keyof T]: T[P] } & {};

type PickByPrefix<T, TPrefix extends string> = {
	[TKey in keyof T as TKey extends `${TPrefix}${string}` ? TKey : never]: T[TKey];
};

export type ClientEnv = Simplify<PickByPrefix<typeof serverEnv, typeof clientPrefix>>;
