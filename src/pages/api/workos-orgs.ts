// WORKOS PROTOTYPE, DO NOT MERGE.
// The browser SDK only knows the active organization, src/lib/auth/client.tsx needs this route for `getOrgs`.
import type { APIRoute } from 'astro';

import { authErrorResponse, getSession } from '../../lib/auth/server';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
	const token = /^Bearer (.+)$/i.exec(request.headers.get('Authorization') || '')?.[1];
	const session = await getSession(token);
	if (session.kind === 'error') return authErrorResponse(session.error);
	return Response.json({ orgs: session.orgs });
};
