import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { User } from '../api/auth';
import { meQuery } from '../lib/login';

export const renderWithProviders = (ui: ReactNode, { route = '/' }: { route?: string } = {}) => {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			mutations: { retry: false },
		},
	});
	queryClient.setQueryData(meQuery.queryKey, testUser);
	return {
		queryClient,
		...render(
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
			</QueryClientProvider>
		),
	};
};

export const userOf = (name: string): User => ({ id: `id-${name}`, name });

let testUser: User | null = null;

// The next render starts with this user logged in, without a request
export const login = (name: string) => {
	testUser = userOf(name);
	localStorage.setItem('user', testUser.id);
	sessionStorage.setItem('owner', testUser.id);
};

export const forgetTestUser = () => {
	testUser = null;
};
