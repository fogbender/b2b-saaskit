import { env } from '../config';
import { AuthProvider, Signup as SignupManager } from '../lib/auth/client';
import { PropelAuthCSS } from '../lib/auth/PropelAuthCSS';
import { usePersistReturnUrl, useRedirectToYourProduct } from './app/utils';

export function Signup() {
	usePersistReturnUrl();
	const { redirectToYourProduct } = useRedirectToYourProduct();

	return (
		<AuthProvider authUrl={env.PUBLIC_AUTH_URL}>
			<PropelAuthCSS>
				<SignupManager
					onSignupCompleted={redirectToYourProduct}
					onRedirectToPasswordlessLogin={() => {
						window.location.href = '/login-passwordless';
					}}
					onRedirectToLogin={() => {
						window.location.href = '/login';
					}}
				/>
			</PropelAuthCSS>
		</AuthProvider>
	);
}
