import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { getMe, type User } from '../api/auth';
import { LoginEndedError } from '../api/request';
import useAiSummaryStore from '../stores/aiSummaryStore';
import useAlertStore from '../stores/alertStore';
import useConfirmDeleteStore from '../stores/confirmDeleteStore';
import useNoteModalStore from '../stores/noteModalStore';
import { discardPendingDelete } from '../stores/pendingDelete';
import { forgetUser, identifyUser } from './statistics';
import { clearSummaries } from './summaryCache';

const MINUTE = 60_000;

// Only the id of the user, no secret. It tells other tabs about a login, and it saves a request.
const HINT = 'user';
// The last user of this tab. Only this user can get the text of an open note back.
const OWNER = 'owner';

export const readHint = () => localStorage.getItem(HINT);
export const isOwner = (userId: string) => sessionStorage.getItem(OWNER) === userId;

// undefined: not known yet, null: logged out
export const meQuery = queryOptions({
	queryKey: ['me'],
	queryFn: async ({ client, signal }): Promise<User | null> => {
		try {
			const user = await getMe();
			if (!signal.aborted) rememberUser(client, user);
			return user;
		} catch (error) {
			if (signal.aborted || !(error instanceof LoginEndedError)) throw error;
			forgetLogin(client, error.message);
			return null;
		}
	},
	initialData: () => (readHint() ? undefined : null),
	staleTime: Infinity,
	gcTime: Infinity,
	networkMode: 'always',
	meta: { skipGlobalError: true },
});

const removePrivateData = (client: QueryClient, nextUserId?: string) => {
	client.removeQueries({
		queryKey: ['notes'],
		predicate: ({ queryKey }) => queryKey[1] !== nextUserId,
	});
	client.removeQueries({ queryKey: ['summary'] });
	clearSummaries();
	discardPendingDelete();
	useConfirmDeleteStore.getState().close();
	useAiSummaryStore.getState().close();
};

const rememberUser = (client: QueryClient, user: User) => {
	if (!isOwner(user.id)) {
		removePrivateData(client, user.id);
		useNoteModalStore.getState().close();
	}
	sessionStorage.setItem(OWNER, user.id);
	localStorage.setItem(HINT, user.id);
	identifyUser(user);
};

const forgetLogin = (client: QueryClient, message?: string) => {
	const user = client.getQueryData(meQuery.queryKey);
	localStorage.removeItem(HINT);
	client.setQueryData(meQuery.queryKey, null);
	removePrivateData(client);
	forgetUser();
	if (user && message) useAlertStore.getState().showAlert(message, 'danger');
};

// A late reply about the user before must not change the login again
const stopUserRequest = (client: QueryClient) => {
	void client.cancelQueries({ queryKey: meQuery.queryKey });
};

export const startLogin = (client: QueryClient, user: User) => {
	stopUserRequest(client);
	rememberUser(client, user);
	client.setQueryData(meQuery.queryKey, user);
};

// Keeps the text of an open note, so that the same user can go on after a new login
export const endLogin = (client: QueryClient, message?: string) => {
	stopUserRequest(client);
	forgetLogin(client, message);
};

export const logOut = (client: QueryClient) => {
	useNoteModalStore.getState().close();
	sessionStorage.removeItem(OWNER);
	endLogin(client);
};

// Writing a long note sends nothing, so this tells the server that the user is active
export const keepLogin = (client: QueryClient) => {
	const failedAt = client.getQueryState(meQuery.queryKey)?.errorUpdatedAt ?? 0;
	if (Date.now() - failedAt < MINUTE) return;
	client.fetchQuery({ ...meQuery, staleTime: 10 * MINUTE }).catch(() => {});
};

export const followOtherTabs = (client: QueryClient) => {
	const follow = () => {
		const me = client.getQueryData(meQuery.queryKey);
		const hint = readHint();
		if (me === undefined || hint === (me?.id ?? null)) return;
		if (hint) void client.resetQueries({ queryKey: meQuery.queryKey });
		else endLogin(client);
	};
	window.addEventListener('storage', follow);
	// a sleeping tab on a phone misses the storage event
	window.addEventListener('pageshow', follow);
	document.addEventListener('visibilitychange', follow);
};
