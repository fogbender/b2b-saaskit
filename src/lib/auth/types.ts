// Types that the rest of the app uses for identity. They must not mention the auth provider's SDK types.
// `userId` and `orgId` are app-level identifiers. Today they are the same strings as the PropelAuth IDs.

export type Org = {
	orgId: string;
	orgName: string;
};

export type User = {
	userId: string;
	email: string;
	firstName?: string;
	lastName?: string;
	username?: string;
	legacyUserId?: string;
	/** only available in the browser */
	pictureUrl?: string;
	/** only available on the server */
	impersonatorUserId?: string;
	/** only available on the server */
	metadata?: { [key: string]: any };
};

/** What the server knows after it verified an access token. */
export type Session = {
	user: User;
	orgs: Org[];
};

/** What `useAuthInfo` returns in the browser. */
export type ClientSession =
	| { loading: true }
	| LoggedInClientSession
	| { loading: false; isLoggedIn: false; accessToken: null; user: null; orgHelper: null };

export type LoggedInClientSession = {
	loading: false;
	isLoggedIn: true;
	accessToken: string;
	user: User;
	orgHelper: { getOrgs: () => Org[] };
};

/** The part of a user's profile that other users can see. */
export type PublicUser = {
	userId: string;
	name: string | undefined;
	pictureUrl: string | undefined;
	email: string;
};
