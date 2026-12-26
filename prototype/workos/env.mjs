/* global process */
// WORKOS PROTOTYPE, DO NOT MERGE. Local, fake values only. Nothing here works outside the emulator.
export const APP_PORT = 3471;
export const PROXY_PORT = 4171;
export const CLIENT_ID = 'client_prototype';
export const FOGBENDER_SECRET = 'fake-fogbender-secret';
export const appUrl = `http://localhost:${APP_PORT}`;
export const workosUrl = `http://localhost:${PROXY_PORT}`;

export const appEnv = {
	...process.env,
	DATABASE_URL: 'postgres://postgres:local@127.0.0.1:54471/postgres',
	// still required by src/t3-env.ts, unused by the WorkOS version
	PROPELAUTH_API_KEY: 'unused',
	PROPELAUTH_VERIFIER_KEY: 'unused',
	PUBLIC_AUTH_URL: 'http://localhost:1',
	FOGBENDER_SECRET,
	WORKOS_API_KEY: 'sk_test_default',
	WORKOS_CLIENT_ID: CLIENT_ID,
	WORKOS_EMULATOR_URL: workosUrl,
	PUBLIC_WORKOS_CLIENT_ID: CLIENT_ID,
	PUBLIC_WORKOS_EMULATOR_URL: workosUrl,
};
