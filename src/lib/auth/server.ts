// WORKOS PROTOTYPE, DO NOT MERGE.
// Server-only entry point of the auth boundary, it uses secrets. Browser code should import from ./client
import { NotFoundException, WorkOS } from '@workos-inc/node';

import { serverEnv } from '../../t3-env';
import type { Org, PublicUser, Session, User } from './types';

class AuthError extends Error {
	constructor(
		readonly status: 401 | 403,
		message: string
	) {
		super(message);
	}
}

type Config = { workos: WorkOS; clientId: string };
let config: Config | undefined;

/** Throws when the config is missing or unsafe, every caller turns that into a rejected session. */
function getConfig(): Config {
	if (config) return config;
	const { WORKOS_API_KEY, WORKOS_CLIENT_ID, WORKOS_ISSUER, WORKOS_EMULATOR_URL } = serverEnv;
	if (!WORKOS_API_KEY || !WORKOS_CLIENT_ID) {
		throw new Error('WORKOS_API_KEY and WORKOS_CLIENT_ID are required');
	}
	const emulator = WORKOS_EMULATOR_URL ? new URL(WORKOS_EMULATOR_URL) : undefined;
	if (emulator && emulator.hostname !== 'localhost') {
		throw new Error('WORKOS_EMULATOR_URL must point to localhost');
	}
	if (emulator && process.env.VERCEL) {
		throw new Error('WORKOS_EMULATOR_URL is not allowed in deployments');
	}
	const origin = emulator?.origin ?? 'https://api.workos.com';
	config = {
		clientId: WORKOS_CLIENT_ID,
		workos: new WorkOS({
			apiKey: WORKOS_API_KEY,
			clientId: WORKOS_CLIENT_ID,
			issuer: WORKOS_ISSUER ?? `${origin}/user_management/${WORKOS_CLIENT_ID}`,
			...(emulator && {
				apiHostname: emulator.hostname,
				port: Number(emulator.port) || 80,
				https: false,
			}),
		}),
	};
	return config;
}

async function verify(accessToken: string | undefined) {
	const { workos, clientId } = getConfig();
	if (!accessToken) throw new AuthError(401, 'No access token');
	// checks signature, exp, iss and that this is a user token. Null means invalid, it throws if JWKS is unavailable
	const claims = await workos.userManagement.verifyAccessToken(accessToken);
	if (!claims) throw new AuthError(401, 'Invalid access token');
	// there is no aud claim by default, see https://workos.com/docs/authkit/sessions
	if ((claims as { client_id?: string }).client_id !== clientId) {
		throw new AuthError(401, 'Access token was issued to another application');
	}
	return { workos, claims };
}

/** WorkOS tokens have neither the user's profile nor the list of organizations, so this calls the API. */
async function fetchSession(accessToken: string | undefined, orgId?: string): Promise<Session> {
	const { workos, claims } = await verify(accessToken);
	const memberships = await workos.userManagement
		.listOrganizationMemberships({
			userId: claims.sub,
			organizationId: orgId,
			statuses: ['active'],
			// no `limit` here: autoPagination() returns only the first page when it is set
		})
		.then((list) => list.autoPagination());
	const profile = memberships[0]?.user ?? (await workos.userManagement.getUser(claims.sub));
	return {
		user: {
			userId: profile.id,
			email: profile.email,
			firstName: profile.firstName ?? undefined,
			lastName: profile.lastName ?? undefined,
			// username: WorkOS has no such field
			// legacyUserId: the closest one is externalId, but an app that migrates needs it as `userId`
			// PROTOTYPE STUB: this is an email, not a user ID. WorkOS doesn't expose the ID of the impersonator.
			impersonatorUserId: (claims.act as { sub?: string } | undefined)?.sub,
			metadata: profile.metadata,
		},
		orgs: memberships.map((m) => ({
			orgId: m.organizationId,
			orgName: m.organizationName ?? m.organizationId,
		})),
	};
}

/**
 * Verifies the access token. Never rejects, a missing or invalid token resolves to `kind: 'error'`.
 * So does a WorkOS outage, the boundary type can't tell these apart.
 */
export function getSession(
	accessToken: string | undefined
): Promise<({ kind: 'ok' } & Session) | { kind: 'error'; error: unknown }> {
	return fetchSession(accessToken)
		.then((session) => ({ kind: 'ok' as const, ...session }))
		.catch((error: unknown) => ({ kind: 'error' as const, error }));
}

export function isMember(session: Pick<Session, 'orgs'>, orgId: string) {
	return session.orgs.some((org) => org.orgId === orgId);
}

/**
 * Verifies the `Authorization` header and that the user is a member of the organization.
 * Rejects otherwise, use `authErrorResponse` to turn that error into a response.
 */
export async function requireOrg(
	authorizationHeader: string,
	orgId: string
): Promise<{ user: User; org: Org }> {
	const token = /^Bearer (.+)$/i.exec(authorizationHeader)?.[1];
	const { user, orgs } = await fetchSession(token, orgId);
	const org = orgs.find((org) => org.orgId === orgId);
	if (!org) throw new AuthError(403, 'Not a member of the organization');
	return { user, org };
}

/** Logs the error and hides its details from the user. Errors unrelated to auth become 401 too. */
export function authErrorResponse(e: unknown) {
	console.error(e);
	const status = e instanceof AuthError ? e.status : 401;
	return new Response(status === 403 ? 'Forbidden' : 'Unauthorized', { status });
}

/** Public profiles by user ID. IDs that the provider doesn't know are missing from the result. */
export async function getPublicUsers(
	userIds: string[]
): Promise<
	{ kind: 'ok'; users: { [userId: string]: PublicUser } } | { kind: 'error'; error: unknown }
> {
	try {
		const { workos } = getConfig();
		// WorkOS has no lookup by a list of IDs, so this is one request per user
		const users = await Promise.all(
			userIds.map((userId) =>
				workos.userManagement.getUser(userId).catch((e: unknown) => {
					if (e instanceof NotFoundException) return undefined;
					throw e;
				})
			)
		);
		return {
			kind: 'ok',
			users: Object.fromEntries(
				users.flatMap((user) =>
					user
						? [
								[
									user.id,
									{
										userId: user.id,
										name:
											[user.firstName, user.lastName].filter(Boolean).join(' ') ||
											user.name ||
											undefined,
										pictureUrl: user.profilePictureUrl ?? undefined,
										email: user.email,
									},
								],
							]
						: []
				)
			),
		};
	} catch (error) {
		return { kind: 'error', error };
	}
}
