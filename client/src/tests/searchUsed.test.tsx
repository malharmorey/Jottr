import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSearchNotes } from '../hooks/useSearchNotes';
import { track } from '../lib/statistics';
import { login, userOf } from './renderWithProviders';
import { meQuery } from '../lib/login';
import { mockFetch } from './mockFetch';

vi.mock(import('../lib/statistics'), async (original) => ({
	...(await original()),
	track: vi.fn<typeof track>(),
}));

it('counts one search one time, also when the results load again', async () => {
	login('Alice');
	const fetchSpy = mockFetch({ success: true, notes: [], nextCursor: null });
	const queryClient = new QueryClient();
	queryClient.setQueryData(meQuery.queryKey, userOf('Alice'));
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	const { rerender } = renderHook(({ q }) => useSearchNotes(q), {
		initialProps: { q: '' },
		wrapper,
	});
	expect(track).not.toHaveBeenCalled();

	rerender({ q: 'milk' });
	await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
	await act(() => queryClient.invalidateQueries({ queryKey: ['notes'] }));
	expect(fetchSpy).toHaveBeenCalledTimes(2);
	expect(vi.mocked(track).mock.calls).toEqual([['search used']]);
});
