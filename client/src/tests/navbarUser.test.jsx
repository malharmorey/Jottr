import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import AppLayout from '../Components/AppLayout';
import Home from '../Components/Home';
import Login from '../Components/Login';
import { makeToken } from './renderWithProviders';

// The app uses a data router. MemoryRouter, which the other tests use, updates the page
// in a different way, so only this test sees a top bar that does not follow the login.
it('the top bar shows the user after login and not after logout', async () => {
	const user = userEvent.setup();
	const reply = { success: true, authToken: makeToken('Alice'), notes: [], nextCursor: null };
	vi.spyOn(global, 'fetch').mockResolvedValue({ ok: true, json: async () => reply });
	const router = createMemoryRouter(
		[
			{
				element: <AppLayout />,
				children: [
					{ index: true, element: <Home title='Home' /> },
					{ path: 'login', element: <Login title='Login' /> },
				],
			},
		],
		{ initialEntries: ['/login'] }
	);
	render(
		<QueryClientProvider client={new QueryClient()}>
			<RouterProvider router={router} />
		</QueryClientProvider>
	);
	expect(screen.queryByRole('button', { name: 'Alice' })).not.toBeInTheDocument();

	await user.type(screen.getByLabelText('Username'), 'alice@example.com');
	await user.type(screen.getByLabelText('Password'), 'Secret1@');
	await user.click(screen.getByRole('button', { name: 'Log In' }));

	await user.click(await screen.findByRole('button', { name: 'Alice' }));
	await user.click(await screen.findByRole('menuitem', { name: 'Logout' }));
	await waitFor(() =>
		expect(screen.queryByRole('button', { name: 'Alice' })).not.toBeInTheDocument()
	);
});
