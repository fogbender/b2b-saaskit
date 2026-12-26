/* eslint-disable react-refresh/only-export-components */
// Browser entry point of the auth boundary. Every export has an explicit type, so that SDK types stay here.
import propel from '@propelauth/react';
import * as propel2 from '@propelauth/react';
import { type ReactElement, type ReactNode, useEffect } from 'react';

import { env } from '../../config';
import type { ClientSession, Org } from './types';

const sdk = propel || propel2;

export const AuthProvider: (props: { authUrl: string; children?: ReactNode }) => ReactElement =
	sdk.AuthProvider;

export const LoginManager: (props: {
	onLoginCompleted: () => void;
	onRedirectToPasswordlessLogin?: () => void;
	onRedirectToSignup?: () => void;
	onRedirectToForgotPassword?: () => void;
}) => ReactElement = sdk.LoginManager;

export const LoginPasswordless: React.ComponentType = sdk.LoginPasswordless;

export const Signup: React.ComponentType<{
	onSignupCompleted: () => void;
	onRedirectToPasswordlessLogin?: () => void;
	onRedirectToLogin?: () => void;
}> = sdk.Signup;

export const useAuthInfo: () => ClientSession = sdk.useAuthInfo;

export const useActiveOrg: () => Org | null | undefined = sdk.useActiveOrg;

export const saveOrgSelectionToLocalStorage: (orgId: string) => void =
	sdk.saveOrgSelectionToLocalStorage;

export const useLogoutFunction: () => (redirectOnLogout: boolean) => Promise<void> =
	sdk.useLogoutFunction;

export const useRedirectFunctions: () => {
	redirectToAccountPage: () => void;
	redirectToOrgPage: () => void;
	redirectToCreateOrgPage: () => void;
} = sdk.useRedirectFunctions;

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

// pages hosted by the auth provider
export const accountPageUrl = env.PUBLIC_AUTH_URL + '/account';
export const orgPageUrl = env.PUBLIC_AUTH_URL + '/org';

export const defaultUserPictureUrl =
	'https://img.propelauth.com/2a27d237-db8c-4f82-84fb-5824dfaedc87.png';
