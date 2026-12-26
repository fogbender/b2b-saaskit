import type { APIRoute } from 'astro';

import { authErrorResponse, requireOrg } from '../../lib/auth/server';
import { getStripeConfig, openStripe } from '../../lib/stripe';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
	const token = request.headers.get('Authorization');

	try {
		const stripeConfig = getStripeConfig();
		if (!stripeConfig) {
			throw new Error('Stripe secret key and price ID are not configured');
		}

		if (!token) {
			throw new Error('No token');
		}

		const { orgId } = await request.json();

		if (!orgId) {
			throw new Error('No orgId');
		}

		// make sure we have access to org
		await requireOrg(token, orgId);

		const stripe = openStripe(stripeConfig);
		const appUrl = new URL('/app/settings', request.url).toString();
		const session = await stripe.checkout.sessions.create({
			client_reference_id: orgId,
			line_items: [
				{
					price: stripeConfig.priceId,
					quantity: 1,
				},
			],
			subscription_data: {
				metadata: {
					what: 'subscription_data',
					orgId,
				},
			},
			metadata: {
				what: 'checkout_session',
				orgId,
			},
			mode: 'subscription',
			success_url: appUrl,
			cancel_url: appUrl,
		});

		const { url } = session;

		if (!url) {
			throw new Error('No checkout URL');
		}

		return new Response(JSON.stringify({ url }));
	} catch (e) {
		return authErrorResponse(e);
	}
};
