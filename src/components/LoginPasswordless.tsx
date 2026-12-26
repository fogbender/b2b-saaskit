import { env } from '../config';
import { AuthProvider, LoginPasswordless } from '../lib/auth/client';
import { PropelAuthCSS } from '../lib/auth/PropelAuthCSS';

export function Login() {
	return (
		<AuthProvider authUrl={env.PUBLIC_AUTH_URL}>
			<PropelAuthCSS>
				<LoginPasswordless />
			</PropelAuthCSS>
		</AuthProvider>
	);
}
