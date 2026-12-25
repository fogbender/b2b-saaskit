import { initBaseAuth } from '@propelauth/node';

import { serverEnv } from '../t3-env';

export const propelauth = initBaseAuth({
	authUrl: serverEnv.PUBLIC_AUTH_URL,
	apiKey: serverEnv.PROPELAUTH_API_KEY,
	manualTokenVerificationMetadata: {
		verifierKey: serverEnv.PROPELAUTH_VERIFIER_KEY,
		issuer: serverEnv.PUBLIC_AUTH_URL,
	},
});

// initBaseAuth parses the verifier key in the background, and a malformed key would crash the process
// with an unhandled rejection. Handle it here; every token validation still rejects with that error.
propelauth.validateAccessTokenAndGetUser().catch(() => {});
