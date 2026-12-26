// Server-only entry point of the auth boundary, it uses secrets. Browser code should import from ./client
import {
	handleError,
	initBaseAuth,
	type User as PropelAuthUser,
	type UserMetadata as PropelAuthUserMetadata,
} from '@propelauth/node';

import { serverEnv } from '../../t3-env';
import type { Org, PublicUser, Session, User } from './types';

const propelauth = initBaseAuth({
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

/** Verifies the access token. Never rejects, a missing or invalid token resolves to `kind: 'error'`. */
export function getSession(
	accessToken: string | undefined
): Promise<({ kind: 'ok' } & Session) | { kind: 'error'; error: unknown }> {
	return propelauth
		.validateAccessTokenAndGetUser('Bearer ' + accessToken)
		.then((user) => ({
			kind: 'ok' as const,
			user: toUser(user),
			orgs: Object.values(user.orgIdToOrgMemberInfo ?? {}).map(toOrg),
		}))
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
	const { user, orgMemberInfo } = await propelauth.validateAccessTokenAndGetUserWithOrgInfo(
		authorizationHeader,
		{ orgId }
	);
	return { user: toUser(user), org: toOrg(orgMemberInfo) };
}

/** Logs the error and hides its details from the user. Errors unrelated to auth become 401 too. */
export function authErrorResponse(e: unknown) {
	const err = handleError(e, { logError: true, returnDetailedErrorToUser: false });
	return new Response(err.message, { status: err.status });
}

/** Public profiles by user ID. IDs that the provider doesn't know are missing from the result. */
export function getPublicUsers(
	userIds: string[]
): Promise<
	{ kind: 'ok'; users: { [userId: string]: PublicUser } } | { kind: 'error'; error: unknown }
> {
	return propelauth
		.fetchBatchUserMetadataByUserIds(userIds)
		.then((users) => ({
			kind: 'ok' as const,
			users: Object.fromEntries(
				Object.entries(users).map(([userId, user]) => [userId, toPublicUser(user)])
			),
		}))
		.catch((error: unknown) => ({ kind: 'error' as const, error }));
}

function toUser(user: PropelAuthUser): User {
	return {
		userId: user.userId,
		email: user.email,
		firstName: user.firstName,
		lastName: user.lastName,
		username: user.username,
		legacyUserId: user.legacyUserId,
		impersonatorUserId: user.impersonatorUserId,
		metadata: user.metadata,
	};
}

function toOrg(org: Org): Org {
	return { orgId: org.orgId, orgName: org.orgName };
}

function toPublicUser(user: PropelAuthUserMetadata): PublicUser {
	return {
		userId: user.userId,
		name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username,
		pictureUrl: user.pictureUrl,
		email: user.email,
	};
}
