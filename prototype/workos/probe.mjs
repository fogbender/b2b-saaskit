/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/* global console, fetch, process, setTimeout, TextEncoder, URL, URLSearchParams */
// WORKOS PROTOTYPE, DO NOT MERGE.
// Starts the WorkOS emulator behind a counting proxy, starts `astro dev` against it, and exercises the auth boundary
// over HTTP. Needs an empty Postgres with a `service_role` role at the DATABASE_URL from env.mjs.
// Run: node prototype/workos/probe.mjs [--serve]
import { execFileSync, spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import http from 'node:http';

import { createEmulator } from '@workos/emulate';
import { WorkOS } from '@workos-inc/node';
import { decodeJwt, importPKCS8, jwtVerify, SignJWT } from 'jose';
import postgres from 'postgres';

import {
	APP_PORT,
	appEnv,
	appUrl,
	CLIENT_ID,
	FOGBENDER_SECRET,
	PROXY_PORT,
	workosUrl,
} from './env.mjs';

const serve = process.argv.includes('--serve');
const password = 'correct horse battery';
const user = (name) => ({
	id: `user_${name}`,
	email: `${name}@example.test`,
	first_name: name,
	password,
	email_verified: true,
});
const org = (id, members, rest) => ({
	id: `org_${id}`,
	name: `Org ${id}`,
	memberships: members.map((m) => ({ email: `${m}@example.test` })),
	...rest,
});

// generated in memory on every run
const { privateKey } = generateKeyPairSync('rsa', {
	modulusLength: 2048,
	privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
	publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const emulator = await createEmulator({
	port: 0,
	issuer: workosUrl,
	signingKey: { privateKey, kid: 'prototype' },
	requestsPerMinute: 100_000,
	interactiveAuth: serve,
	seed: {
		users: ['alice', 'bob', 'carol', 'dave', 'erin'].map(user),
		organizations: [
			org('A', ['alice', 'bob']),
			org('B', ['alice', 'carol']),
			org('SSO', ['alice'], {
				require_sso: true,
				domains: [{ domain: 'sso.test', state: 'verified' }],
			}),
			...Array.from({ length: 130 }, (_, i) => org('E' + i, ['erin'])),
		],
		connections: [{ name: 'SSO', organization: 'Org SSO', connection_type: 'GenericSAML' }],
	},
});

// counting proxy, it can also simulate an outage
let calls = [];
let outage = false;
const proxy = http.createServer((req, res) => {
	calls.push(`${req.method} ${req.url}`);
	if (outage) {
		res.writeHead(503, { 'content-type': 'application/json' }).end('{"message":"outage"}');
		return;
	}
	const upstream = http.request(
		emulator.url + req.url,
		{ method: req.method, headers: req.headers },
		(up) => {
			res.writeHead(up.statusCode, up.headers);
			up.pipe(res);
		}
	);
	req.pipe(upstream);
});
await new Promise((r) => proxy.listen(PROXY_PORT, 'localhost', r));

const workos = new WorkOS({
	apiKey: 'sk_test_default',
	clientId: CLIENT_ID,
	apiHostname: 'localhost',
	port: PROXY_PORT,
	https: false,
});
const um = workos.userManagement;

async function login(name, organizationId) {
	try {
		return await um.authenticateWithPassword({
			clientId: CLIENT_ID,
			email: `${name}@example.test`,
			password,
		});
	} catch (e) {
		const pending = e.rawData?.pending_authentication_token ?? e.pendingAuthenticationToken;
		if (!pending) throw e;
		return await um.authenticateWithOrganizationSelection({
			clientId: CLIENT_ID,
			pendingAuthenticationToken: pending,
			organizationId,
		});
	}
}

execFileSync('pnpm', ['migrate'], { env: appEnv, stdio: 'ignore' });
const sql = postgres(appEnv.DATABASE_URL);
await sql`delete from prompts`;
for (const [id, userId, orgId, privacy] of [
	['pubA', 'user_bob', 'org_A', 'public'],
	['teamA', 'user_bob', 'org_A', 'team'],
	['teamA2', 'user_alice', 'org_A', 'team'],
	['teamA3', 'user_gone', 'org_A', 'team'],
	['teamB', 'user_carol', 'org_B', 'team'],
]) {
	await sql`insert into prompts (id, user_id, org_id, template, title, tags, privacy_level)
		values (${id}, ${userId}, ${orgId}, '[]', ${id}, '[]', ${privacy})`;
}

const app = spawn('node_modules/.bin/astro', ['dev', '--port', String(APP_PORT)], {
	env: appEnv,
	stdio: serve ? 'inherit' : 'ignore',
	detached: true,
});
const stop = async () => {
	try {
		process.kill(-app.pid);
	} catch {
		// already stopped
	}
	proxy.close();
	proxy.closeAllConnections();
	await sql.end();
	await emulator.close();
};
process.on('SIGINT', () => stop().then(() => process.exit(0)));
process.on('SIGTERM', () => stop().then(() => process.exit(0)));

for (let i = 0; ; i++) {
	const ok = await fetch(appUrl + '/api/trpc/prompts.getPublicPrompts').then(
		(r) => r.ok,
		() => false
	);
	if (ok) break;
	if (i > 90) {
		await stop();
		throw new Error('The app did not start');
	}
	await new Promise((r) => setTimeout(r, 1000));
}

if (serve) {
	console.log(`App ${appUrl}, emulator ${workosUrl}`);
	await new Promise(() => {});
}

let failed = 0;
async function check(name, expected, run) {
	calls = [];
	const start = Date.now();
	let actual;
	try {
		actual = await run();
	} catch (e) {
		actual = 'THROWS ' + e.message;
	}
	const ok = JSON.stringify(actual) === JSON.stringify(expected);
	if (!ok) failed++;
	console.log(
		`${ok ? 'ok  ' : 'DIFF'} ${name}: ${JSON.stringify(actual)}` +
			(ok ? '' : ` expected ${JSON.stringify(expected)}`) +
			` [${calls.length} WorkOS calls, ${Date.now() - start} ms]`
	);
}

const cookies = (accessToken, orgId = '') =>
	'js_b2b_auth=' +
	encodeURIComponent('' + new URLSearchParams({ userId: 'x', orgId, exp: '1' })) +
	'; b2b_auth=' +
	encodeURIComponent('' + new URLSearchParams({ accessToken }));

async function trpc(paths, input, cookie, method = 'GET') {
	const list = [paths].flat();
	const body = JSON.stringify(
		Object.fromEntries(list.map((_, i) => [i, { json: Array.isArray(input) ? input[i] : input }]))
	);
	const url = `${appUrl}/api/trpc/${list.join(',')}?batch=1`;
	const res = await fetch(method === 'GET' ? `${url}&input=${encodeURIComponent(body)}` : url, {
		method,
		headers: { cookie, 'content-type': 'application/json' },
		body: method === 'GET' ? undefined : body,
	});
	const json = await res.json();
	return {
		setCookie: res.headers.getSetCookie(),
		results: json.map((x) => x.error?.json.data.code ?? x.result.data.json),
	};
}
const code = (x) => (typeof x === 'string' ? x : 'OK');
const first = async (...args) => code((await trpc(...args)).results[0]);
const api = async (path, token, orgId) =>
	fetch(appUrl + path, {
		method: 'POST',
		headers: token ? { authorization: 'Bearer ' + token } : {},
		body: JSON.stringify({ orgId }),
	});

const key = await importPKCS8(privateKey, 'RS256');
const forge = (token, changes) =>
	new SignJWT({ ...decodeJwt(token), ...changes })
		.setProtectedHeader({ alg: 'RS256', kid: 'prototype' })
		.sign(key);

const aliceA = await login('alice', 'org_A');
const bob = await login('bob');
const dave = await login('dave');
const erin = await login('erin', 'org_E0');
const A = aliceA.accessToken;
const now = Math.floor(Date.now() / 1000);
const claims = decodeJwt(A);
console.log(
	'access token claims:',
	Object.keys(claims).join(' '),
	'| ttl',
	claims.exp - claims.iat
);

console.log('\n# sessions');
const getA = ['prompts.getPrompts', { orgId: 'org_A' }];
await check('no session', 'UNAUTHORIZED', () => first(...getA, ''));
await check('garbage token', 'UNAUTHORIZED', () => first(...getA, cookies('garbage')));
await check('valid session', 'OK', () => first(...getA, cookies(A)));
for (const [name, changes] of [
	['expired token', { exp: now - 10 }],
	['other issuer', { iss: 'https://api.workos.com/user_management/' + CLIENT_ID }],
	['other client_id', { client_id: 'client_other' }],
	['widget token (sub_type)', { sub_type: 'widget' }],
	['agent token (sub_profile)', { sub_profile: 'ai_agent' }],
	['no sid', { sid: undefined }],
]) {
	const token = await forge(A, changes);
	await check(name, 'UNAUTHORIZED', () => first(...getA, cookies(token)));
}
const control = await forge(A, {});
await check('control: re-signed unchanged token', 'OK', () => first(...getA, cookies(control)));

console.log('\n# organizations');
await check('wrong org', 'FORBIDDEN', () =>
	first('prompts.getPrompts', { orgId: 'org_B' }, cookies(bob.accessToken))
);
await check('token for A, request for B, member of both', 'OK', () =>
	first('prompts.getPrompts', { orgId: 'org_B' }, cookies(A))
);
await check('token for A, cookie orgId B', 'OK', () =>
	first('prompts.getPrompts', {}, cookies(A, 'org_B'))
);
await check('team prompt of B with token for A', 'OK', () =>
	first('prompts.getPrompt', { promptId: 'teamB' }, cookies(A))
);
await check('team prompt of B, not a member', 'FORBIDDEN', () =>
	first('prompts.getPrompt', { promptId: 'teamB' }, cookies(bob.accessToken))
);
await check('no memberships', 'FORBIDDEN', () => first(...getA, cookies(dave.accessToken)));
await check('user in 130 orgs, last page', 'OK', () =>
	first('prompts.getPrompts', { orgId: 'org_E129' }, cookies(erin.accessToken))
);
await check('batch of 3 org procedures', ['OK', 'OK', 'OK'], async () =>
	(
		await trpc(
			['settings.getKeys', 'settings.stripeConfigured', 'settings.getSubscriptions'],
			{ orgId: 'org_A' },
			cookies(A)
		)
	).results.map(code)
);
await check('public prompt, logged in', 'OK', () =>
	first('prompts.getPrompt', { promptId: 'pubA' }, cookies(A))
);
await check('authors of 3 prompts, one deleted', ['bob', 'alice', null, 'bob'], async () => {
	const { results } = await trpc(...getA, cookies(A));
	const byId = Object.fromEntries(results[0].map((p) => [p.promptId, p._meta.user?.name ?? null]));
	return ['teamA', 'teamA2', 'teamA3', 'pubA'].map((id) => byId[id]);
});

console.log('\n# API routes');
await check(
	'fogbender, no token',
	401,
	async () => (await api('/api/fogbender', '', 'org_A')).status
);
await check(
	'fogbender, wrong org',
	403,
	async () => (await api('/api/fogbender', bob.accessToken, 'org_B')).status
);
await check(
	'fogbender, expired',
	401,
	async () => (await api('/api/fogbender', await forge(A, { exp: now - 10 }), 'org_A')).status
);
await check('fogbender JWT', { userId: 'user_alice', customerId: 'org_A' }, async () => {
	const { userJWT } = await (await api('/api/fogbender', A, 'org_A')).json();
	const { payload } = await jwtVerify(userJWT, new TextEncoder().encode(FOGBENDER_SECRET));
	return { userId: payload.userId, customerId: payload.customerId };
});
await check(
	'checkout, Stripe is not configured',
	401,
	async () => (await api('/api/create-checkout-session', A, 'org_A')).status
);

console.log('\n# authSync');
const sync = (accessToken, orgId, cookie = '') =>
	trpc('auth.authSync', { isLoggedIn: true, accessToken, orgId }, cookie, 'POST');
await check('sets both cookies', ['everything went well', 2], async () => {
	const r = await sync(A, 'org_A');
	return [r.results[0], r.setCookie.length];
});
await check(
	'accepts token for A with orgId of an org the user is not in',
	'everything went well',
	async () => (await sync(A, 'org_E1')).results[0]
);

console.log('\n# staleness and org switching');
const adminMembership = (await um.listOrganizationMemberships({ userId: 'user_bob' })).data[0];
await um.deactivateOrganizationMembership(adminMembership.id);
await check('membership deactivated, same unexpired token', 'FORBIDDEN', () =>
	first(...getA, cookies(bob.accessToken))
);
const switched = await um.authenticateWithRefreshToken({
	clientId: CLIENT_ID,
	refreshToken: aliceA.refreshToken,
	organizationId: 'org_B',
});
await check('switch changes org_id, keeps the session', ['org_B', true], () => {
	const c = decodeJwt(switched.accessToken);
	return [c.org_id, c.sid === claims.sid];
});
await check('old token for A still works after the switch', 'OK', () => first(...getA, cookies(A)));
await check('emulator lets a password session switch to an SSO-only org', 'org_SSO', async () => {
	const r = await um.authenticateWithRefreshToken({
		clientId: CLIENT_ID,
		refreshToken: switched.refreshToken,
		organizationId: 'org_SSO',
	});
	return decodeJwt(r.accessToken).org_id;
});
await check('password session for A reads the SSO-only org', 'OK', () =>
	first('prompts.getPrompts', { orgId: 'org_SSO' }, cookies(A))
);
await um.revokeSession({ sessionId: claims.sid });
await check('revoked session, unexpired token', 'OK', () => first(...getA, cookies(A)));

console.log('\n# WorkOS outage, the token is valid and JWKS is cached');
outage = true;
await check('org procedure', 'UNAUTHORIZED', () => first(...getA, cookies(A)));
await check('public prompt', 'OK', () =>
	first('prompts.getPrompt', { promptId: 'pubA' }, cookies(A))
);
await check('own team prompt', 'UNAUTHORIZED', () =>
	first('prompts.getPrompt', { promptId: 'teamA2' }, cookies(A))
);
await check(
	'authSync clears the cookies',
	['UNAUTHORIZED', ['b2b_auth=', 'js_b2b_auth=']],
	async () => {
		const r = await sync(A, 'org_A', cookies(A));
		return [r.results[0], r.setCookie.map((c) => c.split(';')[0])];
	}
);
await check('fogbender', 401, async () => (await api('/api/fogbender', A, 'org_A')).status);

console.log(`\n${failed} unexpected result(s)`);
await stop();
process.exit(failed ? 1 : 0);
