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

const TEN_MINUTES = 10 * 60_000;

// Only the id of the user, no secret. It tells other tabs about a login, and it saves a request.
const HINT = 'user';
// The last user of this tab
const OWNER = 'owner';

export const readHint = () => localStorage.getItem(HINT);

// undefined: not known yet, null: logged out
export const meQuery = queryOptions({
	queryKey: ['me'],
	queryFn: async ({ client }): Promise<User | null> => {
		try {
			const user = await getMe();
			rememberUser(user);
			return user;
		} catch (error) {
			if (!(error instanceof LoginEndedError)) throw error;
			endLogin(client, error.message);
			return null;
		}
	},
	initialData: () => (readHint() ? undefined : null),
	staleTime: Infinity,
	gcTime: Infinity,
	networkMode: 'always',
	meta: { skipGlobalError: true },
});

const rememberUser = (user: User) => {
	if (sessionStorage.getItem(OWNER) !== user.id) {
		clearSummaries();
		useNoteModalStore.getState().close();
	}
	sessionStorage.setItem(OWNER, user.id);
	localStorage.setItem(HINT, user.id);
	identifyUser(user);
};

export const startLogin = (client: QueryClient, user: User) => {
	rememberUser(user);
	client.setQueryData(meQuery.queryKey, user);
};

// Keeps the text of an open note, so that the same user can go on after a new login
export const endLogin = (client: QueryClient, message?: string) => {
	const user = client.getQueryData(meQuery.queryKey);
	localStorage.removeItem(HINT);
	client.setQueryData(meQuery.queryKey, null);
	client.removeQueries({ queryKey: ['notes'] });
	client.removeQueries({ queryKey: ['summary'] });
	clearSummaries();
	discardPendingDelete();
	useConfirmDeleteStore.getState().close();
	useAiSummaryStore.getState().close();
	forgetUser();
	if (user && message) useAlertStore.getState().showAlert(message, 'danger');
};

// Writing a long note sends nothing, so this tells the server that the user is active
export const keepLogin = (client: QueryClient) => {
	client.fetchQuery({ ...meQuery, staleTime: TEN_MINUTES }).catch(() => {});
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
