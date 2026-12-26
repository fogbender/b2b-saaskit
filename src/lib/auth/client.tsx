/* eslint-disable react-refresh/only-export-components */
// WORKOS PROTOTYPE, DO NOT MERGE.
// Browser entry point of the auth boundary. Every export has an explicit type, so that SDK types stay here.
import { AuthKitProvider, useAuth } from '@workos-inc/authkit-react';
import {
	createContext,
	type ReactElement,
	type ReactNode,
	useContext,
	useEffect,
	useMemo,
	useState,
} from 'react';

import { env } from '../../config';
import type { ClientSession, Org } from './types';

const loggedOut: ClientSession = {
	loading: false,
	isLoggedIn: false,
	accessToken: null,
	user: null,
	orgHelper: null,
};

type Context = {
	session: ClientSession;
	activeOrg: Org | null;
	logout: () => Promise<void>;
	isConfigured: boolean;
};
const SessionContext = createContext<Context>({
	session: { loading: true },
	activeOrg: null,
	logout: async () => {},
	isConfigured: false,
});

const ORG_KEY = 'workos_prototype_org';
/** null: never selected, '': the user asked for the organization picker */
const selectedOrgId = () => localStorage.getItem(ORG_KEY);

const emulator = env.PUBLIC_WORKOS_EMULATOR_URL
	? new URL(env.PUBLIC_WORKOS_EMULATOR_URL)
	: undefined;

// `authUrl` is ignored, WorkOS needs a client ID and that is not something the callers know about
export function AuthProvider(props: { authUrl: string; children?: ReactNode }): ReactElement {
	const [accessToken, setAccessToken] = useState<string | null>(null);
	const clientId = env.PUBLIC_WORKOS_CLIENT_ID;
	if (!clientId || (emulator && emulator.hostname !== 'localhost')) {
		// fail closed: nobody is logged in
		return (
			<SessionContext.Provider
				value={{ session: loggedOut, activeOrg: null, logout: async () => {}, isConfigured: false }}
			>
				{props.children}
			</SessionContext.Provider>
		);
	}
	return (
		<AuthKitProvider
			clientId={clientId}
			// the login page mounts this provider, so it can also exchange the code
			redirectUri={typeof window === 'undefined' ? undefined : window.origin + '/login'}
			onRefresh={(res) => setAccessToken(res.accessToken)}
			{...(emulator && {
				apiHostname: emulator.hostname,
				port: Number(emulator.port) || 80,
				https: false,
			})}
		>
			<SessionProvider accessToken={accessToken}>{props.children}</SessionProvider>
		</AuthKitProvider>
	);
}

function SessionProvider(props: { accessToken: string | null; children?: ReactNode }) {
	const { accessToken } = props;
	const { isLoading, user, organizationId, switchToOrganization, signOut } = useAuth();
	const [orgs, setOrgs] = useState<Org[]>();
	const [isLoggedOut, setIsLoggedOut] = useState(false);

	// Callers save the selection and reload the page, so the actual switch has to happen after the reload
	const selected = user ? selectedOrgId() : null;
	const isSwitching = !!selected && selected !== organizationId;
	useEffect(() => {
		if (!isLoading && isSwitching && selected) {
			switchToOrganization({ organizationId: selected }).catch(console.error);
		}
	}, [isLoading, isSwitching, selected]);

	useEffect(() => {
		if (!accessToken) return;
		let cancelled = false;
		fetch('/api/workos-orgs', { headers: { authorization: 'Bearer ' + accessToken } })
			.then(async (res) => {
				if (!res.ok) throw new Error('Failed to load organizations: ' + res.status);
				const body: { orgs: Org[] } = await res.json();
				if (!cancelled) setOrgs(body.orgs);
			})
			// ClientSession has no error state, so the session stays `loading`
			.catch(console.error);
		return () => {
			cancelled = true;
		};
	}, [accessToken]);

	const value = useMemo((): Context => {
		const logout = async () => {
			// Stay on the page, otherwise AuthSync has no chance to clear the server cookies
			await signOut({ navigate: false });
			localStorage.removeItem(ORG_KEY);
			setIsLoggedOut(true);
		};
		if (isLoggedOut || (!isLoading && !user)) {
			return { session: loggedOut, activeOrg: null, logout, isConfigured: true };
		}
		if (isLoading || !user || !accessToken || !orgs || isSwitching) {
			return { session: { loading: true }, activeOrg: null, logout, isConfigured: true };
		}
		return {
			session: {
				loading: false,
				isLoggedIn: true,
				accessToken,
				user: {
					userId: user.id,
					email: user.email,
					firstName: user.firstName ?? undefined,
					lastName: user.lastName ?? undefined,
					pictureUrl: user.profilePictureUrl ?? undefined,
				},
				orgHelper: { getOrgs: () => orgs },
			},
			activeOrg:
				selected === '' ? null : (orgs.find((org) => org.orgId === organizationId) ?? null),
			logout,
			isConfigured: true,
		};
	}, [isLoggedOut, isLoading, user, accessToken, orgs, isSwitching, selected, organizationId]);

	return <SessionContext.Provider value={value}>{props.children}</SessionContext.Provider>;
}

