import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, data, RouterProvider } from 'react-router';
import Home from '../Components/Home';
import RouteError from '../Components/RouteError';
import { meQuery } from '../lib/login';
import { userOf } from './renderWithProviders';
import { jsonReply, mockFetch, toReply } from './mockFetch';

const open = (path: string) => {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	queryClient.setQueryData(meQuery.queryKey, userOf('Alice'));
	const router = createMemoryRouter(
		[
			{
				errorElement: <RouteError />,
				children: [
					{ index: true, element: <Home title='Home' /> },
					{
						path: 'reply',
						loader: () => Promise.reject(data(null, { status: 500, statusText: 'Server Error' })),
						element: null,
					},
					{
						path: 'crash',
						loader: () => {
							throw new Error('boom');
						},
						element: null,
					},
					{ path: '*', element: <RouteError /> },
				],
			},
		],
		{ initialEntries: [path] }
	);
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>
	);
	return queryClient;
};

beforeEach(() => {
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('the error page', () => {
	it.each([
		['a page that does not exist', '/nowhere', /lost in space/i],
		['a reply with an error status', '/reply', /500 — Server Error/i],
		['a crash', '/crash', /houston, we have a problem/i],
	])('shows its message for %s', async (_case, path, text) => {
		open(path);
		expect(await screen.findByText(text)).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /take me home/i })).toBeInTheDocument();
	});

	it('shows when the first load of the notes fails', async () => {
		mockFetch({ success: false, message: 'Down' }, false);
		open('/');
		expect(await screen.findByText(/houston, we have a problem/i)).toBeInTheDocument();
		expect(screen.queryByText(/nothing in here/i)).not.toBeInTheDocument();
	});

	it('stays away when only a reload fails', async () => {
		const note = { _id: 'n1', title: 'Trip', description: 'Pack', tag: 'x', date: Date.now() };
		const fetchSpy = mockFetch({ success: true, notes: [toReply(note)], nextCursor: null });
		const queryClient = open('/');
		await screen.findByText('Trip');

		fetchSpy.mockImplementation(() =>
			Promise.resolve(jsonReply({ success: false, message: 'Down' }, false))
		);
		await act(() => queryClient.refetchQueries({ queryKey: ['notes'] }));
		await waitFor(() =>
			expect(
				queryClient.getQueryState(['notes', 'id-Alice', 'edited'])?.fetchFailureCount
			).toBeGreaterThan(0)
		);
		expect(screen.getByText('Trip')).toBeInTheDocument();
	});
});
