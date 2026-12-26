import { env } from '../config';
import { AuthProvider, LoginManager } from '../lib/auth/client';
import { PropelAuthCSS } from '../lib/auth/PropelAuthCSS';
import { usePersistReturnUrl, useRedirectToYourProduct } from './app/utils';

export function Login() {
	usePersistReturnUrl();
	return (
		<AuthProvider authUrl={env.PUBLIC_AUTH_URL}>
			<LoginInternal />
		</AuthProvider>
	);
}

export function LoginInternal() {
	const { redirectToYourProduct } = useRedirectToYourProduct();

	return (
		<PropelAuthCSS>
			<LoginManager
				onLoginCompleted={redirectToYourProduct}
				onRedirectToPasswordlessLogin={() => {
					window.location.href = '/login-passwordless';
				}}
				onRedirectToSignup={() => {
					window.location.href = '/signup';
				}}
				onRedirectToForgotPassword={() => {
					window.location.href = env.PUBLIC_AUTH_URL + '/forgot_password';
				}}
			/>
		</PropelAuthCSS>
	);
}