export function LoginManager(props: {
	onLoginCompleted: () => void;
	// The hosted page has its own links for these
	onRedirectToPasswordlessLogin?: () => void;
	onRedirectToSignup?: () => void;
	onRedirectToForgotPassword?: () => void;
}): ReactElement {
	return <HostedLogin kind="signIn" onCompleted={props.onLoginCompleted} />;
}

// PROTOTYPE STUB: a page that lists only the passwordless method doesn't exist, this is the same hosted login
// and it doesn't pass onCompleted, because the boundary gives this component no props.
export const LoginPasswordless: React.ComponentType = () => <HostedLogin kind="signIn" />;

export const Signup: React.ComponentType<{
	onSignupCompleted: () => void;
	onRedirectToPasswordlessLogin?: () => void;
	onRedirectToLogin?: () => void;
}> = (props) => <HostedLogin kind="signUp" onCompleted={props.onSignupCompleted} />;

function HostedLogin(props: { kind: 'signIn' | 'signUp'; onCompleted?: () => void }) {
	const session = useAuthInfo();
	const isLoggedIn = session.loading === false && session.isLoggedIn;
	useEffect(() => {
		if (isLoggedIn) props.onCompleted?.();
	}, [isLoggedIn]);
	const { isConfigured } = useContext(SessionContext);
	return isConfigured ? <HostedLoginButton kind={props.kind} /> : <LoginDisabled />;
}

function HostedLoginButton({ kind }: { kind: 'signIn' | 'signUp' }) {
	const auth = useAuth();
	return (
		<button
			className="rounded bg-indigo-500 px-4 py-2 text-white"
			disabled={auth.isLoading}
			onClick={() => auth[kind]()}
		>
			{kind === 'signIn' ? 'Sign in' : 'Sign up'}
		</button>
	);
}

function LoginDisabled() {
	return <p>The PUBLIC_WORKOS_* variables are not configured, login is disabled.</p>;
}

export const useAuthInfo: () => ClientSession = () => useContext(SessionContext).session;

export const useActiveOrg: () => Org | null | undefined = () =>
	useContext(SessionContext).activeOrg;

export const saveOrgSelectionToLocalStorage: (orgId: string) => void = (orgId) =>
	localStorage.setItem(ORG_KEY, orgId);

export const useLogoutFunction: () => (redirectOnLogout: boolean) => Promise<void> = () => {
	const { logout } = useContext(SessionContext);
	// PROTOTYPE STUB: PropelAuth redirects to its configured logout URL, this ignores `redirectOnLogout`
	return () => logout();
};

// PROTOTYPE STUB: WorkOS has no hosted account, organization or "create organization" pages. The app has to build
// them with widgets or the API. These functions only say so.
const notImplemented = (page: string) => () =>
	window.alert(`WorkOS prototype: the ${page} page is not implemented`);

export const useRedirectFunctions: () => {
	redirectToAccountPage: () => void;
	redirectToOrgPage: () => void;
	redirectToCreateOrgPage: () => void;
} = () => ({
	redirectToAccountPage: notImplemented('account'),
	redirectToOrgPage: notImplemented('organization'),
	redirectToCreateOrgPage: notImplemented('create organization'),
});

export function useRequireActiveOrg() {
	const auth = useAuthInfo();
	const activeOrg = useActiveOrg();
	useEffect(() => {
		if (auth.loading === false) {
			if (!auth.user || !activeOrg) {
				if (window.location.pathname !== '/app') {
					window.location.pathname = '/app';
				}
			}
		}
	}, [auth, activeOrg]);
	return { auth, activeOrg };
}

// PROTOTYPE STUB: see notImplemented, these URLs don't exist in WorkOS
export const accountPageUrl = '#workos-prototype-no-account-page';
export const orgPageUrl = '#workos-prototype-no-org-page';

// PROTOTYPE STUB: still the PropelAuth default picture
export const defaultUserPictureUrl =
	'https://img.propelauth.com/2a27d237-db8c-4f82-84fb-5824dfaedc87.png';
