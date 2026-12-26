import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuthInfo } from '../../lib/auth/client';
import type { RouterOutput } from '../trpc';

export type Message = { role: 'user' | 'assistant' | 'system'; content: string };

export function resolveTemplates(messages: Message[]) {
	return messages.map((message) => ({
		role: message.role,
		content: message.content.replace(/{{[^|]*?\|\|(.*?)}}/g, '$1'),
	}));
}

export function detectTemplates(messages: Message[]) {
	const out = new Map<string, Set<string>>();
	messages.forEach((message) => {
		const matches = message.content.matchAll(/{{([^|]*?)\|\|(.*?)}}/g);
		for (const match of matches) {
			const [_, name, value] = match;
			if (name && value !== undefined) {
				const existing = out.get(name);
				if (existing !== undefined) {
					existing.add(value);
				} else {
					out.set(name, new Set([value]));
				}
			}
		}
	});
	return out;
}

export function updateTemplateValue(messages: Message[], key: string, value: string) {
	// someone probably knows how to properly escape key instead, but I'm more comfortable with this
	function replacer(match: string, matchKey: string, _matchValue: string) {
		if (matchKey === key) {
			return '{{' + key + '||' + value + '}}';
		}
		return match;
	}
	return messages.map((message) => ({
		role: message.role,
		content: message.content.replace(/{{([^|]*?)\|\|(.*?)}}/g, replacer),
	}));
}

export function defaultPrivacyLevel(value: string | undefined): PrivacyLevel {
	if (value === 'team' || value === 'unlisted' || value === 'public') {
		return value;
	}
	return 'private';
}

export type PrivacyLevel = 'public' | 'team' | 'unlisted' | 'private';

export type PromptState = { prompt?: RouterOutput['prompts']['getPrompt']['prompt'] } | null;

export const useRedirectToLoginPage = () => {
	const redirectToLogin = useCallback((returnUrl: string) => {
		const search = new URLSearchParams({ returnUrl });
		window.location.href = '/login?' + search.toString();
	}, []);
	return { redirectToLogin };
};

export const usePersistReturnUrl = () => {
	useEffect(() => {
		if (['/login', '/signup'].includes(window.location.pathname)) {
			const search = new URLSearchParams(window.location.search);
			const returnUrl = search.get('returnUrl');
			if (returnUrl) {
				sessionStorage.setItem('returnUrl', returnUrl);
				localStorage.setItem('returnUrl', returnUrl);
			}
		}
	}, []);
};

// returnUrl comes from the link, so only accept paths on this site and return them unmodified.
export function safeReturnUrl(value: string | null) {
	// One leading slash. Browsers read \ as / and drop tabs and newlines, so those can hide a second one.
	if (!value || !/^\/(?![/\\])[^\t\n\r]*$/.test(value)) {
		return null;
	}
	// Dot segments can still resolve to a path that starts with //, which the router would treat as a host.
	const url = new URL(value, window.location.origin);
	return url.origin === window.location.origin && !url.pathname.startsWith('//') ? value : null;
}

export const useRedirectToYourProduct = () => {
	const redirectToYourProduct = useCallback(() => {
		const search = new URLSearchParams(window.location.search);
		const returnUrl = safeReturnUrl(
			search.get('returnUrl') ||
				sessionStorage.getItem('returnUrl') ||
				localStorage.getItem('returnUrl')
		);
		sessionStorage.removeItem('returnUrl');
		localStorage.removeItem('returnUrl');
		console.log('redirecting to ', returnUrl);
		window.location.href = returnUrl || '/app';
	}, []);
	return { redirectToYourProduct };
};

export const useNavigateToReturnUrl = () => {
	const auth = useAuthInfo();
	const navigate = useNavigate();
	const hasUser = auth.loading === false && auth.user !== null;
	useEffect(() => {
		if (!hasUser) {
			return;
		}
		const search = new URLSearchParams(window.location.search);
		const returnUrl = safeReturnUrl(
			search.get('returnUrl') ||
				sessionStorage.getItem('returnUrl') ||
				localStorage.getItem('returnUrl')
		);
		sessionStorage.removeItem('returnUrl');
		localStorage.removeItem('returnUrl');
		if (!returnUrl) {
			return;
		}
		console.log('navigating to ', returnUrl);
		navigate(returnUrl);
	}, [hasUser]);
};
