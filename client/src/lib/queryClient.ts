import { MutationCache, QueryClient, QueryCache } from '@tanstack/react-query';
import { LoginEndedError } from '../api/request';
import { endLogin } from './login';
import useAlertStore from '../stores/alertStore';

type QueryMeta = { skipGlobalError?: boolean; errorMessage?: string };

declare module '@tanstack/react-query' {
	interface Register {
		queryMeta: QueryMeta;
	}
}

export const createQueryClient = (): QueryClient => {
	// One place for a login that ended, also when many requests notice it together
	const onLoginEnd = (error: Error) => {
		if (!(error instanceof LoginEndedError)) return false;
		endLogin(client, error.message);
		return true;
	};

	const client: QueryClient = new QueryClient({
		queryCache: new QueryCache({
			onError: (error, query) => {
				if (onLoginEnd(error) || query.meta?.skipGlobalError) return;
				const message = query.meta?.errorMessage || error.message;
				useAlertStore.getState().showAlert(message, 'danger');
			},
		}),
		mutationCache: new MutationCache({ onError: (error) => void onLoginEnd(error) }),
		defaultOptions: {
			queries: {
				staleTime: 30 * 1000,
				retry: (count, error) => count < 1 && !(error instanceof LoginEndedError),
			},
			mutations: {
				retry: 0,
			},
		},
	});
	return client;
};
